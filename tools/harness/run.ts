/**
 * Season harness: plays complete seasons through the real game pipeline (training, events,
 * morale, injuries, finances) and checks the targets in docs/PRODUCT.md §6.
 *
 *   npm run harness -- [packPath] [seasons]
 * Exits with code 1 if a target is missed, so CI can run a small version.
 */
import { readFileSync } from "node:fs";
import { dataPackSchema, type DataPack } from "../../src/engine/pack/schema.ts";
import { clubChoices, newCareer, xiStrength } from "../../src/engine/game/setup.ts";
import {
  answerEvent,
  autoPickTeam,
  playMatchday,
  runTraining,
} from "../../src/engine/game/commands.ts";
import { preMatchIssues, squadOf } from "../../src/engine/game/week.ts";
import { computeTable } from "../../src/engine/season/table.ts";
import { QUESTIONS, type Answers } from "../../src/engine/manager/questionnaire.ts";
import { MANAGER_ATTRS } from "../../src/engine/model/constants.ts";
import type { GameState } from "../../src/engine/model/types.ts";

const packPath = process.argv[2] ?? "src/data/fictional-pack.json";
const seasons = Number(process.argv[3] ?? 10);
const pack: DataPack = dataPackSchema.parse(JSON.parse(readFileSync(packPath, "utf8")));
const answers: Answers = Object.fromEntries(QUESTIONS.map((q) => [q.id, q.options[1]!.id]));
const userClubId = clubChoices(pack, answers)
  .filter((c) => c.allowed)
  .at(-1)!.club.id;

function must<T>(r: { ok: true; state: T } | { ok: false; error: string }): T {
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

interface SeasonStats {
  state: GameState;
  /** Club ids ordered by starting XI strength (strongest first). */
  strength: string[];
  injuries: number;
  userEvents: number;
}

function playSeason(seed: string, managerLevel: number | null): SeasonStats {
  let s = must(newCareer(pack, { managerName: "Harness", answers, clubId: userClubId, seed }));
  if (managerLevel !== null) for (const a of MANAGER_ATTRS) s.manager.attrs[a] = managerLevel;
  s.clubs[userClubId]!.board.confidence = 100; // keep the harness manager in a job
  const start = s;
  const strength = Object.values(start.clubs)
    .map((c) => ({ id: c.id, v: xiStrength(squadOf(start, c.id), c.tactics) }))
    .sort((a, b) => b.v - a.v)
    .map((x) => x.id);
  let injuries = 0;
  let userEvents = 0;
  while (s.phase === "inSeason") {
    const before = new Set(
      Object.values(s.players)
        .filter((p) => p.state.injury)
        .map((p) => p.id),
    );
    s = must(runTraining(s));
    for (const e of s.events.filter((x) => x.status === "awaitingChoice")) {
      userEvents++;
      const item = s.inbox.find((i) => i.eventId === e.id)!;
      s = must(answerEvent(s, e.id, item.choices![0]!.id));
    }
    if (preMatchIssues(s).length > 0) s = must(autoPickTeam(s, false));
    s.clubs[userClubId]!.board.confidence = 100;
    s = must(playMatchday(s, null));
    for (const p of Object.values(s.players)) if (p.state.injury && !before.has(p.id)) injuries++;
  }
  return {
    state: s,
    strength,
    injuries,
    userEvents: userEvents + s.inbox.filter((i) => i.kind === "event" && !i.choices).length,
  };
}

const results = {
  favTitles: 0,
  bottomRelegated: 0,
  games: 0,
  goals: 0,
  hw: 0,
  dr: 0,
  nil: 0,
  reds: 0,
  injuries: 0,
  userEvents: 0,
  breaches: 0,
  clubSeasons: 0,
};
const t0 = performance.now();
for (let i = 0; i < seasons; i++) {
  const { state, strength, injuries, userEvents } = playSeason(`harness-${i}`, null);
  const table = computeTable(state.clubs, state.fixtures, state.season.deductions);
  if (table[0]!.clubId === strength[0]) results.favTitles++;
  const relegated = new Set(table.slice(-3).map((r) => r.clubId));
  if (strength.slice(-3).some((id) => relegated.has(id))) results.bottomRelegated++;
  results.injuries += injuries;
  results.userEvents += userEvents;
  for (const f of state.fixtures) {
    const r = f.result!;
    results.games++;
    results.goals += r.homeGoals + r.awayGoals;
    if (r.homeGoals > r.awayGoals) results.hw++;
    else if (r.homeGoals === r.awayGoals) {
      results.dr++;
      if (r.homeGoals === 0) results.nil++;
    }
    results.reds += r.cards.filter((c) => c.type === "red").length;
  }
  for (const c of Object.values(state.clubs)) {
    results.clubSeasons++;
    if (c.finance.ruleState !== "ok") results.breaches++;
  }
}
const msPerSeason = (performance.now() - t0) / seasons;

// Manager attribute effect: same seeds, all attributes 5 vs all 20.
const pts = (s: GameState) =>
  computeTable(s.clubs, s.fixtures, s.season.deductions).find((r) => r.clubId === userClubId)!
    .points;
let low = 0;
let high = 0;
const mSeasons = Math.max(4, Math.round(seasons / 2));
for (let i = 0; i < mSeasons; i++) {
  low += pts(playSeason(`mgr-${i}`, 5).state);
  high += pts(playSeason(`mgr-${i}`, 20).state);
}
const mgrEffect = (high - low) / mSeasons;

const g = results.games;
const checks: [string, number, number, number][] = [
  ["goals per game", results.goals / g, 2.55, 2.95],
  ["home win %", (100 * results.hw) / g, 38.6, 46.6],
  ["draw %", (100 * results.dr) / g, 23.4, 31.4],
  ["away win %", (100 * (g - results.hw - results.dr)) / g, 26, 34],
  ["0-0 %", (100 * results.nil) / g, 5, 10],
  ["red cards per game", results.reds / g, 0.05, 0.2],
  ["strongest XI wins league %", (100 * results.favTitles) / seasons, 25, 60],
  ["a bottom-3 XI is relegated %", (100 * results.bottomRelegated) / seasons, 80, 100],
  ["injuries per club per season", results.injuries / results.clubSeasons, 4, 30],
  ["user events per week", results.userEvents / (seasons * 38), 0.3, 0.55],
  ["finance rule breaches %", (100 * results.breaches) / results.clubSeasons, 0, 5],
  ["manager 20 vs 5: extra points", mgrEffect, 0, 10],
  ["ms per season", msPerSeason, 0, 5000],
];
// Per-season proportions are meaningless in small samples (e.g. 0 of 4 seasons).
const PER_SEASON = new Set(["strongest XI wins league %", "a bottom-3 XI is relegated %"]);
let failed = 0;
for (const [name, value, lo, hi] of checks) {
  if (PER_SEASON.has(name) && seasons < 10) {
    console.log(
      `skip ${name.padEnd(32)} ${value.toFixed(2).padStart(8)}   (needs at least 10 seasons)`,
    );
    continue;
  }
  const ok = value >= lo && value <= hi;
  if (!ok) failed++;
  console.log(
    `${ok ? "ok  " : "FAIL"} ${name.padEnd(32)} ${value.toFixed(2).padStart(8)}   target ${lo}–${hi}`,
  );
}
process.exit(failed > 0 ? 1 : 0);
