/**
 * Weekly training (docs/PRODUCT.md §3.4, ARCHITECTURE §9.1): condition recovery, training
 * injuries, attribute development toward potential, role learning and team familiarity.
 */
import { clamp } from "../core/math.ts";
import type { Rng } from "../core/rng.ts";
import {
  GK_ATTRS,
  MENTAL_ATTRS,
  PHYSICAL_ATTRS,
  TECHNICAL_ATTRS,
  ATTR_LABELS,
  type AttrKey,
} from "../model/constants.ts";
import type {
  Club,
  IndividualFocus,
  Player,
  TrainingPlan,
  TrainingReport,
  TrainingReportLine,
} from "../model/types.ts";
import type { ManagerMods } from "../manager/manager.ts";
import { ability } from "../ratings/roleRating.ts";
import { ROLES } from "../tactics/roles.ts";
import { rollInjury, injuryLabel } from "../people/injuries.ts";
import { addMorale } from "../people/morale.ts";

const FOCUS_ATTRS: Record<TrainingPlan["focus"], readonly AttrKey[]> = {
  attacking: [
    "finishing",
    "offTheBall",
    "dribbling",
    "crossing",
    "longShots",
    "firstTouch",
    "composure",
  ],
  defending: ["tackling", "marking", "positioning", "heading", "strength"],
  fitness: ["pace", "stamina", "strength", "jumping"],
  tactical: ["decisions", "vision", "positioning", "workRate", "passing"],
  recovery: [],
  matchPrep: ["decisions", "composure", "passing"],
};

const GROUP_ATTRS: Record<"technical" | "mental" | "physical" | "goalkeeping", readonly AttrKey[]> =
  {
    technical: TECHNICAL_ATTRS,
    mental: MENTAL_ATTRS,
    physical: PHYSICAL_ATTRS,
    goalkeeping: GK_ATTRS,
  };

const INTENSITY = {
  light: { gain: 0.7, injury: 0.5, recovery: 1.2, cost: 0 },
  normal: { gain: 1, injury: 1, recovery: 1, cost: 0 },
  hard: { gain: 1.3, injury: 1.8, recovery: 0.75, cost: 6 },
};

/** Base development (attribute points per week) by age. */
function ageRate(age: number): number {
  if (age <= 20) return 0.11;
  if (age <= 23) return 0.075;
  if (age <= 27) return 0.035;
  if (age <= 30) return 0.012;
  return 0;
}

function focusMod(focus: TrainingPlan["focus"], mods: ManagerMods | null): number {
  if (!mods) return 1;
  switch (focus) {
    case "attacking":
      return mods.training.attacking;
    case "defending":
      return mods.training.defending;
    case "tactical":
    case "matchPrep":
      return mods.training.tactical;
    case "fitness":
      return mods.training.fitness;
    default:
      return 1;
  }
}

export interface TrainingContext {
  week: number;
  seasonYear: number;
  rng: Rng;
  mods: ManagerMods | null;
  /** True for the user's club: produces a detailed report. */
  detailed: boolean;
}

export function trainClub(
  club: Club,
  squad: Player[],
  plan: {
    focus: TrainingPlan["focus"];
    intensity: TrainingPlan["intensity"];
    individual: Record<string, IndividualFocus>;
  },
  ctx: TrainingContext,
): TrainingReport {
  const intensity = INTENSITY[plan.intensity];
  const lines: TrainingReportLine[] = [];

  for (const p of squad) {
    const line: TrainingReportLine = {
      playerId: p.id,
      improved: [],
      declined: [],
      roleProgress: null,
      injury: null,
    };

    // Injury recovery.
    if (p.state.injury) {
      if (p.state.injury.weeksOut <= 0) {
        p.state.injury = null;
        p.state.condition = Math.min(p.state.condition, 78);
      } else {
        p.state.injury.weeksOut -= 1;
        p.state.condition = Math.min(100, p.state.condition + 5);
        lines.push(line);
        continue;
      }
    }
    if (p.state.absence) {
      p.state.absence.weeksLeft -= 1;
      if (p.state.absence.weeksLeft <= 0) p.state.absence = null;
      lines.push(line);
      continue;
    }

    // Condition recovery during the week.
    const base = 20 + p.attrs.stamina * 0.6;
    const recovery = plan.focus === "recovery" ? 1.5 : plan.focus === "fitness" ? 0.85 : 1;
    p.state.condition = clamp(
      p.state.condition + base * recovery * intensity.recovery - intensity.cost,
      0,
      100,
    );

    // Training injuries.
    const injuryHazard =
      0.006 *
      intensity.injury *
      (ctx.mods?.trainingInjury ?? 1) *
      (plan.focus === "recovery" ? 0.3 : 1);
    if (ctx.rng.chance(injuryHazard)) {
      p.state.injury = rollInjury(ctx.rng, ctx.mods?.injuryRecovery ?? 1);
      line.injury = injuryLabel(p.state.injury);
    }

    // Development toward potential.
    const age = ctx.seasonYear - Number(p.birthDate.slice(0, 4));
    const headroom = clamp((p.potential - ability(p)) / 30, 0, 1.2);
    const youth = age < 23 ? (ctx.mods?.training.youth ?? 1) : 1;
    const gain =
      ageRate(age) *
      headroom *
      (0.6 + p.personality.professionalism / 25) *
      (0.8 + (0.4 * p.state.morale) / 100) *
      intensity.gain *
      focusMod(plan.focus, ctx.mods) *
      youth;

    const focusAttrs =
      p.naturalPosition === "GK" && plan.focus !== "fitness" ? GK_ATTRS : FOCUS_ATTRS[plan.focus];
    const individual = plan.individual[p.id] ?? { kind: "none" };
    const groupAttrs = individual.kind === "attrGroup" ? GROUP_ATTRS[individual.group] : null;

    const before: Partial<Record<AttrKey, number>> = {};
    const bump = (attr: AttrKey, amount: number) => {
      before[attr] ??= p.attrs[attr];
      p.attrs[attr] = clamp(p.attrs[attr] + amount, 1, 20);
    };
    if (gain > 0) {
      const share = groupAttrs ? 0.5 : 1;
      if (focusAttrs.length > 0)
        for (const a of focusAttrs)
          bump(a, (gain * share * ctx.rng.range(0.5, 1.5)) / Math.sqrt(focusAttrs.length));
      if (groupAttrs)
        for (const a of groupAttrs)
          bump(a, (gain * 0.75 * ctx.rng.range(0.5, 1.5)) / Math.sqrt(groupAttrs.length));
    }

    // Veteran physical decline (slower with fitness focus).
    if (age >= 31) {
      const decline = 0.02 * (age - 30) * (plan.focus === "fitness" ? 0.5 : 1);
      for (const a of PHYSICAL_ATTRS) bump(a, -decline * ctx.rng.range(0.4, 1.4));
    }

    // Role learning.
    if (individual.kind === "role") {
      const from = p.roleFamiliarity[individual.roleId] ?? 0;
      const rate =
        9 *
        (0.5 + p.personality.adaptability / 20) *
        (ctx.mods?.training.role ?? 1) *
        intensity.gain;
      const to = Math.min(100, from + rate * ctx.rng.range(0.8, 1.2));
      p.roleFamiliarity[individual.roleId] = Math.round(to);
      line.roleProgress = { roleId: individual.roleId, from: Math.round(from), to: Math.round(to) };
      if (to >= 75 && from < 75)
        addMorale(
          p,
          3,
          `Mastered the ${ROLES[individual.roleId].name.toLowerCase()} role`,
          ctx.week,
        );
    }

    for (const [k, v] of Object.entries(before)) {
      const attr = k as AttrKey;
      const now = p.attrs[attr];
      if (Math.floor(now) > Math.floor(v))
        line.improved.push(`${ATTR_LABELS[attr]} ${Math.floor(now)}`);
      else if (Math.floor(now) < Math.floor(v))
        line.declined.push(`${ATTR_LABELS[attr]} ${Math.floor(now)}`);
    }
    for (const attr of Object.keys(before) as AttrKey[])
      p.attrs[attr] = Math.round(p.attrs[attr] * 100) / 100;
    lines.push(line);
  }

  // Team familiarity with the current formation and style.
  const famGain =
    (plan.focus === "tactical" ? 7 : plan.focus === "matchPrep" ? 4 : 2.5) *
    (ctx.mods?.familiarityGain ?? 1);
  const f = club.tactics.formationId;
  const s = club.tactics.styleId;
  club.familiarity.formation[f] = clamp((club.familiarity.formation[f] ?? 40) + famGain, 0, 100);
  club.familiarity.style[s] = clamp((club.familiarity.style[s] ?? 40) + famGain, 0, 100);
  for (const key of Object.keys(
    club.familiarity.formation,
  ) as (keyof typeof club.familiarity.formation)[]) {
    if (key !== f)
      club.familiarity.formation[key] = Math.max(30, (club.familiarity.formation[key] ?? 30) - 0.5);
  }
  for (const key of Object.keys(
    club.familiarity.style,
  ) as (keyof typeof club.familiarity.style)[]) {
    if (key !== s)
      club.familiarity.style[key] = Math.max(30, (club.familiarity.style[key] ?? 30) - 0.5);
  }

  return {
    week: ctx.week,
    focus: plan.focus,
    intensity: plan.intensity,
    familiarityGain: Math.round(famGain * 10) / 10,
    lines: ctx.detailed
      ? lines.filter((l) => l.improved.length || l.declined.length || l.roleProgress || l.injury)
      : [],
  };
}
