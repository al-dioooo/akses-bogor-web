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
export const PHOTO_TAGS = ["pintu_masuk", "toilet_difabel", "guiding_block", "lift", "lainnya"] as const;
export type PhotoTag = (typeof PHOTO_TAGS)[number];

/** Kecamatan seperti yang disertakan pada tempat, laporan, dan kartu: slug dan nama saja. */
export type DistrictRef = { slug: string; name: string };

export type ReportKind = "baru" | "perubahan" | "kekurangan";
/** Alasan penolakan laporan; `tidak_ada_klarifikasi` hanya dipakai sistem (ADR-0036). */
export type RejectionReason = "di_luar_kota_bogor" | "duplikat" | "bukti_tidak_cukup" | "bukan_fasilitas_publik" | "konten_tidak_pantas" | "tidak_ada_klarifikasi";
/** Satu pertanyaan klarifikasi verifikator dan jawaban pelapor (ADR-0036). */
export type Clarification = { id: string; question: string; askedAt: string; dueAt: string; answer: string | null; answeredAt: string | null };

/** Asal data tempat atau foto: laporan warga, atau bukti Street View (ADR-0057). */
export type VerificationSource = "laporan" | "street_view";

/** `source` kosong di API lama, dianggap `laporan`. */
export type Photo = { id: string; url: string | null; alt: string; caption: string | null; tag: PhotoTag; source?: VerificationSource };

/** Ringkasan "X dari Y fasilitas" (ADR-0018). */
export type FacilitySummary = { available: number; relevant: number; unknown: number };
