import { describe, expect, it } from "vitest";
import { generateFixtures } from "./fixtures.ts";

const clubs = Array.from({ length: 20 }, (_, i) => `c${i}`);

describe("generateFixtures", () => {
  const fixtures = generateFixtures(clubs, "test");

  it("creates 38 weeks of 10 matches", () => {
    expect(fixtures).toHaveLength(380);
    for (let w = 1; w <= 38; w++) expect(fixtures.filter((f) => f.week === w)).toHaveLength(10);
  });

  it("plays every club exactly once per week", () => {
    for (let w = 1; w <= 38; w++) {
      const ids = fixtures.filter((f) => f.week === w).flatMap((f) => [f.homeId, f.awayId]);
      expect(new Set(ids).size).toBe(20);
    }
  });

  it("gives every club 19 home and 19 away games, meeting each opponent home and away", () => {
    for (const c of clubs) {
      expect(fixtures.filter((f) => f.homeId === c)).toHaveLength(19);
      expect(fixtures.filter((f) => f.awayId === c)).toHaveLength(19);
      for (const o of clubs) {
        if (o === c) continue;
        expect(fixtures.filter((f) => f.homeId === c && f.awayId === o)).toHaveLength(1);
      }
    }
  });

  it("is deterministic per seed and unique ids", () => {
    expect(generateFixtures(clubs, "test")).toEqual(fixtures);
    expect(new Set(fixtures.map((f) => f.id)).size).toBe(380);
  });

  it("rejects an odd number of clubs", () => {
    expect(() => generateFixtures(["a", "b", "c"], "x")).toThrow();
  });
});
