import { walkingRoute } from "@/lib/agen-rute";
import { routeRequestFrom } from "@/lib/agen-rute-isian";
import { proxyPost } from "@/lib/proxy-post";
import { accessibleRoute } from "@/lib/rute-aksesibel-api";

/**
 * Rute jalan kaki dari titik awal pengguna ke lokasi AksesBogor atau fasilitas OpenStreetMap (ADR-0042). Titik awal
 * hanya diteruskan ke API, yang membulatkannya untuk Mapbox Directions atau, dengan `profil`, untuk Valhalla di server
 * AksesBogor (ADR-0055); tidak disimpan dan tidak pernah dikirim ke agen.
 */
export const POST = proxyPost({
  maxBytes: 1024,
  session: "Masuk dulu untuk melihat rute.",
  parse: routeRequestFrom,
  // Dengan profil: rute OpenStreetMap (ADR-0055). Tanpa profil: rute jalan kaki Mapbox seperti sebelumnya.
  send: (token, { from, target, profil }) =>
    profil ? accessibleRoute(token, { from, ...target, profil }) : walkingRoute(token, { from, ...target }),
});
