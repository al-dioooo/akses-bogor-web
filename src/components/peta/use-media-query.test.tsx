import { act, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useMediaQuery } from "./use-media-query";

/** matchMedia tiruan: satu daftar per query, dengan nilai yang bisa diganti dari tes. */
function fakeMatchMedia(initial: boolean) {
  let matches = initial;
  const listeners = new Set<() => void>();
  const list = {
    get matches() {
      return matches;
    },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  };
  vi.stubGlobal("matchMedia", () => list);
  return {
    listeners,
    set(next: boolean) {
      matches = next;
      for (const listener of listeners) listener();
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useMediaQuery", () => {
  it("returns the current match and follows changes", () => {
    const media = fakeMatchMedia(false);
    const { result } = renderHook(() => useMediaQuery("(width < 48rem)", true));
    expect(result.current).toBe(false);
    act(() => media.set(true));
    expect(result.current).toBe(true);
  });

  it("stops listening after unmount", () => {
    const media = fakeMatchMedia(true);
    const { unmount } = renderHook(() => useMediaQuery("(height < 32rem)", false));
    expect(media.listeners.size).toBe(1);
    unmount();
    expect(media.listeners.size).toBe(0);
  });

  it("uses the server value when rendering on the server", () => {
    function Probe({ serverValue }: { serverValue: boolean }) {
      return <>{String(useMediaQuery("(width < 48rem)", serverValue))}</>;
    }
    expect(renderToString(<Probe serverValue={true} />)).toBe("true");
    expect(renderToString(<Probe serverValue={false} />)).toBe("false");
  });
});
