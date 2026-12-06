import { PHOTO_TAGS, type PhotoTag } from "@/lib/api";

/**
 * Isi `<select>` tag foto: opsi kosong bila `empty` diberikan, lalu satu opsi per tag. Dipakai Laporkan, jawaban
 * klarifikasi, dan moderasi foto; teksnya dari namespace masing-masing.
 */
export function PhotoTagOptions({ label, empty }: { label: (tag: PhotoTag) => string; empty?: string }) {
  return (
    <>
      {empty !== undefined && <option value="">{empty}</option>}
      {PHOTO_TAGS.map((tag) => (
        <option key={tag} value={tag}>
          {label(tag)}
        </option>
      ))}
    </>
  );
}
