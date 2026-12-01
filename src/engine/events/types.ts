import type { Rng } from "../core/rng.ts";
import type { Club, GameState, Player } from "../model/types.ts";
import type { ManagerMods } from "../manager/manager.ts";

export type Target = "p1" | "p2" | "targets" | "squad";

export type Effect =
  | { kind: "morale"; target: Target; delta: number; reason: string }
  | { kind: "unavailable"; target: Target; weeks: [number, number]; reason: string }
  | { kind: "perf"; target: Target; value: number; weeks: number; reason: string }
  | { kind: "condition"; target: Target; delta: number }
  | { kind: "injury"; target: Target }
  | { kind: "board"; delta: number }
  | { kind: "money"; amount: (club: Club) => number; note: string }
  | { kind: "familiarity"; delta: number }
  | { kind: "ownerSupport"; delta: (club: Club) => number }
  | { kind: "commercial"; factor: number }
  | { kind: "attr"; target: Target; attr: keyof Player["attrs"]; delta: number };

export interface EventContext {
  state: GameState;
  club: Club;
  squad: Player[];
  week: number;
  isUser: boolean;
  rng: Rng;
  mods: ManagerMods;
}

export interface Outcome {
  /** Relative chance of this outcome; may depend on the players and the manager. */
  weight: (ctx: EventContext, players: Player[]) => number;
  effects: Effect[];
  text: string;
}

export interface Choice {
  id: string;
  label: string;
  hint: string;
  outcomes: Outcome[];
}

export interface EventTemplate {
  id: string;
  category: "squad" | "health" | "form" | "career" | "personal" | "club" | "finance";
  /** Sensitive templates must have neutral text, used whenever a target is a real person. */
  sensitivity: "normal" | "sensitive";
  title: { full: string; neutral?: string };
  text: { full: string; neutral?: string };
  /** Picks target players (or [] for club-level events); null when the event can't happen. */
  select: (ctx: EventContext) => string[] | null;
  /** Relative likelihood when applicable (1 = normal). */
  weight: (ctx: EventContext, players: Player[]) => number;
  choices?: Choice[];
  effects?: Effect[];
  /** Index of the choice AI clubs make. */
  aiChoice?: number;
  cooldownWeeks: number;
  /** Earliest week the event can occur. */
  fromWeek?: number;
}
