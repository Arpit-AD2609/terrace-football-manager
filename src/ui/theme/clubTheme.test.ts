import { describe, expect, it } from "vitest";
import { clubTheme, contrast } from "./clubTheme.ts";

const NIGHT = "#0F1820";

describe("club theme", () => {
  it("keeps every real and fictional kit readable on the dark interface", () => {
    const kits = [
      { primary: "#FFFFFF", secondary: "#000000" }, // white kit (e.g. Fulham)
      { primary: "#241F20", secondary: "#FFFFFF" }, // black kit (e.g. Newcastle)
      { primary: "#132257", secondary: "#FFFFFF" }, // dark navy
      { primary: "#FDB913", secondary: "#231F20" }, // gold
      { primary: "#7A263A", secondary: "#E0B13A" }, // claret
    ];
    for (const kit of kits) {
      const t = clubTheme(kit);
      // Text on the club fill must be readable (WCAG AA for large/bold text and UI).
      expect(contrast(t.club, t.clubInk)).toBeGreaterThanOrEqual(3);
      // The club line must be visible on the background (3:1 for graphics).
      expect(contrast(t.clubLine, NIGHT)).toBeGreaterThanOrEqual(3);
    }
  });

  it("measures contrast like WCAG", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 0);
    expect(contrast("#EEF2EE", NIGHT)).toBeGreaterThan(15);
    expect(contrast("#93A4B3", NIGHT)).toBeGreaterThan(4.5);
  });
});
