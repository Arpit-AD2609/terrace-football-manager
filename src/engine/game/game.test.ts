import { describe, expect, it } from "vitest";
import { testPack } from "../testing/fixtures.ts";
import { clubChoices, newCareer } from "./setup.ts";
import {
  answerEvent,
  autoPickTeam,
  playMatchday,
  runTraining,
  setTrainingPlan,
  talk,
  askBoard,
  spendPoint,
} from "./commands.ts";
import { preMatchIssues } from "./week.ts";
import { computeTable } from "../season/table.ts";
import { checksum, exportSave, importSave } from "../save/save.ts";
import { QUESTIONS, type Answers } from "../manager/questionnaire.ts";
import type { GameState } from "../model/types.ts";

const answers: Answers = Object.fromEntries(QUESTIONS.map((q) => [q.id, q.options[1]!.id]));

function start(seed = "career-test"): GameState {
  const pack = testPack();
  const club = clubChoices(pack, answers).find((c) => c.allowed)!.club;
  const res = newCareer(pack, { managerName: "Test Manager", answers, clubId: club.id, seed });
  if (!res.ok) throw new Error(res.error);
  return res.state;
}

function playWeek(state: GameState): GameState {
  let s = state;
  const t = runTraining(s);
  if (!t.ok) throw new Error(t.error);
  s = t.state;
  for (const e of s.events.filter((x) => x.status === "awaitingChoice")) {
    const item = s.inbox.find((i) => i.eventId === e.id)!;
    const r = answerEvent(s, e.id, item.choices![0]!.id);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
  }
  if (preMatchIssues(s).length > 0) {
    const r = autoPickTeam(s, false);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
  }
  const m = playMatchday(s, null);
  if (!m.ok) throw new Error(m.error);
  return m.state;
}

describe("career", () => {
  it("only offers lower-tier clubs to a new manager", () => {
    const choices = clubChoices(testPack(), answers);
    expect(choices.filter((c) => c.allowed).every((c) => c.club.tier === "strugglers")).toBe(true);
    const exPro = clubChoices(testPack(), { ...answers, playing: "topFlight" });
    expect(exPro.some((c) => c.allowed && c.club.tier === "midtable")).toBe(true);
  });

  it("rejects invalid setups", () => {
    const pack = testPack();
    const elite = pack.clubs.find((c) => c.tier === "elite")!;
    expect(newCareer(pack, { managerName: "X", answers, clubId: elite.id, seed: "s" }).ok).toBe(
      false,
    );
    expect(
      newCareer(pack, { managerName: "", answers, clubId: pack.clubs[19]!.id, seed: "s" }).ok,
    ).toBe(false);
    expect(
      newCareer(pack, { managerName: "X", answers: {}, clubId: pack.clubs[19]!.id, seed: "s" }).ok,
    ).toBe(false);
  });

  it("blocks kick-off until training is done", () => {
    const s = start();
    expect(playMatchday(s, null).ok).toBe(false);
  });

  it("plays a full season with consistent results", () => {
    let s = start();
    const trained = setTrainingPlan(s, { focus: "attacking", intensity: "hard", individual: {} });
    expect(trained.ok).toBe(true);
    if (trained.ok) s = trained.state;
    for (let w = 0; w < 38 && s.phase === "inSeason"; w++) s = playWeek(s);
    if (s.phase === "sacked") return; // a legitimate outcome; covered elsewhere
    expect(s.phase).toBe("seasonEnd");
    expect(s.fixtures.every((f) => f.result !== null)).toBe(true);
    const table = computeTable(s.clubs, s.fixtures, s.season.deductions);
    expect(table.every((r) => r.played === 38)).toBe(true);
    const goals = s.fixtures.reduce((n, f) => n + f.result!.homeGoals + f.result!.awayGoals, 0);
    const scorerGoals = Object.values(s.players).reduce((n, p) => n + p.stats.goals, 0);
    expect(scorerGoals).toBe(goals);
    expect(s.summary).not.toBeNull();
    expect(s.manager.xp).toBeGreaterThan(0);
    // Money moved and the user's ledger is detailed.
    const club = s.clubs[s.manager.clubId]!;
    expect(club.finance.ledger.length).toBeGreaterThan(38 * 3);
    // Events happened at some point.
    expect(s.inbox.some((i) => i.kind === "event")).toBe(true);
  }, 60_000);

  it("is deterministic: same seed and decisions give the same season", () => {
    let a = start("det");
    let b = start("det");
    for (let w = 0; w < 5; w++) {
      a = playWeek(a);
      b = playWeek(b);
    }
    expect(a.fixtures.map((f) => f.result?.homeGoals)).toEqual(
      b.fixtures.map((f) => f.result?.homeGoals),
    );
    expect(a.manager).toEqual(b.manager);
  });

  it("enforces conversation and board request cooldowns", () => {
    const s = start();
    const id = Object.values(s.players).find((p) => p.clubId === s.manager.clubId)!.id;
    const first = talk(s, id, "reassure");
    expect(first.ok).toBe(true);
    if (first.ok) expect(talk(first.state, id, "praise").ok).toBe(false);
    const board = askBoard(s, "budget");
    expect(board.ok).toBe(true);
    if (board.ok) expect(askBoard(board.state, "budget").ok).toBe(false);
  });

  it("spends skill points within the potential cap", () => {
    const s = start();
    expect(s.manager.skillPoints).toBe(1);
    const r = spendPoint(s, { kind: "attr", attr: "setPieces" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.manager.attrs.setPieces).toBe(s.manager.attrs.setPieces + 1);
      expect(spendPoint(r.state, { kind: "attr", attr: "setPieces" }).ok).toBe(false);
    }
  });

  it("round-trips saves and rejects damaged ones", () => {
    const s = playWeek(start());
    const text = exportSave(s);
    const back = importSave(text);
    expect(back.ok).toBe(true);
    if (back.ok) expect(back.state).toEqual(s);
    expect(importSave("not json").ok).toBe(false);
    const tampered = JSON.parse(text);
    tampered.state = tampered.state.replace('"week":2', '"week":3');
    expect(importSave(JSON.stringify(tampered)).ok).toBe(false);
    expect(
      importSave(
        JSON.stringify({ format: "terrace-save", version: 99, checksum: "x", state: "{}" }),
      ).ok,
    ).toBe(false);
  });
});

describe("save migration v1 → v2", () => {
  it("fills club colours and stadium names in an old save", () => {
    // Build a current save, then turn it back into a version-1 save (no identity fields).
    const v2 = start("migration");
    const v1 = structuredClone(v2) as unknown as Record<string, unknown>;
    v1.version = 1;
    for (const club of Object.values(v1.clubs as Record<string, Record<string, unknown>>)) {
      delete club.colors;
      delete club.stadiumName;
    }
    // Wrap it like an exported file (with a matching checksum) and import it.
    const body = JSON.stringify(v1);
    const file = JSON.stringify({
      format: "terrace-save",
      version: 1,
      checksum: checksum(body),
      state: body,
    });
    const res = importSave(file);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.version).toBe(2);
    for (const club of Object.values(res.state.clubs)) {
      expect(club.colors.primary).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(club.stadiumName.length).toBeGreaterThan(0);
    }
  });
});
