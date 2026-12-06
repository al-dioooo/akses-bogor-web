"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { FormState } from "@/components/akun/form-state";
import { actionFailure, apiMessageOr, withAccount } from "@/lib/aksi";
import { answerClarification, deleteAccount, DISPLAY_NAME_MAX, logout, renameAccount } from "@/lib/akun";
import { clearSession, sessionToken } from "@/lib/sesi";

/** Keluar: sesi dicabut di API, cookie dihapus, lalu ke Beranda. Cookie tetap dihapus bila API tidak bisa dihubungi. */
export async function signOut() {
  const token = await sessionToken();
  if (token) await logout(token).catch(() => undefined);
  await clearSession();
  redirect("/");
}

/** Ubah nama tampilan di Akun Saya (FR-12). */
export async function renameProfile(_state: FormState, form: FormData): Promise<FormState> {
  const t = await getTranslations("AkunSaya");
  const displayName = String(form.get("displayName") ?? "").trim();
  const values = { displayName };
  if (!displayName) return { error: { field: "displayName", message: t("galat.namaKosong") }, values };
  if (displayName.length > DISPLAY_NAME_MAX) return { error: { field: "displayName", message: t("galat.namaPanjang") }, values };
  const failed = await withAccount(
    "/akun/pengaturan",
    async (token) => {
      await renameAccount(token, displayName);
    },
    (error): FormState => ({ error: { message: apiMessageOr(error, t("galat.server")) }, values }),
  );
  if (failed) return failed;
  // Data akun di halaman yang sama ikut memakai nama baru.
  refresh();
  return { notice: t("renamed"), values };
}

/**
 * Hapus akun (FR-13, ADR-0024): setelah centang konfirmasi, API langsung menghapus akun dan laporan yang belum terbit.
 * Cookie sesi dihapus dan pengguna diarahkan ke halaman konfirmasi.
 */
export async function deleteProfile(_state: FormState, form: FormData): Promise<FormState> {
  const t = await getTranslations("HapusAkun");
  if (form.get("confirm") !== "ya") return { error: { field: "confirm", message: t("galat.belumCentang") } };
  const failed = await withAccount(
    "/akun/hapus",
    (token) => deleteAccount(token),
    (error): FormState => ({ error: { message: apiMessageOr(error, t("galat.server")) } }),
  );
  if (failed) return failed;
  await clearSession();
  redirect("/akun/dihapus");
}

/** Jawaban klarifikasi pelapor (FR-41, ADR-0036). Laporan kembali ke antrean di posisi semula. */
export async function sendClarificationAnswer(
  id: string,
  answer: string,
  photos: { id: string; tag: string; caption?: string }[],
): Promise<{ ok: true } | { ok: false; code: string; message: string }> {
  const t = await getTranslations("JawabKlarifikasi");
  return withAccount(
    `/akun/laporan/${id}`,
    async (token) => {
      await answerClarification(token, id, { answer, photos });
      return { ok: true } as const;
    },
    (error) => actionFailure(error, t("server")),
  );
}
