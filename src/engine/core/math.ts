export const clamp = (value: number, min: number, max: number): number =>
  value < min ? min : value > max ? max : value;

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x));

export const round1 = (value: number): number => Math.round(value * 10) / 10;

export const sum = (values: readonly number[]): number => values.reduce((acc, v) => acc + v, 0);

export const mean = (values: readonly number[]): number =>
  values.length === 0 ? 0 : sum(values) / values.length;

/** Weighted mean of values; returns 0 when the weights sum to 0. */
export function weightedMean(values: readonly number[], weights: readonly number[]): number {
  let total = 0;
  let weightSum = 0;
  for (let i = 0; i < values.length; i++) {
    const w = weights[i] ?? 0;
    total += (values[i] ?? 0) * w;
    weightSum += w;
  }
  return weightSum === 0 ? 0 : total / weightSum;
}

/** Age in whole years on a given ISO date. */
export function ageOn(birthDate: string, onDate: string): number {
  const b = new Date(birthDate);
  const d = new Date(onDate);
  let age = d.getUTCFullYear() - b.getUTCFullYear();
  const beforeBirthday =
    d.getUTCMonth() < b.getUTCMonth() ||
    (d.getUTCMonth() === b.getUTCMonth() && d.getUTCDate() < b.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
