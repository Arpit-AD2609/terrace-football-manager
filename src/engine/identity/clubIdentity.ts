/**
 * Club identity: kit colours and stadium names.
 *
 * Why this file exists: the redesigned interface tints itself in each club's colours and shows
 * stadium names on match previews. Packs may or may not carry these facts (older packs and saves
 * don't), so this module also provides deterministic fallbacks: the same club always gets the
 * same generated colours, which keeps the look stable between sessions.
 *
 * Used by: the pack builder (ratings/generate.ts), career setup (game/setup.ts) and the save
 * migration from version 1 to 2 (save/save.ts).
 */
import { createRng } from "../core/rng.ts";

/** A club's two kit colours as hex strings, e.g. { primary: "#7A263A", secondary: "#E0B13A" }. */
export interface ClubColors {
  primary: string;
  secondary: string;
}

/**
 * Pleasant, football-looking colour pairs used when a club has no known colours.
 * Each pair is a classic kit combination (shirt colour, trim colour).
 */
const FALLBACK_PAIRS: ClubColors[] = [
  { primary: "#C8202F", secondary: "#FFFFFF" }, // red and white
  { primary: "#1F4E9E", secondary: "#FFFFFF" }, // royal blue and white
  { primary: "#6E1E34", secondary: "#8CC8E8" }, // claret and sky blue
  { primary: "#1E8C4E", secondary: "#FFFFFF" }, // green and white
  { primary: "#E8731A", secondary: "#1A1A1A" }, // orange and black
  { primary: "#14325C", secondary: "#F2C230" }, // navy and gold
  { primary: "#5B3E8E", secondary: "#E0B13A" }, // purple and gold
  { primary: "#1A8A8A", secondary: "#FFFFFF" }, // teal and white
];

/**
 * Picks fallback colours for a club. The club id seeds the choice, so it never changes
 * between sessions (no randomness that differs from one load to the next).
 */
export function generatedColors(clubId: string): ClubColors {
  // A random-number stream seeded only by the club id: same id, same result, every time.
  const rng = createRng(`colors|${clubId}`);
  // Pick one of the fallback pairs and return a copy (so callers can't modify the table).
  return { ...rng.pick(FALLBACK_PAIRS) };
}

/**
 * Builds a stadium name for a club without one, from its short name, e.g. "Westcote Park".
 * The suffix is chosen from the club id so it stays the same between sessions.
 */
export function generatedStadiumName(clubId: string, shortName: string): string {
  // Common British ground name endings.
  const endings = ["Park", "Road", "Lane", "Ground", "Stadium"];
  // Deterministic choice from the club id.
  const rng = createRng(`stadium|${clubId}`);
  // e.g. "Saltmarsh" + " " + "Park".
  return `${shortName} ${rng.pick(endings)}`;
}

/** True when a string is a 6-digit hex colour like "#1F4E9E" (used to validate pack data). */
export function isHexColor(value: string): boolean {
  // ^# then exactly six hex digits, nothing else.
  return /^#[0-9A-Fa-f]{6}$/.test(value);
}
