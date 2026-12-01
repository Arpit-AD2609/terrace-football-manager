import type { Personality } from "../model/constants.ts";

/**
 * Scout-style description of hidden personality values (players never see the numbers).
 * Returns up to three short phrases, most notable first.
 */
export function describePersonality(p: Personality): string[] {
  const traits: { text: string; strength: number }[] = [];
  const add = (cond: boolean, text: string, strength: number) =>
    cond && traits.push({ text, strength });
  add(p.professionalism >= 15, "Model professional", p.professionalism - 10);
  add(p.professionalism <= 6, "Lax in training", 10 - p.professionalism);
  add(p.temperament <= 6, "Hot-headed", 10 - p.temperament);
  add(p.temperament >= 16, "Cool under provocation", p.temperament - 10);
  add(p.ego >= 15, "Big ego", p.ego - 10);
  add(p.ego <= 4, "Selfless", 10 - p.ego);
  add(p.resilience >= 15, "Resilient", p.resilience - 10);
  add(p.resilience <= 6, "Fragile confidence", 10 - p.resilience);
  add(p.bigGameNerve >= 15, "Thrives on big occasions", p.bigGameNerve - 10);
  add(p.bigGameNerve <= 6, "Nervous in big games", 10 - p.bigGameNerve);
  add(p.adaptability >= 15, "Adapts quickly", p.adaptability - 10);
  add(p.adaptability <= 6, "Slow to adapt", 10 - p.adaptability);
  const sorted = traits
    .sort((a, b) => b.strength - a.strength)
    .slice(0, 3)
    .map((t) => t.text);
  return sorted.length > 0 ? sorted : ["Balanced character"];
}
