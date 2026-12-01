import type { Rng } from "../core/rng.ts";
import type { Injury } from "../model/types.ts";

const NAMES: Record<Injury["severity"], string[]> = {
  knock: ["Dead leg", "Bruised ankle", "Minor knock", "Tight hamstring"],
  minor: ["Hamstring strain", "Calf strain", "Twisted ankle", "Groin strain", "Thigh strain"],
  moderate: ["Hamstring tear", "Ankle ligament damage", "Knee sprain", "Thigh muscle tear"],
  serious: ["Broken foot", "Knee ligament damage", "Achilles injury", "Cruciate ligament injury"],
};

const WEEKS: Record<Injury["severity"], [number, number]> = {
  knock: [0, 1],
  minor: [1, 3],
  moderate: [4, 8],
  serious: [10, 30],
};

/** Random injury: mostly knocks and minor strains, occasionally something serious. */
export function rollInjury(rng: Rng, recovery = 1): Injury {
  const severity = rng.weighted(
    ["knock", "minor", "moderate", "serious"] as const,
    [50, 30, 15, 5],
  );
  const [lo, hi] = WEEKS[severity];
  const weeks = Math.max(0, Math.round(rng.int(lo, hi) / recovery));
  return {
    name: rng.pick(NAMES[severity]),
    weeksOut: Math.max(severity === "knock" ? 0 : 1, weeks),
    severity,
  };
}

export function injuryLabel(i: Injury): string {
  return i.weeksOut === 0 ? `${i.name} (fit for this week)` : `${i.name} (${i.weeksOut} wk)`;
}
