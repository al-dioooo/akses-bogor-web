"use server";

import { getTranslations } from "next-intl/server";
import { apiMessageOr, withAccount } from "@/lib/aksi";
import { ApiError, type Facility } from "@/lib/api";
import { createPlace, restorePlace, unpublishPlace, updatePlace, type PlaceInput } from "@/lib/kelola-tempat";

// Simpan dari formulir Kelola tempat (ADR-0051). Server Action memeriksa asal permintaan sendiri; peran admin diperiksa API.

export type SaveOutcome = { ok: true; placeId: string; downgraded: Facility[] } | { ok: false; message: string; code: string };

export type SaveRequest =
  | { mode: "baru"; place: PlaceInput }
  | { mode: "ubah"; id: string; version: string; removePhotos: string[]; place: Omit<PlaceInput, "osm"> };

export async function savePlace(request: SaveRequest): Promise<SaveOutcome> {
  const back = request.mode === "baru" ? "/verifikasi/tempat/baru" : `/verifikasi/tempat/${request.id}/ubah`;
  return withAccount(
    back,
    async (token): Promise<SaveOutcome> => {
      const saved =
        request.mode === "baru"
          ? await createPlace(token, request.place)
          : await updatePlace(token, request.id, { ...request.place, version: request.version, removePhotos: request.removePhotos });
      return { ok: true, placeId: saved.placeId, downgraded: saved.downgraded };
    },
    async (error): Promise<SaveOutcome> => {
      if (!(error instanceof ApiError)) throw error;
      const t = await getTranslations("KelolaTempat.form");
      return { ok: false, message: apiMessageOr(error, t("galat.server")), code: error.galat };
    },
  );
}

export type StateOutcome = { ok: true } | { ok: false; message: string };

/** Menurunkan atau menayangkan lagi tempat dengan alasan (ADR-0051). */
export async function changeState(id: string, action: "turunkan" | "tayangkan", reason: string): Promise<StateOutcome> {
  const back = `/verifikasi/tempat/${id}`;
  return withAccount(
    back,
    async (token): Promise<StateOutcome> => {
      if (action === "turunkan") await unpublishPlace(token, id, reason);
      else await restorePlace(token, id, reason);
      return { ok: true };
    },
    async (error): Promise<StateOutcome> => {
      if (!(error instanceof ApiError)) throw error;
      const t = await getTranslations("KelolaTempat.form");
      return { ok: false, message: apiMessageOr(error, t("galat.server")) };
    },
  );
}
