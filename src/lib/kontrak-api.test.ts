// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { DECISION_LIMITS } from "@/components/verifikasi/periksa/decision";
import { MAX_HISTORY, MAX_QUESTION, MAX_TURN } from "./agen-rute-isian";
import { DISPLAY_NAME_MAX, REPORT_STATUSES } from "./akun";
import { CATEGORIES, DISABILITY_CATEGORIES, FACILITIES, PHOTO_TAGS, STATUSES } from "./api";
import { ANSWERS, LIMITS, REASON_LIMITS, REASONS } from "./isian-laporan";
import { ACCESSIBLE_PROFILES } from "./rute-aksesibel";
import { VERIFIER_REASONS } from "./verifikasi";

// Kontrak dengan akses-bogor-api: batas dan enum yang disalin web dibandingkan dengan salinan docs/openapi.json di
// kontrak/openapi.json. Bila tes ini gagal setelah `pnpm openapi`, API mengubah skemanya: sesuaikan web, jangan tesnya.

type Schema = {
  type?: string;
  enum?: unknown[];
  minLength?: number;
  maxLength?: number;
  maxItems?: number;
  properties?: Record<string, Schema>;
  items?: Schema;
};
type Operation = {
  requestBody?: { content: { "application/json": { schema: Schema } } };
  responses: Record<string, { content?: { "application/json"?: { schema: Schema } } }>;
};

const spec = JSON.parse(readFileSync(resolve(process.cwd(), "kontrak/openapi.json"), "utf8")) as { paths: Record<string, Record<string, Operation>> };

const operation = (method: string, path: string) => {
  const found = spec.paths[path]?.[method];
  if (!found) throw new Error(`${method.toUpperCase()} ${path} tidak ada di kontrak/openapi.json`);
  return found;
};
const body = (method: string, path: string) => operation(method, path).requestBody!.content["application/json"].schema;
const answer = (method: string, path: string, status = "200") => operation(method, path).responses[status]!.content!["application/json"]!.schema;

/** Turun ke properti bernama; `[]` berarti isi larik. */
function at(schema: Schema, ...keys: string[]): Schema {
  return keys.reduce((current, key) => {
    const next = key === "[]" ? current.items : current.properties?.[key];
    if (!next) throw new Error(`Skema tidak punya ${keys.join(".")}`);
    return next;
  }, schema);
}

const values = (schema: Schema) => [...(schema.enum ?? [])].sort();
const sorted = (list: readonly string[]) => [...list].sort();

describe("API contract: enums", () => {
  const report = body("post", "/reports");

  it("categories, facilities, answers, reasons and photo tags match the report body", () => {
    expect(sorted(CATEGORIES)).toEqual(values(at(report, "category")));
    expect(sorted(FACILITIES)).toEqual(values(at(report, "facilities", "[]", "facility")));
    expect(sorted(ANSWERS)).toEqual(values(at(report, "facilities", "[]", "answer")));
    expect(sorted(REASONS)).toEqual(values(at(report, "facilities", "[]", "reason")));
    expect(sorted(PHOTO_TAGS)).toEqual(values(at(report, "photos", "[]", "tag")));
  });

  it("place statuses match the place list", () => {
    expect(sorted(STATUSES)).toEqual(values(at(answer("get", "/places"), "items", "[]", "status")));
  });

  it("report statuses and kinds match My reports", () => {
    const item = at(answer("get", "/me/reports"), "items", "[]");
    expect(sorted(REPORT_STATUSES)).toEqual(values(at(item, "status")));
    expect(values(at(item, "kind"))).toEqual(values(at(report, "kind")));
  });

  it("verifier reasons are the rejection reasons without the system-only one", () => {
    expect(sorted(VERIFIER_REASONS)).toEqual(values(at(body("post", "/verifier/reports/{id}/reject"), "reason")));
    const all = values(at(answer("get", "/me/reports"), "items", "[]", "rejectionReason"));
    expect(all).toEqual(sorted([...VERIFIER_REASONS, "tidak_ada_klarifikasi"]));
  });

  it("clarification photo tags, route profiles and disability categories match", () => {
    expect(sorted(PHOTO_TAGS)).toEqual(values(at(body("post", "/me/reports/{id}/clarification"), "photos", "[]", "tag")));
    expect(sorted(ACCESSIBLE_PROFILES)).toEqual(values(at(body("post", "/route/accessible"), "profil")));
    expect(sorted(DISABILITY_CATEGORIES)).toEqual(values(at(answer("get", "/districts/disability"), "categories", "[]")));
  });
});

describe("API contract: length limits the forms use", () => {
  it("Laporkan limits match the report body", () => {
    const report = body("post", "/reports");
    expect(LIMITS.name).toBe(at(report, "name").maxLength);
    expect(LIMITS.landmark).toBe(at(report, "landmark").maxLength);
    expect(LIMITS.description).toBe(at(report, "description").maxLength);
    expect(LIMITS.note).toBe(at(report, "facilities", "[]", "note").maxLength);
    expect(LIMITS.caption).toBe(at(report, "photos", "[]", "caption").maxLength);
    expect(LIMITS.photos).toBe(at(report, "photos").maxItems);
  });

  it("the admin reason rule matches direct publishing, saving, unpublishing and restoring", () => {
    const reasons = [
      at(body("post", "/reports"), "publishReason"),
      at(body("post", "/admin/places"), "reason"),
      at(body("delete", "/admin/places/{id}"), "reason"),
      at(body("post", "/admin/places/{id}/restore"), "reason"),
    ];
    for (const reason of reasons) expect({ min: reason.minLength, max: reason.maxLength }).toEqual(REASON_LIMITS);
  });

  it("the display name limit matches renaming and completing the account", () => {
    expect(DISPLAY_NAME_MAX).toBe(at(body("patch", "/me"), "displayName").maxLength);
    expect(DISPLAY_NAME_MAX).toBe(at(body("post", "/me/complete"), "displayName").maxLength);
  });

  it("agent limits match the route assistant", () => {
    const ask = body("post", "/route-assistant/ask");
    expect(MAX_QUESTION).toBe(at(ask, "question").maxLength);
    expect(MAX_HISTORY).toBe(at(ask, "history").maxItems);
    expect(MAX_TURN).toBe(at(ask, "history", "[]", "content").maxLength);
  });

  it("verifier decision limits match publishing, clarifying and rejecting", () => {
    const publish = body("post", "/verifier/reports/{id}/publish");
    expect(DECISION_LIMITS.name).toBe(at(publish, "name").maxLength);
    expect(DECISION_LIMITS.landmark).toBe(at(publish, "landmark").maxLength);
    expect(DECISION_LIMITS.description).toBe(at(publish, "description").maxLength);
    expect(DECISION_LIMITS.note).toBe(at(publish, "facilities", "[]", "note").maxLength);
    expect(DECISION_LIMITS.reviewerNote).toBe(at(publish, "note").maxLength);
    expect(DECISION_LIMITS.reviewerNote).toBe(at(body("post", "/verifier/reports/{id}/reject"), "note").maxLength);
    expect(DECISION_LIMITS.reviewerNote).toBe(at(body("post", "/verifier/reports/{id}/clarify"), "note").maxLength);
  });

  it("the clarification answer allows the same photo count and caption length as Laporkan", () => {
    const clarification = body("post", "/me/reports/{id}/clarification");
    expect(LIMITS.photos).toBe(at(clarification, "photos").maxItems);
    expect(LIMITS.caption).toBe(at(clarification, "photos", "[]", "caption").maxLength);
  });
});
