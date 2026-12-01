import { clamp } from "../core/math.ts";
import { rngFor } from "../core/rng.ts";
import type { ActiveEvent, Club, GameState, InboxItem, Player } from "../model/types.ts";
import { managerMods, type ManagerMods } from "../manager/manager.ts";
import { addMorale } from "../people/morale.ts";
import { rollInjury } from "../people/injuries.ts";
import { bookEvent } from "../finance/finance.ts";
import { EVENT_TEMPLATES, templateById } from "./templates.ts";
import type { Effect, EventContext, EventTemplate, Target } from "./types.ts";

/** Chance per week that a club gets an event (tuned for "about one every 2–3 weeks"). */
export const EVENT_RATE = { user: 0.42, ai: 0.3 };

function nextId(state: GameState, prefix: string): string {
  state.idCounter += 1;
  return `${prefix}${state.idCounter}`;
}

/** Fills {p1}, {p2} and {club} in event text. */
export function fillText(text: string, players: Player[], club: Club): string {
  return text
    .replaceAll("{p1}", players[0]?.shortName ?? "A player")
    .replaceAll("{p2}", players[1]?.shortName ?? "a teammate")
    .replaceAll("{club}", club.name);
}

/**
 * The real-person policy, enforced in one place: sensitive templates use their neutral text
 * whenever any target is a real person.
 */
export function eventText(t: EventTemplate, players: Player[]): { title: string; text: string } {
  const neutral = t.sensitivity === "sensitive" && players.some((p) => p.real);
  return {
    title: neutral ? (t.title.neutral ?? t.title.full) : t.title.full,
    text: neutral ? (t.text.neutral ?? t.text.full) : t.text.full,
  };
}

function targetsOf(target: Target, players: Player[], squad: Player[]): Player[] {
  switch (target) {
    case "p1":
      return players.slice(0, 1);
    case "p2":
      return players.slice(1, 2);
    case "targets":
      return players;
    case "squad":
      return squad;
  }
}

export function applyEffects(
  state: GameState,
  club: Club,
  players: Player[],
  effects: Effect[],
  eventId: string,
  keepLedger: boolean,
): void {
  const squad = Object.values(state.players).filter((p) => p.clubId === club.id);
  const rng = rngFor(state.seed, "event-effects", eventId);
  const mods = keepLedger ? managerMods(state.manager) : managerMods(null);
  for (const e of effects) {
    switch (e.kind) {
      case "morale":
        for (const p of targetsOf(e.target, players, squad))
          addMorale(p, e.delta, e.reason, state.week);
        break;
      case "unavailable":
        for (const p of targetsOf(e.target, players, squad)) {
          p.state.absence = {
            reason: e.reason,
            weeksLeft: rng.int(e.weeks[0], e.weeks[1]),
            eventId,
          };
        }
        break;
      case "perf":
        for (const p of targetsOf(e.target, players, squad)) {
          p.state.perfMods.push({ value: e.value, weeksLeft: e.weeks, reason: e.reason });
        }
        break;
      case "condition":
        for (const p of targetsOf(e.target, players, squad))
          p.state.condition = clamp(p.state.condition + e.delta, 0, 100);
        break;
      case "injury":
        for (const p of targetsOf(e.target, players, squad))
          p.state.injury = rollInjury(rng, mods.injuryRecovery);
        break;
      case "attr":
        for (const p of targetsOf(e.target, players, squad))
          p.attrs[e.attr] = clamp(p.attrs[e.attr] + e.delta, 1, 20);
        break;
      case "board":
        club.board.confidence = clamp(club.board.confidence + e.delta, 0, 100);
        break;
      case "money":
        bookEvent(club, state.week, e.amount(club), e.note, keepLedger);
        break;
      case "familiarity": {
        const f = club.tactics.formationId;
        club.familiarity.formation[f] = clamp(
          (club.familiarity.formation[f] ?? 50) + e.delta,
          0,
          100,
        );
        break;
      }
      case "ownerSupport":
        club.finance.ownerSupport = Math.max(0, club.finance.ownerSupport + e.delta(club));
        break;
      case "commercial":
        club.finance.commercialBase *= e.factor;
        break;
    }
  }
}

/** Rolls this week's event for one club. User events go to the inbox; AI clubs decide at once. */
export function rollClubEvent(state: GameState, club: Club, isUser: boolean): void {
  const rng = rngFor(state.seed, "events", state.week, club.id);
  if (!rng.chance(isUser ? EVENT_RATE.user : EVENT_RATE.ai)) return;
  const squad = Object.values(state.players).filter((p) => p.clubId === club.id);
  const mods: ManagerMods = isUser ? managerMods(state.manager) : managerMods(null);
  const ctx: EventContext = { state, club, squad, week: state.week, isUser, rng, mods };

  const candidates: { t: EventTemplate; ids: string[]; w: number }[] = [];
  for (const t of EVENT_TEMPLATES) {
    if ((t.fromWeek ?? 1) > state.week) continue;
    const last = state.eventCooldowns[`${club.id}:${t.id}`];
    if (last !== undefined && state.week - last < t.cooldownWeeks) continue;
    const ids = t.select(ctx);
    if (!ids) continue;
    const players = ids.map((id) => state.players[id]!).filter(Boolean);
    const w = t.weight(ctx, players);
    if (w > 0) candidates.push({ t, ids, w });
  }
  if (candidates.length === 0) return;
  const { t, ids } = rng.weighted(
    candidates,
    candidates.map((c) => c.w),
  );
  const players = ids.map((id) => state.players[id]!);
  state.eventCooldowns[`${club.id}:${t.id}`] = state.week;

  const event: ActiveEvent = {
    id: nextId(state, "ev"),
    templateId: t.id,
    clubId: club.id,
    playerIds: ids,
    startWeek: state.week,
    status: t.choices ? "awaitingChoice" : "resolved",
    choiceId: null,
  };

  if (!isUser) {
    if (t.effects) applyEffects(state, club, players, t.effects, event.id, false);
    if (t.choices) resolveWithChoice(state, event, t.choices[t.aiChoice ?? 0]!.id, false);
    return;
  }

  state.events.push(event);
  const { title, text } = eventText(t, players);
  const item: InboxItem = {
    id: nextId(state, "in"),
    week: state.week,
    kind: "event",
    title,
    body: [fillText(text, players, club)],
    read: false,
    eventId: event.id,
    ...(t.choices
      ? { choices: t.choices.map((c) => ({ id: c.id, label: c.label, hint: c.hint })) }
      : {}),
  };
  if (t.effects) applyEffects(state, club, players, t.effects, event.id, true);
  state.inbox.unshift(item);
}

/** Applies a choice (user or AI). Returns the outcome text, or an error message. */
export function resolveWithChoice(
  state: GameState,
  event: ActiveEvent,
  choiceId: string,
  isUser: boolean,
): { ok: true; text: string } | { ok: false; error: string } {
  const t = templateById(event.templateId);
  if (!t?.choices) return { ok: false, error: "This event has no decision to make." };
  if (event.status === "resolved" && isUser)
    return { ok: false, error: "You have already decided." };
  const choice = t.choices.find((c) => c.id === choiceId);
  if (!choice) return { ok: false, error: "Unknown choice." };
  const club = state.clubs[event.clubId]!;
  const players = event.playerIds.map((id) => state.players[id]).filter((p): p is Player => !!p);
  const squad = Object.values(state.players).filter((p) => p.clubId === club.id);
  const rng = rngFor(state.seed, "event-choice", event.id);
  const mods = isUser ? managerMods(state.manager) : managerMods(null);
  const ctx: EventContext = { state, club, squad, week: state.week, isUser, rng, mods };
  const outcome = rng.weighted(
    choice.outcomes,
    choice.outcomes.map((o) => Math.max(0.01, o.weight(ctx, players))),
  );
  applyEffects(state, club, players, outcome.effects, event.id, isUser);
  event.status = "resolved";
  event.choiceId = choiceId;
  return { ok: true, text: fillText(outcome.text, players, club) };
}
