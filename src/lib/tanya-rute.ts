import { connection } from "next/server";
import { cache } from "react";
import { apiHeaders, apiUrl } from "./api";

// Asisten rute publik (ADR-0050): siapa pun, dengan atau tanpa akun, bertanya cara ke lokasi AksesBogor. Tipe mengikuti
// docs/openapi.json di akses-bogor-api. Fungsi di sini hanya dipanggil di server web: route handler /tanya-rute/*
// meneruskan permintaan browser ke API dengan token sesi bila ada, dan dengan IP pengunjung lewat `apiHeaders`.
// Titik awal pengunjung hanya dipakai server API untuk tempat terdekat dan rute; tidak pernah dikirim ke model.

export type AssistantStatus = { enabled: boolean; questionsPerDay: number };

/**
 * Apakah asisten dibuka di API, dibaca sekali per request. API yang belum punya route ini (404), menjawab galat, atau
 * tidak terhubung dianggap belum dibuka.
 */
export const assistantStatus = cache(async (): Promise<AssistantStatus | null> => {
  await connection();
  try {
    const response = await fetch(apiUrl("/route-assistant/status"), { headers: await apiHeaders(), cache: "no-store" });
    if (!response.ok) return null;
    const body = (await response.json()) as Partial<AssistantStatus>;
    return typeof body.enabled === "boolean" ? { enabled: body.enabled, questionsPerDay: Number(body.questionsPerDay ?? 0) } : null;
  } catch {
    return null;
  }
});
