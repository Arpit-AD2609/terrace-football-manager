import { describe, expect, it } from "vitest";
import { createRng, rngFor } from "./rng.ts";

describe("rng", () => {
  it("is deterministic for the same seed", () => {
    const a = createRng("seed");
    const b = createRng("seed");
    expect(Array.from({ length: 5 }, () => a.next())).toEqual(
      Array.from({ length: 5 }, () => b.next()),
    );
  });

  it("gives different streams for different purposes", () => {
    expect(rngFor("s", "match", 1).next()).not.toEqual(rngFor("s", "match", 2).next());
  });

  it("produces values in range", () => {
    const r = createRng("range");
    for (let i = 0; i < 1000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      const n = r.int(3, 7);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(7);
    }
  });

  it("respects weights", () => {
    const r = createRng("weights");
    const counts = [0, 0, 0];
    for (let i = 0; i < 6000; i++) counts[r.weightedIndex([1, 0, 2])]! += 1;
    expect(counts[1]).toBe(0);
    expect(counts[2]! / counts[0]!).toBeGreaterThan(1.7);
    expect(counts[2]! / counts[0]!).toBeLessThan(2.3);
  });

  it("has a roughly standard normal distribution", () => {
    const r = createRng("normal");
    const xs = Array.from({ length: 5000 }, () => r.normal());
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
    expect(Math.abs(mean)).toBeLessThan(0.05);
    expect(Math.abs(sd - 1)).toBeLessThan(0.05);
  });
});
