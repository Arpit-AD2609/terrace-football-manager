/**
 * The week pipeline (docs/ARCHITECTURE.md §8):
 *   planning → runTrainingAndEvents → preMatch → (user match) → completeMatchday → next week.
 * Functions here mutate the GameState they are given; commands.ts clones before calling them.
 */
import { clamp } from "../core/math.ts";
import { rngFor } from "../core/rng.ts";
import { SEASON_WEEKS } from "../model/constants.ts";
import type {
  Club,
  Fixture,
  GameState,
  InboxItem,
  MatchResultSummary,
  Player,
  TrainingPlan,
} from "../model/types.ts";
import { managerMods, addXp, narrowHint } from "../manager/manager.ts";
import { POTENTIAL_LABELS } from "../model/constants.ts";
import { trainClub } from "../training/training.ts";
import { rollClubEvent } from "../events/engine.ts";
import { assignStatuses, weeklyMorale } from "../people/morale.ts";
import { rollInjury, injuryLabel } from "../people/injuries.ts";
import { autoPick, repairLineup, validateLineup } from "../tactics/selection.ts";
import { teamFamiliarity } from "../tactics/familiarity.ts";
import { quickSim } from "../match/engine.ts";
import type { MatchInput, MatchOutcome, MatchSideInput } from "../match/types.ts";
import { NEUTRAL_MODS } from "../match/types.ts";
import { computeTable, positionOf } from "../season/table.ts";
import {
  weeklyFinance,
  checkRules,
  bookPrize,
  setBudgets,
  TIER_ECONOMICS,
} from "../finance/finance.ts";
import {
  updateConfidence,
  SACK_THRESHOLD,
  SACK_EARLIEST_WEEK,
  seasonVerdict,
  confidenceLabel,
} from "../finance/board.ts";
import { overall } from "../ratings/roleRating.ts";
import { xiStrength } from "./setup.ts";

const seasonYear = (s: GameState) => Number(s.season.startDate.slice(0, 4));

export function squadOf(state: GameState, clubId: string): Player[] {
  return Object.values(state.players).filter((p) => p.clubId === clubId);
}

export function userClub(state: GameState): Club {
  return state.clubs[state.manager.clubId]!;
}

export function fixturesOfWeek(state: GameState, week = state.week): Fixture[] {
  return state.fixtures.filter((f) => f.week === week);
}

export function userFixture(state: GameState, week = state.week): Fixture | undefined {
  const id = state.manager.clubId;
  return fixturesOfWeek(state, week).find((f) => f.homeId === id || f.awayId === id);
}

function inbox(state: GameState, item: Omit<InboxItem, "id" | "read" | "week">): void {
  state.idCounter += 1;
  state.inbox.unshift({ ...item, id: `in${state.idCounter}`, week: state.week, read: false });
  if (state.inbox.length > 120) state.inbox.length = 120;
}

const AI_FOCUS: TrainingPlan["focus"][] = [
  "tactical",
  "attacking",
  "defending",
  "recovery",
  "matchPrep",
  "fitness",
];

// ---------------------------------------------------------------------------------------------
// Stage 1: training and events
// ---------------------------------------------------------------------------------------------
export function runTrainingAndEvents(state: GameState): void {
  if (state.stage !== "planning" || state.phase !== "inSeason") return;
  const userId = state.manager.clubId;
  const mods = managerMods(state.manager);

  for (const club of Object.values(state.clubs)) {
    const isUser = club.id === userId;
    const squad = squadOf(state, club.id);
    const plan = isUser
      ? state.training
      : {
          focus: AI_FOCUS[(state.week + club.id.length) % AI_FOCUS.length]!,
          intensity: "normal" as const,
          individual: {},
        };
    const report = trainClub(club, squad, plan, {
      week: state.week,
      seasonYear: seasonYear(state),
      rng: rngFor(state.seed, "training", state.week, club.id),
      mods: isUser ? mods : null,
      detailed: isUser,
    });
    if (isUser) {
      state.lastTraining = report;
      const injuries = report.lines.filter((l) => l.injury);
      const improved = report.lines.filter((l) => l.improved.length > 0);
      inbox(state, {
        kind: "training",
        title: `Training report: week ${state.week}`,
        body: [
          `Focus: ${plan.focus}, ${plan.intensity} intensity. Team familiarity +${report.familiarityGain}.`,
          improved.length > 0
            ? `Improving: ${improved.map((l) => `${state.players[l.playerId]?.shortName} (${l.improved.join(", ")})`).join("; ")}.`
            : "No attribute changes worth reporting this week.",
          ...injuries.map((l) => `Injury: ${state.players[l.playerId]?.shortName}, ${l.injury}.`),
        ],
      });
    }
  }

  for (const club of Object.values(state.clubs)) rollClubEvent(state, club, club.id === userId);

  // AI clubs pick their teams for the weekend (with rotation).
  for (const club of Object.values(state.clubs)) {
    if (club.id === userId) continue;
    const squad = squadOf(state, club.id);
    if (state.week % 4 === 1) assignStatuses(squad, state.season.startDate);
    const pick = autoPick(squad, club.tactics.formationId, null, true);
    club.tactics = { ...club.tactics, ...pick };
  }

  repairUserLineup(state);
  state.stage = "preMatch";
}

/** Swaps unavailable players out of the user's selection and reports it in the inbox. */
export function repairUserLineup(state: GameState): void {
  const club = userClub(state);
  const { tactics, changes } = repairLineup(club.tactics, squadOf(state, club.id));
  if (changes.length === 0) return;
  club.tactics = tactics;
  inbox(state, {
    kind: "news",
    title: "Team sheet updated by your staff",
    body: [
      "Some of your selected players are unavailable, so the staff adjusted the team:",
      ...changes,
    ],
  });
}

/** Reasons the user's match can't start yet (empty when ready). */
export function preMatchIssues(state: GameState): string[] {
  const issues: string[] = [];
  if (state.stage !== "preMatch") issues.push("Run this week's training first.");
  const pending = state.events.filter(
    (e) => e.status === "awaitingChoice" && e.clubId === state.manager.clubId,
  );
  if (pending.length > 0)
    issues.push(
      `Make a decision on ${pending.length} inbox item${pending.length > 1 ? "s" : ""} first.`,
    );
  const club = userClub(state);
  issues.push(...validateLineup(club.tactics, state.players).map((i) => i.message));
  return issues;
}

// ---------------------------------------------------------------------------------------------
// Match inputs
// ---------------------------------------------------------------------------------------------
function sideInput(
  state: GameState,
  club: Club,
  isUser: boolean,
  autoManage: boolean,
): MatchSideInput {
  const ids = new Set([...club.tactics.lineup.map((l) => l.playerId), ...club.tactics.subs]);
  const fam = teamFamiliarity(
    club.familiarity.formation[club.tactics.formationId] ?? 40,
    club.familiarity.style[club.tactics.styleId] ?? 40,
  );
  return {
    clubId: club.id,
    name: club.shortName,
    players: squadOf(state, club.id)
      .filter((p) => ids.has(p.id))
      .map((p) => structuredClone(p)),
    tactics: structuredClone(club.tactics),
    familiarity: fam,
    mods: isUser ? managerMods(state.manager).match : NEUTRAL_MODS,
    autoManage,
    prepBonus: isUser && state.training.focus === "matchPrep" ? 0.02 : 0,
  };
}

export function matchSeed(state: GameState): string {
  return `${state.seed}|${state.season.label}`;
}

export function buildMatchInput(
  state: GameState,
  fixture: Fixture,
  userManages: boolean,
): MatchInput {
  const userId = state.manager.clubId;
  const home = state.clubs[fixture.homeId]!;
  const away = state.clubs[fixture.awayId]!;
  const bigGame = home.reputation >= 75 || away.reputation >= 75;
  return {
    id: fixture.id,
    home: sideInput(state, home, home.id === userId, !(userManages && home.id === userId)),
    away: sideInput(state, away, away.id === userId, !(userManages && away.id === userId)),
    bigGame,
  };
}

// ---------------------------------------------------------------------------------------------
// Stage 2: matchday
// ---------------------------------------------------------------------------------------------
function summarise(outcome: MatchOutcome): MatchResultSummary {
  const scorers: MatchResultSummary["scorers"] = [];
  const cards: MatchResultSummary["cards"] = [];
  for (const e of outcome.events) {
    if (e.kind === "chance" && e.outcome === "goal") {
      scorers.push({
        playerId: e.shooterId,
        minute: e.minute + e.added,
        side: e.side,
        ...(e.chanceType === "penalty" ? { penalty: true } : {}),
      });
    }
    if (e.kind === "card")
      cards.push({
        playerId: e.playerId,
        minute: e.minute + e.added,
        side: e.side,
        type: e.card === "yellow" ? "yellow" : "red",
      });
  }
  return {
    homeGoals: outcome.homeGoals,
    awayGoals: outcome.awayGoals,
    scorers,
    cards,
    stats: outcome.stats,
    ratings: Object.fromEntries(outcome.players.map((p) => [p.playerId, p.rating])),
    motm: outcome.motm,
  };
}

function applyOutcome(
  state: GameState,
  fixture: Fixture,
  outcome: MatchOutcome,
  minutesPlayed: Map<string, number>,
): void {
  fixture.result = summarise(outcome);
  const userId = state.manager.clubId;
  const mods = managerMods(state.manager);
  const rng = rngFor(state.seed, "post-match", fixture.id);

  for (const po of outcome.players) {
    const p = state.players[po.playerId];
    if (!p) continue;
    const s = p.stats;
    s.apps += 1;
    if (po.started) s.starts += 1;
    s.minutes += po.minutes;
    minutesPlayed.set(p.id, po.minutes);
    s.goals += po.goals;
    s.assists += po.assists;
    s.ratingSum += po.rating;
    p.state.form.push(po.rating);
    if (p.state.form.length > 5) p.state.form.shift();
    p.state.condition = po.conditionEnd;

    const conceded = po.side === "home" ? outcome.awayGoals : outcome.homeGoals;
    if (
      conceded === 0 &&
      po.minutes >= 60 &&
      ["GK", "CB", "LB", "RB", "LWB", "RWB"].includes(p.naturalPosition)
    )
      s.cleanSheets += 1;

    if (po.yellow && !po.red) {
      s.yellows += 1;
      p.state.yellowsTowardBan += 1;
      if (p.state.yellowsTowardBan >= 5) {
        p.state.yellowsTowardBan = 0;
        p.state.suspension += 1;
      }
    }
    if (po.red) {
      s.reds += 1;
      p.state.suspension += 1;
    }
    if (po.injured) {
      const recovery = p.clubId === userId ? mods.injuryRecovery : 1;
      p.state.injury = rollInjury(rng, recovery);
      if (p.clubId === userId) {
        inbox(state, {
          kind: "news",
          title: `Injury: ${p.shortName}`,
          body: [`${p.shortName} picked up an injury: ${injuryLabel(p.state.injury)}.`],
        });
      }
    }
  }
}

/** Expected points for a side from the XI strength difference (used for board and XP). */
function expectedPoints(diff: number, home: boolean): number {
  return clamp(1.35 + diff * 0.09 + (home ? 0.2 : -0.2), 0.25, 2.6);
}

/**
 * Plays every other match of the week, applies all results and moves to the next week.
 * `userOutcome` is the user's finished match (live or quick); null quick-sims it.
 */
export function completeMatchday(state: GameState, userOutcome: MatchOutcome | null): void {
  if (state.stage !== "preMatch" || state.phase !== "inSeason") return;
  const userId = state.manager.clubId;
  const week = state.week;
  const fixtures = fixturesOfWeek(state, week);
  const seed = matchSeed(state);

  // Suspensions served this week (players already banned miss this matchday).
  const banned = new Set(
    Object.values(state.players)
      .filter((p) => p.state.suspension > 0)
      .map((p) => p.id),
  );

  const strengths = new Map<string, number>();
  const minutesPlayed = new Map<string, number>();
  for (const f of fixtures) {
    const input = buildMatchInput(state, f, false);
    strengths.set(f.homeId, xiStrength(input.home.players, input.home.tactics));
    strengths.set(f.awayId, xiStrength(input.away.players, input.away.tactics));
    const isUserMatch = f.homeId === userId || f.awayId === userId;
    const outcome = isUserMatch && userOutcome ? userOutcome : quickSim(input, seed);
    applyOutcome(state, f, outcome, minutesPlayed);
  }
  for (const id of banned) {
    const p = state.players[id];
    if (p && p.state.suspension > 0) p.state.suspension -= 1;
  }

  // Club form, morale, finance.
  for (const f of fixtures) {
    const r = f.result!;
    for (const side of ["home", "away"] as const) {
      const club = state.clubs[side === "home" ? f.homeId : f.awayId]!;
      const gf = side === "home" ? r.homeGoals : r.awayGoals;
      const ga = side === "home" ? r.awayGoals : r.homeGoals;
      const res = gf > ga ? "W" : gf === ga ? "D" : "L";
      club.form.push(res);
      if (club.form.length > 5) club.form.shift();
      const squad = squadOf(state, club.id);
      const isUser = club.id === userId;
      const m = managerMods(isUser ? state.manager : null);
      const played: Record<string, number> = {};
      for (const p of squad) played[p.id] = minutesPlayed.get(p.id) ?? 0;
      weeklyMorale(squad, week, res, r.ratings, played, {
        moraleRecovery: m.moraleRecovery,
        egoTolerance: m.egoTolerance,
      });
      for (const p of squad) {
        p.state.perfMods = p.state.perfMods
          .map((x) => ({ ...x, weeksLeft: x.weeksLeft - 1 }))
          .filter((x) => x.weeksLeft > 0);
      }
      weeklyFinance(club, week, side === "home", isUser);
    }
  }

  const table = computeTable(state.clubs, state.fixtures, state.season.deductions);

  // Finance rules at the halfway point and at the end of the season.
  if (week === 19 || week === SEASON_WEEKS) {
    for (const club of Object.values(state.clubs)) {
      const check = checkRules(club, week);
      if (check.state !== club.finance.ruleState) {
        club.finance.ruleState = check.state;
        if (check.deduction > 0)
          state.season.deductions[club.id] =
            (state.season.deductions[club.id] ?? 0) + check.deduction;
        if (club.id === userId && check.message) {
          club.board.confidence = clamp(club.board.confidence - 10, 0, 100);
          inbox(state, {
            kind: "finance",
            title: "Message from the finance director",
            body: [check.message],
          });
        }
      }
    }
  }

  // Board confidence and manager XP for the user's club.
  const uf = userFixture(state, week);
  const club = userClub(state);
  if (uf?.result) {
    const home = uf.homeId === userId;
    const gf = home ? uf.result.homeGoals : uf.result.awayGoals;
    const ga = home ? uf.result.awayGoals : uf.result.homeGoals;
    const points = gf > ga ? 3 : gf === ga ? 1 : 0;
    const oppId = home ? uf.awayId : uf.homeId;
    const diff = (strengths.get(userId) ?? 70) - (strengths.get(oppId) ?? 70);
    const position = positionOf(table, userId);
    const before = club.board.confidence;
    updateConfidence(club.board, points, -diff, position, week);

    const exp = expectedPoints(diff, home);
    let xp = points === 3 ? 30 : points === 1 ? 12 : 4;
    xp += Math.max(0, (points - exp) * 12);
    if (ga === 0) xp += 5;
    if (points === 3 && state.clubs[oppId]!.tier === "elite") xp += 25;
    if (club.form.length >= 3 && club.form.slice(-3).every((r) => r === "W")) xp += 15;
    const gained = addXp(state.manager, xp);
    if (gained > 0) {
      inbox(state, {
        kind: "manager",
        title: gained > 1 ? `${gained} new skill points` : "New skill point",
        body: ["Your experience is growing. Spend skill points on page 600."],
      });
    }
    const opp = state.clubs[oppId]!;
    inbox(state, {
      kind: "match",
      title: `${home ? club.shortName : opp.shortName} ${uf.result.homeGoals}–${uf.result.awayGoals} ${home ? opp.shortName : club.shortName}`,
      body: [
        `Board confidence: ${confidenceLabel(club.board.confidence)} (${before < club.board.confidence ? "up" : before > club.board.confidence ? "down" : "unchanged"}).`,
        `You are ${ordinal(position)} in the table.`,
      ],
    });
    if (week >= SACK_EARLIEST_WEEK && club.board.confidence < SACK_THRESHOLD) {
      state.phase = "sacked";
      state.manager.sacked = true;
      inbox(state, {
        kind: "board",
        title: "You have been sacked",
        body: [
          `The board has lost faith and relieved ${state.manager.name} of their duties.`,
          "Start a new career from the title screen.",
        ],
      });
      return;
    }
  }

  state.week += 1;
  state.stage = "planning";
  if (state.week > SEASON_WEEKS) endSeason(state);
}

export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

// ---------------------------------------------------------------------------------------------
// Season end
// ---------------------------------------------------------------------------------------------
function endSeason(state: GameState): void {
  const table = computeTable(state.clubs, state.fixtures, state.season.deductions);
  const userId = state.manager.clubId;
  for (const row of table) {
    const club = state.clubs[row.clubId]!;
    const pos = positionOf(table, club.id);
    bookPrize(club, SEASON_WEEKS, pos, club.id === userId);
    club.finance.pastResults.push(club.finance.seasonResult);
    setBudgets(club.finance, TIER_ECONOMICS[club.tier].running);
  }
  const club = userClub(state);
  const position = positionOf(table, userId);
  const row = table.find((r) => r.clubId === userId)!;
  const { verdict, met, margin } = seasonVerdict(club, position);

  const before = state.manager.xp;
  addXp(state.manager, met ? 200 + Math.max(0, margin) * 40 : 60);
  state.manager.reputation = clamp(state.manager.reputation + margin * 2 + (met ? 6 : -4), 1, 100);
  state.manager.seasonsManaged += 1;
  state.manager.hintRange = narrowHint(state.manager, state.seed, state.manager.seasonsManaged);

  const players = Object.values(state.players);
  const withApps = players.filter((p) => p.stats.apps >= 15);
  const topScorer = [...players].sort((a, b) => b.stats.goals - a.stats.goals)[0] ?? null;
  const topAssists = [...players].sort((a, b) => b.stats.assists - a.stats.assists)[0] ?? null;
  const best =
    [...withApps].sort(
      (a, b) => b.stats.ratingSum / b.stats.apps - a.stats.ratingSum / a.stats.apps,
    )[0] ?? null;
  const yourBest =
    [...withApps.filter((p) => p.clubId === userId)].sort(
      (a, b) => b.stats.ratingSum / b.stats.apps - a.stats.ratingSum / a.stats.apps,
    )[0] ?? null;
  const improvers = squadOf(state, userId)
    .map((p) => ({
      playerId: p.id,
      from: state.seasonStartOverall[p.id] ?? overall(p),
      to: overall(p),
    }))
    .filter((x) => x.to > x.from)
    .sort((a, b) => b.to - b.from - (a.to - a.from))
    .slice(0, 5);

  state.summary = {
    label: state.season.label,
    position,
    points: row.points,
    objective: club.board.objective,
    verdict,
    awards: [
      {
        title: "Golden boot",
        playerId: topScorer?.id ?? null,
        value: `${topScorer?.stats.goals ?? 0} goals`,
      },
      {
        title: "Most assists",
        playerId: topAssists?.id ?? null,
        value: `${topAssists?.stats.assists ?? 0} assists`,
      },
      {
        title: "Player of the season",
        playerId: best?.id ?? null,
        value: best ? `avg ${(best.stats.ratingSum / best.stats.apps).toFixed(2)}` : "-",
      },
      {
        title: "Your player of the season",
        playerId: yourBest?.id ?? null,
        value: yourBest
          ? `avg ${(yourBest.stats.ratingSum / yourBest.stats.apps).toFixed(2)}`
          : "-",
      },
    ],
    improvers,
    xpEarned: state.manager.xp - before,
  };
  state.phase = "seasonEnd";
  const [lo, hi] = state.manager.hintRange;
  inbox(state, {
    kind: "board",
    title: "End of season review",
    body: [
      `You finished ${ordinal(position)} with ${row.points} points. Objective: ${club.board.objective.label.toLowerCase()}.`,
      verdict,
      lo === hi
        ? `The consensus is clear: pundits see you as ${POTENTIAL_LABELS[lo]} material.`
        : `Pundits now rate you somewhere between ${POTENTIAL_LABELS[lo]} and ${POTENTIAL_LABELS[hi]}.`,
    ],
  });
}
