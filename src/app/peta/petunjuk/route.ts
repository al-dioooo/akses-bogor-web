import { getProviderHints } from "@/lib/api";
import { mapFailure } from "@/lib/proxy";
import { isUuid } from "@/lib/uuid";

// Isi penyedia tidak boleh disimpan browser atau Cloudflare (ADR-0052).
const NO_STORE = "private, no-store";
const OSM = /^(node|way|relation)\/([1-9][0-9]{0,15})$/;

/**
 * Petunjuk aksesibilitas dari Mapbox dan Google untuk Detail lokasi dan kartu Peta (ADR-0052), diteruskan dari API
 * bersama IP pengunjung supaya batas per pengunjung di API berlaku. `?lokasi=<id>` untuk lokasi AksesBogor dan
 * `?osm=<tipe>/<id>` untuk kandidat OSM. Jawabannya `{ hints, off }`; `off` berarti petunjuk dimatikan di API.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const lokasi = params.get("lokasi");
  const osm = params.get("osm")?.match(OSM);
  if (lokasi ? !isUuid(lokasi) : !osm) {
    return Response.json({ galat: "permintaan_tidak_valid" }, { status: 400, headers: { "cache-control": NO_STORE } });
  }
  try {
    const hints = await getProviderHints(lokasi ? { lokasi } : { osm: { type: osm![1]!, id: Number(osm![2]) } });
    return Response.json(hints, { headers: { "cache-control": NO_STORE } });
  } catch (error) {
    return mapFailure(error, NO_STORE, [429]);
  }
}
