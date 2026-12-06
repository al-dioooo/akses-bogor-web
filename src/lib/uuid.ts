// Id dari API (lokasi, foto, laporan) berupa UUID. Diperiksa di web sebelum diteruskan, supaya alamat yang jelas salah
// tidak sampai ke API. Tanpa impor server supaya bisa dipakai komponen klien.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value: string) => UUID.test(value);
