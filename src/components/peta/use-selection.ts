import { useEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from "react";
import type { MapHandle } from "./map/types";
import type { SheetHeight } from "./place-sheet";
import type { MapCandidate, MapPlace } from "./places";

/** Lokasi atau kandidat yang dipilih, dan dari mana: marker di peta atau tombol "Tunjukkan di peta" di daftar. */
export type Chosen = { id: string; from: "peta" | "daftar" };

/** Elemen bisa menerima fokus: tidak di bagian yang inert dan tidak dikeluarkan dari urutan Tab (marker yang tertutup). */
const canFocus = (element: HTMLElement | null | undefined): element is HTMLElement =>
  !!element && element.isConnected && !element.closest("[inert]") && element.tabIndex >= 0 && element.getAttribute("aria-hidden") !== "true";

/**
 * Ringkasan lokasi atau kandidat yang dipilih di panel: fokus ke ringkasan setiap kali pilihan berganti, Escape di peta
 * untuk menutupnya, dan fokus kembali ke asal pilihan setelah ditutup. `frame` adalah bingkai peta, `listHeading` judul
 * daftar di panel.
 */
export function useSelection({
  frame,
  listHeading,
  map,
  places,
  candidates,
  chosen,
  setSelected,
  setHeight,
  queueMove,
}: {
  frame: RefObject<HTMLDivElement | null>;
  listHeading: RefObject<HTMLHeadingElement | null>;
  map: MapHandle | null;
  places: MapPlace[];
  /** Kandidat yang tampil di peta, atau null selama lapisannya mati. */
  candidates: MapCandidate[] | null;
  chosen: Chosen | null;
  setSelected: Dispatch<SetStateAction<Chosen | null>>;
  setHeight: (height: SheetHeight) => void;
  queueMove: (id: string, mode: "show" | "reveal") => void;
}) {
  const summaryHeading = useRef<HTMLHeadingElement>(null);
  // Lokasi atau kandidat yang dipilih lalu hilang karena filter berganti (atau lapisannya dimatikan) tidak lagi dianggap
  // terpilih.
  const place = chosen ? places.find((p) => p.id === chosen.id) : undefined;
  const candidate = chosen && !place ? candidates?.find((c) => c.id === chosen.id) : undefined;
  const selected = place?.id ?? candidate?.id ?? null;

  // Ringkasan menerima fokus setiap kali lokasi dipilih, supaya pembaca layar langsung membacanya.
  useEffect(() => {
    map?.setSelected(selected);
    if (selected) summaryHeading.current?.focus();
  }, [map, selected]);

  // Escape menutup ringkasan selama fokus ada di peta, lalu fokus kembali ke marker lokasi itu.
  useEffect(() => {
    const element = frame.current;
    if (!chosen || !element) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setSelected(null);
      if (chosen.from === "peta") map?.markers.get(chosen.id)?.focus();
    };
    element.addEventListener("keydown", onKey);
    return () => element.removeEventListener("keydown", onKey);
  }, [frame, map, chosen, setSelected]);

  /**
   * Menutup ringkasan, lalu fokus kembali ke marker atau ke tombol daftar yang membukanya. Bila marker itu tidak bisa
   * difokus lagi (mis. lembar di ponsel landscape menutup peta dan membuatnya inert), fokus pindah ke tombol daftar lokasi
   * itu, atau ke judul daftar.
   */
  function closeSummary() {
    if (!chosen) return;
    const { id, from } = chosen;
    setSelected(null);
    requestAnimationFrame(() => {
      const marker = map?.markers.get(id);
      if (from === "peta" && canFocus(marker)) return marker.focus();
      const show = document.querySelector<HTMLButtonElement>(`[data-tunjukkan="${id}"]`);
      if (canFocus(show)) return show.focus();
      listHeading.current?.focus();
    });
  }

  function showOnMap(id: string) {
    setSelected({ id, from: "daftar" });
    setHeight("setengah");
    queueMove(id, "show");
  }

  return { place, candidate, selected, summaryHeading, closeSummary, showOnMap };
}
