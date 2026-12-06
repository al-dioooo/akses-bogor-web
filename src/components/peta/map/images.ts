import type { Category } from "@/lib/api";
import { CATEGORY_ICON } from "@/ui/place-icons";

// Ikon kategori di dalam lingkaran kandidat: 14 px, digambar dua kali lebih rapat untuk layar tajam.
const CANDIDATE_ICON_PX = 14;
export const CANDIDATE_ICON_RATIO = 2;

/** Arsiran diagonal untuk kecamatan tanpa kelas warna, digambar dua kali lebih rapat untuk layar tajam. */
export function hatchPattern(color: string): ImageData {
  const size = 16;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  context.strokeStyle = color;
  context.lineWidth = 2.5;
  context.beginPath();
  // Tiga garis supaya polanya menyambung di tepi ubin.
  for (const offset of [-size, 0, size]) {
    context.moveTo(offset, size);
    context.lineTo(offset + size, 0);
  }
  context.stroke();
  return context.getImageData(0, 0, size, size);
}

/** Ikon kategori (path Tabler 24 × 24, garis 1.75 seperti komponen Icon) sebagai gambar untuk lapisan simbol GL. */
export function categoryIcon(category: Category, color: string): ImageData {
  const size = CANDIDATE_ICON_PX * CANDIDATE_ICON_RATIO;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  context.scale(size / 24, size / 24);
  context.strokeStyle = color;
  context.lineWidth = 1.75;
  context.lineCap = "round";
  context.lineJoin = "round";
  for (const d of CATEGORY_ICON[category]) context.stroke(new Path2D(d));
  return context.getImageData(0, 0, size, size);
}
