/** Batas peta dalam derajat: [[barat, selatan], [timur, utara]]. */
type Bounds = [[number, number], [number, number]];

/** Tampilan awal: seluruh Kota Bogor (ADR-0010). */
export const KOTA_BOGOR: Bounds = [
  [106.72, -6.69],
  [106.86, -6.5],
];
// Peta tidak bisa digeser terlalu jauh dari Kota Bogor.
export const AREA: Bounds = [
  [106.5, -6.9],
  [107.1, -6.3],
];
export const STYLE = { terang: "mapbox://styles/mapbox/light-v11", gelap: "mapbox://styles/mapbox/dark-v11" };
