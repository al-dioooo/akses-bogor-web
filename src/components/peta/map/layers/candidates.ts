import type { GeoJSONSource, Map as MapboxMap, Point } from "mapbox-gl";
import { CATEGORIES } from "@/lib/api";
import { CATEGORY_VAR } from "@/ui/category-pin";
import type { MapCandidate } from "../../places";
import { CANDIDATE_ICON_RATIO, categoryIcon } from "../images";
import type { CssColor, MapHandle, StyleReady } from "../types";

// Mulai zoom ini lingkaran kandidat memuat ikon kategorinya (ADR-0053); di bawahnya, tampilan seluruh kota, lingkarannya
// kecil tanpa ikon supaya ratusan titik tidak saling menutup. Mulai CANDIDATE_FULL_ZOOM lingkaran dan ikonnya penuh.
const CANDIDATE_ICON_ZOOM = 12;
const CANDIDATE_FULL_ZOOM = 14;

/**
 * Kandidat "Belum ada data" (ADR-0049): lingkaran berlubang bergaris warna kategori (issue #199), lebih kecil dari marker
 * dan tanpa warna status. Mulai CANDIDATE_ICON_ZOOM lingkarannya membesar dan memuat ikon kategori, supaya kategori tidak
 * ditandai warna saja, dan mulai CANDIDATE_FULL_ZOOM ukurannya penuh.
 * Gaya baru (juga saat tema berganti) menghapus lapisan dan gambar ikon, jadi `draw` dipasang di "style.load" untuk
 * menggambar keduanya ulang dengan warna tema saat itu.
 */
export function candidateLayer(map: MapboxMap, styleReady: StyleReady, cssColor: CssColor) {
  let candidates: Parameters<MapHandle["setCandidates"]>[0] = null;
  let byId = new Map<string, MapCandidate>();
  let selected: string | null = null;
  const draw = () => {
    if (!styleReady(draw)) return;
    if (!candidates) {
      for (const id of ["kandidat-ikon", "kandidat-pilih", "kandidat"]) if (map.getLayer(id)) map.removeLayer(id);
      if (map.getSource("kandidat")) map.removeSource("kandidat");
      return;
    }
    const data = {
      type: "FeatureCollection" as const,
      features: candidates.items.map((c) => ({ type: "Feature" as const, geometry: { type: "Point" as const, coordinates: [c.lng, c.lat] }, properties: { id: c.id, category: c.category } })),
    };
    const source = map.getSource("kandidat") as GeoJSONSource | undefined;
    if (source) source.setData(data);
    else {
      for (const category of CATEGORIES) {
        const image = categoryIcon(category, cssColor(CATEGORY_VAR[category]));
        if (map.hasImage(`kategori-${category}`)) map.updateImage(`kategori-${category}`, image);
        else map.addImage(`kategori-${category}`, image, { pixelRatio: CANDIDATE_ICON_RATIO });
      }
      map.addSource("kandidat", { type: "geojson", data, attribution: candidates.attribution });
      map.addLayer({
        id: "kandidat",
        type: "circle",
        source: "kandidat",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 3.5, CANDIDATE_ICON_ZOOM - 0.01, 5, CANDIDATE_ICON_ZOOM, 8.5, CANDIDATE_FULL_ZOOM - 0.01, 9.5, CANDIDATE_FULL_ZOOM, 11],
          "circle-color": cssColor("--color-bg-canvas"),
          "circle-stroke-color": ["match", ["get", "category"], ...CATEGORIES.flatMap((c) => [c, cssColor(CATEGORY_VAR[c])]), cssColor("--color-icon-secondary")] as never,
          "circle-stroke-width": ["step", ["zoom"], 2.5, CANDIDATE_FULL_ZOOM, 3],
        },
      });
      map.addLayer({
        id: "kandidat-pilih",
        type: "circle",
        source: "kandidat",
        paint: {
          "circle-radius": ["step", ["zoom"], 9, CANDIDATE_ICON_ZOOM, 12, CANDIDATE_FULL_ZOOM, 14],
          "circle-color": cssColor("--color-bg-canvas"),
          "circle-stroke-color": cssColor("--color-text-primary"),
          "circle-stroke-width": 4,
        },
      });
      map.addLayer({
        id: "kandidat-ikon",
        type: "symbol",
        source: "kandidat",
        minzoom: CANDIDATE_ICON_ZOOM,
        layout: {
          "icon-image": ["concat", "kategori-", ["get", "category"]],
          // 14 px penuh; di antara kedua zoom 10 px, pas di lingkaran yang lebih kecil.
          "icon-size": ["step", ["zoom"], 0.72, CANDIDATE_FULL_ZOOM, 1],
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
      });
    }
    map.setFilter("kandidat-pilih", ["==", ["get", "id"], selected ?? ""]);
  };
  return {
    set(value: Parameters<MapHandle["setCandidates"]>[0]) {
      candidates = value;
      byId = new Map(value?.items.map((c) => [c.id, c]));
      draw();
    },
    draw,
    /** Kandidat yang sedang tampil, kosong selama lapisannya disembunyikan. */
    items: (): readonly MapCandidate[] => candidates?.items ?? [],
    get: (id: string) => byId.get(id),
    /**
     * Kandidat di titik kanvas, atau null. Lingkaran kandidat kecil, jadi sentuhan atau klik dalam 12 px dari titiknya ikut
     * memilihnya (target 24 × 24 px); yang terdekat menang.
     */
    at(point: Point) {
      if (!candidates || !map.getLayer("kandidat")) return null;
      const hits = map.queryRenderedFeatures(
        [
          [point.x - 12, point.y - 12],
          [point.x + 12, point.y + 12],
        ],
        { layers: ["kandidat"] },
      );
      let nearest: string | null = null;
      let distance = Infinity;
      for (const hit of hits) {
        const candidate = byId.get(String((hit as { properties?: { id?: unknown } }).properties?.id));
        if (!candidate) continue;
        const { x, y } = map.project([candidate.lng, candidate.lat]);
        const d = Math.hypot(x - point.x, y - point.y);
        if (d < distance) [nearest, distance] = [candidate.id, d];
      }
      return nearest;
    },
    /** Menandai kandidat yang dipilih dengan lingkaran tebal; id lokasi atau null menghapus tandanya. */
    select(id: string | null) {
      selected = id;
      if (map.getLayer("kandidat-pilih")) map.setFilter("kandidat-pilih", ["==", ["get", "id"], id ?? ""]);
    },
  };
}
