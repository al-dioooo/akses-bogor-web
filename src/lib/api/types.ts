// Tipe mengikuti docs/openapi.json di akses-bogor-api. Nilai enum adalah nilai produk; teks untuk
// pengguna disusun dari messages/id.json.
export const CATEGORIES = ["kampus", "masjid", "halte", "rumah_sakit"] as const;
export const STATUSES = ["aksesibel", "sebagian", "tidak_aksesibel", "belum_diketahui"] as const;
export const FACILITIES = ["ramp", "toilet_difabel", "guiding_block", "lift"] as const;

export type Category = (typeof CATEGORIES)[number];
export type Status = (typeof STATUSES)[number];
export type Facility = (typeof FACILITIES)[number];
export type Answer = "tersedia" | "tidak_tersedia" | "tidak_perlu" | "belum_tahu";
export type Reason = "tidak_ada" | "rusak" | "terhalang" | "terbatas" | "tidak_sesuai";
export type PhotoTag = "pintu_masuk" | "toilet_difabel" | "guiding_block" | "lift" | "lainnya";

/** Kecamatan seperti yang disertakan pada tempat, laporan, dan kartu: slug dan nama saja. */
export type DistrictRef = { slug: string; name: string };

/** Asal data tempat atau foto: laporan warga, atau bukti Street View (ADR-0057). */
export type VerificationSource = "laporan" | "street_view";

/** `source` kosong di API lama, dianggap `laporan`. */
export type Photo = { id: string; url: string | null; alt: string; caption: string | null; tag: PhotoTag; source?: VerificationSource };

/** Ringkasan "X dari Y fasilitas" (ADR-0018). */
export type FacilitySummary = { available: number; relevant: number; unknown: number };
