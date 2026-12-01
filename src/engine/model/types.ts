import type {
  Attributes,
  ManagerAttr,
  Personality,
  Position,
  PotentialTier,
  SquadStatus,
  Tier,
} from "./constants.ts";
import type { FormationId } from "../tactics/formations.ts";
import type { RoleId } from "../tactics/roles.ts";
import type { Instructions, StyleId } from "../tactics/styles.ts";

export interface MoraleEntry {
  week: number;
  delta: number;
  reason: string;
}

export interface Injury {
  name: string;
  /** Weeks until fit; 0 means fit again this week. */
  weeksOut: number;
  severity: "knock" | "minor" | "moderate" | "serious";
}

export interface Absence {
  reason: string;
  weeksLeft: number;
  eventId: string;
}

export interface PerfModifier {
  /** Multiplier on match performance, e.g. 0.95. */
  value: number;
  weeksLeft: number;
  reason: string;
}

export interface PlayerSeasonStats {
  apps: number;
  starts: number;
  minutes: number;
  goals: number;
  assists: number;
  yellows: number;
  reds: number;
  ratingSum: number;
  cleanSheets: number;
}

export interface PlayerState {
  morale: number; // 0–100
  moraleLog: MoraleEntry[];
  condition: number; // 0–100
  injury: Injury | null;
  absence: Absence | null;
  suspension: number; // matches left to serve
  yellowsTowardBan: number;
  status: SquadStatus;
  perfMods: PerfModifier[];
  lastTalkWeek: number;
  /** Match ratings of the last 5 matches, newest last. */
  form: number[];
  /** Minutes played in the last 4 matchdays (for playing-time morale). */
  recentMinutes: number[];
}

export interface Player {
  id: string;
  name: string;
  shortName: string;
  birthDate: string;
  nationality: string;
  foot: "L" | "R" | "B";
  heightCm: number;
  /** True for players from a real-people pack: drives the sensitive-event policy. */
  real: boolean;
  clubId: string;
  squadNumber: number;
  naturalPosition: Position;
  /** Proficiency per position, 1–20. Natural position is 20. */
  positions: Partial<Record<Position, number>>;
  attrs: Attributes;
  personality: Personality;
  /** Hidden ceiling on the 1–200 ability scale. */
  potential: number;
  marketValue: number;
  roleFamiliarity: Partial<Record<RoleId, number>>;
  state: PlayerState;
  stats: PlayerSeasonStats;
}

export interface TeamTactics {
  formationId: FormationId;
  styleId: StyleId;
  instructions: Instructions;
  /** One entry per formation slot, in slot order. */
  lineup: { playerId: string | null; roleId: RoleId }[];
  subs: string[];
}

export type ObjectiveType = "title" | "top4" | "top8" | "topHalf" | "avoidRelegation";

export interface Objective {
  type: ObjectiveType;
  /** Lowest league position that meets the objective. */
  targetPosition: number;
  label: string;
}

export interface Board {
  confidence: number; // 0–100
  relationship: number; // 0–100
  objective: Objective;
  lastRequestWeek: number;
  warnings: number;
}

export interface LedgerEntry {
  week: number;
  category: "tv" | "matchday" | "commercial" | "prize" | "wages" | "running" | "event" | "fine";
  amount: number; // + income, − cost (EUR)
  note: string;
}

export interface ClubFinance {
  balance: number;
  /** Revenue and wage bill for the current season so far. */
  seasonRevenue: number;
  seasonWages: number;
  /** Annual wage bill at current contracts (EUR / season). */
  wageBill: number;
  expectedRevenue: number;
  /** Results of past seasons (oldest first), for the 3-season loss rule. */
  pastResults: number[];
  seasonResult: number;
  budgets: { transfer: number; wage: number };
  ruleState: "ok" | "warning" | "embargo" | "deducted";
  ticketPrice: number;
  commercialBase: number;
  ownerSupport: number; // EUR per season the owner tops up (can change via events)
  ledger: LedgerEntry[];
}

export interface Club {
  id: string;
  name: string;
  shortName: string;
  tier: Tier;
  reputation: number; // 1–100
  stadiumCapacity: number;
  /** Name of the club's ground, e.g. "The Borough Ground". */
  stadiumName: string;
  /** Kit colours used to tint the interface ("#RRGGBB"). */
  colors: { primary: string; secondary: string };
  squadValue: number;
  finance: ClubFinance;
  tactics: TeamTactics;
  /** Team familiarity (0–100) by formation id and by style id. */
  familiarity: {
    formation: Partial<Record<FormationId, number>>;
    style: Partial<Record<StyleId, number>>;
  };
  board: Board;
  preferred: { formationId: FormationId; styleId: StyleId };
  /** Last 5 league results, newest last. */
  form: ("W" | "D" | "L")[];
}

export type TrainingFocus =
  "tactical" | "attacking" | "defending" | "fitness" | "recovery" | "matchPrep";
export type TrainingIntensity = "light" | "normal" | "hard";
export type IndividualFocus =
  | { kind: "none" }
  | { kind: "role"; roleId: RoleId }
  | { kind: "attrGroup"; group: "technical" | "mental" | "physical" | "goalkeeping" };

export interface TrainingPlan {
  focus: TrainingFocus;
  intensity: TrainingIntensity;
  individual: Record<string, IndividualFocus>;
}

export interface ManagerProfile {
  name: string;
  background: string;
  philosophy: string;
  personality: string;
  attrs: Record<ManagerAttr, number>;
  /** Hidden: never sent to the UI as such. */
  potentialTier: PotentialTier;
  /** What the manager is allowed to see: a range that narrows over time. */
  hintRange: [PotentialTier, PotentialTier];
  xp: number;
  /** XP needed for the next skill point. */
  nextPointAt: number;
  skillPoints: number;
  perks: string[];
  reputation: number; // 1–100
  clubId: string;
  sacked: boolean;
  seasonsManaged: number;
}

export interface MatchResultSummary {
  homeGoals: number;
  awayGoals: number;
  scorers: {
    playerId: string;
    minute: number;
    side: "home" | "away";
    penalty?: boolean;
    ownGoal?: boolean;
  }[];
  cards: { playerId: string; minute: number; side: "home" | "away"; type: "yellow" | "red" }[];
  stats: {
    possessionHome: number;
    shots: [number, number];
    onTarget: [number, number];
    corners: [number, number];
    fouls: [number, number];
    xg: [number, number];
  };
  ratings: Record<string, number>;
  motm: string | null;
}

export interface Fixture {
  id: string;
  week: number;
  homeId: string;
  awayId: string;
  result: MatchResultSummary | null;
}

export interface InboxChoice {
  id: string;
  label: string;
  hint: string;
}

export interface InboxItem {
  id: string;
  week: number;
  kind: "event" | "news" | "training" | "board" | "finance" | "match" | "manager";
  title: string;
  body: string[];
  read: boolean;
  /** For events needing a decision. */
  eventId?: string;
  choices?: InboxChoice[];
  chosen?: string;
  outcome?: string[];
}

export interface ActiveEvent {
  id: string;
  templateId: string;
  clubId: string;
  playerIds: string[];
  startWeek: number;
  status: "awaitingChoice" | "resolved";
  choiceId: string | null;
}

export interface SeasonInfo {
  label: string; // "2025/26"
  startDate: string; // date of week 1 (ISO)
  /** Points deducted by club id (finance rules). */
  deductions: Record<string, number>;
}

export interface TrainingReportLine {
  playerId: string;
  /** Attribute changes that crossed a whole number this week (e.g. finishing 13 → 14). */
  improved: string[];
  declined: string[];
  roleProgress: { roleId: RoleId; from: number; to: number } | null;
  injury: string | null;
}

export interface TrainingReport {
  week: number;
  focus: TrainingFocus;
  intensity: TrainingIntensity;
  familiarityGain: number;
  lines: TrainingReportLine[];
}

export interface SeasonSummary {
  label: string;
  position: number;
  points: number;
  objective: Objective;
  verdict: string;
  awards: { title: string; playerId: string | null; value: string }[];
  improvers: { playerId: string; from: number; to: number }[];
  xpEarned: number;
}

export interface GameState {
  version: number;
  seed: string;
  packId: string;
  realPeople: boolean;
  season: SeasonInfo;
  /** Next week to be played, 1–38; 39 once the season is complete. */
  week: number;
  /** Within a week: plan training → (training + events) → pre-match → (match) → next week. */
  stage: "planning" | "preMatch";
  phase: "inSeason" | "seasonEnd" | "sacked";
  clubs: Record<string, Club>;
  players: Record<string, Player>;
  manager: ManagerProfile;
  fixtures: Fixture[];
  inbox: InboxItem[];
  events: ActiveEvent[];
  training: TrainingPlan;
  lastTraining: TrainingReport | null;
  /** "clubId:templateId" → last week that event fired at that club. */
  eventCooldowns: Record<string, number>;
  /** Overall ratings at the start of the season, for the development summary. */
  seasonStartOverall: Record<string, number>;
  summary: SeasonSummary | null;
  idCounter: number;
}
