import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { placeExists } from "./places";

describe("placeExists", () => {
  beforeEach(() => vi.stubEnv("API_URL", "http://api.contoh"));
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const answer = (status: number) => vi.fn<typeof fetch>(async () => new Response(null, { status }));

  it("asks the api with HEAD for the encoded id", async () => {
    const fetch = answer(200);
    vi.stubGlobal("fetch", fetch);
    expect(await placeExists("a/b", new Headers())).toBe("ada");
    const [url, init] = fetch.mock.calls[0];
    expect(String(url)).toBe("http://api.contoh/places/a%2Fb");
    expect(init?.method).toBe("HEAD");
  });

  it("treats a missing place and an invalid id the same way", async () => {
    vi.stubGlobal("fetch", answer(404));
    expect(await placeExists("4037ba19", new Headers())).toBe("tidak_ada");
    vi.stubGlobal("fetch", answer(400));
    expect(await placeExists("bukan-id", new Headers())).toBe("tidak_ada");
  });

  it("reports an api error or an unreachable api as an error, never as a missing place", async () => {
    vi.stubGlobal("fetch", answer(500));
    expect(await placeExists("4037ba19", new Headers())).toBe("galat");
    vi.stubGlobal("fetch", answer(429));
    expect(await placeExists("4037ba19", new Headers())).toBe("galat");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    expect(await placeExists("4037ba19", new Headers())).toBe("galat");
  });
});
