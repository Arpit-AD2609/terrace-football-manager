import type { AttrKey, Position } from "../model/constants.ts";

/**
 * How a role behaves in the match engine (each value 0–1 unless noted):
 * - involvement: share of possession play through this player (feeds team Control)
 * - creation: how often he creates chances (assister weight)
 * - shooting: how often he ends up shooting
 * - runsInBehind: through-ball threat
 * - pressing: contribution to the team press
 * - defensiveCover: contribution to defence in his lane
 * - staminaCost: relative condition drain (1 = average)
 */
export interface RoleBehaviour {
  involvement: number;
  creation: number;
  shooting: number;
  runsInBehind: number;
  pressing: number;
  defensiveCover: number;
  staminaCost: number;
}

export interface RoleDef {
  id: RoleId;
  name: string;
  positions: readonly Position[];
  /** Key attributes and weights; weights sum to 1. Key attributes are highlighted in the UI. */
  weights: Partial<Record<AttrKey, number>>;
  behaviour: RoleBehaviour;
  description: string;
}

export const ROLE_IDS = [
  "shotStopper",
  "sweeperKeeper",
  "stopper",
  "ballPlayingCB",
  "coveringCB",
  "defensiveFB",
  "attackingWB",
  "invertedFB",
  "anchor",
  "deepPlaymaker",
  "ballWinner",
  "boxToBox",
  "creativePlaymaker",
  "ballWinningCM",
  "advancedPlaymaker",
  "shadowStriker",
  "winger",
  "insideForward",
  "widePlaymaker",
  "targetForward",
  "poacher",
  "pressingForward",
  "falseNine",
] as const;
export type RoleId = (typeof ROLE_IDS)[number];

const FB: Position[] = ["LB", "RB", "LWB", "RWB"];
const WIDE: Position[] = ["LM", "RM", "LW", "RW"];

function role(
  id: RoleId,
  name: string,
  positions: Position[],
  weights: Partial<Record<AttrKey, number>>,
  behaviour: RoleBehaviour,
  description: string,
): RoleDef {
  const total = Object.values(weights).reduce((a, b) => a + (b ?? 0), 0);
  const normalised: Partial<Record<AttrKey, number>> = {};
  for (const [k, v] of Object.entries(weights)) normalised[k as AttrKey] = (v ?? 0) / total;
  return { id, name, positions, weights: normalised, behaviour, description };
}

const b = (
  involvement: number,
  creation: number,
  shooting: number,
  runsInBehind: number,
  pressing: number,
  defensiveCover: number,
  staminaCost: number,
): RoleBehaviour => ({
  involvement,
  creation,
  shooting,
  runsInBehind,
  pressing,
  defensiveCover,
  staminaCost,
});

export const ROLES: Record<RoleId, RoleDef> = {
  shotStopper: role(
    "shotStopper",
    "Shot stopper",
    ["GK"],
    { reflexes: 4, handling: 3, oneOnOnes: 2, aerialReach: 2, positioning: 2, composure: 1 },
    b(0.05, 0, 0, 0, 0, 1, 0.3),
    "Stays on his line and concentrates on saving shots.",
  ),
  sweeperKeeper: role(
    "sweeperKeeper",
    "Sweeper keeper",
    ["GK"],
    { reflexes: 3, oneOnOnes: 3, distribution: 3, pace: 1, commandOfArea: 2, decisions: 2 },
    b(0.15, 0.02, 0, 0, 0.05, 1, 0.35),
    "Sweeps behind a high line and starts attacks with his feet.",
  ),
  stopper: role(
    "stopper",
    "Stopper",
    ["CB"],
    { tackling: 3, heading: 3, strength: 3, marking: 2, aggression: 1, jumping: 2 },
    b(0.25, 0.02, 0.04, 0, 0.3, 1, 0.75),
    "Steps out aggressively to win the ball and dominate in the air.",
  ),
  ballPlayingCB: role(
    "ballPlayingCB",
    "Ball-playing centre-back",
    ["CB"],
    { passing: 3, composure: 3, tackling: 2, marking: 2, vision: 2, positioning: 2 },
    b(0.45, 0.06, 0.03, 0, 0.2, 0.9, 0.75),
    "Brings the ball out of defence and breaks lines with passes.",
  ),
  coveringCB: role(
    "coveringCB",
    "Covering centre-back",
    ["CB"],
    { positioning: 3, marking: 3, pace: 3, decisions: 2, tackling: 2 },
    b(0.25, 0.02, 0.02, 0, 0.15, 1.05, 0.7),
    "Drops off to cover space behind his partner.",
  ),
  defensiveFB: role(
    "defensiveFB",
    "Defensive full-back",
    FB,
    { marking: 3, tackling: 3, positioning: 3, strength: 1, pace: 2 },
    b(0.35, 0.08, 0.02, 0.05, 0.4, 0.9, 0.85),
    "Holds his position and stops the opposing winger.",
  ),
  attackingWB: role(
    "attackingWB",
    "Attacking wing-back",
    FB,
    { crossing: 3, stamina: 3, pace: 3, dribbling: 2, workRate: 2, tackling: 1 },
    b(0.5, 0.35, 0.08, 0.25, 0.55, 0.6, 1.25),
    "Bombs forward on the overlap and delivers crosses.",
  ),
  invertedFB: role(
    "invertedFB",
    "Inverted full-back",
    FB,
    { passing: 3, decisions: 3, positioning: 2, firstTouch: 2, tackling: 2 },
    b(0.6, 0.15, 0.05, 0.05, 0.4, 0.8, 0.95),
    "Steps into midfield in possession to add an extra passer.",
  ),
  anchor: role(
    "anchor",
    "Anchor",
    ["DM"],
    { positioning: 4, marking: 3, tackling: 3, decisions: 2, composure: 1 },
    b(0.55, 0.06, 0.03, 0, 0.35, 0.95, 0.85),
    "Sits in front of the defence and protects it.",
  ),
  deepPlaymaker: role(
    "deepPlaymaker",
    "Deep playmaker",
    ["DM", "CM"],
    { passing: 4, vision: 4, composure: 2, decisions: 2, firstTouch: 2 },
    b(0.95, 0.3, 0.06, 0, 0.25, 0.55, 0.85),
    "Dictates play from deep with long and short passing.",
  ),
  ballWinner: role(
    "ballWinner",
    "Ball-winner",
    ["DM"],
    { tackling: 4, aggression: 2, workRate: 3, stamina: 2, strength: 2 },
    b(0.5, 0.05, 0.04, 0, 0.8, 0.85, 1.15),
    "Hunts the ball and breaks up opposition attacks.",
  ),
  boxToBox: role(
    "boxToBox",
    "Box-to-box midfielder",
    ["CM"],
    { stamina: 3, workRate: 3, passing: 2, tackling: 2, offTheBall: 2, finishing: 1 },
    b(0.7, 0.2, 0.2, 0.1, 0.6, 0.6, 1.25),
    "Covers every blade of grass, arriving in both boxes.",
  ),
  creativePlaymaker: role(
    "creativePlaymaker",
    "Creative playmaker",
    ["CM", "AM"],
    { vision: 4, passing: 4, firstTouch: 2, decisions: 2, dribbling: 1, composure: 1 },
    b(0.95, 0.55, 0.12, 0.05, 0.25, 0.35, 0.9),
    "The side's creative hub: everything good goes through him.",
  ),
  ballWinningCM: role(
    "ballWinningCM",
    "Ball-winning midfielder",
    ["CM"],
    { tackling: 4, workRate: 3, aggression: 2, stamina: 2, positioning: 2 },
    b(0.55, 0.08, 0.06, 0, 0.85, 0.75, 1.2),
    "Presses relentlessly and wins the ball back in midfield.",
  ),
  advancedPlaymaker: role(
    "advancedPlaymaker",
    "Advanced playmaker",
    ["AM"],
    { vision: 4, passing: 3, firstTouch: 3, dribbling: 2, decisions: 2 },
    b(0.85, 0.65, 0.18, 0.05, 0.3, 0.2, 0.9),
    "Finds pockets between the lines and plays the killer pass.",
  ),
  shadowStriker: role(
    "shadowStriker",
    "Shadow striker",
    ["AM"],
    { offTheBall: 4, finishing: 3, composure: 2, pace: 2, firstTouch: 1 },
    b(0.45, 0.25, 0.5, 0.45, 0.45, 0.15, 1.0),
    "Ghosts into the box from deep to score.",
  ),
  winger: role(
    "winger",
    "Winger",
    WIDE,
    { crossing: 4, pace: 3, dribbling: 3, stamina: 1, workRate: 1 },
    b(0.5, 0.5, 0.18, 0.2, 0.4, 0.3, 1.1),
    "Hugs the touchline, beats his man and crosses.",
  ),
  insideForward: role(
    "insideForward",
    "Inside forward",
    WIDE,
    { dribbling: 3, finishing: 3, pace: 3, offTheBall: 2, composure: 1 },
    b(0.5, 0.3, 0.45, 0.35, 0.4, 0.2, 1.05),
    "Cuts inside onto his stronger foot to shoot.",
  ),
  widePlaymaker: role(
    "widePlaymaker",
    "Wide playmaker",
    WIDE,
    { passing: 4, vision: 3, firstTouch: 2, dribbling: 2, decisions: 1 },
    b(0.75, 0.55, 0.12, 0.05, 0.3, 0.3, 0.95),
    "Drifts inside from the flank to create.",
  ),
  targetForward: role(
    "targetForward",
    "Target forward",
    ["ST"],
    { heading: 4, strength: 4, jumping: 2, finishing: 2, firstTouch: 1 },
    b(0.35, 0.2, 0.75, 0.1, 0.35, 0.1, 0.9),
    "A focal point who wins headers and holds the ball up.",
  ),
  poacher: role(
    "poacher",
    "Poacher",
    ["ST"],
    { finishing: 5, offTheBall: 4, composure: 2, pace: 1 },
    b(0.2, 0.08, 1.0, 0.55, 0.25, 0.05, 0.8),
    "Lives on the shoulder of the last defender, waiting for chances.",
  ),
  pressingForward: role(
    "pressingForward",
    "Pressing forward",
    ["ST"],
    { workRate: 4, stamina: 3, finishing: 2, pace: 2, aggression: 1 },
    b(0.35, 0.15, 0.7, 0.35, 0.95, 0.2, 1.25),
    "Leads the press from the front.",
  ),
  falseNine: role(
    "falseNine",
    "False nine",
    ["ST"],
    { passing: 3, vision: 3, firstTouch: 3, dribbling: 2, finishing: 2 },
    b(0.7, 0.5, 0.45, 0.1, 0.35, 0.1, 0.95),
    "Drops deep to link play and drag centre-backs out.",
  ),
};

export function rolesForPosition(position: Position): RoleDef[] {
  return ROLE_IDS.map((id) => ROLES[id]).filter((r) => r.positions.includes(position));
}

export function isKeyAttr(roleId: RoleId, attr: AttrKey): boolean {
  return (ROLES[roleId].weights[attr] ?? 0) >= 0.15;
}
