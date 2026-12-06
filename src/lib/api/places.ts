import { ApiError, apiUrl, filterQuery, get, visitorHeaders, type PlaceFilters } from "./http";
import type { Answer, Category, Facility, FacilitySummary, Photo, Reason, Status, VerificationSource } from "./types";

// Lokasi AksesBogor: daftar, detail, statistik, dan cek tayang untuk src/proxy.ts. Tipe mengikuti docs/openapi.json di
// akses-bogor-api.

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

export const getPlaces = (filters: PlaceFilters = {}) =>
  get<PlaceList>("/places", { ...filterQuery(filters), limit: filters.limit, offset: filters.offset });

/** `null` bila lokasi tidak ada atau id-nya tidak valid. */
export async function getPlace(id: string): Promise<PlaceDetail | null> {
  try {
    return await get<PlaceDetail>(`/places/${encodeURIComponent(id)}`);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return null;
    throw error;
  }
}
