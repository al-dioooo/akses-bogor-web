import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { scheduleRenewal, withToken } from "./token";

const NOW = Date.parse("2026-12-06T08:00:00Z");
const MINUTE = 60_000;
/** Token yang kedaluwarsa `minutes` menit dari waktu tiruan saat ini. */
const tokenFor = (name: string, minutes: number) => ({ token: name, expiresAt: new Date(Date.now() + minutes * MINUTE).toISOString() });

describe("withToken", () => {
  it("replaces the token in Mapbox URLs", () => {
    expect(withToken("https://api.mapbox.com/styles/v1/mapbox/light-v11?access_token=lama", "baru")).toBe(
      "https://api.mapbox.com/styles/v1/mapbox/light-v11?access_token=baru",
    );
    expect(withToken("https://a.tiles.mapbox.com/v4/x/1/2/3.vector.pbf?sku=1&access_token=lama", "baru")).toBe(
      "https://a.tiles.mapbox.com/v4/x/1/2/3.vector.pbf?sku=1&access_token=baru",
    );
  });

  it("leaves other URLs and Mapbox URLs without a token alone", () => {
    expect(withToken("https://example.com/tile?access_token=lama", "baru")).toBe("https://example.com/tile?access_token=lama");
    expect(withToken("https://evilmapbox.com/x?access_token=lama", "baru")).toBe("https://evilmapbox.com/x?access_token=lama");
    expect(withToken("https://api.mapbox.com/fonts/v1/x", "baru")).toBe("https://api.mapbox.com/fonts/v1/x");
  });
});

describe("scheduleRenewal", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renews five minutes before the token expires, then again for each new token", async () => {
    const renew = vi.fn().mockImplementationOnce(async () => tokenFor("kedua", 30)).mockImplementationOnce(async () => tokenFor("ketiga", 30));
    const onToken = vi.fn();
    scheduleRenewal(tokenFor("pertama", 20), renew, onToken, 1000);

    await vi.advanceTimersByTimeAsync(15 * MINUTE - 1);
    expect(renew).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(onToken).toHaveBeenLastCalledWith(expect.objectContaining({ token: "kedua" }));

    await vi.advanceTimersByTimeAsync(25 * MINUTE);
    expect(renew).toHaveBeenCalledTimes(2);
    expect(onToken).toHaveBeenLastCalledWith(expect.objectContaining({ token: "ketiga" }));
  });

  it("retries a minute after a failed renewal", async () => {
    const renew = vi.fn().mockRejectedValueOnce(new Error("gagal")).mockResolvedValueOnce(tokenFor("baru", 30));
    const onToken = vi.fn();
    scheduleRenewal(tokenFor("pertama", 10), renew, onToken, 1000);

    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    expect(renew).toHaveBeenCalledTimes(1);
    expect(onToken).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(MINUTE - 1);
    expect(renew).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(onToken).toHaveBeenCalledWith(expect.objectContaining({ token: "baru" }));
  });

  it("waits at least one second for the first renewal and at least minDelay after a new token", async () => {
    // Token yang hampir kedaluwarsa: tanpa batas bawah, perpanjangan berulang tanpa jeda.
    const renew = vi.fn(async () => tokenFor("baru", 1));
    scheduleRenewal(tokenFor("pertama", 1), renew, () => {}, MINUTE);

    await vi.advanceTimersByTimeAsync(999);
    expect(renew).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(renew).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(MINUTE - 1);
    expect(renew).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(renew).toHaveBeenCalledTimes(2);
  });

  it("waits at least Peta's one second after a new token that is about to expire", async () => {
    const renew = vi.fn(async () => tokenFor("baru", 1));
    scheduleRenewal(tokenFor("pertama", 20), renew, () => {}, 1000);

    await vi.advanceTimersByTimeAsync(15 * MINUTE);
    expect(renew).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(999);
    expect(renew).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(renew).toHaveBeenCalledTimes(2);
  });

  it("stops before the next renewal", async () => {
    const renew = vi.fn(async () => tokenFor("baru", 30));
    const stop = scheduleRenewal(tokenFor("pertama", 20), renew, () => {}, 1000);
    stop();
    await vi.advanceTimersByTimeAsync(60 * MINUTE);
    expect(renew).not.toHaveBeenCalled();
  });

  it("ignores a renewal that was in flight when stopped, and schedules nothing after it", async () => {
    let finish: (token: ReturnType<typeof tokenFor>) => void = () => {};
    const renew = vi.fn(() => new Promise<ReturnType<typeof tokenFor>>((resolve) => (finish = resolve)));
    const onToken = vi.fn();
    const stop = scheduleRenewal(tokenFor("pertama", 20), renew, onToken, 1000);

    await vi.advanceTimersByTimeAsync(15 * MINUTE);
    expect(renew).toHaveBeenCalledTimes(1);
    stop();
    finish(tokenFor("baru", 1));
    await vi.advanceTimersByTimeAsync(60 * MINUTE);
    expect(onToken).not.toHaveBeenCalled();
    expect(renew).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("does not retry a renewal that failed after it was stopped", async () => {
    let fail: (error: Error) => void = () => {};
    const renew = vi.fn(() => new Promise<never>((_, reject) => (fail = reject)));
    const stop = scheduleRenewal(tokenFor("pertama", 20), renew, () => {}, 1000);

    await vi.advanceTimersByTimeAsync(15 * MINUTE);
    stop();
    fail(new Error("gagal"));
    await vi.advanceTimersByTimeAsync(60 * MINUTE);
    expect(renew).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});
