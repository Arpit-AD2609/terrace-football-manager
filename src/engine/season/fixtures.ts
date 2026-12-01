import { rngFor } from "../core/rng.ts";
import type { Fixture } from "../model/types.ts";

/**
 * Double round-robin with the circle method: one club stays fixed, the rest rotate.
 * Rounds 1..n-1 are the first half; the second half mirrors them with home/away swapped.
 * Home/away in the first half alternates per round, so no club has long home or away runs
 * caused by the fixed position.
 */
export function generateFixtures(clubIds: readonly string[], seed: string): Fixture[] {
  if (clubIds.length % 2 !== 0) throw new Error("generateFixtures: need an even number of clubs");
  const rng = rngFor(seed, "fixtures");
  const teams = rng.shuffle(clubIds);
  const n = teams.length;
  const rounds = n - 1;
  const fixed = teams[0] as string;
  let rotating = teams.slice(1);
  const firstHalf: [string, string][][] = [];

  for (let r = 0; r < rounds; r++) {
    const circle = [fixed, ...rotating];
    const pairs: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = circle[i] as string;
      const b = circle[n - 1 - i] as string;
      // Alternate the fixed team's venue each round; alternate other pairs by index and round.
      const homeFirst = i === 0 ? r % 2 === 0 : (i + r) % 2 === 0;
      pairs.push(homeFirst ? [a, b] : [b, a]);
    }
    firstHalf.push(pairs);
    // Rotate clockwise: last element moves to the front.
    rotating = [rotating[rotating.length - 1] as string, ...rotating.slice(0, -1)];
  }

  const fixtures: Fixture[] = [];
  firstHalf.forEach((pairs, r) => {
    for (const [home, away] of pairs) {
      fixtures.push({
        id: `w${r + 1}-${home}-${away}`,
        week: r + 1,
        homeId: home,
        awayId: away,
        result: null,
      });
    }
  });
  firstHalf.forEach((pairs, r) => {
    for (const [home, away] of pairs) {
      const week = r + 1 + rounds;
      fixtures.push({
        id: `w${week}-${away}-${home}`,
        week,
        homeId: away,
        awayId: home,
        result: null,
      });
    }
  });
  return fixtures;
}
