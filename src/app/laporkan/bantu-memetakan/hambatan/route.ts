import { routeObstacles } from "@/lib/agen-rute";
import { polylineFrom } from "@/lib/agen-rute-isian";
import { proxyPost } from "@/lib/proxy-post";

/** Hambatan yang tercatat di OpenStreetMap di dekat garis rute (ADR-0042), hanya untuk ditampilkan kepada pengguna. */
export const POST = proxyPost({ maxBytes: 64 * 1024, session: "Masuk dulu untuk melihat rute.", parse: polylineFrom, send: routeObstacles });
