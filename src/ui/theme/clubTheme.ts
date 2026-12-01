/**
 * Club theming: turns a club's two kit colours into three safe interface colours.
 *
 * Why this is needed: kits can be white (Fulham), black (Newcastle) or very dark navy. Used
 * naively, those would be invisible on the dark interface or make text unreadable. So we compute:
 *   --club       the primary kit colour, used for fills (badges, bars, the active menu item)
 *   --club-ink   black or white, whichever is readable ON --club
 *   --club-line  a kit colour that is clearly visible AS A LINE on the dark background
 *
 * Contrast is measured with the WCAG formula (the same one accessibility checkers use).
 */
import type { Club } from "../../engine/model/types.ts";

// The page background colour (must match --night in tokens.css).
const NIGHT = "#0F1820";

/** Converts "#RRGGBB" into three numbers from 0 to 255. */
function rgb(hex: string): [number, number, number] {
  // Parse the three pairs of hex digits.
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Relative luminance (0 = black, 1 = white), as defined by WCAG. */
export function luminance(hex: string): number {
  // Each channel is converted from screen brightness to light intensity…
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  // …then weighted by how sensitive our eyes are to red, green and blue.
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** Contrast ratio between two colours (1 = identical, 21 = black on white). */
export function contrast(a: string, b: string): number {
  // The lighter colour goes on top of the fraction.
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Mixes a colour towards white by `amount` (0–1), e.g. to lift a dark navy so it shows. */
function lighten(hex: string, amount: number): string {
  // Move each channel part of the way to 255.
  const mixed = rgb(hex).map((v) => Math.round(v + (255 - v) * amount));
  // Back to "#RRGGBB".
  return `#${mixed.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export interface ClubTheme {
  club: string;
  clubInk: string;
  clubLine: string;
}

/** Works out the three safe interface colours for a club's kit. */
export function clubTheme(colors: Club["colors"]): ClubTheme {
  // Fill: the primary kit colour, but never so dark that it disappears into the background.
  const club =
    contrast(colors.primary, NIGHT) < 1.4 ? lighten(colors.primary, 0.25) : colors.primary;
  // Ink: white or near-black text, whichever reads better on the fill.
  const clubInk = contrast(club, "#FFFFFF") >= contrast(club, "#14202A") ? "#FFFFFF" : "#14202A";
  // Line: whichever kit colour stands out more against the night background…
  let clubLine =
    contrast(colors.primary, NIGHT) >= contrast(colors.secondary, NIGHT)
      ? colors.primary
      : colors.secondary;
  // …lightened step by step until it reaches at least 3:1 (the minimum for graphics).
  for (let step = 0; step < 6 && contrast(clubLine, NIGHT) < 3; step++)
    clubLine = lighten(clubLine, 0.2);
  return { club, clubInk, clubLine };
}

/** Applies a club's theme to the whole page by setting three CSS variables on <html>. */
export function applyClubTheme(colors: Club["colors"] | null): void {
  // The root element holds the variables every component reads.
  const root = document.documentElement.style;
  // No club (title screen): go back to the defaults from tokens.css.
  if (!colors) {
    root.removeProperty("--club");
    root.removeProperty("--club-ink");
    root.removeProperty("--club-line");
    return;
  }
  const theme = clubTheme(colors);
  root.setProperty("--club", theme.club);
  root.setProperty("--club-ink", theme.clubInk);
  root.setProperty("--club-line", theme.clubLine);
}
