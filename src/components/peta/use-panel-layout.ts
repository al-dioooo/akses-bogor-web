import { useEffect, useLayoutEffect, type RefObject } from "react";
import type { DistrictPriority } from "@/lib/api";
import type { MapHandle } from "./map/types";
import { measure } from "./measure";
import type { SheetHeight } from "./place-sheet";

/**
 * Keadaan yang memunculkan, menghilangkan, atau mengubah ukuran elemen di atas peta: kontrol peta (setelah siap), tombol
 * lapisan dan kuncinya, pilihan lapisan, dan kartu Lokasi saya. Setiap pemicu memasang ulang pengamat ukuran. Dari
 * pemicu ini, elemen yang inert hanya dihitung ulang saat `state` atau `priority` berubah (selain saat tinggi lembar
 * berubah).
 */
type Triggers = {
  state: string;
  priority: DistrictPriority | null;
  theme: string;
  themeState: string;
  chooserOpen: boolean;
  locate: string;
};

/**
 * Tata letak panel daftar di main halaman Peta: tinggi panel di `data-tinggi`, bagian yang inert selama lembar menutup
 * peta, dan ukuran bagian peta yang terlihat untuk peta (setInsets) serta CSS (`--peta-atas`, `--peta-kunci-maks`).
 * `frame` adalah bingkai peta di dalam main.
 */
export function usePanelLayout(
  frame: RefObject<HTMLDivElement | null>,
  {
    map,
    chosenHeight,
    height,
    narrow,
    short,
    flushMove,
    triggers,
  }: { map: MapHandle | null; chosenHeight: SheetHeight | null; height: SheetHeight; narrow: boolean; short: boolean; flushMove: () => void; triggers: Triggers },
) {
  // Tinggi panel ditulis di main, karena panel, atribusi Mapbox, dan pesan di atas peta memakai ukuran yang sama.
  useLayoutEffect(() => {
    const main = frame.current?.closest("main");
    if (main) main.dataset.tinggi = chosenHeight ?? "awal";
  }, [frame, chosenHeight]);

  // Lembar penuh di ponsel (juga lembar yang dibuka di ponsel landscape) menutup pencarian, kontrol, dan peta: bagian itu
  // dibuat inert supaya fokus tidak masuk ke sesuatu yang tidak terlihat (WCAG 2.4.11).
  useLayoutEffect(() => {
    const main = frame.current?.closest("main");
    const covered = narrow && (height === "penuh" || (height === "setengah" && short));
    for (const element of main?.querySelectorAll<HTMLElement>(".peta-cari, .peta-lapisan, .peta-kontrol, .peta-peta") ?? []) element.inert = covered;
  }, [frame, height, narrow, short, triggers.state, triggers.priority]);

  // Ukuran diukur ulang setelah berhenti berubah (mis. selesai animasi panel), lalu perpindahan yang menunggu dijalankan.
  useEffect(() => {
    const main = frame.current?.closest("main");
    if (!main) return;
    let timer: number | undefined;
    const update = () => {
      const { top, insets, covers, camera, keyRoom, keyHidden } = measure(main);
      main.style.setProperty("--peta-atas", `${top}px`);
      if (keyRoom === null) main.style.removeProperty("--peta-kunci-maks");
      else main.style.setProperty("--peta-kunci-maks", `${keyRoom}px`);
      main.toggleAttribute("data-kunci-tersembunyi", keyHidden);
      map?.setInsets(insets, covers, camera);
      flushMove();
    };
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(update, 120);
    };
    const observer = new ResizeObserver(schedule);
    for (const selector of [".peta-lembar", ".peta-cari", ".peta-kontrol", ".peta-lapisan", ".peta-kunci", ".peta-pilihan", ".peta-lokasi"]) {
      const element = main.querySelector(selector);
      if (element) observer.observe(element);
    }
    observer.observe(main);
    update();
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
    // Kunci prioritas dan kartu Lokasi saya muncul dan hilang, jadi pengamatnya dipasang ulang.
  }, [frame, map, triggers.state, triggers.priority, triggers.theme, triggers.themeState, triggers.chooserOpen, triggers.locate, flushMove]);
}
