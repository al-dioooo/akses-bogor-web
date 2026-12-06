import { getMapToken } from "@/lib/api";
import { mapJson } from "@/lib/proxy";

/**
 * Token Mapbox sementara untuk peta di browser (ADR-0016), diteruskan dari API karena browser tidak memanggil API
 * langsung. Dipanggil saat peta dibuka dan sebelum token kedaluwarsa.
 */
export async function GET() {
  return mapJson(getMapToken, "no-store");
}
