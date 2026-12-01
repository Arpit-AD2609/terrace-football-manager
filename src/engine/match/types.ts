import type { Player, TeamTactics } from "../model/types.ts";
import type { Lane, Line } from "../tactics/formations.ts";
import type { RoleId } from "../tactics/roles.ts";
import type { Instructions } from "../tactics/styles.ts";
import type { Position } from "../model/constants.ts";

export type Side = "home" | "away";
export const other = (side: Side): Side => (side === "home" ? "away" : "home");

/**
 * Manager-derived multipliers for one side (see engine/manager/mods.ts). All 1.0 = neutral.
 * Kept small and capped there so manager attributes amplify decisions, not decide matches.
 */
export interface MatchMods {
  setPieces: number;
  chanceQuality: number;
  defence: number;
  changeImpact: number;
  bigGame: number;
  conditioning: number;
  /** Condition restored to your XI at half-time (Second wind perk). */
  halfTimeBoost: number;
}

export const NEUTRAL_MODS: MatchMods = {
  setPieces: 1,
  chanceQuality: 1,
  defence: 1,
  changeImpact: 1,
  bigGame: 1,
  conditioning: 1,
  halfTimeBoost: 0,
};

export interface MatchSideInput {
  clubId: string;
  name: string;
  /** XI and substitutes (copies; the engine mutates condition on these copies only). */
  players: Player[];
  tactics: TeamTactics;
  /** Team familiarity with formation and style, 0–100. */
  familiarity: number;
  mods: MatchMods;
  /** When true the engine makes substitutions and tactical shifts itself. */
  autoManage: boolean;
  /** Small one-match bonus from Match Prep training (0–0.03). */
  prepBonus: number;
}

export interface MatchInput {
  id: string;
  home: MatchSideInput;
  away: MatchSideInput;
  bigGame: boolean;
}

export type ChanceType =
  "open" | "cross" | "through" | "long" | "counter" | "corner" | "freeKick" | "penalty";
export type ShotOutcome = "goal" | "saved" | "blocked" | "wide" | "over" | "post";

export type MatchEvent =
  | { minute: number; added: number; kind: "kickoff" | "halfTime" | "fullTime" }
  | {
      minute: number;
      added: number;
      kind: "chance";
      side: Side;
      chanceType: ChanceType;
      shooterId: string;
      assisterId: string | null;
      keeperId: string | null;
      outcome: ShotOutcome;
      xg: number;
      lane: Lane;
    }
  | {
      minute: number;
      added: number;
      kind: "card";
      side: Side;
      playerId: string;
      card: "yellow" | "secondYellow" | "red";
    }
  | {
      minute: number;
      added: number;
      kind: "foul";
      side: Side;
      playerId: string;
      victimId: string | null;
    }
  | { minute: number; added: number; kind: "injury"; side: Side; playerId: string }
  | {
      minute: number;
      added: number;
      kind: "sub";
      side: Side;
      offId: string;
      onId: string;
      reason: "tactical" | "injury" | "tired";
    }
  | { minute: number; added: number; kind: "tactic"; side: Side; description: string }
  | {
      minute: number;
      added: number;
      kind: "spell";
      side: Side;
      phase: "possession" | "pressing" | "direct" | "wide" | "defending";
    }
  | { minute: number; added: number; kind: "corner"; side: Side };

export interface OnPitch {
  player: Player;
  slotIndex: number;
  roleId: RoleId;
  position: Position;
  lane: Lane;
  line: Line;
  enteredAt: number;
}

export interface Units {
  control: number;
  attackQ: Record<Lane, number>;
  attackW: Record<Lane, number>;
  defenceQ: Record<Lane, number>;
  defenceW: Record<Lane, number>;
  gk: number;
  press: number;
  aerial: number;
  delivery: number;
}

export interface SideState {
  input: MatchSideInput;
  instructions: Instructions;
  onPitch: OnPitch[];
  bench: Player[];
  usedIds: Set<string>;
  subsUsed: number;
  windowsUsed: number;
  lastWindowTick: number;
  yellow: Set<string>;
  sentOff: Set<string>;
  injuredOff: Set<string>;
  goals: number;
  shots: number;
  onTarget: number;
  corners: number;
  fouls: number;
  xg: number;
  possessionTicks: number;
  units: Units | null;
  /** Running match-rating adjustments per player id. */
  rating: Map<string, number>;
  /** Minutes on the pitch per player id. */
  minutes: Map<string, number>;
  injured: Set<string>;
}

export interface MatchState {
  input: MatchInput;
  seed: string;
  tick: number;
  /** Total ticks including stoppage time for each half. */
  firstHalfEnd: number;
  totalTicks: number;
  sides: Record<Side, SideState>;
  events: MatchEvent[];
  finished: boolean;
  /** Commentary-quiet counter for flavour lines. */
  quietTicks: number;
}

export type TacticalChange =
  | { kind: "sub"; offId: string; onId: string; roleId?: RoleId }
  | { kind: "instructions"; instructions: Instructions }
  | { kind: "role"; playerId: string; roleId: RoleId }
  | { kind: "formation"; tactics: TeamTactics };

export interface PlayerMatchOutcome {
  playerId: string;
  side: Side;
  minutes: number;
  started: boolean;
  rating: number;
  goals: number;
  assists: number;
  yellow: boolean;
  red: boolean;
  injured: boolean;
  conditionEnd: number;
}

export interface MatchOutcome {
  homeGoals: number;
  awayGoals: number;
  events: MatchEvent[];
  players: PlayerMatchOutcome[];
  stats: {
    possessionHome: number;
    shots: [number, number];
    onTarget: [number, number];
    corners: [number, number];
    fouls: [number, number];
    xg: [number, number];
  };
  motm: string | null;
}
