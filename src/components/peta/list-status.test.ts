import { describe, expect, it } from "vitest";
import { listStatus } from "./list-status";
import type { MapCandidate, MapPlace } from "./places";

const place = (id: string): MapPlace => ({ id, name: `Tempat ${id}`, category: "halte", status: "aksesibel", lng: 106.8, lat: -6.6 });
const candidate = (id: string): MapCandidate => ({
  id,
  osmType: "node",
  osmId: 1,
  name: null,
  category: "halte",
  district: "Bogor Tengah",
  wheelchair: null,
  lng: 106.8,
  lat: -6.6,
});

const places = [place("a"), place("b"), place("c")];
const candidates = [candidate("node/1"), candidate("node/2")];

describe("listStatus", () => {
  it("lists every place before the map is ready", () => {
    const status = listStatus(false, new Set(["a"]), places, candidates);
    expect(status.shown).toBe(places);
    expect(status.shownCandidates).toBe(candidates);
    expect(status.title).toBe("list.title");
    expect(status.count).toEqual({ key: "count", values: { total: 3 } });
  });

  it("lists every place while the sheet covers the whole map", () => {
    const status = listStatus(true, null, places, candidates);
    expect(status.shown).toBe(places);
    expect(status.title).toBe("list.title");
    expect(status.count).toEqual({ key: "count", values: { total: 3 } });
  });

  it("follows the visible part of the map once it is ready", () => {
    const status = listStatus(true, new Set(["a", "c", "node/2"]), places, candidates);
    expect(status.shown.map((p) => p.id)).toEqual(["a", "c"]);
    expect(status.shownCandidates?.map((c) => c.id)).toEqual(["node/2"]);
    expect(status.title).toBe("list.inView");
    expect(status.count).toEqual({ key: "list.count", values: { shown: 2, total: 3 } });
  });

  it("leaves the count to the empty message when there are no places at all", () => {
    const status = listStatus(true, new Set(["node/1"]), [], candidates);
    expect(status.shown).toEqual([]);
    expect(status.shownCandidates?.map((c) => c.id)).toEqual(["node/1"]);
    expect(status.title).toBe("list.title");
    expect(status.count).toBeNull();
  });

  it("keeps the candidate list off while the layer is off", () => {
    expect(listStatus(true, new Set(["a"]), places, null).shownCandidates).toBeNull();
  });
});
