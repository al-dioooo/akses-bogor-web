import { getDistrictBoundaries } from "@/lib/api";
import { mapJson } from "@/lib/proxy";

/**
 * Batas kecamatan untuk lapisan prioritas di Peta (ADR-0034), diteruskan dari API karena browser tidak memanggil API
 * langsung. Data OpenStreetMap yang jarang berubah, jadi boleh disimpan browser sehari.
 */
export async function GET() {
  return mapJson(getDistrictBoundaries, "public, max-age=86400", "no-store");
}
