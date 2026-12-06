// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { actionFailure, apiMessageOr, withAccount } from "./aksi";
import { ApiError } from "./api";

const session = vi.hoisted(() => ({ token: "tok" as string | null }));
vi.mock("./sesi", () => ({ sessionToken: async () => session.token }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));

beforeEach(() => {
  session.token = "tok";
});

describe("withAccount", () => {
  it("runs with the session token and returns its result", async () => {
    const run = vi.fn(async (token: string) => `hasil:${token}`);
    await expect(withAccount("/akun", run, () => "gagal")).resolves.toBe("hasil:tok");
    expect(run).toHaveBeenCalledWith("tok");
  });

  it("sends a visitor without a session to sign in, with the return path", async () => {
    session.token = null;
    const run = vi.fn();
    await expect(withAccount("/akun/pengaturan", run, () => "gagal")).rejects.toThrow("redirect:/masuk?kembali=%2Fakun%2Fpengaturan");
    expect(run).not.toHaveBeenCalled();
  });

  it("sends a 401 from the API to the expired-session page", async () => {
    const fail = vi.fn();
    const run = async () => {
      throw new ApiError(401, "belum_masuk", "Sesi berakhir.");
    };
    await expect(withAccount("/akun/hapus", run, fail)).rejects.toThrow("redirect:/masuk/sesi-berakhir?kembali=%2Fakun%2Fhapus");
    expect(fail).not.toHaveBeenCalled();
  });

  it("leaves the other errors to fail, which may rethrow", async () => {
    const error = new ApiError(409, "versi_usang", "Data sudah berubah.");
    await expect(withAccount(null, () => Promise.reject(error), (e) => e)).resolves.toBe(error);
    const bug = new TypeError("x");
    await expect(
      withAccount(null, () => Promise.reject(bug), (e) => {
        throw e;
      }),
    ).rejects.toBe(bug);
  });
});

describe("apiMessageOr", () => {
  it("uses the API message only when the API answered", () => {
    expect(apiMessageOr(new ApiError(400, "x", "Dari API."), "Cadangan.")).toBe("Dari API.");
    expect(apiMessageOr(new ApiError(0, "api_tidak_terhubung", "Tidak terhubung."), "Cadangan.")).toBe("Cadangan.");
    expect(apiMessageOr(new Error("x"), "Cadangan.")).toBe("Cadangan.");
  });
});

describe("actionFailure", () => {
  it("keeps the API code and message, or reports api_tidak_terhubung", () => {
    expect(actionFailure(new ApiError(403, "tidak_boleh", "Tidak boleh."), "Cadangan.")).toEqual({ ok: false, code: "tidak_boleh", message: "Tidak boleh." });
    expect(actionFailure(new ApiError(0, "api_tidak_terhubung", "x"), "Cadangan.")).toEqual({ ok: false, code: "api_tidak_terhubung", message: "Cadangan." });
    expect(actionFailure(new Error("x"), "Cadangan.")).toEqual({ ok: false, code: "api_tidak_terhubung", message: "Cadangan." });
  });
});
