import { polylineFrom } from "@/lib/agen-rute-isian";
import { proxyPost } from "@/lib/proxy-post";
import { visitorRouteObstacles } from "@/lib/tanya-rute";

/** Hambatan OpenStreetMap di dekat garis rute untuk kartu rute asisten (ADR-0050), hanya untuk ditampilkan. */
export const POST = proxyPost({ maxBytes: 64 * 1024, parse: polylineFrom, send: visitorRouteObstacles });
