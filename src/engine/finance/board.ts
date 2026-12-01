import { clamp } from "../core/math.ts";
import type { Tier } from "../model/constants.ts";
import type { Board, Club, Objective } from "../model/types.ts";

export function objectiveFor(tier: Tier, strengthRank: number): Objective {
  if (tier === "elite") {
    return strengthRank <= 1
      ? { type: "title", targetPosition: 1, label: "Win the league" }
      : { type: "top4", targetPosition: 4, label: "Finish in the top four" };
  }
  if (tier === "established")
    return { type: "top8", targetPosition: 8, label: "Finish in the top eight" };
  if (tier === "midtable")
    return { type: "topHalf", targetPosition: 10, label: "Finish in the top half" };
  return { type: "avoidRelegation", targetPosition: 17, label: "Avoid relegation" };
}

export function createBoard(tier: Tier, strengthRank: number): Board {
  return {
    confidence: 60,
    relationship: 55,
    objective: objectiveFor(tier, strengthRank),
    lastRequestWeek: -10,
    warnings: 0,
  };
}

/** Points per game the board expects, from the objective. */
const EXPECTED_PPG: Record<Objective["type"], number> = {
  title: 2.3,
  top4: 1.9,
  top8: 1.55,
  topHalf: 1.35,
  avoidRelegation: 1.05,
};

/**
 * Weekly confidence update: points compared with expectation (adjusted for the opponent's
 * strength), plus the league position compared with the target.
 */
export function updateConfidence(
  board: Board,
  points: number,
  oppStrengthDiff: number,
  position: number,
  week: number,
): number {
  const expected = clamp(EXPECTED_PPG[board.objective.type] - oppStrengthDiff * 0.08, 0.4, 2.7);
  let delta = (points - expected) * 3;
  if (week >= 8) {
    const gap = position - board.objective.targetPosition;
    delta += gap > 0 ? -Math.min(3, gap * 0.4) : 0.6;
  }
  board.confidence = clamp(board.confidence + delta, 0, 100);
  return delta;
}

export function confidenceLabel(c: number): string {
  if (c < 15) return "Your job is in serious danger";
  if (c < 30) return "Very concerned";
  if (c < 45) return "Concerned";
  if (c < 60) return "Satisfied";
  if (c < 80) return "Pleased";
  return "Delighted";
}

export const SACK_THRESHOLD = 8;
export const SACK_EARLIEST_WEEK = 10;

export function seasonVerdict(
  club: Club,
  position: number,
): { verdict: string; met: boolean; margin: number } {
  const target = club.board.objective.targetPosition;
  const margin = target - position;
  if (margin >= 4)
    return {
      verdict: "Outstanding. You far exceeded the board's expectations.",
      met: true,
      margin,
    };
  if (margin >= 0) return { verdict: "Objective achieved. The board is happy.", met: true, margin };
  if (margin >= -3)
    return { verdict: "Objective narrowly missed. The board expects better.", met: false, margin };
  return { verdict: "A failure. The board is deeply disappointed.", met: false, margin };
}
