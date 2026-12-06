import type { MapCandidate, MapPlace } from "./places";

/** Kunci pesan `Peta` dan nilainya untuk jumlah lokasi di kepala panel. */
type Count = { key: "list.count"; values: { shown: number; total: number } } | { key: "count"; values: { total: number } };

/**
 * Isi daftar di panel, judulnya, dan teks status di kepala panel (kunci pesan `Peta`). Daftar mengikuti bagian peta yang
 * terlihat (`inView`). Sebelum peta siap, tanpa peta, atau saat panel menutup seluruh peta (lembar penuh, `inView` null),
 * daftar berisi semua lokasi. `candidates` null berarti lapisan kandidat mati.
 */
export function listStatus(ready: boolean, inView: ReadonlySet<string> | null, places: MapPlace[], candidates: MapCandidate[] | null) {
  const followsView = ready && inView !== null;
  const shown = followsView ? places.filter((p) => inView.has(p.id)) : places;
  const shownCandidates = candidates && (followsView ? candidates.filter((c) => inView.has(c.id)) : candidates);
  // Tanpa lokasi sama sekali tidak ada jumlah: kepala panel membawa pesan kosong.
  const count: Count | null =
    places.length === 0 ? null : followsView ? { key: "list.count", values: { shown: shown.length, total: places.length } } : { key: "count", values: { total: places.length } };
  return { shown, shownCandidates, title: followsView && places.length > 0 ? ("list.inView" as const) : ("list.title" as const), count };
}
