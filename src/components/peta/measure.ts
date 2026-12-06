import { NO_INSETS, type Insets, type Rect } from "./map/area";

/** Elemen yang mengambang di atas peta. Marker di bawahnya tidak terlihat, jadi tidak boleh bisa difokus (WCAG 2.4.11). */
const OVERLAYS = ".peta-cari, .peta-lapisan, .peta-kontrol, .peta-kunci, .peta-pilihan, .peta-lokasi";
/** Tinggi satu baris kunci prioritas yang ringkas (tombol 44 px dan bingkainya). */
const KEY_LINE = 56;

/**
 * Bagian atas main yang terpakai pencarian dan kontrol (batas tinggi panel setengah), bagian peta yang tertutup panel
 * daftar, persegi setiap elemen yang mengambang di atas peta, dan tinggi terbesar kunci prioritas supaya tidak masuk ke
 * balik panel atau Bottom nav. Panel samping (mulai 768 px) menutup sisi kiri, lembar bawah menutup bagian bawah dan
 * pencarian bagian atas. Bottom nav di layar lebar menutup bagian bawah, selebar padding bawah main.
 */
export function measure(main: HTMLElement): { top: number; insets: Insets; covers: Rect[]; camera: Insets; keyRoom: number | null; keyHidden: boolean } {
  const box = main.getBoundingClientRect();
  const rectOf = (element: Element): Rect => {
    const rect = element.getBoundingClientRect();
    return { left: rect.left - box.left, top: rect.top - box.top, right: rect.right - box.left, bottom: rect.bottom - box.top };
  };
  const below = (selector: string) => {
    const element = main.querySelector(selector);
    return element ? rectOf(element).bottom : 0;
  };
  // Kunci prioritas tidak ikut dihitung: tingginya sendiri dibatasi oleh panel (keyRoom).
  const top = Math.ceil(Math.max(below(".peta-cari"), below(".peta-kontrol"), below(".peta-lapisan")));
  const panel = main.querySelector(".peta-lembar")?.getBoundingClientRect();
  const paddingBottom = Number.parseFloat(getComputedStyle(main).paddingBottom) || 0;
  const side = !!panel && panel.width < box.width * 0.75;
  const key = main.querySelector(".peta-kunci")?.getBoundingClientRect();
  // Kunci berhenti 8 px di atas lembar bawah, atau di atas padding bawah main (Bottom nav) di layar lebar. Bila satu
  // baris kunci pun tidak muat (lembar setengah di ponsel pendek), kunci disembunyikan, supaya tidak ada tombol atau
  // tautan yang terpotong tetapi masih bisa difokus.
  // Atribusi peta di atas lembar bawah juga tidak boleh tertutup kunci, supaya tautannya tetap bisa diketuk.
  const attribution = main.querySelector(".mapboxgl-ctrl-attrib")?.getBoundingClientRect();
  const floor = Math.min(side || !panel ? box.bottom - paddingBottom : panel.top, attribution && !side && attribution.top > (key?.top ?? 0) ? attribution.top : Infinity);
  const keyRoom = key ? Math.max(0, Math.floor(floor - key.top - 8)) : null;
  const keyHidden = keyRoom !== null && keyRoom < KEY_LINE;
  const covers = [...main.querySelectorAll(OVERLAYS)]
    .filter((element) => !(keyHidden && element.matches(".peta-kunci")))
    .map(rectOf)
    .filter((rect) => rect.right > rect.left && rect.bottom > rect.top);
  if (!panel) return { top, insets: NO_INSETS, covers, camera: NO_INSETS, keyRoom, keyHidden };
  const insets = side
    ? { top: 0, right: 0, bottom: paddingBottom, left: panel.right - box.left }
    : // Atribusi Mapbox duduk di atas lembar, jadi ikut dihitung sebagai bagian yang tertutup. Kunci prioritas
      // mengambang selebar layar di ponsel, di bawah tombol lapisannya.
      { top: Math.max(below(".peta-cari"), keyHidden ? 0 : below(".peta-kunci")), right: 0, bottom: box.bottom - panel.top + 44, left: 0 };
  // Perpindahan peta di ponsel menghindari seluruh pita atas, juga celah di antara tombol lapisan dan kontrol.
  return { top, insets, covers, camera: side ? insets : { ...insets, top: Math.max(insets.top, top) }, keyRoom, keyHidden };
}
