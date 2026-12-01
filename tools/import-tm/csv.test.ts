import { describe, expect, it } from "vitest";
import { parseCsvLine } from "./csv.ts";

describe("parseCsvLine", () => {
  it("splits plain fields", () => {
    expect(parseCsvLine("a,b,c")).toEqual(["a", "b", "c"]);
  });

  it("handles quoted fields with commas and escaped quotes", () => {
    expect(parseCsvLine('"1","Brighton & Hove, Albion","say ""hi"""')).toEqual([
      "1",
      "Brighton & Hove, Albion",
      'say "hi"',
    ]);
  });

  it("keeps empty fields", () => {
    expect(parseCsvLine('"x",,"",y')).toEqual(["x", "", "", "y"]);
  });
});
