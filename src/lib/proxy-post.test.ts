// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./api";
import { proxyPost } from "./proxy-post";

const session = vi.hoisted(() => ({ token: null as string | null }));
vi.mock("./sesi", () => ({ sessionToken: async () => session.token }));

const post = (body: string, headers: Record<string, string> = {}) =>
  new NextRequest("https://aksesbogor.id/tanya-rute/rute", { method: "POST", body, headers });
const parse = (body: unknown) => ((body as { ok?: unknown } | null)?.ok === true ? { ok: true } : null);

beforeEach(() => {
  session.token = null;
});

describe("proxyPost", () => {
  it("refuses another site before reading the session or the body", async () => {
    const send = vi.fn();
    const handler = proxyPost({ maxBytes: 100, session: "Masuk dulu.", parse, send });
    const response = await handler(post('{"ok":true}', { "sec-fetch-site": "cross-site" }));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ galat: "asal_tidak_valid", pesan: "Permintaan ini tidak berasal dari AksesBogor." });
    expect(send).not.toHaveBeenCalled();
  });

  it("asks for a session with the route's own message", async () => {
    const handler = proxyPost({ maxBytes: 100, session: "Masuk dulu untuk melihat rute.", parse, send: vi.fn() });
    const response = await handler(post("bukan json"));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ galat: "belum_masuk", pesan: "Masuk dulu untuk melihat rute." });
  });

  it("refuses a body that is too large or has the wrong shape", async () => {
    session.token = "tok";
    const handler = proxyPost({ maxBytes: 12, session: "Masuk dulu.", parse, send: vi.fn() });
    expect((await handler(post('{"ok":false}'))).status).toBe(400);
    const tooLarge = await handler(post('{"ok":true,"x":1}'));
    expect(tooLarge.status).toBe(400);
    expect(await tooLarge.json()).toMatchObject({ galat: "input_tidak_valid" });
  });

  it("sends the session token and answers 200 without caching", async () => {
    session.token = "tok";
    const send = vi.fn(async () => ({ hasil: 1 }));
    const response = await proxyPost({ maxBytes: 100, session: "Masuk dulu.", parse, send })(post('{"ok":true}'));
    expect(send).toHaveBeenCalledWith("tok", { ok: true });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ hasil: 1 });
  });

  it("forwards the token or null on open routes", async () => {
    const send = vi.fn(async () => ({}));
    const handler = proxyPost({ maxBytes: 100, parse, send });
    await handler(post('{"ok":true}'));
    session.token = "tok";
    await handler(post('{"ok":true}'));
    expect(send.mock.calls).toEqual([
      [null, { ok: true }],
      ["tok", { ok: true }],
    ]);
  });

  it("forwards API errors with their status and retry-after", async () => {
    const send = vi.fn(async () => {
      throw new ApiError(429, "terlalu_sering", "Coba lagi nanti.", 60);
    });
    const response = await proxyPost({ maxBytes: 100, parse, send })(post('{"ok":true}'));
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("60");
    expect(await response.json()).toEqual({ galat: "terlalu_sering", pesan: "Coba lagi nanti." });
  });
});
