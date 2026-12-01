import { describe, expect, it } from "vitest";
import { slugify } from "./slug.ts";
import { generatedColors, generatedStadiumName, isHexColor } from "./clubIdentity.ts";

describe("slugify", () => {
  it("normalises names into file keys", () => {
    expect(slugify("Brighton & Hove Albion")).toBe("brighton-hove-albion");
    expect(slugify("Kamil Jurić")).toBe("kamil-juric");
    expect(slugify("  Arsenal FC ")).toBe("arsenal-fc");
    expect(slugify("tm-433177")).toBe("tm-433177");
  });
});

describe("generated identity", () => {
  it("is stable for the same club and always valid", () => {
    expect(generatedColors("club-a")).toEqual(generatedColors("club-a"));
    expect(isHexColor(generatedColors("club-b").primary)).toBe(true);
    expect(generatedStadiumName("club-a", "Westcote")).toBe(
      generatedStadiumName("club-a", "Westcote"),
    );
  });
});
