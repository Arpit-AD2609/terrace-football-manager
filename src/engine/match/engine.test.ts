import { describe, expect, it } from "vitest";
import { applyChange, createMatch, finishMatch, quickSim, stepMatch } from "./engine.ts";
import { testSide } from "../testing/fixtures.ts";
import type { MatchInput } from "./types.ts";

const input = (): MatchInput => ({
  id: "m1",
  home: testSide(0),
  away: testSide(10),
  bigGame: false,
});

describe("match engine", () => {
  it("is deterministic for the same inputs and seed", () => {
    const a = quickSim(input(), "seed");
    const b = quickSim(input(), "seed");
    expect(a.homeGoals).toBe(b.homeGoals);
    expect(a.awayGoals).toBe(b.awayGoals);
    expect(a.events).toEqual(b.events);
  });

  it("keeps the score consistent with goal events and the stats", () => {
    for (let i = 0; i < 30; i++) {
      const out = quickSim({ ...input(), id: `m${i}` }, "consistency");
      const goals = out.events.filter((e) => e.kind === "chance" && e.outcome === "goal");
      expect(goals.filter((e) => e.kind === "chance" && e.side === "home")).toHaveLength(
        out.homeGoals,
      );
      expect(goals.filter((e) => e.kind === "chance" && e.side === "away")).toHaveLength(
        out.awayGoals,
      );
      expect(out.stats.onTarget[0]).toBeGreaterThanOrEqual(out.homeGoals);
      expect(out.stats.shots[0]).toBeGreaterThanOrEqual(out.stats.onTarget[0]);
      const scorerGoals = out.players.reduce((s, p) => s + p.goals, 0);
      expect(scorerGoals).toBe(out.homeGoals + out.awayGoals);
      expect(out.events[out.events.length - 1]!.kind).toBe("fullTime");
    }
  });

  it("never allows more than five substitutions per side", () => {
    for (let i = 0; i < 30; i++) {
      const out = quickSim({ ...input(), id: `s${i}` }, "subs");
      for (const side of ["home", "away"] as const) {
        expect(
          out.events.filter((e) => e.kind === "sub" && e.side === side).length,
        ).toBeLessThanOrEqual(5);
      }
      // Starters + subs used ≤ 16, players who played ≤ 16.
      expect(out.players.filter((p) => p.side === "home").length).toBeLessThanOrEqual(16);
    }
  });

  it("replays identically when the same in-match change is made", () => {
    const run = () => {
      const state = createMatch(input(), "replay");
      stepMatch(state, 55);
      const off = state.sides.home.onPitch[9]!.player.id;
      const on = state.sides.home.bench.find((p) => p.naturalPosition !== "GK")!.id;
      expect(applyChange(state, "home", { kind: "sub", offId: off, onId: on })).toBeNull();
      return finishMatch(state);
    };
    const a = run();
    const b = run();
    expect(a.events).toEqual(b.events);
    expect(
      a.events.some((e) => e.kind === "sub" && e.side === "home" && e.reason === "tactical"),
    ).toBe(true);
  });

  it("rejects invalid substitutions", () => {
    const state = createMatch(
      { ...input(), home: { ...testSide(0), autoManage: false } },
      "bad-sub",
    );
    stepMatch(state, 30);
    const gk = state.sides.home.onPitch.find((o) => o.position === "GK")!.player.id;
    const outfieldSub = state.sides.home.bench.find((p) => p.naturalPosition !== "GK")!.id;
    expect(applyChange(state, "home", { kind: "sub", offId: gk, onId: outfieldSub })).toMatch(
      /goalkeeper/i,
    );
    expect(applyChange(state, "home", { kind: "sub", offId: "nobody", onId: outfieldSub })).toMatch(
      /not on the pitch/,
    );
  });

  it("makes the stronger team win more often", () => {
    let strongPts = 0;
    let weakPts = 0;
    for (let i = 0; i < 120; i++) {
      const out = quickSim(
        {
          id: `p${i}`,
          home: testSide(i % 2 === 0 ? 0 : 19),
          away: testSide(i % 2 === 0 ? 19 : 0),
          bigGame: false,
        },
        "strength",
      );
      const strongHome = i % 2 === 0;
      const sg = strongHome ? out.homeGoals : out.awayGoals;
      const wg = strongHome ? out.awayGoals : out.homeGoals;
      strongPts += sg > wg ? 3 : sg === wg ? 1 : 0;
      weakPts += wg > sg ? 3 : sg === wg ? 1 : 0;
    }
    expect(strongPts).toBeGreaterThan(weakPts * 1.8);
  });
});
