import { ApiError, apiUrl, filterQuery, get, list, visitorHeaders, type PlaceFilters } from "./http";
import type { Answer, Category, Facility, FacilitySummary, Photo, Reason, Status, VerificationSource } from "./types";

// Pintu masuk `@/lib/api` dan `./api`. Ekspor ulang dari modul di folder ini ditulis per nama, tanpa `export *`, supaya
// pembantu internal http.ts (`get`, `list`, `filterQuery`) tidak ikut terbuka.
export { CATEGORIES, FACILITIES, STATUSES } from "./types";
export type { Answer, Category, Facility, FacilitySummary, Photo, PhotoTag, Reason, Status, VerificationSource } from "./types";
export { ApiError, apiHeaders, apiPost, apiUrl, visitorHeaders, visitorIp } from "./http";
export type { PlaceFilters, PostBody } from "./http";

export type District = { slug: string; name: string; city: string; places: number };

export type PlaceListItem = {
  id: string;
  name: string;
  category: Category;
  district: { slug: string; name: string };
  status: Status;
  summary: FacilitySummary;
  location: { lat: number; lng: number };
  /** Waktu verifikasi terakhir, atau waktu admin menerbitkan bila `verifiedBy` bernilai `admin`. */
  lastVerifiedAt: string;
  /**
   * `admin`: dibuat, diubah, atau diterbitkan langsung oleh admin tanpa pemeriksaan orang kedua; ditulis "Diterbitkan
   * langsung oleh admin", tidak pernah "Diverifikasi" (ADR-0051). Kosong di API lama, dianggap `tim`.
   */
  verifiedBy?: "tim" | "admin";
  /**
   * `street_view`: diverifikasi tim dari tangkapan Street View. Tampilan publik memakai label tim biasa (ADR-0058); asal
   * ini hanya dipakai Kelola tempat. Kosong di API lama.
   */
  verificationSource?: VerificationSource;
  /** Bulan gambar Street View, `YYYY-MM`; `lastVerifiedAt` tempat Street View adalah awal bulan itu. */
  streetViewImageDate?: string | null;
  coverPhoto: Photo | null;
};

/** Data terakhir diterbitkan admin, bukan diverifikasi orang kedua (ADR-0051). */
export const byAdmin = (place: { verifiedBy?: "tim" | "admin" }) => place.verifiedBy === "admin";


export type PlaceDetail = Omit<PlaceListItem, "coverPhoto"> & {
  landmark: string | null;
  description: string | null;
  facilities: { facility: Facility; answer: Answer; reason: Reason | null; note: string | null }[];
  /** Fasilitas yang menentukan status; kosong bila Aksesibel. */
  because: { facility: Facility; answer: Answer; reason: Reason | null }[];
  photos: Photo[];
  needsRecheck: boolean;
  /** Versi data lokasi; draf Laporkan menyimpannya untuk terbit langsung oleh admin (ADR-0051). API lama tidak mengirimnya. */
  version?: string;
};

export type PlaceList = { total: number; limit: number; offset: number; items: PlaceListItem[] };

export type Stats = {
  places: number;
  byCategory: Record<Category, number>;
  stepFreeEntrance: number;
  contributors: number;
};

/** Satu titik di peta: GeoJSON Feature dari `GET /places/map`, koordinat `[lng, lat]`. */
export type MapFeature = {
  type: "Feature";
  id: string;
  geometry: { type: "Point"; coordinates: [number, number] };
  properties: { name: string; category: Category; status: Status };
};

export type PlaceMap = { type: "FeatureCollection"; features: MapFeature[] };

/**
 * Kandidat "Belum ada data" dari OpenStreetMap (ADR-0049): tempat yang belum punya lokasi AksesBogor. Bukan lokasi
 * terverifikasi dan tidak punya status; `wheelchair` adalah nilai mentah tag OSM. Id-nya tipe dan id OSM, mis. `node/1`.
 */
export type CandidateFeature = {
  type: "Feature";
  id: string;
  geometry: { type: "Point"; coordinates: [number, number] };
  properties: { osmType: "node" | "way" | "relation"; osmId: number; name: string | null; category: Category; district: { slug: string; name: string }; wheelchair: string | null };
};
export type CandidateSource = { title: string; license: string; attribution: string; url: string; retrievedAt: string | null };
export type CandidateMap = { type: "FeatureCollection"; features: CandidateFeature[]; source: CandidateSource };

/**
 * Petunjuk aksesibilitas langsung dari penyedia peta (ADR-0052): bukan data AksesBogor, belum diperiksa tim, tidak
 * disimpan, dan tidak pernah mengubah status. Satu baris per penyedia yang menyala; kosong bila petunjuk dimatikan.
 */
export type ProviderHint =
  | { provider: "mapbox"; result: "found"; placeName: string; distanceMeters: number; wheelchairAccessible: boolean }
  | {
      provider: "google";
      result: "found";
      placeName: string;
      distanceMeters: number;
      url: string | null;
      accessibility: { entrance: boolean | null; restroom: boolean | null; parking: boolean | null; seating: boolean | null };
    }
  | {
      /** Salinan Google Maps yang tersimpan di baris kandidat OSM, dengan tanggal pengambilannya (YYYY-MM-DD, WIB). */
      provider: "google";
      result: "stored";
      placeName: string | null;
      distanceMeters: number | null;
      url: string | null;
      retrievedAt: string;
      accessibility: { entrance: boolean | null; restroom: boolean | null; parking: boolean | null; seating: boolean | null };
    }
  | { provider: "openstreetmap"; result: "stored"; wheelchair: "yes" | "limited" | "no" | "designated" }
  | { provider: "mapbox" | "google"; result: "none" | "unavailable" };
export type ProviderHints = { hints: ProviderHint[] };
/** Jawaban petunjuk untuk web: `off` bila API mematikan petunjuk atau belum punya route-nya. */
export type HintsAnswer = ProviderHints & { off: boolean };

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

/** Token Mapbox sementara dari API (ADR-0016). */
export type MapToken = { token: string; expiresAt: string };

/**
 * Apakah lokasi tayang, dicek src/proxy.ts sebelum halaman Detail dirender (issue #150). `tidak_ada` untuk 404 dan id
 * yang tidak valid (400), seperti `getPlace`; `galat` untuk jawaban lain dan API yang tidak bisa dihubungi. Memakai HEAD
 * supaya isi lokasi tidak dikirim dua kali; halaman tetap mengambil isinya sendiri.
 */
export async function placeExists(id: string, requestHeaders: Pick<Headers, "get">): Promise<"ada" | "tidak_ada" | "galat"> {
  let response: Response;
  try {
    response = await fetch(apiUrl(`/places/${encodeURIComponent(id)}`), {
      method: "HEAD",
      headers: visitorHeaders(requestHeaders),
      cache: "no-store",
    });
  } catch {
    return "galat";
  }
  if (response.ok) return "ada";
  return response.status === 404 || response.status === 400 ? "tidak_ada" : "galat";
}

export const getStats = () => get<Stats>("/places/stats");

export const getDistricts = () => get<District[]>("/districts");

export const getPlaces = (filters: PlaceFilters = {}) =>
  get<PlaceList>("/places", { ...filterQuery(filters), limit: filters.limit, offset: filters.offset });

/** Semua titik yang cocok dengan filter, paling banyak 2000 (FR-05). */
export const getMapPlaces = (filters: Omit<PlaceFilters, "limit" | "offset"> = {}) =>
  get<PlaceMap>("/places/map", filterQuery(filters));

/**
 * Kandidat yang cocok dengan filter nama, kategori, dan kecamatan, atau `null` bila API belum punya route ini atau
 * tidak terhubung. Peta tetap tampil tanpa lapisannya.
 */
export async function getCandidates(filters: Pick<PlaceFilters, "q" | "category" | "district"> = {}): Promise<CandidateMap | null> {
  try {
    return await get<CandidateMap>("/places/candidates", { q: filters.q, category: list(filters.category), district: list(filters.district) });
  } catch (error) {
    if (error instanceof ApiError) return null;
    throw error;
  }
}

/**
 * Petunjuk penyedia untuk lokasi AksesBogor atau kandidat OSM, tidak pernah di-cache. API yang belum punya route ini,
 * atau tempat yang tidak ditemukan, dijawab seperti petunjuk yang dimatikan (`hints: []`).
 */
export async function getProviderHints(target: { lokasi: string } | { osm: { type: string; id: number } }): Promise<HintsAnswer> {
  const path = "lokasi" in target ? `/places/${encodeURIComponent(target.lokasi)}/hints` : `/places/candidates/${target.osm.type}/${target.osm.id}/hints`;
  try {
    // API menjawab `hints: []` hanya selama petunjuk dimatikan.
    const { hints } = await get<ProviderHints>(path);
    return { hints, off: hints.length === 0 };
  } catch (error) {
    // Tempat atau kandidat yang tidak dikenal (mis. kandidat usang) hanya berarti tidak ada petunjuk untuk tempat itu;
    // route yang tidak ada berarti API ini belum punya petunjuk.
    if (error instanceof ApiError && error.status === 404) return { hints: [], off: !/^(lokasi|kandidat)_tidak_ditemukan$/.test(error.galat) };
    throw error;
  }
}

/** Token peta untuk browser. API menjawab 503 `peta_belum_diatur` bila Mapbox belum diatur di server. */
export const getMapToken = () => get<MapToken>("/map/token");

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

/** `null` bila lokasi tidak ada atau id-nya tidak valid. */
export async function getPlace(id: string): Promise<PlaceDetail | null> {
  try {
    return await get<PlaceDetail>(`/places/${encodeURIComponent(id)}`);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return null;
    throw error;
  }
}
