import type { Player } from "../model/types.ts";
import { roleAttrScore } from "../ratings/roleRating.ts";
import { rolesForPosition, type RoleId } from "./roles.ts";

/**
 * Starting role familiarity: a player knows the roles of his natural position (his best-suited
 * role fully, the others well) and has some idea of roles in his secondary positions.
 */
export function initRoleFamiliarity(player: Player): Partial<Record<RoleId, number>> {
  const result: Partial<Record<RoleId, number>> = {};
  const natural = rolesForPosition(player.naturalPosition)
    .map((r) => ({ id: r.id, score: roleAttrScore(player, r.id) }))
    .sort((a, b) => b.score - a.score);
  natural.forEach((r, i) => {
    result[r.id] = i === 0 ? 100 : i === 1 ? 85 : 70;
  });
  for (const [pos, prof] of Object.entries(player.positions)) {
    if (pos === player.naturalPosition || prof === undefined) continue;
    for (const role of rolesForPosition(pos as Player["naturalPosition"])) {
      const value = Math.round(20 + prof * 2.5);
      result[role.id] = Math.max(result[role.id] ?? 0, value);
    }
  }
  return result;
}

/** Team familiarity (0–100) used by the match engine: formation and style combined. */
export function teamFamiliarity(formation: number, style: number): number {
  return Math.round(formation * 0.5 + style * 0.5);
}
