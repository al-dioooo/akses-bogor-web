import type { CssColor } from "./types";

/** Warna token desain dari tema yang sedang aktif, dibaca setiap kali lapisan digambar (juga setelah tema berganti). */
export const cssColor: CssColor = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
