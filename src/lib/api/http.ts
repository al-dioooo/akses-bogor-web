import { connection } from "next/server";
import type { Category, Facility, Status } from "./types";

// Pemanggilan API dasar untuk semua modul di folder ini: alamat, header pengunjung, galat, GET, dan POST. `get`, `list`,
// dan `filterQuery` hanya dipakai modul domain; index.ts tidak mengekspor ulang ketiganya.

/** Filter daftar lokasi dan titik peta. Ada di sini, bukan di places.ts, supaya map.ts tidak bergantung pada places.ts. */
export type PlaceFilters = {
  q?: string;
  category?: Category[];
  district?: string[];
  facility?: Facility[];
  status?: Status[];
  limit?: number;
  offset?: number;
};

/**
 * Galat dari API dalam bentuk `{ galat, pesan }`, atau galat jaringan dengan kode `api_tidak_terhubung`. `pesan` dari
 * API sudah berbahasa Indonesia untuk pengguna. `retryAfterSeconds` diisi dari header `retry-after` pada 429.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly galat: string,
    message: string,
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function apiUrl(path: string, query: Record<string, string | number | undefined> = {}) {
  const base = process.env.API_URL;
  if (!base) throw new ApiError(0, "api_belum_diatur", "API_URL belum diatur.");
  const url = new URL(path, base);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
  }
  return url;
}

/**
 * IP pengunjung dari header permintaan. Web berjalan di balik Cloudflare Tunnel, dan Cloudflare selalu menulis ulang
 * `cf-connecting-ip`, sama seperti yang dibaca API. `x-forwarded-for` tidak bisa dipercaya di sana: Cloudflare hanya
 * menambahkan IP asli di belakang nilai yang dikirim klien, dan `next start` tidak mengubahnya. Header itu hanya
 * dipakai bila `cf-connecting-ip` tidak ada, yaitu di lokal dan di tes.
 */
export function visitorIp(requestHeaders: Pick<Headers, "get">) {
  const cloudflare = requestHeaders.get("cf-connecting-ip")?.trim();
  if (cloudflare) return cloudflare;
  return requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined;
}

/**
 * Header untuk setiap panggilan API dari server web: halaman, route handler (foto, kirim laporan, cari tempat, cek
 * lokasi, kunci peta, foto verifikator), dan server action (akun, verifikasi). Dengan `WEB_SERVER_SECRET`, panggilan
 * ikut membawa IP pengunjung supaya rate limit API, termasuk batas kode masuk dan unggah foto, dihitung per pengunjung,
 * bukan per IP server web.
 */
export async function apiHeaders(): Promise<Record<string, string>> {
  if (!process.env.WEB_SERVER_SECRET) return { accept: "application/json" };
  // Diimpor saat dipanggil: komponen klien mengimpor konstanta dari `@/lib/api`, dan index.ts ikut memuat modul ini,
  // sedangkan next/headers hanya boleh ada di sisi server. Karena itu next/headers tetap diimpor dinamis dan modul ini
  // tidak memakai `server-only`.
  const { headers } = await import("next/headers");
  return visitorHeaders(await headers());
}

/** Header `apiHeaders` dari header permintaan yang sudah ada, untuk src/proxy.ts yang tidak bisa memakai next/headers. */
export function visitorHeaders(requestHeaders: Pick<Headers, "get">): Record<string, string> {
  const result: Record<string, string> = { accept: "application/json" };
  const secret = process.env.WEB_SERVER_SECRET;
  if (!secret) return result;
  const ip = visitorIp(requestHeaders);
  if (ip) {
    result["x-web-server-secret"] = secret;
    result["x-visitor-ip"] = ip;
  }
  return result;
}

/** Badan POST ke API: JSON, atau byte mentah dengan jenis isinya (foto). */
export type PostBody = { json: unknown } | { bytes: ArrayBuffer; contentType: string };

/** POST ke API dari server web. Galat menjadi `ApiError` dengan `{ galat, pesan }` dari API, atau `api_tidak_terhubung`. */
export async function apiPost<T>(path: string, body: PostBody, token?: string): Promise<T> {
  const headers = await apiHeaders();
  if (token) headers.authorization = `Bearer ${token}`;
  headers["content-type"] = "json" in body ? "application/json" : body.contentType;
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      method: "POST",
      headers,
      body: "json" in body ? JSON.stringify(body.json) : body.bytes,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "api_tidak_terhubung", "Server AksesBogor tidak bisa dihubungi. Coba lagi sebentar lagi.");
  }
  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as { galat?: string; pesan?: string } | null;
    const retryAfter = Number(response.headers.get("retry-after"));
    throw new ApiError(
      response.status,
      error?.galat ?? "galat_api",
      error?.pesan ?? "Terjadi kesalahan. Coba lagi.",
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
    );
  }
  return (await response.json()) as T;
}

/** GET ke API dari server web, saat request. Hanya untuk modul di folder ini; index.ts tidak mengekspor ulang. */
export async function get<T>(path: string, query?: Record<string, string | number | undefined>): Promise<T> {
  // Data lokasi selalu diambil saat request, tidak saat build, jadi build tidak butuh API.
  await connection();
  let response: Response;
  try {
    response = await fetch(apiUrl(path, query), { headers: await apiHeaders() });
  } catch {
    throw new ApiError(0, "api_tidak_terhubung", "API tidak bisa dihubungi.");
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { galat?: string; pesan?: string } | null;
    throw new ApiError(response.status, body?.galat ?? "galat_api", body?.pesan ?? response.statusText);
  }
  return (await response.json()) as T;
}

/** Nilai filter sebagai satu parameter dipisah koma, atau kosong. */
export const list = (values?: readonly string[]) => (values?.length ? values.join(",") : undefined);

/** Parameter filter yang sama untuk daftar lokasi dan titik peta. */
export const filterQuery = (filters: PlaceFilters) => ({
  q: filters.q,
  category: list(filters.category),
  district: list(filters.district),
  facility: list(filters.facility),
  status: list(filters.status),
});
