import { describe, expect, it } from "vitest";
import { isUuid } from "./uuid";

describe("isUuid", () => {
  it("accepts UUIDs in either case and nothing else", () => {
    expect(isUuid("4037ba19-b366-45bc-aceb-270944fe9372")).toBe(true);
    expect(isUuid("4037BA19-B366-45BC-ACEB-270944FE9372")).toBe(true);
    expect(isUuid("4037ba19-b366-45bc-aceb-270944fe937")).toBe(false);
    expect(isUuid(" 4037ba19-b366-45bc-aceb-270944fe9372")).toBe(false);
    expect(isUuid("../admin")).toBe(false);
  });
});
