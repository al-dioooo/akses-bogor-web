import { ApiError, get } from "./http";

// Pintu masuk `@/lib/api` dan `./api`. Ekspor ulang dari modul di folder ini ditulis per nama, tanpa `export *`, supaya
// pembantu internal http.ts (`get`, `list`, `filterQuery`) tidak ikut terbuka.
export { CATEGORIES, FACILITIES, STATUSES } from "./types";
export type { Answer, Category, Facility, FacilitySummary, Photo, PhotoTag, Reason, Status, VerificationSource } from "./types";
export { ApiError, apiHeaders, apiPost, apiUrl, visitorHeaders, visitorIp } from "./http";
export type { PlaceFilters, PostBody } from "./http";
export { byAdmin, getPlace, getPlaces, getStats, placeExists } from "./places";
export type { PlaceDetail, PlaceList, PlaceListItem, Stats } from "./places";
export { getCandidates, getMapPlaces, getMapToken } from "./map";
export type { CandidateFeature, CandidateMap, CandidateSource, MapFeature, MapToken, PlaceMap } from "./map";
export { getProviderHints } from "./hints";
export type { HintsAnswer, ProviderHint, ProviderHints } from "./hints";

export type District = { slug: string; name: string; city: string; places: number };

export type PriorityLevel = "rendah" | "sedang" | "tinggi" | "sangat_tinggi";

/** Prioritas kecamatan dari data penyandang disabilitas terdaftar; sama dengan GET /districts/priority. */
export type DistrictPriority = {
  year: number;
  /** Jumlah terdaftar per tahun untuk seluruh kota; belum ditampilkan. */
  yearTotals?: { year: number; registered: number }[];
  /** Cara menghitung skor, dalam bahasa Indonesia. */
  formula?: string;
  /** Asal hitungan fasilitas tanpa data (OpenStreetMap) dan atribusinya. */
  facilitiesSource?: { retrievedAt: string | null; attribution: string };
  districts: { slug: string; name: string; registered: number; verifiedPlaces: number; facilitiesWithoutData: number; score: number; rank: number; level: PriorityLevel }[];
  caveat: string;
  source: { title: string; url: string; publisher: string; retrievedAt: string; terms: string };
};

export const DISABILITY_CATEGORIES = ["fisik", "netra", "mental", "lainnya"] as const;
export type DisabilityCategory = (typeof DISABILITY_CATEGORIES)[number];

/** Penyandang disabilitas terdaftar per kecamatan, jenis, dan tahun; sama dengan GET /districts/disability (ADR-0053). */
export type DisabilityCounts = {
  years: number[];
  categories: DisabilityCategory[];
  districts: { slug: string; name: string; counts: { year: number; category: DisabilityCategory; count: number }[] }[];
  caveat: string;
  source: DistrictPriority["source"];
};

export type EntranceSource = "aksesbogor" | "openstreetmap" | "google_maps";

/**
 * Kecamatan paling aksesibel menurut keterangan pintu masuk; sama dengan GET /districts/accessibility (ADR-0053). Hanya
 * `aksesbogor` yang diperiksa tim; sumber lain selalu ditampilkan sebagai belum diperiksa tim.
 */
export type DistrictAccessibility = {
  minimumPlaces: number;
  formula: string;
  caveat: string;
  districts: {
    slug: string;
    name: string;
    places: number;
    withData: number;
    accessible: number;
    limited: number;
    notAccessible: number;
    /** null: data belum cukup. */
    score: number | null;
    rank: number | null;
    bySource: Record<EntranceSource, { withData: number; accessible: number }>;
  }[];
  sources: {
    aksesbogor: { checkedByTeam: true };
    openstreetmap: { checkedByTeam: false; attribution: string; url: string; retrievedAt: string | null };
    /** null selama petunjuk penyedia mati: Google Maps tidak dihitung. */
    google_maps: { checkedByTeam: false; attribution: string; retrievedAt: string | null } | null;
  };
};

/** Batas kecamatan dari OpenStreetMap (ADR-0034), disederhanakan untuk peta; data ODbL. */
export type DistrictBoundaries = {
  type: "FeatureCollection";
  features: { type: "Feature"; properties: { slug: string; name: string }; geometry: { type: "Polygon" | "MultiPolygon"; coordinates: unknown } }[];
  attribution: string;
  /** Batas Kota Bogor dari gabungan keenam batas (ADR-0053); tidak ada di API versi lama. */
  outline?: CityOutline | null;
};

/** Garis luar Kota Bogor: satu cincin luar per bagian, tanpa lubang. */
export type CityOutline = { type: "MultiPolygon"; coordinates: [number, number][][][] };

export const getDistricts = () => get<District[]>("/districts");

/**
 * Prioritas kecamatan dari data penyandang disabilitas terdaftar (ADR-0043), atau `null` selama API belum membukanya
 * (503 `data_disabilitas_belum_aktif`), API belum punya route ini, atau API tidak terhubung. Peta tetap tampil tanpanya.
 */
export async function getDistrictPriority(): Promise<DistrictPriority | null> {
  try {
    return await get<DistrictPriority>("/districts/priority");
  } catch (error) {
    if (error instanceof ApiError) return null;
    throw error;
  }
}

/** Jumlah terdaftar untuk lapisan Persebaran disabilitas; 503 selama API belum membuka data disabilitas. */
export const getDisabilityCounts = () => get<DisabilityCounts>("/districts/disability");

/** Kecamatan paling aksesibel untuk lapisan tematiknya; berisi angka dari petunjuk pihak ketiga, jadi tidak di-cache. */
export const getDistrictAccessibility = () => get<DistrictAccessibility>("/districts/accessibility");

/** Batas keenam kecamatan untuk lapisan peta. Publik dan jarang berubah. */
export const getDistrictBoundaries = () => get<DistrictBoundaries>("/districts/boundaries");
