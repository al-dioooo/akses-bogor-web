import type { NextRequest } from "next/server";
import { apiFailure, failure, fromOtherSite, invalidInput, otherSite, readJson, reply } from "./proxy";
import { sessionToken } from "./sesi";

type Common<T> = {
  /** Batas ukuran badan JSON; badan yang lebih besar dianggap tidak valid. */
  maxBytes: number;
  /** Isian dari badan permintaan, atau null bila bentuknya salah (400 `input_tidak_valid`). */
  parse: (body: unknown) => T | null;
};

/** Route yang butuh sesi: tanpa sesi dijawab 401 `belum_masuk` dengan pesan ini, sebelum badan dibaca. */
type WithSession<T> = Common<T> & { session: string; send: (token: string, input: T) => Promise<unknown> };
/** Route terbuka: token sesi tetap diteruskan bila ada. */
type Open<T> = Common<T> & { session?: undefined; send: (token: string | null, input: T) => Promise<unknown> };

/**
 * Route handler POST yang meneruskan isian browser ke API (ADR-0029), untuk rute, hambatan, dan Agen AI. Urutannya
 * tetap: tolak situs lain (403), periksa sesi bila wajib (401), baca dan periksa badan (400), lalu jawaban API 200 atau
 * galat API dengan status aslinya.
 */
export function proxyPost<T>(options: WithSession<T> | Open<T>) {
  return async (request: NextRequest) => {
    if (fromOtherSite(request)) return otherSite();
    const token = options.session === undefined ? null : await sessionToken();
    if (options.session !== undefined && !token) return failure(401, "belum_masuk", options.session);
    const input = options.parse(await readJson(request, options.maxBytes));
    if (input === null) return invalidInput();
    try {
      const body = options.session === undefined ? await options.send(await sessionToken(), input) : await options.send(token!, input);
      return reply(200, body);
    } catch (error) {
      return apiFailure(error);
    }
  };
}
