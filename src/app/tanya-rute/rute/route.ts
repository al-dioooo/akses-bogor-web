import { routeRequestFrom } from "@/lib/agen-rute-isian";
import { proxyPost } from "@/lib/proxy-post";
import { accessibleRoute } from "@/lib/rute-aksesibel-api";
import { visitorWalkingRoute } from "@/lib/tanya-rute";

/**
 * Rute jalan kaki dari titik awal pengunjung ke lokasi AksesBogor atau kandidat OpenStreetMap (ADR-0049) untuk kartu
 * rute asisten (ADR-0050), dengan atau tanpa sesi. Titik awal hanya diteruskan ke API, yang membulatkannya untuk
 * Mapbox Directions atau, dengan `profil`, untuk Valhalla di server AksesBogor (ADR-0055); tidak disimpan.
 */
export const POST = proxyPost({
  maxBytes: 1024,
  parse: routeRequestFrom,
  // Dengan profil: rute OpenStreetMap (ADR-0055). Tanpa profil: rute jalan kaki Mapbox seperti sebelumnya.
  send: (token, { from, target, profil }) =>
    profil ? accessibleRoute(token, { from, ...target, profil }) : visitorWalkingRoute(token, { from, ...target }),
});
