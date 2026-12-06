import { createPortal } from "react-dom";
import { PlacePin } from "@/ui/place-pin";
import type { MapPlace } from "./places";

/**
 * Isi tombol marker di peta, digambar lewat portal ke tombol yang dibuat peta (`markers`, per id lokasi). Lokasi yang
 * belum punya tombol dilewati.
 */
export function MarkerPortals({ places, markers, selected }: { places: MapPlace[]; markers: ReadonlyMap<string, HTMLButtonElement>; selected: string | null }) {
  return places.map((p) => {
    const element = markers.get(p.id);
    return element ? createPortal(<MarkerFace place={p} selected={p.id === selected} />, element, p.id) : null;
  });
}

/** Isi tombol marker: bentuk dari legenda, dan nama tempat di bawahnya saat dipilih. Nama aksesibel ada di tombolnya. */
function MarkerFace({ place, selected }: { place: MapPlace; selected: boolean }) {
  return (
    <>
      <PlacePin place={place} className={selected ? "size-10" : "size-8"} />
      {selected && (
        <span
          aria-hidden="true"
          className="panel-raised absolute top-full left-1/2 -translate-x-1/2 rounded-full px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap"
        >
          {place.name}
        </span>
      )}
    </>
  );
}
