import { ApiError, get } from "./http";

// Petunjuk aksesibilitas dari penyedia peta untuk lokasi AksesBogor dan kandidat OSM (ADR-0052). Tipe mengikuti
// docs/openapi.json di akses-bogor-api.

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
