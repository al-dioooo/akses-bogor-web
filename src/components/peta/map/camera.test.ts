import { describe, expect, it } from "vitest";
import { NO_INSETS } from "./area";
import { focusPadding, needsReveal, padding } from "./camera";

describe("padding", () => {
  it("avoids the camera band when the city still fits", () => {
    const camera = { top: 220, right: 0, bottom: 300, left: 0 };
    const insets = { top: 120, right: 0, bottom: 300, left: 0 };
    expect(padding(400, 800, camera, insets)).toEqual({ top: 236, right: 16, bottom: 316, left: 16 });
  });

  it("falls back to the panel insets when the camera band leaves too little", () => {
    const camera = { top: 220, right: 0, bottom: 520, left: 0 };
    const insets = { top: 120, right: 0, bottom: 520, left: 0 };
    expect(padding(400, 800, camera, insets)).toEqual({ top: 136, right: 16, bottom: 536, left: 16 });
  });
});

describe("focusPadding", () => {
  it("is exactly the covered part, without a margin", () => {
    expect(focusPadding(400, 800, NO_INSETS, { top: 120, right: 0, bottom: 300, left: 0 })).toEqual({ top: 120, right: 0, bottom: 300, left: 0 });
    expect(focusPadding(1280, 700, NO_INSETS, { top: 0, right: 0, bottom: 72, left: 420 })).toEqual({ top: 0, right: 0, bottom: 72, left: 420 });
  });

  it("ignores negative insets like the visible area does", () => {
    expect(focusPadding(400, 800, NO_INSETS, { top: -10, right: 0, bottom: 0, left: -4 })).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  });

  it("uses the normal padding when a panel covers the whole map", () => {
    const covered = { top: 0, right: 0, bottom: 800, left: 0 };
    expect(focusPadding(400, 800, NO_INSETS, covered)).toEqual({ top: 16, right: 16, bottom: 16, left: 16 });
  });
});

describe("needsReveal", () => {
  const rect = { left: 0, top: 100, right: 400, bottom: 500 };

  it("leaves a point well inside the visible part alone", () => {
    expect(needsReveal({ x: 200, y: 300 }, rect)).toBe(false);
    expect(needsReveal({ x: 56, y: 156 }, rect)).toBe(false);
  });

  it("moves a point outside or within 56 px of the edge", () => {
    expect(needsReveal({ x: 200, y: 600 }, rect)).toBe(true);
    expect(needsReveal({ x: 55, y: 300 }, rect)).toBe(true);
    expect(needsReveal({ x: 200, y: 450 }, rect)).toBe(true);
  });

  it("uses a quarter of a narrow visible part as the margin", () => {
    const short = { left: 0, top: 100, right: 400, bottom: 180 };
    expect(needsReveal({ x: 200, y: 120 }, short)).toBe(false);
    expect(needsReveal({ x: 200, y: 119 }, short)).toBe(true);
  });

  it("always moves when a panel covers the whole map", () => {
    expect(needsReveal({ x: 200, y: 300 }, null)).toBe(true);
  });
});
