import { askAgen } from "@/lib/agen";
import { assistantAskFrom } from "@/lib/agen-rute-isian";
import { proxyPost } from "@/lib/proxy-post";

/**
 * Pertanyaan ke Agen AI (ADR-0054), dengan atau tanpa sesi. Yang diteruskan: pertanyaan, giliran sebelumnya dari
 * browser, id lokasi bila ada, dan titik awal bila pengunjung memilihnya. API memakai titik awal hanya untuk tempat
 * terdekat dan tidak mengirimnya ke model. Tidak ada yang disimpan di server web.
 */
export const POST = proxyPost({ maxBytes: 16 * 1024, parse: assistantAskFrom, send: askAgen });
