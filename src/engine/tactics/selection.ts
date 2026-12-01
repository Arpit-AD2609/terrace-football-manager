import { clamp } from "../core/math.ts";
import type { AttrKey } from "../model/constants.ts";
import type { Player, TeamTactics } from "../model/types.ts";
import { roleRating, positionFit } from "../ratings/roleRating.ts";
import { FORMATIONS, type FormationId } from "./formations.ts";
import { ROLES, rolesForPosition, type RoleId } from "./roles.ts";
import { STYLES, type StyleId } from "./styles.ts";

export const MAX_SUBS = 7;

export function isAvailable(p: Player): boolean {
  return !p.state.injury && !p.state.absence && p.state.suspension === 0;
}

export function unavailableReason(p: Player): string | null {
  if (p.state.injury) return `Injured (${p.state.injury.name}, ${p.state.injury.weeksOut} wk)`;
  if (p.state.absence) return `Absent: ${p.state.absence.reason}`;
  if (p.state.suspension > 0)
    return `Suspended (${p.state.suspension} match${p.state.suspension > 1 ? "es" : ""})`;
  return null;
}

/** Selection score for picking a player into a slot: role rating weighted by condition. */
function selectionScore(
  p: Player,
  roleId: RoleId,
  slotIndex: number,
  formationId: FormationId,
  rotate: boolean,
): number {
  const slot = FORMATIONS[formationId].slots[slotIndex];
  if (!slot) return 0;
  const rating = roleRating(p, roleId, slot.position);
  const conditionPenalty = rotate ? clamp((p.state.condition - 100) / 100, -0.5, 0) * 1.4 : 0;
  return rating * (1 + conditionPenalty);
}

/**
 * Picks the best XI and substitutes for a formation using greedy assignment: the most
 * constrained slots (goalkeeper, then defence…) are filled first with the best available player.
 * `rotate` makes tired players less likely to start (used by AI clubs).
 */
export function autoPick(
  squad: readonly Player[],
  formationId: FormationId,
  roles: readonly RoleId[] | null,
  rotate = false,
): Pick<TeamTactics, "lineup" | "subs"> {
  const formation = FORMATIONS[formationId];
  const available = squad.filter(isAvailable);
  const used = new Set<string>();
  const lineup: TeamTactics["lineup"] = formation.slots.map((slot, i) => ({
    playerId: null,
    roleId: roles?.[i] ?? slot.defaultRole,
  }));

  const order = formation.slots
    .map((slot, i) => ({ slot, i }))
    .sort((a, b) => lineOrder(a.slot.line) - lineOrder(b.slot.line));

  // With fixed roles (the user's choices) each slot keeps its role; otherwise (AI, auto-pick
  // without preferences) every candidate is judged in his best role for the slot.
  const slotRoles = (i: number): RoleId[] =>
    roles?.[i] ? [roles[i]] : rolesForPosition(formation.slots[i]!.position).map((r) => r.id);

  for (const { slot, i } of order) {
    let best: Player | null = null;
    let bestRole: RoleId = lineup[i]!.roleId;
    let bestScore = -1;
    for (const p of available) {
      if (used.has(p.id)) continue;
      for (const roleId of slotRoles(i)) {
        const score = selectionScore(p, roleId, i, formationId, rotate);
        if (score > bestScore) {
          best = p;
          bestRole = roleId;
          bestScore = score;
        }
      }
    }
    if (best && (slot.position !== "GK" || best.naturalPosition === "GK" || bestScore > 0)) {
      lineup[i] = { playerId: best.id, roleId: bestRole };
      used.add(best.id);
    }
  }

  // Subs: a back-up goalkeeper first, then the best remaining players by overall usefulness.
  const remaining = available.filter((p) => !used.has(p.id));
  const subs: string[] = [];
  const gk = remaining
    .filter((p) => p.naturalPosition === "GK")
    .sort((a, b) => b.attrs.reflexes - a.attrs.reflexes)[0];
  if (gk) subs.push(gk.id);
  const outfield = remaining
    .filter((p) => p.naturalPosition !== "GK")
    .map((p) => ({ p, score: bestAnyRole(p) * (0.85 + 0.15 * (p.state.condition / 100)) }))
    .sort((a, b) => b.score - a.score);
  for (const { p } of outfield) {
    if (subs.length >= MAX_SUBS) break;
    subs.push(p.id);
  }
  return { lineup, subs };
}

function bestAnyRole(p: Player): number {
  let best = 0;
  for (const role of rolesForPosition(p.naturalPosition)) {
    best = Math.max(best, roleRating(p, role.id, p.naturalPosition));
  }
  return best;
}

function lineOrder(line: string): number {
  return ["GK", "DEF", "DM", "FWD", "AM", "MID"].indexOf(line);
}

export interface LineupIssue {
  kind: "missing" | "unavailable" | "goalkeeper" | "duplicate" | "tooManySubs" | "roleMismatch";
  message: string;
}

/** Checks a lineup before kick-off. Returns an empty list when it can be played. */
export function validateLineup(
  tactics: TeamTactics,
  players: Record<string, Player>,
): LineupIssue[] {
  const issues: LineupIssue[] = [];
  const formation = FORMATIONS[tactics.formationId];
  const seen = new Set<string>();
  tactics.lineup.forEach((entry, i) => {
    const slot = formation.slots[i];
    if (!slot) return;
    if (!entry.playerId) {
      issues.push({
        kind: "missing",
        message: `Pick a player for slot ${i + 1} (${slot.position}).`,
      });
      return;
    }
    const p = players[entry.playerId];
    if (!p) {
      issues.push({
        kind: "missing",
        message: `Slot ${i + 1} has a player who is no longer at the club.`,
      });
      return;
    }
    if (seen.has(p.id))
      issues.push({ kind: "duplicate", message: `${p.shortName} is picked twice.` });
    seen.add(p.id);
    const reason = unavailableReason(p);
    if (reason)
      issues.push({
        kind: "unavailable",
        message: `${p.shortName} can't play: ${reason.toLowerCase()}.`,
      });
    if (!ROLES[entry.roleId].positions.includes(slot.position)) {
      issues.push({
        kind: "roleMismatch",
        message: `Slot ${i + 1} needs a ${slot.position} role.`,
      });
    }
  });
  const gkSlot = tactics.lineup[0];
  const gk = gkSlot?.playerId ? players[gkSlot.playerId] : undefined;
  if (gk && gk.naturalPosition !== "GK") {
    issues.push({ kind: "goalkeeper", message: "Put a goalkeeper in goal (slot 1)." });
  }
  if (tactics.subs.length > MAX_SUBS) {
    issues.push({ kind: "tooManySubs", message: `Name at most ${MAX_SUBS} substitutes.` });
  }
  for (const id of tactics.subs) {
    const p = players[id];
    if (!p) continue;
    if (seen.has(id))
      issues.push({ kind: "duplicate", message: `${p.shortName} is in the XI and on the bench.` });
    const reason = unavailableReason(p);
    if (reason)
      issues.push({
        kind: "unavailable",
        message: `${p.shortName} can't be a substitute: ${reason.toLowerCase()}.`,
      });
  }
  return issues;
}

/** How well the XI suits a playstyle (0–100). */
export function styleSuitability(lineup: readonly (Player | null)[], styleId: StyleId): number {
  const relies = STYLES[styleId].relies;
  const totalWeight = Object.values(relies).reduce((a, b) => a + (b ?? 0), 0);
  const outfield = lineup.filter((p): p is Player => !!p && p.naturalPosition !== "GK");
  if (outfield.length === 0) return 0;
  let score = 0;
  for (const p of outfield) {
    let s = 0;
    for (const [attr, w] of Object.entries(relies)) s += p.attrs[attr as AttrKey] * (w ?? 0);
    score += s / totalWeight;
  }
  return Math.round(clamp((score / outfield.length / 20) * 100, 0, 100));
}

/** Per-slot fit (0–1) for UI warnings. */
export function slotFit(p: Player, formationId: FormationId, slotIndex: number): number {
  const slot = FORMATIONS[formationId].slots[slotIndex];
  return slot ? positionFit(p, slot.position) : 0;
}

/**
 * Replaces players who have become unavailable (injury, illness, suspension, leave) with the best
 * available alternative for the same slot and role, and cleans up the bench. Returns the changes
 * as readable lines so the user is always told what the staff did.
 */
export function repairLineup(
  tactics: TeamTactics,
  squad: readonly Player[],
): { tactics: TeamTactics; changes: string[] } {
  const byId = new Map(squad.map((p) => [p.id, p]));
  const formation = FORMATIONS[tactics.formationId];
  const changes: string[] = [];
  const lineup = tactics.lineup.map((l) => ({ ...l }));
  let subs = tactics.subs.filter((id) => {
    const p = byId.get(id);
    if (p && isAvailable(p)) return true;
    if (p)
      changes.push(
        `${p.shortName} left the bench (${(unavailableReason(p) ?? "unavailable").toLowerCase()}).`,
      );
    return false;
  });
  const used = () => new Set([...lineup.map((l) => l.playerId), ...subs]);

  lineup.forEach((entry, i) => {
    const current = entry.playerId ? byId.get(entry.playerId) : undefined;
    if (current && isAvailable(current)) return;
    const slot = formation.slots[i]!;
    const taken = used();
    let best: Player | null = null;
    let bestScore = -1;
    for (const p of squad) {
      if (!isAvailable(p) || (taken.has(p.id) && !subs.includes(p.id))) continue;
      if (slot.position === "GK" ? p.naturalPosition !== "GK" : p.naturalPosition === "GK")
        continue;
      const score = roleRating(p, entry.roleId, slot.position);
      if (score > bestScore) {
        best = p;
        bestScore = score;
      }
    }
    if (best) {
      subs = subs.filter((id) => id !== best.id);
      changes.push(
        current
          ? `${best.shortName} replaces ${current.shortName} at ${slot.position} (${(unavailableReason(current) ?? "unavailable").toLowerCase()}).`
          : `${best.shortName} fills the empty ${slot.position} slot.`,
      );
      entry.playerId = best.id;
    }
  });

  // Top the bench back up, keeping a goalkeeper on it if possible.
  const taken = used();
  const spare = squad.filter((p) => isAvailable(p) && !taken.has(p.id));
  if (!subs.some((id) => byId.get(id)?.naturalPosition === "GK")) {
    const gk = spare.find((p) => p.naturalPosition === "GK");
    if (gk && subs.length < MAX_SUBS) {
      subs.push(gk.id);
      changes.push(`${gk.shortName} joins the bench.`);
    }
  }
  const outfield = spare
    .filter((p) => p.naturalPosition !== "GK" && !subs.includes(p.id))
    .sort((a, b) => bestAnyRole(b) - bestAnyRole(a));
  for (const p of outfield) {
    if (subs.length >= MAX_SUBS || changes.length === 0) break;
    subs.push(p.id);
    changes.push(`${p.shortName} joins the bench.`);
  }
  return { tactics: { ...tactics, lineup, subs }, changes };
}
