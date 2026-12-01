/**
 * Builds the committed fictional data pack: seeded, so the output is identical on every run.
 * Usage: npm run pack:fictional
 */
import { writeFileSync } from "node:fs";
import { generateFictionalFacts } from "../../src/engine/pack/fictional.ts";
import { buildPack } from "../../src/engine/ratings/generate.ts";
import { factsSchema, parsePack } from "../../src/engine/pack/schema.ts";

const SEED = "terrace-fictional-v1";
const facts = factsSchema.parse(generateFictionalFacts(SEED));
const pack = buildPack(facts, SEED);
const checked = parsePack(pack);
if (!checked.ok) {
  console.error("Generated pack is invalid:\n" + checked.errors.join("\n"));
  process.exit(1);
}
const out = new URL("../../src/data/fictional-pack.json", import.meta.url);
writeFileSync(out, JSON.stringify(pack));
console.log(
  `Wrote ${pack.clubs.length} clubs and ${pack.players.length} players to src/data/fictional-pack.json`,
);
