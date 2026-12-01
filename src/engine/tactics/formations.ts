import type { Position } from "../model/constants.ts";
import type { RoleId } from "./roles.ts";

export type Lane = "L" | "C" | "R";
export type Line = "GK" | "DEF" | "DM" | "MID" | "AM" | "FWD";

export interface Slot {
  position: Position;
  lane: Lane;
  line: Line;
  defaultRole: RoleId;
  /** Pitch coordinates for the mosaic pitch: x 0 (left) – 4 (right), y 0 (own goal) – 5 (attack). */
  x: number;
  y: number;
}

export interface Formation {
  id: FormationId;
  name: string;
  slots: readonly Slot[];
}

export const FORMATION_IDS = [
  "4-4-2",
  "4-3-3",
  "4-2-3-1",
  "4-1-4-1",
  "3-5-2",
  "3-4-3",
  "5-3-2",
] as const;
export type FormationId = (typeof FORMATION_IDS)[number];

const s = (
  position: Position,
  lane: Lane,
  line: Line,
  defaultRole: RoleId,
  x: number,
  y: number,
): Slot => ({ position, lane, line, defaultRole, x, y });

const GK = s("GK", "C", "GK", "shotStopper", 2, 0);
const BACK4 = [
  s("LB", "L", "DEF", "defensiveFB", 0, 1),
  s("CB", "C", "DEF", "stopper", 1.4, 1),
  s("CB", "C", "DEF", "coveringCB", 2.6, 1),
  s("RB", "R", "DEF", "defensiveFB", 4, 1),
];
const BACK3 = [
  s("CB", "C", "DEF", "coveringCB", 1, 1),
  s("CB", "C", "DEF", "ballPlayingCB", 2, 1),
  s("CB", "C", "DEF", "stopper", 3, 1),
];

export const FORMATIONS: Record<FormationId, Formation> = {
  "4-4-2": {
    id: "4-4-2",
    name: "4-4-2",
    slots: [
      GK,
      ...BACK4,
      s("LM", "L", "MID", "winger", 0, 3),
      s("CM", "C", "MID", "boxToBox", 1.4, 3),
      s("CM", "C", "MID", "creativePlaymaker", 2.6, 3),
      s("RM", "R", "MID", "winger", 4, 3),
      s("ST", "C", "FWD", "targetForward", 1.4, 5),
      s("ST", "C", "FWD", "poacher", 2.6, 5),
    ],
  },
  "4-3-3": {
    id: "4-3-3",
    name: "4-3-3",
    slots: [
      GK,
      ...BACK4,
      s("DM", "C", "DM", "anchor", 2, 2),
      s("CM", "C", "MID", "boxToBox", 1.2, 3),
      s("CM", "C", "MID", "creativePlaymaker", 2.8, 3),
      s("LW", "L", "FWD", "insideForward", 0, 4.5),
      s("ST", "C", "FWD", "pressingForward", 2, 5),
      s("RW", "R", "FWD", "insideForward", 4, 4.5),
    ],
  },
  "4-2-3-1": {
    id: "4-2-3-1",
    name: "4-2-3-1",
    slots: [
      GK,
      ...BACK4,
      s("DM", "C", "DM", "anchor", 1.4, 2),
      s("DM", "C", "DM", "deepPlaymaker", 2.6, 2),
      s("LM", "L", "AM", "insideForward", 0, 3.8),
      s("AM", "C", "AM", "advancedPlaymaker", 2, 3.8),
      s("RM", "R", "AM", "winger", 4, 3.8),
      s("ST", "C", "FWD", "poacher", 2, 5),
    ],
  },
  "4-1-4-1": {
    id: "4-1-4-1",
    name: "4-1-4-1",
    slots: [
      GK,
      ...BACK4,
      s("DM", "C", "DM", "anchor", 2, 2),
      s("LM", "L", "MID", "winger", 0, 3),
      s("CM", "C", "MID", "boxToBox", 1.4, 3),
      s("CM", "C", "MID", "creativePlaymaker", 2.6, 3),
      s("RM", "R", "MID", "winger", 4, 3),
      s("ST", "C", "FWD", "targetForward", 2, 5),
    ],
  },
  "3-5-2": {
    id: "3-5-2",
    name: "3-5-2",
    slots: [
      GK,
      ...BACK3,
      s("LWB", "L", "MID", "attackingWB", 0, 2.8),
      s("DM", "C", "DM", "deepPlaymaker", 2, 2),
      s("CM", "C", "MID", "boxToBox", 1.3, 3.2),
      s("CM", "C", "MID", "creativePlaymaker", 2.7, 3.2),
      s("RWB", "R", "MID", "attackingWB", 4, 2.8),
      s("ST", "C", "FWD", "targetForward", 1.4, 5),
      s("ST", "C", "FWD", "poacher", 2.6, 5),
    ],
  },
  "3-4-3": {
    id: "3-4-3",
    name: "3-4-3",
    slots: [
      GK,
      ...BACK3,
      s("LWB", "L", "MID", "attackingWB", 0, 2.8),
      s("CM", "C", "MID", "boxToBox", 1.4, 3),
      s("CM", "C", "MID", "deepPlaymaker", 2.6, 3),
      s("RWB", "R", "MID", "attackingWB", 4, 2.8),
      s("LW", "L", "FWD", "insideForward", 0.6, 4.5),
      s("ST", "C", "FWD", "pressingForward", 2, 5),
      s("RW", "R", "FWD", "insideForward", 3.4, 4.5),
    ],
  },
  "5-3-2": {
    id: "5-3-2",
    name: "5-3-2",
    slots: [
      GK,
      s("LWB", "L", "DEF", "defensiveFB", 0, 1.4),
      ...BACK3,
      s("RWB", "R", "DEF", "defensiveFB", 4, 1.4),
      s("CM", "C", "MID", "ballWinningCM", 1.2, 3),
      s("CM", "C", "MID", "deepPlaymaker", 2, 2.6),
      s("CM", "C", "MID", "boxToBox", 2.8, 3),
      s("ST", "C", "FWD", "targetForward", 1.4, 5),
      s("ST", "C", "FWD", "poacher", 2.6, 5),
    ],
  },
};
