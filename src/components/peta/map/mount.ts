import mapboxgl from "mapbox-gl";
import type { MapToken } from "@/lib/api";
import { motionReduced } from "@/lib/preferences";
import type { MapPlace } from "../places";
import { NO_INSETS, isVisible, visibleRect, type Insets, type Rect } from "./area";
import { focusPadding, needsReveal, padding } from "./camera";
import { cssColor } from "./colors";
import { AREA, KOTA_BOGOR, STYLE } from "./constants";
import { borderLayer } from "./layers/border";
import { candidateLayer } from "./layers/candidates";
import { thematicLayer } from "./layers/thematic";
import { placeMarkers } from "./markers";
import { scheduleRenewal, withToken } from "./token";
import type { MapHandle } from "./types";

export type { MapHandle, Thematic } from "./types";

type Options = {
  container: HTMLElement;
  token: MapToken;
  renewToken: () => Promise<MapToken>;
  places: MapPlace[];
  /** Bagian peta yang sudah tertutup panel saat peta dibuat, supaya tampilan awal Kota Bogor tidak di baliknya. */
  insets?: Insets;
  /** Bagian yang dihindari tampilan awal Kota Bogor; bawaan: `insets`. */
  camera?: Insets;
  night: boolean;
  /** Satu jari dan roda tetikus menggulir halaman, bukan peta, selama peta ada di tengah halaman. */
  cooperative?: boolean;
  locale: Record<string, string>;
  /** Id teks petunjuk keyboard untuk kanvas peta. */
  describedBy: string;
  markerLabel: (place: MapPlace) => string;
  onReady: () => void;
  onFail: () => void;
  /**
   * Lokasi dan kandidat di bagian peta yang terlihat, atau null bila panel menutup seluruh peta (mis. lembar penuh di
   * ponsel).
   */
  onView: (ids: string[] | null) => void;
  onSelect: (id: string) => void;
  /** Dipanggil dengan salinan marker setiap kali lokasi di peta berganti. */
  onMarkers: (markers: ReadonlyMap<string, HTMLButtonElement>) => void;
};

/** Peta Mapbox GL JS untuk halaman Peta (ADR-0016): marker HTML berupa tombol, tanpa rotasi dan kemiringan. */
export function mountMap(options: Options): MapHandle {
  let insets = options.insets ?? NO_INSETS;
  let camera = options.camera ?? insets;
  let covers: Rect[] = [];
  let token = options.token;
  let night = options.night;
  let ready = false;
  mapboxgl.accessToken = token.token;

  const map = new mapboxgl.Map({
    container: options.container,
    style: night ? STYLE.gelap : STYLE.terang,
    bounds: KOTA_BOGOR,
    fitBoundsOptions: { padding: padding(options.container.clientWidth, options.container.clientHeight, camera, insets) },
    maxBounds: AREA,
    // Zoom 9 (dengan batas AREA) supaya seluruh kota muat di bagian peta yang sempit di atas lembar ponsel; di zoom 10
    // kota setinggi kira-kira 280 px.
    minZoom: 9,
    maxZoom: 18,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    cooperativeGestures: options.cooperative ?? true,
    locale: options.locale,
    // Atribusi selalu tampil penuh, juga di ponsel yang biasanya hanya mendapat tombol "i" (ADR-0016).
    attributionControl: false,
    transformRequest: (url) => ({ url: withToken(url, token.token) }),
  });
  map.addControl(new mapboxgl.AttributionControl({ compact: false }), "bottom-right");
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  // Mapbox hanya membaca prefers-reduced-motion; "Kurangi gerakan" di header juga harus mematikan animasi peta.
  map._prefersReducedMotion = (animation) => motionReduced() && !animation?.essential;
  map.getCanvas().setAttribute("aria-describedby", options.describedBy);

  // Gaya yang belum selesai dimuat (juga saat tile atau sumber lain masih dimuat) belum bisa menerima lapisan. Gambar yang
  // datang saat itu menunggu peta diam, sekali per fungsi gambar, lalu dicoba lagi.
  const waitingDraws = new Set<() => void>();
  const styleReady = (draw: () => void) => {
    if (map.isStyleLoaded()) return true;
    if (!waitingDraws.has(draw)) {
      waitingDraws.add(draw);
      map.once("idle", () => {
        waitingDraws.delete(draw);
        draw();
      });
    }
    return false;
  };

  // Urutan pendaftaran di "style.load" tetap lapisan tematik, batas kota, lalu kandidat: setelah gaya berganti, lapisan
  // tematik digambar lebih dulu, lalu batas kota di atasnya.
  const thematic = thematicLayer(map, styleReady, cssColor);
  map.on("style.load", thematic.draw);
  const border = borderLayer(map, styleReady, cssColor, () => night);
  map.on("style.load", border.draw);
  const candidates = candidateLayer(map, styleReady, cssColor);
  map.on("style.load", candidates.draw);

  map.on("click", (event) => {
    // Klik pada marker lokasi (tombol HTML di atas kanvas) bukan klik kandidat.
    if (event.originalEvent.target instanceof Element && event.originalEvent.target.closest(".mapboxgl-marker")) return;
    const id = candidates.at(event.point);
    if (id) options.onSelect(id);
  });
  map.on("mousemove", (event) => {
    map.getCanvas().style.cursor = candidates.at(event.point) ? "pointer" : "";
  });

  const markers = placeMarkers(map, options);
  markers.set(options.places);
  let user: mapboxgl.Marker | undefined;

  // Marker di luar bagian peta yang terlihat (di luar layar, di balik panel, atau di bawah pencarian dan kontrol) keluar
  // dari urutan Tab dan disembunyikan dari pembaca layar, supaya fokus tidak pernah tertutup (WCAG 2.4.11); daftar ikut
  // bagian yang terlihat.
  const updateView = () => {
    const container = map.getContainer();
    const rect = visibleRect(container.clientWidth, container.clientHeight, insets);
    const ids: string[] = [];
    for (const place of markers.places()) {
      const inside = isVisible(map.project([place.lng, place.lat]), rect, covers);
      const button = markers.buttons.get(place.id)!;
      button.tabIndex = inside ? 0 : -1;
      if (inside) {
        button.removeAttribute("aria-hidden");
        ids.push(place.id);
      } else {
        button.setAttribute("aria-hidden", "true");
      }
    }
    // Kandidat di bagian yang terlihat ikut daftar "Belum ada data" di panel.
    for (const candidate of candidates.items()) if (isVisible(map.project([candidate.lng, candidate.lat]), rect, covers)) ids.push(candidate.id);
    options.onView(rect ? ids : null);
  };
  /** Lebar dan tinggi kanvas peta saat ini. */
  const size = () => {
    const container = map.getContainer();
    return [container.clientWidth, container.clientHeight] as const;
  };
  map.on("load", () => {
    ready = true;
    updateView();
    options.onReady();
  });
  map.on("moveend", updateView);
  map.on("resize", () => ready && updateView());
  // Galat sebelum gaya peta termuat (mis. token ditolak) berarti peta gagal; galat satu tile sesudahnya diabaikan.
  map.on("error", () => {
    if (!ready && !map.isStyleLoaded()) options.onFail();
  });

  const stopRenewal = scheduleRenewal(
    token,
    options.renewToken,
    (next) => {
      token = next;
      mapboxgl.accessToken = next.token;
    },
    1000,
  );

  return {
    markers: markers.buttons,
    zoomIn: () => map.zoomIn(),
    zoomOut: () => map.zoomOut(),
    reset: () => map.fitBounds(KOTA_BOGOR, { padding: padding(...size(), camera, insets) }),
    show(id) {
      const place = markers.get(id) ?? candidates.get(id);
      // Padding tidak disimpan sebagai padding peta, supaya perpindahan berikutnya tidak ikut bergeser.
      if (place) map.flyTo({ center: [place.lng, place.lat], zoom: Math.max(map.getZoom(), 15), padding: focusPadding(...size(), camera, insets), retainPadding: false });
    },
    reveal(id) {
      const place = markers.get(id) ?? candidates.get(id);
      if (!place) return;
      // Titik yang sudah terlihat, tidak terlalu dekat ke tepi, tidak digeser.
      if (!needsReveal(map.project([place.lng, place.lat]), visibleRect(...size(), insets))) return;
      map.easeTo({ center: [place.lng, place.lat], padding: focusPadding(...size(), camera, insets), retainPadding: false });
    },
    showUser({ lng, lat }) {
      const [[west, south], [east, north]] = AREA;
      if (lng < west || lng > east || lat < south || lat > north) return false;
      if (!user) {
        const dot = document.createElement("span");
        dot.className = "peta-saya";
        dot.setAttribute("aria-hidden", "true");
        user = new mapboxgl.Marker({ element: dot }).setLngLat([lng, lat]).addTo(map);
      } else {
        user.setLngLat([lng, lat]);
      }
      map.flyTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), 15), padding: focusPadding(...size(), camera, insets), retainPadding: false });
      return true;
    },
    setPlaces(next) {
      markers.set(next);
      if (ready) updateView();
    },
    setInsets(next, nextCovers = [], nextCamera = next) {
      camera = nextCamera;
      if (JSON.stringify([next, nextCovers]) === JSON.stringify([insets, covers])) return;
      insets = next;
      covers = nextCovers;
      if (ready) updateView();
    },
    setSelected(id) {
      markers.select(id);
      candidates.select(id);
    },
    setCandidates(value) {
      candidates.set(value);
      if (ready) updateView();
    },
    setNight(value) {
      if (value === night) return;
      night = value;
      // Tanpa diff: gaya selalu dimuat ulang penuh dan "style.load" selalu terpanggil, jadi semua lapisan sendiri digambar
      // ulang dengan warna tema baru. Dengan diff, lapisan sendiri bisa terhapus tanpa "style.load" bila kedua gaya
      // hanya berbeda di properti yang bisa di-diff.
      map.setStyle(night ? STYLE.gelap : STYLE.terang, { diff: false } as Parameters<typeof map.setStyle>[1]);
    },
    setBorder: border.set,
    setThematic: thematic.set,
    destroy() {
      stopRenewal();
      map.remove();
    },
  };
}
