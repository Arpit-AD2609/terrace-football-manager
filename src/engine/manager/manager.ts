/**
 * The manager: starting attributes from the questionnaire, the hidden potential roll, XP and
 * skill points, perks, and the capped modifiers through which manager attributes enter the
 * rest of the engine (docs/ARCHITECTURE.md §9.5, decision D7).
 */
import { clamp } from "../core/math.ts";
import { rngFor } from "../core/rng.ts";
import {
  MANAGER_ATTRS,
  POTENTIAL_TIERS,
  type ManagerAttr,
  type PotentialTier,
} from "../model/constants.ts";
import type { ManagerProfile } from "../model/types.ts";
import { NEUTRAL_MODS, type MatchMods } from "../match/types.ts";
import { QUESTIONS, answeredOption, type Answers, type Branch } from "./questionnaire.ts";

export const POTENTIAL_WEIGHTS: Record<PotentialTier, number> = {
  grassroots: 45,
  journeyman: 35,
  promising: 15,
  elite: 4.5,
  generational: 0.5,
};

/** Highest level each attribute can reach, and how fast XP accrues, per potential tier. */
export const POTENTIAL_RULES: Record<PotentialTier, { cap: number; xpRate: number }> = {
  grassroots: { cap: 13, xpRate: 0.8 },
  journeyman: { cap: 15, xpRate: 1 },
  promising: { cap: 17, xpRate: 1.3 },
  elite: { cap: 19, xpRate: 1.7 },
  generational: { cap: 20, xpRate: 2.2 },
};

export const BASE_ATTR = 7;
export const FIRST_POINT_AT = 150;

export function rollPotential(seed: string): PotentialTier {
  const rng = rngFor(seed, "manager-potential");
  return rng.weighted(
    POTENTIAL_TIERS,
    POTENTIAL_TIERS.map((t) => POTENTIAL_WEIGHTS[t]),
  );
}

/** Initial hint: a wide band around the true tier (2 tiers each side, shifted at random). */
export function initialHint(tier: PotentialTier, seed: string): [PotentialTier, PotentialTier] {
  const i = POTENTIAL_TIERS.indexOf(tier);
  const shift = rngFor(seed, "manager-hint").int(-1, 1);
  const lo = clamp(i - 2 + shift, 0, i);
  const hi = clamp(i + 2 + shift, i, POTENTIAL_TIERS.length - 1);
  return [POTENTIAL_TIERS[lo]!, POTENTIAL_TIERS[hi]!];
}

/** Narrows the hint band by one tier at the end of a season, always keeping the true tier inside. */
export function narrowHint(
  m: ManagerProfile,
  seed: string,
  season: number,
): [PotentialTier, PotentialTier] {
  const i = POTENTIAL_TIERS.indexOf(m.potentialTier);
  let lo = POTENTIAL_TIERS.indexOf(m.hintRange[0]);
  let hi = POTENTIAL_TIERS.indexOf(m.hintRange[1]);
  const fromBelow = rngFor(seed, "hint-narrow", season).chance(0.5);
  if (fromBelow && lo < i) lo++;
  else if (hi > i) hi--;
  else if (lo < i) lo++;
  return [POTENTIAL_TIERS[lo]!, POTENTIAL_TIERS[hi]!];
}

export function startingAttributes(answers: Answers): Record<ManagerAttr, number> {
  const attrs = Object.fromEntries(MANAGER_ATTRS.map((a) => [a, BASE_ATTR])) as Record<
    ManagerAttr,
    number
  >;
  for (const q of QUESTIONS) {
    const option = answeredOption(answers, q.id);
    if (!option) continue;
    for (const [k, v] of Object.entries(option.attrs)) attrs[k as ManagerAttr] += v ?? 0;
  }
  for (const a of MANAGER_ATTRS) attrs[a] = clamp(attrs[a], 1, 14);
  return attrs;
}

export function startingReputation(answers: Answers): number {
  let rep = 20;
  for (const q of QUESTIONS) rep += answeredOption(answers, q.id)?.reputation ?? 0;
  return clamp(rep, 5, 45);
}

export function cheaperBranches(answers: Answers): Branch[] {
  const branches = new Set<Branch>();
  for (const q of QUESTIONS) {
    const b = answeredOption(answers, q.id)?.cheaperBranch;
    if (b) branches.add(b);
  }
  return [...branches];
}

export function createManager(
  name: string,
  answers: Answers,
  clubId: string,
  seed: string,
): ManagerProfile {
  const tier = rollPotential(seed);
  return {
    name: name.trim(),
    background: answeredOption(answers, "playing")?.label ?? "",
    philosophy: answeredOption(answers, "philosophy")?.label ?? "",
    personality: answeredOption(answers, "dressingRoom")?.hint ?? "",
    attrs: startingAttributes(answers),
    potentialTier: tier,
    hintRange: initialHint(tier, seed),
    xp: 0,
    nextPointAt: FIRST_POINT_AT,
    skillPoints: 1,
    perks: cheaperBranches(answers).map((b) => `discount:${b}`),
    reputation: startingReputation(answers),
    clubId,
    sacked: false,
    seasonsManaged: 0,
  };
}

// ---------------------------------------------------------------------------------------------
// XP and skill tree
// ---------------------------------------------------------------------------------------------

/** Adds XP (scaled by the hidden potential) and converts it to skill points. Returns points gained. */
export function addXp(m: ManagerProfile, amount: number): number {
  m.xp += Math.round(amount * POTENTIAL_RULES[m.potentialTier].xpRate);
  let gained = 0;
  while (m.xp >= m.nextPointAt) {
    m.skillPoints++;
    gained++;
    m.nextPointAt = Math.round(
      m.nextPointAt + FIRST_POINT_AT * Math.pow(1.25, gained + m.skillPoints),
    );
  }
  return gained;
}

export function attrCap(m: ManagerProfile): number {
  return POTENTIAL_RULES[m.potentialTier].cap;
}

export interface PerkDef {
  id: string;
  name: string;
  branch: Branch;
  requires: { attr: ManagerAttr; level: number };
  description: string;
}

export const BRANCH_LABELS: Record<Branch, string> = {
  tactician: "Tactician",
  motivator: "Motivator",
  developer: "Developer",
  dealmaker: "Dealmaker",
  conditioner: "Conditioner",
};

export const BRANCH_ATTRS: Record<Branch, ManagerAttr[]> = {
  tactician: ["tacticalKnowledge", "setPieces", "adaptability"],
  motivator: ["motivation", "manManagement"],
  developer: ["youthDevelopment", "attackingCoaching", "defensiveCoaching"],
  dealmaker: ["negotiation"],
  conditioner: ["fitnessCoaching"],
};

export const PERKS: PerkDef[] = [
  {
    id: "setPieceLab",
    name: "Set-piece lab",
    branch: "tactician",
    requires: { attr: "setPieces", level: 11 },
    description: "Set-piece chances are 15% more dangerous.",
  },
  {
    id: "readTheGame",
    name: "Read the game",
    branch: "tactician",
    requires: { attr: "tacticalKnowledge", level: 12 },
    description: "In-match tactical changes take effect more strongly.",
  },
  {
    id: "shapeShifter",
    name: "Shape shifter",
    branch: "tactician",
    requires: { attr: "adaptability", level: 12 },
    description: "Changing formation or style costs half the usual familiarity.",
  },
  {
    id: "secondWind",
    name: "Second wind",
    branch: "motivator",
    requires: { attr: "motivation", level: 11 },
    description: "Your half-time talk restores some of your players' condition.",
  },
  {
    id: "fatherFigure",
    name: "Father figure",
    branch: "motivator",
    requires: { attr: "manManagement", level: 12 },
    description: "High-ego players accept the bench far better.",
  },
  {
    id: "hothouse",
    name: "Hothouse",
    branch: "developer",
    requires: { attr: "youthDevelopment", level: 11 },
    description: "Players under 23 develop 20% faster.",
  },
  {
    id: "roleCoach",
    name: "Role coach",
    branch: "developer",
    requires: { attr: "attackingCoaching", level: 11 },
    description: "Players learn new roles 30% faster.",
  },
  {
    id: "boardroomCharm",
    name: "Boardroom charm",
    branch: "dealmaker",
    requires: { attr: "negotiation", level: 11 },
    description: "Board requests are more likely to succeed.",
  },
  {
    id: "ironLungs",
    name: "Iron lungs",
    branch: "conditioner",
    requires: { attr: "fitnessCoaching", level: 11 },
    description: "Players tire 10% more slowly in matches.",
  },
  {
    id: "physioNetwork",
    name: "Physio network",
    branch: "conditioner",
    requires: { attr: "fitnessCoaching", level: 13 },
    description: "Injuries heal about 25% faster.",
  },
];

export function perkCost(m: ManagerProfile, perk: PerkDef): number {
  return m.perks.includes(`discount:${perk.branch}`) ? 1 : 2;
}

export const hasPerk = (m: ManagerProfile, id: string): boolean => m.perks.includes(id);

export type SpendTarget = { kind: "attr"; attr: ManagerAttr } | { kind: "perk"; perkId: string };

/** Spends skill points. Returns an error message, or null on success. Mutates the manager. */
export function spendSkillPoint(m: ManagerProfile, target: SpendTarget): string | null {
  if (target.kind === "attr") {
    if (m.skillPoints < 1) return "You have no skill points to spend.";
    if (m.attrs[target.attr] >= attrCap(m))
      return "You feel you've reached your limit in this area.";
    m.attrs[target.attr] += 1;
    m.skillPoints -= 1;
    return null;
  }
  const perk = PERKS.find((p) => p.id === target.perkId);
  if (!perk) return "Unknown perk.";
  if (hasPerk(m, perk.id)) return "You already have this perk.";
  const cost = perkCost(m, perk);
  if (m.skillPoints < cost) return `This perk needs ${cost} skill points.`;
  if (m.attrs[perk.requires.attr] < perk.requires.level) {
    return `Needs ${perk.requires.level} in the required attribute first.`;
  }
  m.perks.push(perk.id);
  m.skillPoints -= cost;
  return null;
}

// ---------------------------------------------------------------------------------------------
// Modifiers: the ONLY place manager attributes affect the simulation.
// ---------------------------------------------------------------------------------------------

export interface ManagerMods {
  match: MatchMods;
  /** Training gain multiplier for a focus area. */
  training: {
    attacking: number;
    defending: number;
    tactical: number;
    fitness: number;
    youth: number;
    role: number;
  };
  familiarityGain: number;
  changePenalty: number;
  conversation: number;
  moraleRecovery: number;
  board: number;
  injuryRecovery: number;
  trainingInjury: number;
  halfTimeCondition: number;
  egoTolerance: number;
}

const f = (attr: number, perPoint: number, cap: number) =>
  clamp(1 + (attr - 10) * perPoint, 1 - cap, 1 + cap);

export function managerMods(m: ManagerProfile | null): ManagerMods {
  if (!m) {
    return {
      match: NEUTRAL_MODS,
      training: { attacking: 1, defending: 1, tactical: 1, fitness: 1, youth: 1, role: 1 },
      familiarityGain: 1,
      changePenalty: 1,
      conversation: 0,
      moraleRecovery: 1,
      board: 0,
      injuryRecovery: 1,
      trainingInjury: 1,
      halfTimeCondition: 0,
      egoTolerance: 1,
    };
  }
  const a = m.attrs;
  return {
    match: {
      setPieces: f(a.setPieces, 0.015, 0.15) * (hasPerk(m, "setPieceLab") ? 1.15 : 1),
      chanceQuality: f(a.attackingCoaching, 0.004, 0.04),
      defence: f(a.defensiveCoaching, 0.004, 0.04),
      changeImpact: f(a.tacticalKnowledge, 0.03, 0.3) * (hasPerk(m, "readTheGame") ? 1.2 : 1),
      bigGame: f(a.motivation, 0.04, 0.4),
      conditioning: f(a.fitnessCoaching, 0.008, 0.08) * (hasPerk(m, "ironLungs") ? 1.1 : 1),
      halfTimeBoost: hasPerk(m, "secondWind") ? 5 : 0,
    },
    training: {
      attacking: f(a.attackingCoaching, 0.03, 0.3),
      defending: f(a.defensiveCoaching, 0.03, 0.3),
      tactical: f(a.tacticalKnowledge, 0.03, 0.3),
      fitness: f(a.fitnessCoaching, 0.03, 0.3),
      youth: f(a.youthDevelopment, 0.04, 0.4) * (hasPerk(m, "hothouse") ? 1.2 : 1),
      role: f(a.adaptability, 0.03, 0.3) * (hasPerk(m, "roleCoach") ? 1.3 : 1),
    },
    familiarityGain: f(a.tacticalKnowledge, 0.05, 0.5),
    changePenalty: f(a.adaptability, -0.04, 0.4) * (hasPerk(m, "shapeShifter") ? 0.5 : 1),
    conversation: (a.manManagement - 10) * 0.03,
    moraleRecovery: f(a.motivation, 0.04, 0.4),
    board: (a.negotiation - 10) * 0.02 + (hasPerk(m, "boardroomCharm") ? 0.15 : 0),
    injuryRecovery: f(a.fitnessCoaching, 0.02, 0.2) * (hasPerk(m, "physioNetwork") ? 1.33 : 1),
    trainingInjury: f(a.fitnessCoaching, -0.03, 0.3),
    halfTimeCondition: hasPerk(m, "secondWind") ? 5 : 0,
    egoTolerance: f(a.manManagement, 0.04, 0.4) * (hasPerk(m, "fatherFigure") ? 1.5 : 1),
  };
}
