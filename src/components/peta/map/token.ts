import type { MapToken } from "@/lib/api";

// Token baru diminta lima menit sebelum kedaluwarsa; bila gagal, dicoba lagi tiap menit.
const RENEW_BEFORE_MS = 5 * 60_000;
const RETRY_MS = 60_000;
/** Jeda terpendek sebelum perpanjangan pertama, juga untuk token yang sudah hampir kedaluwarsa saat peta dibuat. */
const FIRST_MIN_MS = 1000;

/** Token Mapbox berumur pendek dari server web. */
export async function fetchToken(): Promise<MapToken> {
  const response = await fetch("/peta/kunci", { cache: "no-store" });
  if (!response.ok) throw new Error("token peta tidak tersedia");
  return (await response.json()) as MapToken;
}

/** Mengganti token di URL Mapbox dengan token terbaru, termasuk URL tile dari TileJSON yang membawa token lama. */
export function withToken(url: string, token: string) {
  if (!/^https:\/\/([a-z0-9-]+\.)*mapbox\.com\//.test(url) || !url.includes("access_token=")) return url;
  const next = new URL(url);
  next.searchParams.set("access_token", token);
  return next.toString();
}

/**
 * Meminta token baru lewat `renew` lima menit sebelum `token` kedaluwarsa, lalu seterusnya untuk setiap token baru, dan
 * memberikannya ke `onToken`. Permintaan yang gagal dicoba lagi semenit kemudian. Jeda sebelum perpanjangan pertama
 * paling pendek satu detik, jeda sesudah token baru paling pendek `minDelay`. Mengembalikan fungsi yang menghentikan
 * perpanjangan: setelah itu `onToken` tidak dipanggil lagi dan tidak ada timer baru, juga bila `renew` sedang berjalan.
 */
export function scheduleRenewal(token: MapToken, renew: () => Promise<MapToken>, onToken: (token: MapToken) => void, minDelay: number): () => void {
  let timer: number | undefined;
  // Permintaan yang sedang berjalan tidak bisa dibatalkan, jadi hasilnya diabaikan setelah perpanjangan dihentikan.
  let stopped = false;
  const delay = (current: MapToken, min: number) => Math.max(Date.parse(current.expiresAt) - Date.now() - RENEW_BEFORE_MS, min);
  const run = async () => {
    try {
      const next = await renew();
      if (stopped) return;
      onToken(next);
      timer = window.setTimeout(run, delay(next, minDelay));
    } catch {
      if (stopped) return;
      timer = window.setTimeout(run, RETRY_MS);
    }
  };
  timer = window.setTimeout(run, delay(token, FIRST_MIN_MS));
  return () => {
    stopped = true;
    window.clearTimeout(timer);
  };
}
