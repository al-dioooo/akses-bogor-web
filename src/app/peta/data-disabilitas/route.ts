import { getDisabilityCounts } from "@/lib/api";
import { mapJson } from "@/lib/proxy";

/**
 * Jumlah penyandang disabilitas terdaftar per kecamatan, jenis, dan tahun untuk lapisan Persebaran disabilitas di Peta
 * (ADR-0053), diteruskan dari API karena browser tidak memanggil API langsung. Dimuat saat lapisannya dipilih.
 */
export async function GET() {
  // Tidak disimpan, supaya lapisan langsung hilang begitu API menutup data disabilitas lagi (ADR-0043).
  return mapJson(getDisabilityCounts, "no-store");
}
