import { describe, expect, it } from "vitest";
import { MAX_HISTORY, MAX_TURN, askFrom, assistantAskFrom, historyFor, isPlaceId, placeTargetFrom, pointFrom, polylineFrom, routeRequestFrom, routeTargetFrom } from "./agen-rute-isian";

describe("pointFrom", () => {
  it("accepts finite coordinates and refuses the rest", () => {
    expect(pointFrom({ lat: -6.5958, lng: 106.7942 })).toEqual({ lat: -6.5958, lng: 106.7942 });
    for (const value of [null, {}, { lat: "-6.5", lng: 106.8 }, { lat: Number.NaN, lng: 106.8 }, { lat: -91, lng: 106.8 }]) {
      expect(pointFrom(value)).toBeNull();
    }
  });
});

describe("historyFor", () => {
  it("keeps the last six non-empty turns, each cut to 1,000 characters", () => {
    const turns = Array.from({ length: 9 }, (_, i) => ({ role: i % 2 ? ("assistant" as const) : ("user" as const), content: `giliran ${i}` }));
    const kept = historyFor([...turns, { role: "assistant", content: "  " }, { role: "user", content: "x".repeat(1500) }]);
    expect(kept).toHaveLength(MAX_HISTORY);
    expect(kept.at(-1)!.content).toHaveLength(MAX_TURN);
    expect(kept[0]!.content).toBe("giliran 4");
  });
});

describe("askFrom", () => {
  it("reads the question and history, and never passes anything else on", () => {
    const parsed = askFrom({ question: "  Ada ramp?  ", history: [{ role: "user", content: "Halo" }], from: { lat: -6.6, lng: 106.8 } });
    expect(parsed).toEqual({ question: "Ada ramp?", history: [{ role: "user", content: "Halo" }] });
  });

  it("keeps an optional place id", () => {
    expect(askFrom({ question: "Ada ramp?", placeId: "4037ba19-b366-45bc-aceb-270944fe9372" })).toEqual({ question: "Ada ramp?", history: [], placeId: "4037ba19-b366-45bc-aceb-270944fe9372" });
  });

  it("refuses short or long questions, odd history and a broken place id", () => {
    for (const body of [
      { question: "x" },
      { question: "a".repeat(501) },
      { question: "Ada ramp?", history: "halo" },
      { question: "Ada ramp?", history: [{ role: "system", content: "x" }] },
      { question: "Ada ramp?", placeId: "../agent" },
    ]) {
      expect(askFrom(body)).toBeNull();
    }
  });
});

describe("isPlaceId", () => {
  it("accepts only UUIDs", () => {
    expect(isPlaceId("4037ba19-b366-45bc-aceb-270944fe9372")).toBe(true);
    expect(isPlaceId("../agent/ask")).toBe(false);
  });
});

describe("routeTargetFrom", () => {
  it("reads an AksesBogor place or an OpenStreetMap feature, never both", () => {
    expect(routeTargetFrom({ placeId: "4037ba19-b366-45bc-aceb-270944fe9372" })).toEqual({ placeId: "4037ba19-b366-45bc-aceb-270944fe9372" });
    expect(routeTargetFrom({ osm: { type: "way", id: 42 } })).toEqual({ osm: { type: "way", id: 42 } });
    for (const body of [{}, { placeId: "x" }, { osm: { type: "area", id: 1 } }, { osm: { type: "node", id: -1 } }, { osm: { type: "node", id: 1.5 } }, { placeId: "4037ba19-b366-45bc-aceb-270944fe9372", osm: { type: "node", id: 1 } }]) {
      expect(routeTargetFrom(body)).toBeNull();
    }
  });
});

describe("assistantAskFrom", () => {
  it("adds an optional start point to the question", () => {
    expect(assistantAskFrom({ question: " Rute ke halte? ", from: { lat: -6.5958, lng: 106.7942 } })).toEqual({ question: "Rute ke halte?", history: [], from: { lat: -6.5958, lng: 106.7942 } });
    expect(assistantAskFrom({ question: "Rute ke halte?", from: null })).toEqual({ question: "Rute ke halte?", history: [] });
  });

  it("refuses a broken start point instead of dropping it", () => {
    for (const from of [{ lat: "x", lng: 106 }, { lat: 91, lng: 106 }, "di sini"]) expect(assistantAskFrom({ question: "Rute ke halte?", from })).toBeNull();
    expect(assistantAskFrom({ question: "x" })).toBeNull();
  });
});

describe("placeTargetFrom", () => {
  it("accepts only AksesBogor places", () => {
    expect(placeTargetFrom({ placeId: "4037ba19-b366-45bc-aceb-270944fe9372" })).toEqual({ placeId: "4037ba19-b366-45bc-aceb-270944fe9372" });
    expect(placeTargetFrom({ osm: { type: "node", id: 9001 } })).toBeNull();
    expect(placeTargetFrom({})).toBeNull();
  });
});

describe("routeRequestFrom", () => {
  const from = { lat: -6.6, lng: 106.8 };
  const placeId = "4037ba19-b366-45bc-aceb-270944fe9372";

  it("reads the start point, target and optional profile", () => {
    expect(routeRequestFrom({ from, placeId })).toEqual({ from, target: { placeId }, profil: undefined });
    expect(routeRequestFrom({ from, osm: { type: "way", id: 7 }, profil: "kursi_roda" })).toEqual({
      from,
      target: { osm: { type: "way", id: 7 } },
      profil: "kursi_roda",
    });
  });

  it("refuses a missing start point, a bad target or an unknown profile", () => {
    expect(routeRequestFrom({ placeId })).toBeNull();
    expect(routeRequestFrom({ from, placeId: "bukan-uuid" })).toBeNull();
    expect(routeRequestFrom({ from, placeId, profil: "sepeda" })).toBeNull();
    expect(routeRequestFrom(null)).toBeNull();
  });
});

describe("polylineFrom", () => {
  it("accepts a polyline of 2 to 60,000 characters", () => {
    expect(polylineFrom({ polyline: "ab" })).toEqual({ polyline: "ab" });
    expect(polylineFrom({ polyline: "a".repeat(60_000) })).toEqual({ polyline: "a".repeat(60_000) });
    expect(polylineFrom({ polyline: "a" })).toBeNull();
    expect(polylineFrom({ polyline: "a".repeat(60_001) })).toBeNull();
    expect(polylineFrom({ polyline: 12 })).toBeNull();
    expect(polylineFrom(null)).toBeNull();
  });
});
