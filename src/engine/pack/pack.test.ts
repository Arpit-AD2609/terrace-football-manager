import { describe, expect, it } from "vitest";
import fictional from "../../data/fictional-pack.json";
import { parsePack } from "./schema.ts";
import { generateFictionalFacts } from "./fictional.ts";
import { buildPack, abilityLevel } from "../ratings/generate.ts";

describe("data packs", () => {
  it("the committed fictional pack is valid and up to date with the generator", () => {
    const parsed = parsePack(fictional);
    expect(parsed.ok).toBe(true);
    const rebuilt = buildPack(
      generateFictionalFacts("terrace-fictional-v1"),
      "terrace-fictional-v1",
    );
    expect(rebuilt).toEqual(fictional);
  });

  it("rejects malformed packs with readable errors", () => {
    const parsed = parsePack({ format: "terrace-pack", version: 1, clubs: [] });
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.errors.length).toBeGreaterThan(0);
  });

  it("maps market value to ability on an absolute scale", () => {
    expect(abilityLevel(20_000_000, 26, null)).toBeCloseTo(125, 0);
    expect(abilityLevel(100_000_000, 26, null)).toBeGreaterThan(
      abilityLevel(5_000_000, 26, null) + 40,
    );
  });

  it("builds identical packs from identical facts (seeded)", () => {
    const facts = generateFictionalFacts("x");
    expect(buildPack(facts, "x")).toEqual(buildPack(facts, "x"));
  });
});
