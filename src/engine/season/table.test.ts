import { describe, expect, it } from "vitest";
import type { Fixture, MatchResultSummary } from "../model/types.ts";
import { computeTable, positionOf } from "./table.ts";

const clubs = {
  a: { id: "a", name: "Alpha" },
  b: { id: "b", name: "Bravo" },
  c: { id: "c", name: "Charlie" },
};
const result = (h: number, a: number): MatchResultSummary => ({
  homeGoals: h,
  awayGoals: a,
  scorers: [],
  cards: [],
  stats: {
    possessionHome: 50,
    shots: [0, 0],
    onTarget: [0, 0],
    corners: [0, 0],
    fouls: [0, 0],
    xg: [0, 0],
  },
  ratings: {},
  motm: null,
});
const fx = (week: number, homeId: string, awayId: string, h: number, a: number): Fixture => ({
  id: `${week}${homeId}${awayId}`,
  week,
  homeId,
  awayId,
  result: result(h, a),
});

describe("computeTable", () => {
  it("awards points and sorts by points, goal difference, goals scored", () => {
    const table = computeTable(clubs, [
      fx(1, "a", "b", 2, 0),
      fx(2, "b", "c", 1, 1),
      fx(3, "c", "a", 3, 3),
    ]);
    expect(table.map((r) => r.clubId)).toEqual(["a", "c", "b"]);
    expect(table[0]).toMatchObject({
      played: 2,
      won: 1,
      drawn: 1,
      points: 4,
      goalsFor: 5,
      goalsAgainst: 3,
    });
    expect(table[2]!.form).toEqual(["L", "D"]);
  });

  it("applies points deductions", () => {
    const table = computeTable(clubs, [fx(1, "a", "b", 1, 0)], { a: 6 });
    expect(table.find((r) => r.clubId === "a")!.points).toBe(-3);
    expect(positionOf(table, "a")).toBe(3);
  });

  it("separates level teams by head-to-head before name", () => {
    // z ("Zulu") and b are level on points, GD and goals; z beat b, so z ranks above b despite its name.
    const four = { ...clubs, z: { id: "z", name: "Zulu" }, d: { id: "d", name: "Delta" } };
    const fixtures = [fx(1, "z", "b", 1, 0), fx(2, "c", "z", 1, 0), fx(3, "b", "d", 1, 0)];
    const ids = computeTable(four, fixtures).map((r) => r.clubId);
    expect(ids.indexOf("z")).toBeLessThan(ids.indexOf("b"));
  });

  it("falls back to name when the head-to-head is circular", () => {
    const fixtures = [fx(1, "c", "b", 1, 0), fx(2, "b", "a", 1, 0), fx(3, "a", "c", 1, 0)];
    expect(computeTable(clubs, fixtures).map((r) => r.clubId)).toEqual(["a", "b", "c"]);
  });

  it("ignores unplayed fixtures", () => {
    const t = computeTable(clubs, [{ id: "x", week: 1, homeId: "a", awayId: "b", result: null }]);
    expect(t.every((r) => r.played === 0)).toBe(true);
  });
});
