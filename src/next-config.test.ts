// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

/** next.config.ts membaca environment saat dimuat, jadi setiap tes memuat ulang modulnya. */
async function loadConfig() {
  vi.resetModules();
  return (await import("../next.config")).default;
}

describe("next.config allowedDevOrigins", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("allows no extra dev origins when ALLOWED_DEV_ORIGINS is unset", async () => {
    vi.stubEnv("ALLOWED_DEV_ORIGINS", undefined);
    expect((await loadConfig()).allowedDevOrigins).toEqual([]);
  });

  it("reads a comma separated host list and drops blanks", async () => {
    vi.stubEnv("ALLOWED_DEV_ORIGINS", " akses-bogor-dev.aldio.dev, ,dev.contoh.id ");
    expect((await loadConfig()).allowedDevOrigins).toEqual(["akses-bogor-dev.aldio.dev", "dev.contoh.id"]);
  });
});
