import type { CityOutline, DistrictBoundaries } from "@/lib/api";
import type { MapCandidate, MapPlace } from "../places";
import type { Insets, Rect } from "./area";

export type Thematic = {
  name: string;
  boundaries: DistrictBoundaries;
  colors: Record<string, string | null>;
  /** Kecamatan yang diarsir, mis. "Data belum cukup" di lapisan Kecamatan paling aksesibel. */
  hatched?: string[];
};

export type MapHandle = {
  /** Tombol marker per id lokasi; isinya digambar komponen React lewat portal. Isinya berganti lewat setPlaces. */
  markers: Map<string, HTMLButtonElement>;
  zoomIn(): void;
  zoomOut(): void;
  reset(): void;
  show(id: string): void;
  /** Menggeser peta ke lokasi tanpa mengubah zoom, hanya bila lokasinya tidak terlihat atau di balik panel. */
  reveal(id: string): void;
  /**
   * Menandai posisi pengguna dengan titik (bukan tombol) dan menggeser peta ke sana. Posisi hanya dipakai di browser.
   * Mengembalikan false tanpa menggeser bila posisinya di luar wilayah yang bisa ditampilkan peta.
   */
  showUser(point: { lng: number; lat: number }): boolean;
  /** Mengganti lokasi di peta (mis. setelah filter berubah) tanpa membuat peta baru. */
  setPlaces(places: MapPlace[]): void;
  /**
   * Bagian peta yang tertutup panel (perpindahan peta menghindarinya) dan persegi elemen lain yang mengambang di atasnya.
   * Lokasi di balik keduanya tidak dihitung "di tampilan", dan markernya keluar dari urutan Tab. `camera` (bawaan:
   * `insets`) adalah bagian yang dihindari saat peta dipindah, mis. seluruh pita pencarian dan kontrol di atas.
   */
  setInsets(insets: Insets, covers?: Rect[], camera?: Insets): void;
  setSelected(id: string | null): void;
  setNight(night: boolean): void;
  /**
   * Kandidat "Belum ada data" (ADR-0049) sebagai satu lapisan GL di bawah marker, dengan atribusi OSM untuk kontrol
   * atribusi, atau null untuk menyembunyikannya. Kandidat tidak bisa difokus di peta; daftar di panel adalah gantinya.
   * Kandidat dipilih lewat `onSelect` dengan id-nya, dan `show`, `reveal`, serta `setSelected` menerima id itu juga.
   */
  setCandidates(candidates: { items: MapCandidate[]; attribution: string } | null): void;
  /**
   * Batas Kota Bogor (ADR-0053): garis putus-putus di atas garis halo, dan area di luar kota sedikit dipudarkan, di bawah
   * label peta dasar, kandidat, dan marker. null menyembunyikannya. Selama garisnya tampil, kontainer peta mendapat
   * `data-batas-kota` berisi tema gaya yang menggambarnya ("terang" atau "gelap").
   */
  setBorder(outline: CityOutline | null): void;
  /**
   * Lapisan tematik (ADR-0053): isi setiap kecamatan dengan warnanya (nama variabel CSS, dibaca ulang setiap kali tema
   * berganti; null tanpa isi) dan garis kecamatan tipis, di bawah batas kota. null menyembunyikannya. Selama tampil,
   * kontainer peta mendapat `data-tematik` berisi `name`.
   */
  setThematic(value: Thematic | null): void;
  destroy(): void;
};

/**
 * Apakah gaya peta sudah bisa menerima lapisan. Bila belum, `draw` dipanggil lagi setelah peta diam, sekali per fungsi
 * gambar.
 */
export type StyleReady = (draw: () => void) => boolean;

/** Nilai variabel CSS warna dari tema yang sedang aktif, mis. `--color-text-primary`, dalam bentuk yang dibaca Mapbox. */
export type CssColor = (name: string) => string;
