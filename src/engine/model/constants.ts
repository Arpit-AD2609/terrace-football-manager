export const TECHNICAL_ATTRS = [
  "finishing",
  "longShots",
  "passing",
  "crossing",
  "dribbling",
  "firstTouch",
  "tackling",
  "marking",
  "heading",
] as const;

export const MENTAL_ATTRS = [
  "vision",
  "decisions",
  "positioning",
  "offTheBall",
  "composure",
  "workRate",
  "aggression",
] as const;

export const PHYSICAL_ATTRS = ["pace", "stamina", "strength", "jumping"] as const;

export const GK_ATTRS = [
  "handling",
  "reflexes",
  "oneOnOnes",
  "aerialReach",
  "commandOfArea",
  "distribution",
] as const;

export const ATTR_KEYS = [
  ...TECHNICAL_ATTRS,
  ...MENTAL_ATTRS,
  ...PHYSICAL_ATTRS,
  ...GK_ATTRS,
] as const;
export type AttrKey = (typeof ATTR_KEYS)[number];
export type Attributes = Record<AttrKey, number>;

export const ATTR_LABELS: Record<AttrKey, string> = {
  finishing: "Finishing",
  longShots: "Long shots",
  passing: "Passing",
  crossing: "Crossing",
  dribbling: "Dribbling",
  firstTouch: "First touch",
  tackling: "Tackling",
  marking: "Marking",
  heading: "Heading",
  vision: "Vision",
  decisions: "Decisions",
  positioning: "Positioning",
  offTheBall: "Off the ball",
  composure: "Composure",
  workRate: "Work rate",
  aggression: "Aggression",
  pace: "Pace",
  stamina: "Stamina",
  strength: "Strength",
  jumping: "Jumping",
  handling: "Handling",
  reflexes: "Reflexes",
  oneOnOnes: "One-on-ones",
  aerialReach: "Aerial reach",
  commandOfArea: "Command of area",
  distribution: "Distribution",
};

export const POSITIONS = [
  "GK",
  "CB",
  "LB",
  "RB",
  "LWB",
  "RWB",
  "DM",
  "CM",
  "AM",
  "LM",
  "RM",
  "LW",
  "RW",
  "ST",
] as const;
export type Position = (typeof POSITIONS)[number];

export const PERSONALITY_KEYS = [
  "professionalism",
  "temperament",
  "adaptability",
  "bigGameNerve",
  "resilience",
  "ego",
] as const;
export type PersonalityKey = (typeof PERSONALITY_KEYS)[number];
export type Personality = Record<PersonalityKey, number>;

export const SQUAD_STATUSES = ["key", "regular", "rotation", "backup", "prospect"] as const;
export type SquadStatus = (typeof SQUAD_STATUSES)[number];

export const STATUS_LABELS: Record<SquadStatus, string> = {
  key: "Key player",
  regular: "Regular",
  rotation: "Rotation",
  backup: "Backup",
  prospect: "Prospect",
};

export const TIERS = ["elite", "established", "midtable", "strugglers", "second"] as const;
export type Tier = (typeof TIERS)[number];

export const TIER_LABELS: Record<Tier, string> = {
  elite: "Elite",
  established: "Established",
  midtable: "Mid-table",
  strugglers: "Strugglers",
  second: "Second division",
};

export const MANAGER_ATTRS = [
  "tacticalKnowledge",
  "attackingCoaching",
  "defensiveCoaching",
  "setPieces",
  "manManagement",
  "motivation",
  "youthDevelopment",
  "fitnessCoaching",
  "negotiation",
  "adaptability",
] as const;
export type ManagerAttr = (typeof MANAGER_ATTRS)[number];

export const MANAGER_ATTR_LABELS: Record<ManagerAttr, string> = {
  tacticalKnowledge: "Tactical knowledge",
  attackingCoaching: "Attacking coaching",
  defensiveCoaching: "Defensive coaching",
  setPieces: "Set pieces",
  manManagement: "Man-management",
  motivation: "Motivation",
  youthDevelopment: "Youth development",
  fitnessCoaching: "Fitness coaching",
  negotiation: "Negotiation",
  adaptability: "Adaptability",
};

export const POTENTIAL_TIERS = [
  "grassroots",
  "journeyman",
  "promising",
  "elite",
  "generational",
] as const;
export type PotentialTier = (typeof POTENTIAL_TIERS)[number];

export const POTENTIAL_LABELS: Record<PotentialTier, string> = {
  grassroots: "Grassroots",
  journeyman: "Journeyman",
  promising: "Promising",
  elite: "Elite",
  generational: "Generational",
};

/** Number of league weeks in a 20-club season. */
export const SEASON_WEEKS = 38;
