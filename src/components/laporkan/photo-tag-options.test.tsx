import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PhotoTagOptions } from "./photo-tag-options";

const options = (select: HTMLSelectElement) => [...select.options].map((option) => [option.value, option.textContent]);

describe("PhotoTagOptions", () => {
  it("renders an empty option first when asked, then every tag with its label", () => {
    const { container } = render(
      <select>
        <PhotoTagOptions empty="Pilih tag" label={(tag) => `tag ${tag}`} />
      </select>,
    );
    expect(options(container.querySelector("select")!)).toEqual([
      ["", "Pilih tag"],
      ["pintu_masuk", "tag pintu_masuk"],
      ["toilet_difabel", "tag toilet_difabel"],
      ["guiding_block", "tag guiding_block"],
      ["lift", "tag lift"],
      ["lainnya", "tag lainnya"],
    ]);
  });

  it("renders only the tags without an empty label", () => {
    const { container } = render(
      <select>
        <PhotoTagOptions label={(tag) => tag} />
      </select>,
    );
    expect(options(container.querySelector("select")!)[0]).toEqual(["pintu_masuk", "pintu_masuk"]);
    expect(container.querySelectorAll("option")).toHaveLength(5);
  });
});
