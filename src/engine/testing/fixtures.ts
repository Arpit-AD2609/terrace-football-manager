/** Test helpers: a small, deterministic world built from the fictional generator. */
import { generateFictionalFacts } from "../pack/fictional.ts";
import { buildPack, packPlayerToPlayer } from "../ratings/generate.ts";
import { initRoleFamiliarity } from "../tactics/familiarity.ts";
import { autoPick } from "../tactics/selection.ts";
import { STYLES } from "../tactics/styles.ts";
import { NEUTRAL_MODS, type MatchSideInput } from "../match/types.ts";
import type { DataPack } from "../pack/schema.ts";
import type { Player, TeamTactics } from "../model/types.ts";

let cached: DataPack | null = null;
export function testPack(): DataPack {
  cached ??= buildPack(generateFictionalFacts("test-world"), "test-world");
  return cached;
}

export function testPlayers(clubId: string): Player[] {
  return testPack()
    .players.filter((p) => p.clubId === clubId)
    .map((p) => {
      const pl = packPlayerToPlayer(p, false);
      pl.roleFamiliarity = initRoleFamiliarity(pl);
      return pl;
    });
}

export function testSide(clubIndex: number, overrides: Partial<TeamTactics> = {}): MatchSideInput {
  const club = testPack().clubs[clubIndex]!;
  const squad = testPlayers(club.id);
  const formationId = overrides.formationId ?? club.formationId;
  const pick = autoPick(squad, formationId, null);
  const tactics: TeamTactics = {
    formationId,
    styleId: club.styleId,
    instructions: { ...STYLES[club.styleId].instructions },
    ...pick,
    ...overrides,
  };
  const ids = new Set([...tactics.lineup.map((l) => l.playerId), ...tactics.subs]);
  return {
    clubId: club.id,
    name: club.name,
    players: squad.filter((p) => ids.has(p.id)),
    tactics,
    familiarity: 75,
    mods: NEUTRAL_MODS,
    autoManage: true,
    prepBonus: 0,
  };
}
