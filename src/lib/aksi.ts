import { redirect } from "next/navigation";
import { ApiError } from "./api";
import { withReturn } from "./kembali";
import { sessionToken } from "./sesi";

// Bantuan untuk server action yang memakai sesi: token atau ke Masuk, 401 ke "sesi berakhir", dan pesan galat untuk
// pengguna. Pesan dari API sudah berbahasa Indonesia, jadi diteruskan apa adanya; galat jaringan memakai teks dari
// messages/id.json yang diberikan pemanggil.

/**
 * Jalankan `run` dengan token sesi. Tanpa sesi: ke `/masuk` dengan `kembali`. API menjawab 401: ke
 * `/masuk/sesi-berakhir` dengan `kembali` yang sama. Galat lain diserahkan ke `fail`, yang boleh melempar ulang.
 */
export async function withAccount<T, F = T>(
  back: string | null,
  run: (token: string) => Promise<T>,
  fail: (error: unknown) => F | Promise<F>,
): Promise<T | F> {
  const token = await sessionToken();
  if (!token) redirect(withReturn("/masuk", back));
  try {
    return await run(token);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect(withReturn("/masuk/sesi-berakhir", back));
    return fail(error);
  }
}

/** Pesan dari API bila API menjawab; selain itu (API tidak terhubung, galat lain) `fallback`. */
export const apiMessageOr = (error: unknown, fallback: string) => (error instanceof ApiError && error.status > 0 ? error.message : fallback);

/** Hasil gagal untuk komponen klien: kode dan pesan dari API, atau `api_tidak_terhubung` dengan `fallback`. */
export function actionFailure(error: unknown, fallback: string): { ok: false; code: string; message: string } {
  if (error instanceof ApiError && error.status > 0) return { ok: false, code: error.galat, message: error.message };
  return { ok: false, code: "api_tidak_terhubung", message: fallback };
}
