import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MapHandle } from "./map/types";
import { useMapHandle } from "./use-map-handle";

// Fungsi terjemahan yang stabil, seperti dari next-intl, supaya hanya callback yang berganti di antara render.
const translate = (key: string) => key;
vi.mock("next-intl", () => ({ useTranslations: () => translate }));
vi.mock("@/lib/preferences", () => ({ hasWebGL: () => true, readTheme: () => ({ night: false }), watchPreferences: () => () => {} }));
vi.mock("./map/token", () => ({ fetchToken: async () => ({ token: "pk.tiruan", expiresAt: "2026-12-06T09:00:00Z" }) }));
vi.mock("./measure", () => ({ measure: () => ({ insets: { top: 0, right: 0, bottom: 0, left: 0 }, camera: { top: 0, right: 0, bottom: 0, left: 0 } }) }));

const destroy = vi.fn();
const mountMap = vi.fn((_options: { onSelect: (id: string) => void; onFail: () => void }) => ({ destroy, show: vi.fn(), reveal: vi.fn() }) as unknown as MapHandle);
vi.mock("./map/mount", () => ({ mountMap: (options: { onSelect: (id: string) => void; onFail: () => void }) => mountMap(options) }));

afterEach(() => {
  mountMap.mockClear();
  destroy.mockClear();
});

/** Ref ke wadah peta di dalam main, seperti di halaman Peta. */
function containerRef() {
  const main = document.createElement("main");
  const container = document.createElement("div");
  main.append(container);
  return { current: container };
}

describe("useMapHandle", () => {
  it("keeps the map when the callbacks change identity, and calls the latest ones", async () => {
    const container = containerRef();
    const first = { onSelect: vi.fn(), onFallback: vi.fn() };
    const { rerender } = renderHook((callbacks) => useMapHandle(container, callbacks), { initialProps: first });
    await waitFor(() => expect(mountMap).toHaveBeenCalledTimes(1));

    const second = { onSelect: vi.fn(), onFallback: vi.fn() };
    rerender(second);
    rerender({ onSelect: second.onSelect, onFallback: second.onFallback });

    expect(mountMap).toHaveBeenCalledTimes(1);
    expect(destroy).not.toHaveBeenCalled();
    const options = mountMap.mock.calls[0]![0];
    options.onSelect("tempat-1");
    options.onFail();
    expect(second.onSelect).toHaveBeenCalledWith("tempat-1");
    expect(second.onFallback).toHaveBeenCalledTimes(1);
    expect(first.onSelect).not.toHaveBeenCalled();
    expect(first.onFallback).not.toHaveBeenCalled();
  });
});
