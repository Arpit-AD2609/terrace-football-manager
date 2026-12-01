/**
 * Save files (docs/ARCHITECTURE.md §10). An exported save is untrusted input when imported:
 * it is size-limited, checksum-verified, migrated to the current version and schema-validated
 * before the game touches it.
 */
import { z } from "zod";
import {
  ATTR_KEYS,
  MANAGER_ATTRS,
  PERSONALITY_KEYS,
  POSITIONS,
  POTENTIAL_TIERS,
  SQUAD_STATUSES,
  TIERS,
} from "../model/constants.ts";
import type { GameState } from "../model/types.ts";
import { FORMATION_IDS } from "../tactics/formations.ts";
import { ROLE_IDS } from "../tactics/roles.ts";
import { STYLE_IDS } from "../tactics/styles.ts";
import { SAVE_VERSION } from "../game/setup.ts";
import { generatedColors, generatedStadiumName } from "../identity/clubIdentity.ts";

export const SAVE_FORMAT = "terrace-save";
export const MAX_SAVE_BYTES = 25 * 1024 * 1024;

const num = z.number();
const str = (max = 200) => z.string().max(max);
const record = <T extends z.ZodType>(v: T) => z.record(z.string().max(80), v);
const numRecord = (keys: readonly string[], min: number, max: number) =>
  z.object(
    Object.fromEntries(keys.map((k) => [k, num.min(min).max(max)])) as Record<string, z.ZodNumber>,
  );

const instructions = z.object({
  mentality: z.number().int().min(1).max(5),
  pressing: z.number().int().min(1).max(5),
  tempo: z.number().int().min(1).max(5),
  width: z.number().int().min(1).max(5),
  directness: z.number().int().min(1).max(5),
  line: z.number().int().min(1).max(5),
});

const tactics = z.object({
  formationId: z.enum(FORMATION_IDS),
  styleId: z.enum(STYLE_IDS),
  instructions,
  lineup: z.array(z.object({ playerId: str(80).nullable(), roleId: z.enum(ROLE_IDS) })).max(11),
  subs: z.array(str(80)).max(7),
});

const player = z.object({
  id: str(80),
  name: str(80),
  shortName: str(40),
  birthDate: str(10),
  nationality: str(60),
  foot: z.enum(["L", "R", "B"]),
  heightCm: num,
  real: z.boolean(),
  clubId: str(80),
  squadNumber: num,
  naturalPosition: z.enum(POSITIONS),
  positions: z.partialRecord(z.enum(POSITIONS), num.min(1).max(20)),
  attrs: numRecord(ATTR_KEYS, 1, 20),
  personality: numRecord(PERSONALITY_KEYS, 1, 20),
  potential: num.min(1).max(200),
  marketValue: num.min(0),
  roleFamiliarity: z.partialRecord(z.enum(ROLE_IDS), num.min(0).max(100)),
  state: z.object({
    morale: num.min(0).max(100),
    moraleLog: z.array(z.object({ week: num, delta: num, reason: str() })).max(50),
    condition: num.min(0).max(100),
    injury: z
      .object({
        name: str(),
        weeksOut: num,
        severity: z.enum(["knock", "minor", "moderate", "serious"]),
      })
      .nullable(),
    absence: z.object({ reason: str(), weeksLeft: num, eventId: str() }).nullable(),
    suspension: num.min(0),
    yellowsTowardBan: num.min(0),
    status: z.enum(SQUAD_STATUSES),
    perfMods: z
      .array(z.object({ value: num.min(0.5).max(1.5), weeksLeft: num, reason: str() }))
      .max(20),
    lastTalkWeek: num,
    form: z.array(num).max(10),
    recentMinutes: z.array(num).max(10),
  }),
  stats: numRecord(
    [
      "apps",
      "starts",
      "minutes",
      "goals",
      "assists",
      "yellows",
      "reds",
      "ratingSum",
      "cleanSheets",
    ],
    0,
    1e7,
  ),
});

const club = z.object({
  id: str(80),
  name: str(80),
  shortName: str(20),
  tier: z.enum(TIERS),
  reputation: num,
  stadiumCapacity: num,
  stadiumName: str(80),
  colors: z.object({
    primary: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    secondary: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  }),
  squadValue: num,
  finance: z.looseObject({
    balance: num,
    wageBill: num,
    ledger: z.array(z.looseObject({ amount: num, note: str() })).max(2000),
  }),
  tactics,
  familiarity: z.object({ formation: record(num), style: record(num) }),
  board: z.looseObject({
    confidence: num.min(0).max(100),
    relationship: num,
    objective: z.looseObject({ label: str() }),
  }),
  preferred: z.object({ formationId: z.enum(FORMATION_IDS), styleId: z.enum(STYLE_IDS) }),
  form: z.array(z.enum(["W", "D", "L"])).max(10),
});

export const gameStateSchema = z.looseObject({
  version: z.number().int(),
  seed: str(200),
  packId: str(80),
  realPeople: z.boolean(),
  season: z.looseObject({ label: str(20), startDate: str(10) }),
  week: z.number().int().min(1).max(60),
  stage: z.enum(["planning", "preMatch"]),
  phase: z.enum(["inSeason", "seasonEnd", "sacked"]),
  clubs: record(club),
  players: record(player),
  manager: z.looseObject({
    name: str(30),
    attrs: numRecord(MANAGER_ATTRS, 1, 20),
    potentialTier: z.enum(POTENTIAL_TIERS),
    hintRange: z.tuple([z.enum(POTENTIAL_TIERS), z.enum(POTENTIAL_TIERS)]),
    clubId: str(80),
    xp: num,
    skillPoints: num.min(0),
    perks: z.array(str(40)).max(40),
  }),
  fixtures: z
    .array(z.looseObject({ id: str(200), week: num, homeId: str(80), awayId: str(80) }))
    .max(1000),
  inbox: z
    .array(z.looseObject({ id: str(80), title: str(200), body: z.array(str(2000)).max(20) }))
    .max(500),
  events: z.array(z.looseObject({ id: str(80), templateId: str(80) })).max(1000),
  training: z.looseObject({ focus: str(20), intensity: str(20) }),
});

/** FNV-1a 32-bit hash: detects accidental corruption (not a security measure). */
export function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** Ordered migrations: MIGRATIONS[n] upgrades a version-n state to version n+1. */
export const MIGRATIONS: Record<
  number,
  (state: Record<string, unknown>) => Record<string, unknown>
> = {
  /**
   * Version 1 → 2: clubs gained kit colours and a stadium name for the redesigned interface.
   * Old saves get the same generated values a new career would use for a club without facts.
   */
  1: (state) => {
    // Clubs are stored as an object keyed by club id.
    const clubs = (state.clubs ?? {}) as Record<string, Record<string, unknown>>;
    for (const [id, club] of Object.entries(clubs)) {
      // Only fill what is missing, so a partially upgraded save is never overwritten.
      club.colors ??= generatedColors(id);
      club.stadiumName ??= generatedStadiumName(id, String(club.shortName ?? club.name ?? "Club"));
    }
    return state;
  },
};

export function migrate(raw: Record<string, unknown>): Record<string, unknown> {
  let state = raw;
  let version = typeof state.version === "number" ? state.version : 0;
  while (version < SAVE_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) throw new Error(`No migration from save version ${version}.`);
    state = step(state);
    version += 1;
    state.version = version;
  }
  return state;
}

export function exportSave(state: GameState): string {
  const body = JSON.stringify(state);
  return JSON.stringify({
    format: SAVE_FORMAT,
    version: state.version,
    checksum: checksum(body),
    state: body,
  });
}

export type ImportResult = { ok: true; state: GameState } | { ok: false; error: string };

export function importSave(text: string): ImportResult {
  if (text.length > MAX_SAVE_BYTES)
    return { ok: false, error: "This file is too large to be a Terrace save." };
  let envelope: unknown;
  try {
    envelope = JSON.parse(text);
  } catch {
    return { ok: false, error: "This file isn't a Terrace save (it isn't valid JSON)." };
  }
  const env = z
    .object({
      format: z.literal(SAVE_FORMAT),
      version: z.number().int(),
      checksum: z.string(),
      state: z.string(),
    })
    .safeParse(envelope);
  if (!env.success)
    return { ok: false, error: "This file isn't a Terrace save (missing format or version)." };
  if (env.data.version > SAVE_VERSION) {
    return {
      ok: false,
      error: "This save comes from a newer version of Terrace. Update the game to load it.",
    };
  }
  if (checksum(env.data.state) !== env.data.checksum) {
    return {
      ok: false,
      error: "This save file is damaged (checksum mismatch). Choose another file.",
    };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(env.data.state);
  } catch {
    return { ok: false, error: "This save file is damaged (state isn't valid JSON)." };
  }
  if (typeof raw !== "object" || raw === null)
    return { ok: false, error: "This save file is damaged." };
  let migrated: Record<string, unknown>;
  try {
    migrated = migrate(raw as Record<string, unknown>);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const parsed = gameStateSchema.safeParse(migrated);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      error: `This save file is invalid (${issue?.path.slice(0, 3).join(".") ?? "state"}: ${issue?.message ?? "unknown"}).`,
    };
  }
  const state = migrated as unknown as GameState;
  if (!state.clubs[state.manager.clubId])
    return { ok: false, error: "This save file is invalid (manager's club is missing)." };
  return { ok: true, state };
}
