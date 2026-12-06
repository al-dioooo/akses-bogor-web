import mapboxgl from "mapbox-gl";
import type { MapCandidate, MapPlace } from "../places";
import { isVisible, visibleRect, type Insets, type Rect } from "./area";

type Options = {
  markerLabel: (place: MapPlace) => string;
  onSelect: (id: string) => void;
  /** Dipanggil dengan salinan marker setiap kali lokasi di peta berganti. */
  onMarkers: (markers: ReadonlyMap<string, HTMLButtonElement>) => void;
};

/** Marker lokasi berupa tombol HTML di atas kanvas peta; isinya digambar komponen React lewat portal. */
export function placeMarkers(map: mapboxgl.Map, options: Options) {
  /** Tombol marker per id lokasi; Map yang sama selama peta ada, isinya berganti lewat `set`. */
  const buttons = new Map<string, HTMLButtonElement>();
  const pins = new Map<string, mapboxgl.Marker>();
  let places: MapPlace[] = [];
  let byId = new Map<string, MapPlace>();
  return {
    buttons,
    places: (): readonly MapPlace[] => places,
    get: (id: string) => byId.get(id),
    /** Mengganti lokasi: marker baru ditambahkan, yang hilang dihapus, dan yang tetap ada dipindah serta diberi nama baru. */
    set(next: MapPlace[]) {
      places = next;
      byId = new Map(places.map((place) => [place.id, place]));
      for (const [id, pin] of pins) {
        if (byId.has(id)) continue;
        pin.remove();
        pins.delete(id);
        buttons.delete(id);
      }
      for (const place of places) {
        const pin = pins.get(place.id);
        if (pin) {
          pin.setLngLat([place.lng, place.lat]);
          buttons.get(place.id)!.setAttribute("aria-label", options.markerLabel(place));
          continue;
        }
        const button = document.createElement("button");
        button.type = "button";
        // role ditulis eksplisit karena Mapbox memberi role="img" pada marker yang belum punya role.
        button.setAttribute("role", "button");
        button.setAttribute("aria-label", options.markerLabel(place));
        button.setAttribute("aria-expanded", "false");
        button.className = "grid size-11 cursor-pointer place-items-center rounded-full";
        button.addEventListener("click", () => options.onSelect(place.id));
        pins.set(place.id, new mapboxgl.Marker({ element: button }).setLngLat([place.lng, place.lat]).addTo(map));
        buttons.set(place.id, button);
      }
      // Urutan Tab di antara marker mengikuti urutan lokasi (utara ke selatan), juga setelah marker baru ditambahkan.
      const order = places.map((place) => buttons.get(place.id)!);
      const layer = map.getCanvasContainer();
      const current = [...layer.children].filter((element) => order.includes(element as HTMLButtonElement));
      if (order.some((element, index) => current[index] !== element)) for (const element of order) layer.appendChild(element);
      options.onMarkers(new Map(buttons));
    },
    /** Marker lokasi yang dipilih ditandai terbuka dan digambar di atas marker lain. */
    select(id: string | null) {
      for (const [placeId, button] of buttons) {
        button.setAttribute("aria-expanded", String(placeId === id));
        button.style.zIndex = placeId === id ? "1" : "";
      }
    },
  };
}

/**
 * Marker di luar bagian peta yang terlihat (di luar layar, di balik panel, atau di bawah pencarian dan kontrol) keluar
 * dari urutan Tab dan disembunyikan dari pembaca layar, supaya fokus tidak pernah tertutup (WCAG 2.4.11). Mengembalikan
 * id lokasi dan kandidat di bagian yang terlihat untuk daftar di panel, atau null bila panel menutup seluruh peta.
 */
export function updateView(map: mapboxgl.Map, markers: ReturnType<typeof placeMarkers>, candidates: readonly MapCandidate[], insets: Insets, covers: Rect[]) {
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
  for (const candidate of candidates) if (isVisible(map.project([candidate.lng, candidate.lat]), rect, covers)) ids.push(candidate.id);
  return rect ? ids : null;
}
