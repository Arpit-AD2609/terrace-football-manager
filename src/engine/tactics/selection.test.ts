import { describe, expect, it } from "vitest";
import { autoPick, repairLineup, validateLineup } from "./selection.ts";
import { testPack, testPlayers } from "../testing/fixtures.ts";
import { STYLES } from "./styles.ts";
import type { TeamTactics } from "../model/types.ts";

describe("team selection", () => {
  const club = testPack().clubs[5]!;
  const squad = testPlayers(club.id);
  const base: TeamTactics = {
    formationId: club.formationId,
    styleId: club.styleId,
    instructions: STYLES[club.styleId].instructions,
    ...autoPick(squad, club.formationId, null),
  };
  const players = Object.fromEntries(squad.map((p) => [p.id, p]));

  it("auto-pick gives a valid XI with a goalkeeper and a full bench", () => {
    expect(validateLineup(base, players)).toEqual([]);
    expect(base.subs).toHaveLength(7);
    expect(players[base.lineup[0]!.playerId!]!.naturalPosition).toBe("GK");
  });

  it("repairs a line-up when selected players become unavailable, and explains it", () => {
    const starter = players[base.lineup[3]!.playerId!]!;
    const sub = players[base.subs[2]!]!;
    starter.state.injury = { name: "Calf strain", weeksOut: 2, severity: "minor" };
    sub.state.absence = { reason: "Illness", weeksLeft: 1, eventId: "e1" };
    expect(validateLineup(base, players).length).toBeGreaterThan(0);
    const { tactics, changes } = repairLineup(base, squad);
    expect(validateLineup(tactics, players)).toEqual([]);
    expect(changes.some((c) => c.includes(starter.shortName))).toBe(true);
    expect(changes.some((c) => c.includes(sub.shortName))).toBe(true);
    starter.state.injury = null;
    sub.state.absence = null;
  });

  it("changes nothing when everyone is available", () => {
    expect(repairLineup(base, squad).changes).toEqual([]);
  });
});
