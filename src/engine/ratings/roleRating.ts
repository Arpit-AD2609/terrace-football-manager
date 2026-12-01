import { clamp } from "../core/math.ts";
import type { AttrKey, Position } from "../model/constants.ts";
import type { Player } from "../model/types.ts";
import { ROLES, rolesForPosition, type RoleId } from "../tactics/roles.ts";
import { TEMPLATES, templateKey } from "./templates.ts";

/**
 * How well a player's position proficiency (1–20) fits a slot.
 * 20 → 1.0, 12 → ~0.88, 5 → 0.75, unknown position → 0.62. Outfield players in goal → 0.3.
 */
export function positionFit(player: Player, position: Position): number {
  if (position === "GK" && player.naturalPosition !== "GK") return 0.3;
  if (position !== "GK" && player.naturalPosition === "GK") return 0.35;
  const prof = player.positions[position];
  if (prof === undefined) return 0.62;
  return clamp(0.75 + (0.25 * (prof - 5)) / 15, 0.62, 1);
}

export function familiarityFactor(familiarity: number): number {
  return 0.9 + (0.1 * clamp(familiarity, 0, 100)) / 100;
}

/** Pure attribute score for a role (0–20), ignoring position and familiarity. */
export function roleAttrScore(player: Player, roleId: RoleId): number {
  const weights = ROLES[roleId].weights;
  let total = 0;
  for (const [attr, w] of Object.entries(weights))
    total += player.attrs[attr as AttrKey] * (w ?? 0);
  return total;
}

/** Role rating (0–20) for a player in a slot of the given position. */
export function roleRating(player: Player, roleId: RoleId, position: Position): number {
  const familiarity = player.roleFamiliarity[roleId] ?? 0;
  return (
    roleAttrScore(player, roleId) * positionFit(player, position) * familiarityFactor(familiarity)
  );
}

/** Best role (and its rating) for a player at a position. */
export function bestRole(player: Player, position: Position): { roleId: RoleId; rating: number } {
  let best: { roleId: RoleId; rating: number } = {
    roleId: rolesForPosition(position)[0]!.id,
    rating: -1,
  };
  for (const role of rolesForPosition(position)) {
    const rating = roleRating(player, role.id, position);
    if (rating > best.rating) best = { roleId: role.id, rating };
  }
  return best;
}

const bonusCache = new Map<Position, number>();

/**
 * How much a position's template lifts its own best role score. Subtracting it puts every
 * position on the same overall scale (otherwise strikers and centre-backs, whose templates boost
 * exactly their key attributes, would always out-rate midfielders of the same level).
 */
export function templateBonus(position: Position): number {
  const cached = bonusCache.get(position);
  if (cached !== undefined) return cached;
  const template = TEMPLATES[templateKey(position)];
  let best = -Infinity;
  for (const role of rolesForPosition(position)) {
    let score = 0;
    for (const [attr, w] of Object.entries(role.weights))
      score += (template[attr as AttrKey] ?? 0) * (w ?? 0);
    best = Math.max(best, score);
  }
  const bonus = Number.isFinite(best) ? best : 0;
  bonusCache.set(position, bonus);
  return bonus;
}

/**
 * Overall rating 1–99 shown in the UI: the player's best role attribute score in his natural
 * position, minus that position's template bonus (familiarity ignored, so learning a new role
 * doesn't lower it). A base attribute level of 7 → 50, 11 → 70, 15 → 90.
 */
export function overall(player: Player): number {
  let best = 0;
  for (const role of rolesForPosition(player.naturalPosition)) {
    best = Math.max(best, roleAttrScore(player, role.id));
  }
  return Math.round(clamp((best - templateBonus(player.naturalPosition)) * 5 + 15, 1, 99));
}

/** Ability on the hidden 1–200 scale, comparable with `potential`. */
export function ability(player: Player): number {
  return overall(player) * 2;
}
