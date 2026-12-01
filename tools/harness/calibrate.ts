/** Quick engine calibration: AI vs AI seasons with fresh squads (no fatigue carry-over). */
import { readFileSync } from "node:fs";
import { dataPackSchema } from "../../src/engine/pack/schema.ts";
import { packPlayerToPlayer } from "../../src/engine/ratings/generate.ts";
import { initRoleFamiliarity } from "../../src/engine/tactics/familiarity.ts";
import { autoPick } from "../../src/engine/tactics/selection.ts";
import { STYLES } from "../../src/engine/tactics/styles.ts";
import { generateFixtures } from "../../src/engine/season/fixtures.ts";
import { computeTable } from "../../src/engine/season/table.ts";
import { quickSim } from "../../src/engine/match/engine.ts";
import { NEUTRAL_MODS, type MatchSideInput } from "../../src/engine/match/types.ts";
import type { Player, TeamTactics } from "../../src/engine/model/types.ts";
import { overall } from "../../src/engine/ratings/roleRating.ts";

const packPath = process.argv[2] ?? "src/data/fictional-pack.json";
const seasons = Number(process.argv[3] ?? 20);
const pack = dataPackSchema.parse(JSON.parse(readFileSync(packPath, "utf8")));
const players = pack.players.map((p) => {
  const pl = packPlayerToPlayer(p, pack.realPeople);
  pl.roleFamiliarity = initRoleFamiliarity(pl);
  pl.state.condition = 95;
  return pl;
});
const byClub = new Map<string, Player[]>();
for (const p of players) byClub.set(p.clubId, [...(byClub.get(p.clubId) ?? []), p]);
const tactics = new Map<string, TeamTactics>();
for (const c of pack.clubs) {
  const pick = autoPick(byClub.get(c.id)!, c.formationId, null);
  tactics.set(c.id, {
    formationId: c.formationId,
    styleId: c.styleId,
    instructions: STYLES[c.styleId].instructions,
    ...pick,
  });
}
const side = (clubId: string): MatchSideInput => {
  const t = tactics.get(clubId)!;
  const ids = new Set([...t.lineup.map((l) => l.playerId), ...t.subs]);
  return {
    clubId,
    name: clubId,
    tactics: t,
    familiarity: 75,
    mods: NEUTRAL_MODS,
    autoManage: true,
    prepBonus: 0,
    players: byClub
      .get(clubId)!
      .filter((p) => ids.has(p.id))
      .map((p) => structuredClone(p)),
  };
};
// Strength = average overall of the best XI (what the engine actually plays).
const xiStrength = (id: string) => {
  const t = tactics.get(id)!;
  const ps = t.lineup.map((l) => players.find((p) => p.id === l.playerId)!);
  return ps.reduce((s, p) => s + overall(p), 0) / ps.length;
};
const strength = [...pack.clubs]
  .sort((a, b) => xiStrength(b.id) - xiStrength(a.id))
  .map((c) => c.id);
let games = 0,
  hg = 0,
  ag = 0,
  hw = 0,
  dr = 0,
  nil = 0,
  reds = 0,
  yel = 0,
  shots = 0,
  sot = 0,
  corners = 0,
  pens = 0,
  inj = 0;
let favTitles = 0,
  bottom3Rel = 0,
  closeGames = 0,
  closeDraws = 0,
  firstPts = 0,
  lastPts = 0,
  tenthPts = 0;
const rankOf = (id: string) => strength.indexOf(id);
const posSum = new Map<string, number>();
const t0 = performance.now();
for (let s = 0; s < seasons; s++) {
  const fixtures = generateFixtures(
    pack.clubs.map((c) => c.id),
    `cal-${s}`,
  );
  for (const f of fixtures) {
    const out = quickSim(
      { id: f.id, home: side(f.homeId), away: side(f.awayId), bigGame: false },
      `cal-${s}`,
    );
    f.result = {
      homeGoals: out.homeGoals,
      awayGoals: out.awayGoals,
      scorers: [],
      cards: [],
      stats: out.stats as never,
      ratings: {},
      motm: null,
    };
    games++;
    hg += out.homeGoals;
    ag += out.awayGoals;
    if (Math.abs(rankOf(f.homeId) - rankOf(f.awayId)) <= 3) {
      closeGames++;
      if (out.homeGoals === out.awayGoals) closeDraws++;
    }
    if (out.homeGoals > out.awayGoals) hw++;
    else if (out.homeGoals === out.awayGoals) {
      dr++;
      if (out.homeGoals === 0) nil++;
    }
    shots += out.stats.shots[0] + out.stats.shots[1];
    sot += out.stats.onTarget[0] + out.stats.onTarget[1];
    corners += out.stats.corners[0] + out.stats.corners[1];
    for (const e of out.events) {
      if (e.kind === "card") {
        if (e.card === "yellow") yel++;
        else reds++;
      }
      if (e.kind === "chance" && e.chanceType === "penalty") pens++;
      if (e.kind === "injury") inj++;
    }
  }
  const table = computeTable(Object.fromEntries(pack.clubs.map((c) => [c.id, c])), fixtures);
  if (table[0]!.clubId === strength[0]) favTitles++;
  firstPts += table[0]!.points;
  tenthPts += table[9]!.points;
  lastPts += table[19]!.points;
  const relegated = new Set(table.slice(-3).map((r) => r.clubId));
  if (strength.slice(-3).some((id) => relegated.has(id))) bottom3Rel++;
  table.forEach((r, i) => posSum.set(r.clubId, (posSum.get(r.clubId) ?? 0) + i + 1));
}
const ms = performance.now() - t0;
const pct = (n: number) => `${((100 * n) / games).toFixed(1)}%`;
console.log(`games ${games}  (${(ms / games).toFixed(2)} ms/match)`);
console.log(
  `goals/game ${((hg + ag) / games).toFixed(2)}  home ${(hg / games).toFixed(2)} away ${(ag / games).toFixed(2)}`,
);
console.log(`H/D/A ${pct(hw)} / ${pct(dr)} / ${pct(games - hw - dr)}   0-0 ${pct(nil)}`);
console.log(
  `shots/team ${(shots / games / 2).toFixed(1)}  on target ${(sot / games / 2).toFixed(1)}  corners/team ${(corners / games / 2).toFixed(1)}  pens/game ${(pens / games).toFixed(2)}`,
);
const fouls = 0;
void fouls;
console.log(
  `yellows/game ${(yel / games).toFixed(2)}  reds/game ${(reds / games).toFixed(3)}  match injuries/club/season ${(inj / seasons / 20).toFixed(1)}`,
);
console.log(
  `favourite title ${((100 * favTitles) / seasons).toFixed(0)}%  bottom-3 squad relegated ${((100 * bottom3Rel) / seasons).toFixed(0)}%`,
);
console.log(
  "avg position by XI strength rank:",
  strength.map((id) => (posSum.get(id)! / seasons).toFixed(1)).join(" "),
);
console.log(
  `draws in close games (rank diff <= 3): ${((100 * closeDraws) / closeGames).toFixed(1)}%`,
);
console.log(
  `avg points: 1st ${(firstPts / seasons).toFixed(0)}  10th ${(tenthPts / seasons).toFixed(0)}  20th ${(lastPts / seasons).toFixed(0)}`,
);
