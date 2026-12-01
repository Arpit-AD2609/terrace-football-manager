import type { AttrKey, Position } from "../model/constants.ts";

export type Offsets = Partial<Record<AttrKey, number>>;

/** Goalkeeping attributes for outfield players sit this far below their base level. */
export const GK_FOR_OUTFIELD = -12;

/** Position templates: attribute offsets from the player's base level. */
export const TEMPLATES: Record<TemplateKey, Offsets> = {
  GK: {
    handling: 3,
    reflexes: 3,
    oneOnOnes: 3,
    aerialReach: 3,
    commandOfArea: 3,
    distribution: 2,
    finishing: -8,
    longShots: -7,
    crossing: -8,
    dribbling: -6,
    tackling: -6,
    marking: -6,
    heading: -6,
    offTheBall: -8,
    passing: -3,
    firstTouch: -3,
    vision: -3,
    pace: -3,
    workRate: -2,
    aggression: -2,
    positioning: 1,
    composure: 1,
    jumping: 1,
  },
  CB: {
    tackling: 4,
    marking: 4,
    heading: 4,
    strength: 3,
    jumping: 3,
    positioning: 3,
    aggression: 1,
    finishing: -5,
    longShots: -3,
    crossing: -4,
    dribbling: -3,
    offTheBall: -4,
    vision: -2,
    pace: -1,
  },
  FB: {
    tackling: 2,
    marking: 2,
    positioning: 1,
    pace: 2,
    stamina: 2,
    crossing: 2,
    workRate: 1,
    finishing: -4,
    heading: -1,
    longShots: -2,
    offTheBall: -1,
    strength: -1,
  },
  DM: {
    tackling: 3,
    marking: 2,
    positioning: 3,
    passing: 1,
    decisions: 2,
    workRate: 2,
    stamina: 1,
    finishing: -3,
    dribbling: -1,
    offTheBall: -2,
    pace: -1,
  },
  CM: {
    passing: 2,
    vision: 1,
    decisions: 1,
    stamina: 2,
    workRate: 2,
    firstTouch: 1,
    finishing: -1,
  },
  AM: {
    vision: 3,
    passing: 2,
    firstTouch: 3,
    dribbling: 2,
    offTheBall: 2,
    composure: 1,
    finishing: 1,
    longShots: 1,
    tackling: -4,
    marking: -4,
    heading: -2,
    strength: -2,
  },
  WIDE: {
    pace: 4,
    dribbling: 3,
    crossing: 2,
    offTheBall: 2,
    finishing: 1,
    stamina: 1,
    tackling: -4,
    marking: -4,
    heading: -3,
    strength: -2,
    positioning: -2,
  },
  ST: {
    finishing: 5,
    offTheBall: 4,
    composure: 2,
    heading: 1,
    firstTouch: 1,
    pace: 1,
    tackling: -5,
    marking: -5,
    positioning: -3,
    passing: -1,
    vision: -1,
    crossing: -3,
  },
};

export type TemplateKey = "GK" | "CB" | "FB" | "DM" | "CM" | "AM" | "WIDE" | "ST";

export function templateKey(position: Position): TemplateKey {
  switch (position) {
    case "GK":
    case "CB":
    case "DM":
    case "CM":
    case "AM":
    case "ST":
      return position;
    case "LB":
    case "RB":
    case "LWB":
    case "RWB":
      return "FB";
    default:
      return "WIDE";
  }
}
