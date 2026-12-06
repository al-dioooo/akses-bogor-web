import mapboxgl from "mapbox-gl";
import type { MapPlace } from "../places";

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
