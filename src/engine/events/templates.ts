/**
 * Event templates (docs/PRODUCT.md §3.7). Original writing for Terrace.
 *
 * Tone rule: personal-life events are written with care and never played for laughs.
 * Real-person rule (PRODUCT §8): templates marked "sensitive" carry a neutral version of their
 * title and text, which is always used when a target is a real person. The gameplay is the same.
 */
import { mean } from "../core/math.ts";
import type { Player } from "../model/types.ts";
import { overall } from "../ratings/roleRating.ts";
import type { EventContext, EventTemplate } from "./types.ts";
import { M } from "../finance/finance.ts";

// ---------------------------------------------------------------------------------------------
// Selectors
// ---------------------------------------------------------------------------------------------
const available = (ctx: EventContext) =>
  ctx.squad.filter((p) => !p.state.injury && !p.state.absence);
const ageOf = (ctx: EventContext, p: Player) =>
  Number(ctx.state.season.startDate.slice(0, 4)) - Number(p.birthDate.slice(0, 4));

function pick(ctx: EventContext, players: Player[], weight: (p: Player) => number): Player | null {
  const pool = players.filter((p) => weight(p) > 0);
  if (pool.length === 0) return null;
  return ctx.rng.weighted(pool, pool.map(weight));
}

const one = (
  ctx: EventContext,
  filter: (p: Player) => boolean,
  weight: (p: Player) => number = () => 1,
): string[] | null => {
  const p = pick(ctx, available(ctx).filter(filter), weight);
  return p ? [p.id] : null;
};

const form = (p: Player) => (p.state.form.length ? mean(p.state.form) : 6.5);
const clubLost = (ctx: EventContext, n: number) =>
  ctx.club.form.slice(-n).length === n && ctx.club.form.slice(-n).every((r) => r === "L");
const clubWon = (ctx: EventContext, n: number) =>
  ctx.club.form.slice(-n).length === n && ctx.club.form.slice(-n).every((r) => r === "W");

const p0 = (players: Player[]) => players[0]!;

// ---------------------------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------------------------
export const EVENT_TEMPLATES: EventTemplate[] = [
  {
    id: "trainingScuffle",
    category: "squad",
    sensitivity: "normal",
    title: { full: "Training ground scuffle" },
    text: {
      full: "{p1} and {p2} clashed after Tuesday's session. Staff separated them quickly, but the rest of the squad noticed.",
    },
    select: (ctx) => {
      const pool = available(ctx);
      const a = pick(ctx, pool, (p) => Math.max(0.2, 21 - p.personality.temperament));
      if (!a) return null;
      const b = pick(
        ctx,
        pool.filter((p) => p.id !== a.id),
        (p) => Math.max(0.2, 21 - p.personality.temperament),
      );
      return b ? [a.id, b.id] : null;
    },
    weight: (_c, ps) => (ps.some((p) => p.personality.temperament <= 8) ? 1.4 : 0.6),
    choices: [
      {
        id: "fine",
        label: "Fine both players.",
        hint: "Discipline holds. Both unhappy.",
        outcomes: [
          {
            weight: () => 1,
            effects: [
              {
                kind: "morale",
                target: "targets",
                delta: -6,
                reason: "Fined after a training-ground scuffle",
              },
              { kind: "money", amount: () => 0.1 * M, note: "Player fines" },
            ],
            text: "The fines are paid without complaint in public, if not in private.",
          },
        ],
      },
      {
        id: "talk",
        label: "Speak to them together.",
        hint: "Depends on your man-management.",
        outcomes: [
          {
            weight: (ctx) => 0.55 + ctx.mods.conversation,
            effects: [
              {
                kind: "morale",
                target: "targets",
                delta: 4,
                reason: "Cleared the air with a teammate",
              },
            ],
            text: "They shake hands. The squad seems closer for it.",
          },
          {
            weight: () => 0.45,
            effects: [
              { kind: "morale", target: "targets", delta: -4, reason: "Still resents a teammate" },
              {
                kind: "morale",
                target: "squad",
                delta: -1,
                reason: "Tension in the dressing room",
              },
            ],
            text: "The meeting goes badly. The atmosphere around the training ground is frosty.",
          },
        ],
      },
      {
        id: "ignore",
        label: "Let it go.",
        hint: "Quietest now. Could happen again.",
        outcomes: [
          {
            weight: () => 0.6,
            effects: [],
            text: "It blows over.",
          },
          {
            weight: () => 0.4,
            effects: [
              { kind: "morale", target: "squad", delta: -2, reason: "Senses a lack of discipline" },
            ],
            text: "Some senior players feel the manager should have stepped in.",
          },
        ],
      },
    ],
    aiChoice: 0,
    cooldownWeeks: 8,
  },
  {
    id: "fluOutbreak",
    category: "health",
    sensitivity: "normal",
    title: { full: "Illness in the camp" },
    text: {
      full: "A stomach bug is going round the squad. {p1} and {p2} are already feeling rough.",
    },
    select: (ctx) => {
      const pool = ctx.rng.shuffle(available(ctx));
      return pool.length >= 2 ? [pool[0]!.id, pool[1]!.id] : null;
    },
    weight: (ctx) => (ctx.week >= 14 && ctx.week <= 26 ? 1.5 : 0.5),
    choices: [
      {
        id: "isolate",
        label: "Send them home and keep them apart.",
        hint: "Both miss the next match. It shouldn't spread.",
        outcomes: [
          {
            weight: () => 1,
            effects: [{ kind: "unavailable", target: "targets", weeks: [1, 1], reason: "Illness" }],
            text: "Both players stay at home for the week. Nobody else falls ill.",
          },
        ],
      },
      {
        id: "carryOn",
        label: "Carry on as normal.",
        hint: "Both available, but it may spread.",
        outcomes: [
          {
            weight: () => 0.5,
            effects: [{ kind: "condition", target: "targets", delta: -15 }],
            text: "They train, but look drained.",
          },
          {
            weight: () => 0.5,
            effects: [
              { kind: "condition", target: "squad", delta: -8 },
              { kind: "condition", target: "targets", delta: -15 },
            ],
            text: "The bug spreads through the squad. Legs are heavy all week.",
          },
        ],
      },
    ],
    aiChoice: 0,
    cooldownWeeks: 10,
  },
  {
    id: "homesick",
    category: "personal",
    sensitivity: "normal",
    title: { full: "Homesickness" },
    text: {
      full: "{p1} is struggling to settle so far from home. Staff say he has been quiet and withdrawn.",
    },
    select: (ctx) =>
      one(
        ctx,
        (p) =>
          !["England", "Wales", "Scotland", "Ireland", "Northern Ireland"].includes(
            p.nationality,
          ) && ageOf(ctx, p) <= 24,
        (p) => Math.max(0.3, 21 - p.personality.adaptability),
      ),
    weight: () => 0.8,
    choices: [
      {
        id: "family",
        label: "Fly his family over for a visit.",
        hint: "Costs a little. Likely to help.",
        outcomes: [
          {
            weight: () => 0.8,
            effects: [
              {
                kind: "morale",
                target: "p1",
                delta: 10,
                reason: "Family visit lifted his spirits",
              },
              { kind: "money", amount: () => -0.05 * M, note: "Family travel for a player" },
            ],
            text: "{p1} is all smiles after the visit.",
          },
          {
            weight: () => 0.2,
            effects: [
              { kind: "money", amount: () => -0.05 * M, note: "Family travel for a player" },
            ],
            text: "The visit helps a little, but {p1} still misses home.",
          },
        ],
      },
      {
        id: "leave",
        label: "Give him a few days at home.",
        hint: "He misses a match but returns refreshed.",
        outcomes: [
          {
            weight: () => 1,
            effects: [
              { kind: "unavailable", target: "p1", weeks: [1, 1], reason: "Short trip home" },
              { kind: "morale", target: "p1", delta: 14, reason: "Grateful for time at home" },
            ],
            text: "{p1} flies home and promises to come back ready.",
          },
        ],
      },
      {
        id: "toughen",
        label: "Tell him he needs to adapt.",
        hint: "Works on resilient characters only.",
        outcomes: [
          {
            weight: (_c, ps) => p0(ps).personality.resilience / 20,
            effects: [{ kind: "morale", target: "p1", delta: 3, reason: "Determined to settle" }],
            text: "{p1} takes the message on board.",
          },
          {
            weight: (_c, ps) => 1 - p0(ps).personality.resilience / 20,
            effects: [
              {
                kind: "morale",
                target: "p1",
                delta: -10,
                reason: "Feels unsupported while homesick",
              },
            ],
            text: "{p1} feels the club doesn't care. His mood worsens.",
          },
        ],
      },
    ],
    aiChoice: 0,
    cooldownWeeks: 12,
  },
  {
    id: "newBaby",
    category: "personal",
    sensitivity: "normal",
    title: { full: "Congratulations" },
    text: { full: "{p1} and his partner are expecting their first child any day now." },
    select: (ctx) => one(ctx, (p) => ageOf(ctx, p) >= 23 && ageOf(ctx, p) <= 35),
    weight: () => 0.7,
    choices: [
      {
        id: "leave",
        label: "Give him paternity leave this week.",
        hint: "Misses one match. Very grateful.",
        outcomes: [
          {
            weight: () => 1,
            effects: [
              { kind: "unavailable", target: "p1", weeks: [1, 1], reason: "Paternity leave" },
              { kind: "morale", target: "p1", delta: 15, reason: "Became a father" },
            ],
            text: "A healthy baby arrives. {p1} will be back next week, beaming.",
          },
        ],
      },
      {
        id: "play",
        label: "Ask him to be available if possible.",
        hint: "He plays, but may resent it.",
        outcomes: [
          {
            weight: () => 0.5,
            effects: [{ kind: "morale", target: "p1", delta: 8, reason: "Became a father" }],
            text: "The baby arrives on Thursday and {p1} is back in training on Friday.",
          },
          {
            weight: () => 0.5,
            effects: [
              {
                kind: "morale",
                target: "p1",
                delta: -6,
                reason: "Felt pressured to leave his family",
              },
            ],
            text: "{p1} is available, but clearly unhappy about missing time at home.",
          },
        ],
      },
    ],
    aiChoice: 0,
    cooldownWeeks: 6,
  },
  {
    id: "goalDrought",
    category: "form",
    sensitivity: "normal",
    title: { full: "Goal drought" },
    text: { full: "{p1} hasn't scored in his last five appearances, and the media have noticed." },
    select: (ctx) =>
      one(
        ctx,
        (p) =>
          ["ST", "AM", "LW", "RW"].includes(p.naturalPosition) &&
          p.stats.apps >= 5 &&
          p.state.form.length >= 5 &&
          p.stats.goals <= Math.floor(p.stats.apps / 6),
      ),
    weight: () => 1,
    fromWeek: 6,
    choices: [
      {
        id: "back",
        label: "Back him publicly.",
        hint: "Builds confidence.",
        outcomes: [
          {
            weight: (ctx) => 0.7 + ctx.mods.conversation,
            effects: [
              { kind: "morale", target: "p1", delta: 8, reason: "Publicly backed by the manager" },
              { kind: "perf", target: "p1", value: 1.03, weeks: 2, reason: "Confidence restored" },
            ],
            text: "{p1} says the support means a lot.",
          },
          {
            weight: () => 0.3,
            effects: [],
            text: "The words help a little; only a goal will fix it.",
          },
        ],
      },
      {
        id: "extra",
        label: "Extra finishing sessions.",
        hint: "Slow but steady.",
        outcomes: [
          {
            weight: () => 1,
            effects: [
              { kind: "attr", target: "p1", attr: "finishing", delta: 0.4 },
              { kind: "condition", target: "p1", delta: -5 },
            ],
            text: "{p1} stays behind every day this week.",
          },
        ],
      },
      {
        id: "drop",
        label: "Drop him for a match.",
        hint: "Sends a message.",
        outcomes: [
          {
            weight: (_c, ps) =>
              (p0(ps).personality.professionalism + p0(ps).personality.resilience) / 40,
            effects: [
              { kind: "unavailable", target: "p1", weeks: [1, 1], reason: "Dropped" },
              { kind: "morale", target: "p1", delta: -3, reason: "Dropped for poor form" },
              {
                kind: "perf",
                target: "p1",
                value: 1.04,
                weeks: 3,
                reason: "Determined to win his place back",
              },
            ],
            text: "{p1} accepts the decision and promises to respond.",
          },
          {
            weight: (_c, ps) =>
              1 - (p0(ps).personality.professionalism + p0(ps).personality.resilience) / 40,
            effects: [
              { kind: "unavailable", target: "p1", weeks: [1, 1], reason: "Dropped" },
              { kind: "morale", target: "p1", delta: -12, reason: "Furious at being dropped" },
            ],
            text: "{p1} is furious and lets everyone know it.",
          },
        ],
      },
    ],
    aiChoice: 0,
    cooldownWeeks: 6,
  },
  {
    id: "confidenceSurge",
    category: "form",
    sensitivity: "normal",
    title: { full: "Flying" },
    text: { full: "{p1} is in the form of his life. Everything he touches is coming off." },
    select: (ctx) => one(ctx, (p) => p.state.form.length >= 3 && form(p) >= 7.4),
    weight: () => 1.2,
    effects: [
      { kind: "morale", target: "p1", delta: 8, reason: "Brimming with confidence" },
      { kind: "perf", target: "p1", value: 1.03, weeks: 2, reason: "On a hot streak" },
    ],
    cooldownWeeks: 5,
    fromWeek: 4,
  },
  {
    id: "agentTalk",
    category: "career",
    sensitivity: "normal",
    title: { full: "Agent stirs speculation" },
    text: {
      full: "{p1}'s agent has told reporters that 'several bigger clubs' are watching his client.",
    },
    select: (ctx) =>
      one(
        ctx,
        (p) => p.personality.ego >= 11 && overall(p) >= 70,
        (p) => p.personality.ego,
      ),
    weight: () => 0.8,
    fromWeek: 3,
    choices: [
      {
        id: "reassure",
        label: "Tell him he's central to your plans.",
        hint: "Depends on how much he trusts you.",
        outcomes: [
          {
            weight: (ctx) => 0.6 + ctx.mods.conversation,
            effects: [
              { kind: "morale", target: "p1", delta: 6, reason: "Feels valued by the manager" },
            ],
            text: "{p1} says he's happy and focused.",
          },
          {
            weight: () => 0.4,
            effects: [
              { kind: "morale", target: "p1", delta: -4, reason: "Distracted by transfer talk" },
            ],
            text: "{p1} is noncommittal. The speculation continues.",
          },
        ],
      },
      {
        id: "notForSale",
        label: "Say publicly: he is not for sale.",
        hint: "The board likes it. He may not.",
        outcomes: [
          {
            weight: (_c, ps) => (p0(ps).personality.ego > 14 ? 0.3 : 0.7),
            effects: [
              { kind: "board", delta: 2 },
              {
                kind: "morale",
                target: "p1",
                delta: 3,
                reason: "Flattered by the manager's stance",
              },
            ],
            text: "The statement settles things for now.",
          },
          {
            weight: (_c, ps) => (p0(ps).personality.ego > 14 ? 0.7 : 0.3),
            effects: [
              { kind: "board", delta: 2 },
              { kind: "morale", target: "p1", delta: -8, reason: "Feels he's being held back" },
            ],
            text: "{p1} feels his ambitions are being ignored.",
          },
        ],
      },
      {
        id: "ignore",
        label: "Ignore it.",
        hint: "Let the noise die down.",
        outcomes: [
          { weight: () => 0.5, effects: [], text: "The story fades." },
          {
            weight: () => 0.5,
            effects: [
              { kind: "morale", target: "p1", delta: -5, reason: "Unsettled by transfer rumours" },
            ],
            text: "The rumours rumble on and {p1} seems distracted.",
          },
        ],
      },
    ],
    aiChoice: 0,
    cooldownWeeks: 10,
  },
  {
    id: "playingTimeUnrest",
    category: "career",
    sensitivity: "normal",
    title: { full: "Unhappy on the bench" },
    text: { full: "{p1} has asked to see you. He feels he isn't getting the minutes he deserves." },
    select: (ctx) =>
      one(
        ctx,
        (p) =>
          p.state.recentMinutes.length >= 3 &&
          mean(p.state.recentMinutes) < 30 &&
          overall(p) >= 62 &&
          p.state.morale < 60,
        (p) => p.personality.ego,
      ),
    weight: () => 1.2,
    fromWeek: 5,
    choices: [
      {
        id: "chance",
        label: "Promise him a chance soon.",
        hint: "He'll expect to start.",
        outcomes: [
          {
            weight: () => 1,
            effects: [
              { kind: "morale", target: "p1", delta: 10, reason: "Promised a chance in the team" },
            ],
            text: "{p1} leaves the meeting looking happier.",
          },
        ],
      },
      {
        id: "explain",
        label: "Explain where he stands.",
        hint: "Honest. Depends on him.",
        outcomes: [
          {
            weight: (ctx, ps) =>
              0.45 + ctx.mods.conversation + (10 - p0(ps).personality.ego) * 0.03,
            effects: [{ kind: "morale", target: "p1", delta: 4, reason: "Understands his role" }],
            text: "{p1} accepts your reasoning.",
          },
          {
            weight: () => 0.5,
            effects: [
              { kind: "morale", target: "p1", delta: -7, reason: "Disagrees with his role" },
            ],
            text: "{p1} disagrees and leaves frustrated.",
          },
        ],
      },
      {
        id: "fight",
        label: "Tell him to fight for his place.",
        hint: "Could motivate him, or not.",
        outcomes: [
          {
            weight: (_c, ps) => p0(ps).personality.professionalism / 20,
            effects: [
              {
                kind: "perf",
                target: "p1",
                value: 1.03,
                weeks: 3,
                reason: "Fighting for his place",
              },
            ],
            text: "{p1} trains like a man possessed.",
          },
          {
            weight: (_c, ps) => 1 - p0(ps).personality.professionalism / 20,
            effects: [{ kind: "morale", target: "p1", delta: -8, reason: "Feels ignored" }],
            text: "{p1} sulks through the week.",
          },
        ],
      },
    ],
    aiChoice: 1,
    cooldownWeeks: 6,
  },
  {
    id: "leaderBacksManager",
    category: "squad",
    sensitivity: "normal",
    title: { full: "Leader in the dressing room" },
    text: {
      full: "{p1} spoke up in the dressing room this week, backing the manager and demanding more from the group.",
    },
    select: (ctx) => one(ctx, (p) => p.personality.professionalism >= 14 && ageOf(ctx, p) >= 28),
    weight: (ctx) => (clubLost(ctx, 2) ? 1.6 : 0.5),
    effects: [{ kind: "morale", target: "squad", delta: 3, reason: "Inspired by a team leader" }],
    cooldownWeeks: 8,
  },
  {
    id: "nightOut",
    category: "squad",
    sensitivity: "normal",
    title: { full: "Pictures in the papers" },
    text: {
      full: "A newspaper has published photos of {p1} leaving a nightclub in the early hours, two days before a match.",
    },
    select: (ctx) =>
      one(
        ctx,
        (p) => p.personality.professionalism <= 9,
        (p) => 21 - p.personality.professionalism,
      ),
    weight: () => 0.9,
    choices: [
      {
        id: "fine",
        label: "Fine him a week's wages.",
        hint: "Firm. He won't enjoy it.",
        outcomes: [
          {
            weight: () => 1,
            effects: [
              { kind: "morale", target: "p1", delta: -6, reason: "Fined for a late night out" },
              { kind: "money", amount: () => 0.05 * M, note: "Player fine" },
              { kind: "board", delta: 1 },
            ],
            text: "{p1} apologises to his teammates.",
          },
        ],
      },
      {
        id: "drop",
        label: "Leave him out of the next match.",
        hint: "A strong message to the squad.",
        outcomes: [
          {
            weight: () => 1,
            effects: [
              { kind: "unavailable", target: "p1", weeks: [1, 1], reason: "Disciplinary" },
              {
                kind: "morale",
                target: "p1",
                delta: -8,
                reason: "Dropped for disciplinary reasons",
              },
              {
                kind: "morale",
                target: "squad",
                delta: 1,
                reason: "Respects the manager's standards",
              },
            ],
            text: "The squad gets the message.",
          },
        ],
      },
      {
        id: "ignore",
        label: "Ignore it.",
        hint: "Others may take liberties.",
        outcomes: [
          {
            weight: () => 1,
            effects: [
              { kind: "morale", target: "squad", delta: -2, reason: "Senses double standards" },
            ],
            text: "Some of the squad wonder whether the rules apply to everyone.",
          },
        ],
      },
    ],
    aiChoice: 0,
    cooldownWeeks: 8,
  },
  {
    id: "bigGameNerves",
    category: "form",
    sensitivity: "normal",
    title: { full: "Feeling the pressure" },
    text: {
      full: "Staff report that young {p1} has been visibly nervous in training ahead of the weekend.",
    },
    select: (ctx) =>
      one(ctx, (p) => ageOf(ctx, p) <= 22 && p.personality.bigGameNerve <= 10 && p.stats.apps >= 1),
    weight: () => 0.8,
    choices: [
      {
        id: "shield",
        label: "Shield him from the media and keep things simple.",
        hint: "Calms him down.",
        outcomes: [
          {
            weight: () => 1,
            effects: [
              { kind: "morale", target: "p1", delta: 5, reason: "Protected by the manager" },
            ],
            text: "{p1} looks more relaxed by Friday.",
          },
        ],
      },
      {
        id: "throwIn",
        label: "Tell him this is how he grows.",
        hint: "Sink or swim.",
        outcomes: [
          {
            weight: (_c, ps) => p0(ps).personality.resilience / 20,
            effects: [
              {
                kind: "perf",
                target: "p1",
                value: 1.04,
                weeks: 1,
                reason: "Rose to the challenge",
              },
            ],
            text: "{p1} responds with a fire in his eyes.",
          },
          {
            weight: (_c, ps) => 1 - p0(ps).personality.resilience / 20,
            effects: [
              {
                kind: "perf",
                target: "p1",
                value: 0.94,
                weeks: 1,
                reason: "Overwhelmed by pressure",
              },
            ],
            text: "{p1} looks overwhelmed.",
          },
        ],
      },
    ],
    aiChoice: 0,
    cooldownWeeks: 8,
  },
  {
    id: "recurringNiggle",
    category: "health",
    sensitivity: "normal",
    title: { full: "Recurring niggle" },
    text: {
      full: "The medical team report that {p1} is feeling a familiar tightness in his hamstring.",
    },
    select: (ctx) => one(ctx, (p) => ageOf(ctx, p) >= 29 || p.state.condition < 75),
    weight: () => 1,
    choices: [
      {
        id: "rest",
        label: "Rest him this week.",
        hint: "Misses a match, avoids worse.",
        outcomes: [
          {
            weight: () => 1,
            effects: [
              {
                kind: "unavailable",
                target: "p1",
                weeks: [1, 1],
                reason: "Rested (hamstring tightness)",
              },
              { kind: "condition", target: "p1", delta: 15 },
            ],
            text: "{p1} sits out and recovers fully.",
          },
        ],
      },
      {
        id: "manage",
        label: "Manage his minutes.",
        hint: "Available, but not at his best.",
        outcomes: [
          {
            weight: () => 1,
            effects: [
              { kind: "perf", target: "p1", value: 0.96, weeks: 2, reason: "Carrying a niggle" },
            ],
            text: "{p1} will be managed carefully.",
          },
        ],
      },
      {
        id: "playThrough",
        label: "He plays through it.",
        hint: "Risky.",
        outcomes: [
          { weight: () => 0.6, effects: [], text: "{p1} gets through the week without trouble." },
          {
            weight: () => 0.4,
            effects: [{ kind: "injury", target: "p1" }],
            text: "The hamstring goes in training. {p1} is injured.",
          },
        ],
      },
    ],
    aiChoice: 1,
    cooldownWeeks: 6,
  },
  // ------------------------------------------------------------------- sensitive personal events
  {
    id: "bereavement",
    category: "personal",
    sensitivity: "sensitive",
    title: { full: "Family bereavement", neutral: "Personal matter" },
    text: {
      full: "{p1} has lost a close family member. He has asked to speak with you about taking some time away.",
      neutral: "{p1} has asked for time away from the club to deal with a private family matter.",
    },
    select: (ctx) => one(ctx, () => true),
    weight: () => 0.12,
    choices: [
      {
        id: "leave",
        label: "Give him time away for as long as he needs.",
        hint: "He is away for a while. He'll come back stronger.",
        outcomes: [
          {
            weight: () => 1,
            effects: [
              { kind: "unavailable", target: "p1", weeks: [2, 3], reason: "Personal leave" },
              { kind: "morale", target: "p1", delta: 6, reason: "Grateful for the club's support" },
            ],
            text: "The club offers its full support. {p1} will return when he is ready.",
          },
        ],
      },
      {
        id: "support",
        label: "Offer support and keep him close to the group.",
        hint: "Available, but his focus may suffer.",
        outcomes: [
          {
            weight: () => 1,
            effects: [
              {
                kind: "perf",
                target: "p1",
                value: 0.93,
                weeks: 4,
                reason: "Coping with a difficult time",
              },
            ],
            text: "{p1} wants to keep busy. Staff will keep a close eye on him.",
          },
        ],
      },
      {
        id: "choose",
        label: "Let him decide.",
        hint: "Depends on him.",
        outcomes: [
          {
            weight: (_c, ps) => p0(ps).personality.resilience / 20,
            effects: [
              {
                kind: "perf",
                target: "p1",
                value: 0.96,
                weeks: 2,
                reason: "Coping with a difficult time",
              },
            ],
            text: "{p1} chooses to stay with the squad.",
          },
          {
            weight: (_c, ps) => 1 - p0(ps).personality.resilience / 20,
            effects: [
              {
                kind: "unavailable",
                target: "p1",
                weeks: [2, 2],
                reason: "Time away from football",
              },
            ],
            text: "{p1} takes some time away with his family.",
          },
        ],
      },
    ],
    aiChoice: 0,
    cooldownWeeks: 30,
    fromWeek: 3,
  },
  {
    id: "mentalHealth",
    category: "personal",
    sensitivity: "sensitive",
    title: { full: "Player wellbeing", neutral: "Personal matter" },
    text: {
      full: "{p1} has told the club doctor he has been struggling with his mental health for some weeks. He wants to be honest with you about it.",
      neutral:
        "{p1} is dealing with a private matter. The medical staff have asked you to consider his workload.",
    },
    select: (ctx) =>
      one(
        ctx,
        (p) => p.state.morale < 55,
        (p) => 21 - p.personality.resilience,
      ),
    weight: () => 0.15,
    fromWeek: 5,
    choices: [
      {
        id: "support",
        label: "Arrange support and give him time to rest.",
        hint: "Out for a few weeks. Recovery is likely.",
        outcomes: [
          {
            weight: () => 1,
            effects: [
              {
                kind: "unavailable",
                target: "p1",
                weeks: [2, 3],
                reason: "Time away from football",
              },
              { kind: "morale", target: "p1", delta: 15, reason: "Feels supported by the club" },
            ],
            text: "The club puts support in place. Everyone agrees he should take the time he needs.",
          },
        ],
      },
      {
        id: "lighter",
        label: "Lighten his training and keep him involved.",
        hint: "Available, below his best for a while.",
        outcomes: [
          {
            weight: () => 1,
            effects: [
              {
                kind: "perf",
                target: "p1",
                value: 0.95,
                weeks: 4,
                reason: "Lighter workload for personal reasons",
              },
              { kind: "morale", target: "p1", delta: 6, reason: "Feels listened to" },
            ],
            text: "{p1} will train lighter for now and talk to staff regularly.",
          },
        ],
      },
      {
        id: "pace",
        label: "Let him set the pace.",
        hint: "Trust him to know what he needs.",
        outcomes: [
          {
            weight: (_c, ps) => p0(ps).personality.resilience / 20,
            effects: [
              { kind: "morale", target: "p1", delta: 8, reason: "Trusted to manage himself" },
            ],
            text: "{p1} appreciates the trust and stays in the squad.",
          },
          {
            weight: (_c, ps) => 1 - p0(ps).personality.resilience / 20,
            effects: [
              {
                kind: "unavailable",
                target: "p1",
                weeks: [1, 2],
                reason: "Time away from football",
              },
            ],
            text: "{p1} decides to step away for a short time.",
          },
        ],
      },
    ],
    aiChoice: 0,
    cooldownWeeks: 30,
  },
  {
    id: "relationshipBreakdown",
    category: "personal",
    sensitivity: "sensitive",
    title: { full: "Difficult time at home", neutral: "Personal matter" },
    text: {
      full: "{p1}'s marriage has broken down. He is clearly distracted and has asked for some flexibility while he sorts things out.",
      neutral: "{p1} has asked for some flexibility while he deals with a private matter.",
    },
    select: (ctx) => one(ctx, (p) => ageOf(ctx, p) >= 24),
    weight: () => 0.12,
    fromWeek: 4,
    choices: [
      {
        id: "flex",
        label: "Give him the flexibility he needs.",
        hint: "A few days away. He'll appreciate it.",
        outcomes: [
          {
            weight: () => 1,
            effects: [
              { kind: "unavailable", target: "p1", weeks: [1, 1], reason: "Personal leave" },
              {
                kind: "morale",
                target: "p1",
                delta: 8,
                reason: "Grateful for the club's understanding",
              },
            ],
            text: "{p1} thanks you and promises to be back focused.",
          },
        ],
      },
      {
        id: "routine",
        label: "Keep his routine: football can be a refuge.",
        hint: "Available, but distracted for a while.",
        outcomes: [
          {
            weight: () => 1,
            effects: [
              {
                kind: "perf",
                target: "p1",
                value: 0.95,
                weeks: 3,
                reason: "Distracted by a personal matter",
              },
            ],
            text: "{p1} keeps training. Staff notice he isn't quite himself.",
          },
        ],
      },
    ],
    aiChoice: 0,
    cooldownWeeks: 30,
  },
  // ------------------------------------------------------------------------- club and board
  {
    id: "fanProtest",
    category: "club",
    sensitivity: "normal",
    title: { full: "Supporters' protest" },
    text: {
      full: "After three straight defeats, a group of supporters gathered outside the ground calling for change.",
    },
    select: (ctx) => (clubLost(ctx, 3) ? [] : null),
    weight: () => 2,
    choices: [
      {
        id: "letter",
        label: "Write an open letter to the fans.",
        hint: "Shows accountability.",
        outcomes: [
          {
            weight: () => 0.6,
            effects: [{ kind: "board", delta: 2 }],
            text: "The letter is well received.",
          },
          {
            weight: () => 0.4,
            effects: [{ kind: "board", delta: -2 }],
            text: "Fans say words aren't enough.",
          },
        ],
      },
      {
        id: "silence",
        label: "Keep your head down and work.",
        hint: "Results will speak.",
        outcomes: [
          {
            weight: () => 1,
            effects: [{ kind: "board", delta: -3 }],
            text: "The board notes the unrest.",
          },
        ],
      },
    ],
    aiChoice: 1,
    cooldownWeeks: 6,
  },
  {
    id: "boardPraise",
    category: "club",
    sensitivity: "normal",
    title: { full: "A word from the chairman" },
    text: {
      full: "The chairman called to say how pleased the board is with the team's recent form.",
    },
    select: (ctx) => (clubWon(ctx, 3) ? [] : null),
    weight: () => 1.5,
    effects: [
      { kind: "board", delta: 5 },
      { kind: "morale", target: "squad", delta: 2, reason: "Riding high after a winning run" },
    ],
    cooldownWeeks: 8,
  },
  // ------------------------------------------------------------------------------- finance
  {
    id: "sponsorDeal",
    category: "finance",
    sensitivity: "normal",
    title: { full: "Sponsorship offer" },
    text: {
      full: "A regional company wants to sponsor the training kit. They offer two structures.",
    },
    select: () => [],
    weight: () => 0.6,
    choices: [
      {
        id: "lump",
        label: "Take a one-off payment now.",
        hint: "Cash today.",
        outcomes: [
          {
            weight: () => 1,
            effects: [
              {
                kind: "money",
                amount: (c) => (2 + c.reputation / 20) * M,
                note: "Training-kit sponsor (one-off)",
              },
            ],
            text: "The money arrives this week.",
          },
        ],
      },
      {
        id: "long",
        label: "Sign a longer deal worth more over time.",
        hint: "Raises commercial income.",
        outcomes: [
          {
            weight: () => 1,
            effects: [{ kind: "commercial", factor: 1.04 }],
            text: "Commercial income will rise by 4%.",
          },
        ],
      },
    ],
    aiChoice: 1,
    cooldownWeeks: 20,
  },
  {
    id: "ownerInvestment",
    category: "finance",
    sensitivity: "normal",
    title: { full: "Owner investment" },
    text: { full: "The owner has agreed to put new money into the club." },
    select: (ctx) => (ctx.club.tier !== "elite" ? [] : null),
    weight: () => 0.25,
    effects: [
      {
        kind: "money",
        amount: (c) => (c.tier === "strugglers" ? 15 : 10) * M,
        note: "Owner investment",
      },
      { kind: "board", delta: 3 },
    ],
    cooldownWeeks: 30,
  },
  {
    id: "ownerPullback",
    category: "finance",
    sensitivity: "normal",
    title: { full: "Owner tightens the purse strings" },
    text: { full: "The owner has told the board he will reduce his yearly support for the club." },
    select: (ctx) => (ctx.club.finance.ownerSupport > 0 ? [] : null),
    weight: () => 0.25,
    effects: [
      { kind: "ownerSupport", delta: (c) => -Math.round(c.finance.ownerSupport * 0.5) },
      { kind: "board", delta: -2 },
    ],
    cooldownWeeks: 30,
  },
  {
    id: "stadiumRepairs",
    category: "finance",
    sensitivity: "normal",
    title: { full: "Unexpected repairs" },
    text: { full: "Storm damage to the main stand's roof needs urgent repair." },
    select: () => [],
    weight: () => 0.35,
    effects: [
      {
        kind: "money",
        amount: (c) => -(0.5 + c.stadiumCapacity / 20000) * M,
        note: "Stadium repairs",
      },
    ],
    cooldownWeeks: 25,
  },
  {
    id: "tvBonus",
    category: "finance",
    sensitivity: "normal",
    title: { full: "Extra televised matches" },
    text: { full: "Broadcasters have picked several of our upcoming matches for live coverage." },
    select: () => [],
    weight: (ctx) => 0.3 + ctx.club.reputation / 200,
    effects: [{ kind: "money", amount: () => 3 * M, note: "Live TV facility fees" }],
    cooldownWeeks: 15,
  },
];

export function templateById(id: string): EventTemplate | undefined {
  return EVENT_TEMPLATES.find((t) => t.id === id);
}
