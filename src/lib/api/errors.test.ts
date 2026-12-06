// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { call } from "../akun";
import { ApiError, apiPost, get } from "./http";

// Tes karakterisasi: mengunci cara `call`, `apiPost`, dan `get` mengubah jawaban API menjadi `ApiError`, termasuk
// perbedaannya, sebelum ketiganya disatukan (#288).

vi.mock("next/server", async (importOriginal) => ({ ...(await importOriginal<typeof import("next/server")>()), connection: vi.fn(async () => {}) }));

const calls: { url: string; init: RequestInit | undefined }[] = [];
const respond = (response: () => Response) =>
  vi.stubGlobal("fetch", async (url: string | URL, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return response();
  });
const offline = () =>
  vi.stubGlobal("fetch", async () => {
    throw new TypeError("fetch failed");
  });
const failure = (promise: Promise<unknown>) => promise.then(() => null, (error: unknown) => error);

const SERVER = "Server AksesBogor tidak bisa dihubungi. Coba lagi sebentar lagi.";

const callers = {
  call: () => call("POST", "/tes", { token: "tok", body: { a: 1 } }),
  apiPost: () => apiPost("/tes", { json: { a: 1 } }, "tok"),
  get: () => get("/tes"),
};

beforeEach(() => {
  vi.stubEnv("API_URL", "http://api.tiruan");
  vi.stubEnv("WEB_SERVER_SECRET", "");
  calls.length = 0;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("network failures", () => {
  it.each([
    ["call", SERVER],
    ["apiPost", SERVER],
    ["get", "API tidak bisa dihubungi."],
  ] as const)("%s reports api_tidak_terhubung with status 0", async (name, message) => {
    offline();
    const error = await failure(callers[name]());
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0, galat: "api_tidak_terhubung", message, retryAfterSeconds: undefined });
  });

  it.each(["call", "apiPost", "get"] as const)("%s also reports a missing API_URL as api_tidak_terhubung", async (name) => {
    vi.stubEnv("API_URL", "");
    respond(() => Response.json({}));
    expect(await failure(callers[name]())).toMatchObject({ status: 0, galat: "api_tidak_terhubung" });
    expect(calls).toHaveLength(0);
  });
});

describe("API errors", () => {
  it.each(["call", "apiPost", "get"] as const)("%s keeps galat and pesan from the API", async (name) => {
    respond(() => Response.json({ galat: "tidak_boleh", pesan: "Tidak boleh." }, { status: 403 }));
    expect(await failure(callers[name]())).toMatchObject({ status: 403, galat: "tidak_boleh", message: "Tidak boleh." });
  });

  it.each([
    ["call", "Terjadi kesalahan. Coba lagi."],
    ["apiPost", "Terjadi kesalahan. Coba lagi."],
    ["get", "Service Unavailable"],
  ] as const)("%s falls back to galat_api and its own message without a JSON body", async (name, message) => {
    respond(() => new Response("bukan json", { status: 503, statusText: "Service Unavailable" }));
    expect(await failure(callers[name]())).toMatchObject({ status: 503, galat: "galat_api", message });
  });

  it.each([
    ["call", 42],
    ["apiPost", 42],
    ["get", undefined],
  ] as const)("%s reads retry-after: %s", async (name, seconds) => {
    respond(() => Response.json({ galat: "terlalu_sering", pesan: "Tunggu." }, { status: 429, headers: { "retry-after": "42" } }));
    expect(await failure(callers[name]())).toMatchObject({ status: 429, retryAfterSeconds: seconds });
  });

  it.each(["call", "apiPost"] as const)("%s ignores a retry-after that is not a positive number", async (name) => {
    respond(() => Response.json({ galat: "terlalu_sering", pesan: "Tunggu." }, { status: 429, headers: { "retry-after": "nanti" } }));
    expect(await failure(callers[name]())).toMatchObject({ retryAfterSeconds: undefined });
    respond(() => Response.json({ galat: "terlalu_sering", pesan: "Tunggu." }, { status: 429, headers: { "retry-after": "0" } }));
    expect(await failure(callers[name]())).toMatchObject({ retryAfterSeconds: undefined });
  });
});

describe("requests and answers", () => {
  it("call sends JSON only with a body, never caches, and accepts 204", async () => {
    respond(() => new Response(null, { status: 204 }));
    await expect(call("DELETE", "/me", { token: "tok" })).resolves.toBeUndefined();
    const headers = new Headers(calls[0]!.init!.headers);
    expect(headers.get("content-type")).toBeNull();
    expect(headers.get("authorization")).toBe("Bearer tok");
    expect(calls[0]!.init).toMatchObject({ method: "DELETE", body: undefined, cache: "no-store" });
  });

  it("apiPost always sets the content type and sends raw bytes as they are", async () => {
    respond(() => Response.json({ id: "f1" }));
    const bytes = new Uint8Array([1, 2, 3]).buffer;
    await expect(apiPost("/foto", { bytes, contentType: "image/webp" })).resolves.toEqual({ id: "f1" });
    const headers = new Headers(calls[0]!.init!.headers);
    expect(headers.get("content-type")).toBe("image/webp");
    expect(headers.get("authorization")).toBeNull();
    expect(calls[0]!.init).toMatchObject({ method: "POST", body: bytes, cache: "no-store" });
  });

  it("apiPost sends JSON with the session token", async () => {
    respond(() => Response.json({ ok: true }));
    await apiPost("/tes", { json: { a: 1 } }, "tok");
    const headers = new Headers(calls[0]!.init!.headers);
    expect(headers.get("content-type")).toBe("application/json");
    expect(headers.get("authorization")).toBe("Bearer tok");
    expect(calls[0]!.init!.body).toBe('{"a":1}');
  });

  it("get sends the query, no body and no cache option", async () => {
    respond(() => Response.json({ items: [] }));
    await expect(get("/places", { q: "halte", limit: 5, kosong: "", tidak: undefined })).resolves.toEqual({ items: [] });
    expect(calls[0]!.url).toBe("http://api.tiruan/places?q=halte&limit=5");
    expect(calls[0]!.init).toEqual({ headers: { accept: "application/json" } });
  });
});
