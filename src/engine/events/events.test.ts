import { describe, expect, it } from "vitest";
import { EVENT_TEMPLATES } from "./templates.ts";
import { eventText } from "./engine.ts";
import type { Player } from "../model/types.ts";

/** Words that would reveal the specific private situation of a real person. */
const REVEALING =
  /bereave|death|died|lost a|mental|depress|marriage|divorce|partner|wellbeing|compassion|doctor/i;

describe("event templates", () => {
  it("have unique ids and at least one way to resolve", () => {
    const ids = EVENT_TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of EVENT_TEMPLATES)
      expect(Boolean(t.choices?.length || t.effects?.length)).toBe(true);
  });

  it("every sensitive template has neutral title and text", () => {
    for (const t of EVENT_TEMPLATES.filter((x) => x.sensitivity === "sensitive")) {
      expect(t.title.neutral, t.id).toBeTruthy();
      expect(t.text.neutral, t.id).toBeTruthy();
      expect(t.title.neutral).not.toMatch(REVEALING);
      expect(t.text.neutral).not.toMatch(REVEALING);
    }
  });

  it("sensitive templates' choices and outcomes (shown for real players too) reveal nothing specific", () => {
    for (const t of EVENT_TEMPLATES.filter((x) => x.sensitivity === "sensitive")) {
      for (const c of t.choices ?? []) {
        expect(`${c.label} ${c.hint}`, t.id).not.toMatch(REVEALING);
        for (const o of c.outcomes) {
          expect(o.text, t.id).not.toMatch(REVEALING);
          for (const e of o.effects)
            if ("reason" in e) expect(e.reason, t.id).not.toMatch(REVEALING);
        }
      }
    }
  });

  it("real players never receive the full text of a sensitive event", () => {
    const real = { real: true, shortName: "R. Player" } as Player;
    const fictional = { real: false, shortName: "F. Player" } as Player;
    for (const t of EVENT_TEMPLATES.filter((x) => x.sensitivity === "sensitive")) {
      expect(eventText(t, [real]).text).toBe(t.text.neutral);
      expect(eventText(t, [fictional]).text).toBe(t.text.full);
    }
  });
});
