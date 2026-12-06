"use server";

import { getPlace, type PlaceDetail } from "@/lib/api";
import { isUuid } from "@/lib/uuid";

/**
 * Data lokasi terbaru untuk draf Laporkan yang ditolak terbit langsung karena lokasi sudah berubah (`draf_usang`,
 * ADR-0051). Datanya sama dengan Detail publik dan selalu diambil saat diminta. `null` bila lokasi tidak ada lagi atau
 * API tidak bisa dihubungi.
 */
export async function currentPlace(id: string): Promise<PlaceDetail | null> {
  if (typeof id !== "string" || !isUuid(id)) return null;
  return getPlace(id).catch(() => null);
}
