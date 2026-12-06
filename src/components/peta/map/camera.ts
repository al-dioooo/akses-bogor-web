import { cameraPadding, visibleRect, type Insets, type Rect } from "./area";

/**
 * Padding untuk menampilkan seluruh Kota Bogor: menghindari `camera` (mis. seluruh pita pencarian dan kontrol di atas)
 * bila masih muat, bila tidak hanya bagian yang tertutup panel (`insets`).
 */
export function padding(width: number, height: number, camera: Insets, insets: Insets): Insets {
  return cameraPadding(width, height, [camera, insets]);
}

/**
 * Padding untuk memusatkan satu titik: tepat bagian yang terlihat, tanpa jarak tambahan. Di ponsel pendek bagian itu bisa
 * lebih sempit dari padding biasa, dan tanpa ini titiknya dipusatkan di seluruh kanvas, di balik panel. Bila panel
 * menutup seluruh peta, padding biasa.
 */
export function focusPadding(width: number, height: number, camera: Insets, insets: Insets): Insets {
  const rect = visibleRect(width, height, insets);
  return rect ? { top: rect.top, right: width - rect.right, bottom: height - rect.bottom, left: rect.left } : padding(width, height, camera, insets);
}

/**
 * Titik perlu digeser bila tidak ada di bagian yang terlihat (`rect`, null bila panel menutup seluruh peta) atau terlalu
 * dekat ke tepinya: kurang dari 56 px, atau seperempat bagian itu bila lebih sempit.
 */
export function needsReveal({ x, y }: { x: number; y: number }, rect: Rect | null): boolean {
  const margin = rect ? Math.min(56, (rect.bottom - rect.top) / 4, (rect.right - rect.left) / 4) : 0;
  return !(rect && x >= rect.left + margin && x <= rect.right - margin && y >= rect.top + margin && y <= rect.bottom - margin);
}
