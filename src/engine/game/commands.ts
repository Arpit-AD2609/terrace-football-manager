/**
 * Commands: the only way the UI changes game state. Each command works on a clone, validates its
 * input and returns either the new state or a readable error (never throws on rule violations).
 */
import { clamp } from "../core/math.ts";
import { rngFor } from "../core/rng.ts";
import type { GameState, IndividualFocus, TeamTactics, TrainingPlan } from "../model/types.ts";
import type { MatchOutcome } from "../match/types.ts";
import { FORMATIONS, FORMATION_IDS } from "../tactics/formations.ts";
import { ROLES, ROLE_IDS } from "../tactics/roles.ts";
import { STYLES, STYLE_IDS, INSTRUCTION_KEYS } from "../tactics/styles.ts";
import { autoPick, MAX_SUBS } from "../tactics/selection.ts";
import { resolveWithChoice } from "../events/engine.ts";
import { managerMods, spendSkillPoint, type SpendTarget } from "../manager/manager.ts";
import { talkToPlayer, TALK_COOLDOWN_WEEKS, type TalkTopic } from "../people/morale.ts";
import {
  completeMatchday,
  preMatchIssues,
  repairUserLineup,
  runTrainingAndEvents,
  squadOf,
  userClub,
} from "./week.ts";
import { M } from "../finance/finance.ts";

export type CommandResult =
  { ok: true; state: GameState; message?: string } | { ok: false; error: string };

const clone = (s: GameState): GameState => structuredClone(s);

export function setTactics(state: GameState, tactics: TeamTactics): CommandResult {
  if (!FORMATION_IDS.includes(tactics.formationId))
    return { ok: false, error: "Unknown formation." };
  if (!STYLE_IDS.includes(tactics.styleId)) return { ok: false, error: "Unknown playstyle." };
  const formation = FORMATIONS[tactics.formationId];
  if (tactics.lineup.length !== formation.slots.length)
    return { ok: false, error: "The line-up doesn't match the formation." };
  for (const key of INSTRUCTION_KEYS) {
    const v = tactics.instructions[key];
    if (!Number.isInteger(v) || v < 1 || v > 5)
      return { ok: false, error: "Team instructions must be between 1 and 5." };
  }
  const clubId = state.manager.clubId;
  const ids = [
    ...tactics.lineup.map((l) => l.playerId).filter((x): x is string => !!x),
    ...tactics.subs,
  ];
  for (const id of ids) {
    if (state.players[id]?.clubId !== clubId)
      return { ok: false, error: "You can only pick players from your own squad." };
  }
  if (new Set(ids).size !== ids.length)
    return { ok: false, error: "A player can only be picked once." };
  if (tactics.subs.length > MAX_SUBS)
    return { ok: false, error: `Name at most ${MAX_SUBS} substitutes.` };
  for (const [i, entry] of tactics.lineup.entries()) {
    if (
      !ROLE_IDS.includes(entry.roleId) ||
      !ROLES[entry.roleId].positions.includes(formation.slots[i]!.position)
    ) {
      return {
        ok: false,
        error: `The role in slot ${i + 1} doesn't fit a ${formation.slots[i]!.position}.`,
      };
    }
  }

  const next = clone(state);
  const club = userClub(next);
  const mods = managerMods(next.manager);
  // Changing formation or style costs familiarity in the new setup (less with Adaptability).
  if (
    tactics.formationId !== club.tactics.formationId &&
    (club.familiarity.formation[tactics.formationId] ?? 0) === 0
  ) {
    club.familiarity.formation[tactics.formationId] = clamp(40 / mods.changePenalty, 20, 70);
  }
  if (
    tactics.styleId !== club.tactics.styleId &&
    (club.familiarity.style[tactics.styleId] ?? 0) === 0
  ) {
    club.familiarity.style[tactics.styleId] = clamp(40 / mods.changePenalty, 20, 70);
  }
  club.tactics = structuredClone(tactics);
  return { ok: true, state: next };
}

export function autoPickTeam(state: GameState, keepRoles: boolean): CommandResult {
  const club = userClub(state);
  const pick = autoPick(
    squadOf(state, club.id),
    club.tactics.formationId,
    keepRoles ? club.tactics.lineup.map((l) => l.roleId) : null,
  );
  return setTactics(state, { ...club.tactics, ...pick });
}

export function applyStylePreset(
  tactics: TeamTactics,
  styleId: (typeof STYLE_IDS)[number],
): TeamTactics {
  return { ...tactics, styleId, instructions: { ...STYLES[styleId].instructions } };
}

export function setTrainingPlan(state: GameState, plan: TrainingPlan): CommandResult {
  const focuses: TrainingPlan["focus"][] = [
    "tactical",
    "attacking",
    "defending",
    "fitness",
    "recovery",
    "matchPrep",
  ];
  if (!focuses.includes(plan.focus)) return { ok: false, error: "Unknown training focus." };
  if (!["light", "normal", "hard"].includes(plan.intensity))
    return { ok: false, error: "Unknown intensity." };
  const individual: Record<string, IndividualFocus> = {};
  for (const [id, focus] of Object.entries(plan.individual)) {
    if (state.players[id]?.clubId !== state.manager.clubId) continue;
    if (focus.kind === "role" && !ROLE_IDS.includes(focus.roleId))
      return { ok: false, error: "Unknown role." };
    if (focus.kind !== "none") individual[id] = focus;
  }
  const next = clone(state);
  next.training = { focus: plan.focus, intensity: plan.intensity, individual };
  return { ok: true, state: next };
}

/** Continue (planning): runs this week's training and events. */
export function runTraining(state: GameState): CommandResult {
  if (state.phase !== "inSeason") return { ok: false, error: "The season is over." };
  if (state.stage !== "planning")
    return { ok: false, error: "Training has already been done this week." };
  const next = clone(state);
  runTrainingAndEvents(next);
  return { ok: true, state: next };
}

/** Continue (pre-match): finishes the week with the user's match result (null = quick-sim). */
export function playMatchday(state: GameState, userOutcome: MatchOutcome | null): CommandResult {
  const issues = preMatchIssues(state);
  if (issues.length > 0) return { ok: false, error: issues[0]! };
  const next = clone(state);
  completeMatchday(next, userOutcome);
  return { ok: true, state: next };
}

export function answerEvent(state: GameState, eventId: string, choiceId: string): CommandResult {
  const next = clone(state);
  const event = next.events.find((e) => e.id === eventId && e.clubId === next.manager.clubId);
  if (!event) return { ok: false, error: "That decision is no longer pending." };
  const res = resolveWithChoice(next, event, choiceId, true);
  if (!res.ok) return { ok: false, error: res.error };
  repairUserLineup(next);
  const item = next.inbox.find((i) => i.eventId === eventId);
  if (item) {
    item.chosen = choiceId;
    item.outcome = [res.text];
    item.read = true;
  }
  return { ok: true, state: next, message: res.text };
}

export function markRead(state: GameState, itemId: string): CommandResult {
  const next = clone(state);
  const item = next.inbox.find((i) => i.id === itemId);
  if (item) item.read = true;
  return { ok: true, state: next };
}

export function talk(state: GameState, playerId: string, topic: TalkTopic): CommandResult {
  const p = state.players[playerId];
  if (!p || p.clubId !== state.manager.clubId)
    return { ok: false, error: "You can only talk to your own players." };
  if (state.week - p.state.lastTalkWeek < TALK_COOLDOWN_WEEKS) {
    return { ok: false, error: `You spoke to ${p.shortName} recently. Give it a few weeks.` };
  }
  const next = clone(state);
  const player = next.players[playerId]!;
  const roll = rngFor(next.seed, "talk", playerId, next.week, topic).next();
  const res = talkToPlayer(player, topic, next.week, roll, managerMods(next.manager).conversation);
  return { ok: true, state: next, message: res.message };
}

export function spendPoint(state: GameState, target: SpendTarget): CommandResult {
  const next = clone(state);
  const err = spendSkillPoint(next.manager, target);
  return err ? { ok: false, error: err } : { ok: true, state: next };
}

export type BoardRequest = "budget" | "facilities";

/** Ask the board for more money. Success depends on finances, relationship and Negotiation. */
export function askBoard(state: GameState, request: BoardRequest): CommandResult {
  const club = userClub(state);
  if (state.week - club.board.lastRequestWeek < 6) {
    return {
      ok: false,
      error: "You asked the board recently. They expect you to wait a few weeks.",
    };
  }
  const next = clone(state);
  const c = userClub(next);
  c.board.lastRequestWeek = next.week;
  const healthy = c.finance.ruleState === "ok" && c.finance.balance > 0;
  const chance = clamp(
    (healthy ? 0.45 : 0.1) +
      (c.board.relationship - 50) / 200 +
      (c.board.confidence - 50) / 250 +
      managerMods(next.manager).board,
    0.05,
    0.9,
  );
  const success = rngFor(next.seed, "board", next.week, request).chance(chance);
  let message: string;
  if (success) {
    if (request === "budget") {
      const amount = Math.round((c.finance.budgets.transfer * 0.15 + 2 * M) / (0.5 * M)) * 0.5 * M;
      c.finance.budgets.transfer += amount;
      message = `The board agrees to add €${(amount / M).toFixed(1)}m to the transfer budget for the next window.`;
    } else {
      c.finance.balance -= 3 * M;
      c.finance.ledger.push({
        week: next.week,
        category: "event",
        amount: -3 * M,
        note: "Training facility upgrade",
      });
      next.manager.attrs.fitnessCoaching = Math.min(next.manager.attrs.fitnessCoaching + 1, 20);
      message =
        "The board approves a €3m upgrade to the training facilities (+1 Fitness coaching).";
    }
    c.board.relationship = clamp(c.board.relationship + 2, 0, 100);
  } else {
    c.board.relationship = clamp(c.board.relationship - 4, 0, 100);
    message = healthy
      ? "The board turns down your request. They want to see results first."
      : "The board refuses: the club's finances can't support it right now.";
  }
  next.idCounter += 1;
  next.inbox.unshift({
    id: `in${next.idCounter}`,
    week: next.week,
    kind: "board",
    title: "Board response",
    body: [message],
    read: false,
  });
  return { ok: true, state: next, message };
}
