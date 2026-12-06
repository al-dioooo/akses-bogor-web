import { getDistrictAccessibility } from "@/lib/api";
import { mapJson } from "@/lib/proxy";

/**
 * Kecamatan paling aksesibel untuk lapisan tematik Peta (ADR-0053), diteruskan dari API karena browser tidak memanggil
 * API langsung. Dimuat saat lapisannya dipilih.
 */
export async function GET() {
  // Angkanya memuat salinan Google Maps, jadi tidak disimpan browser atau Cloudflare, sama seperti petunjuk (ADR-0052).
  return mapJson(getDistrictAccessibility, "private, no-store");
}
