import { z } from "zod";
import {
  ATTR_KEYS,
  PERSONALITY_KEYS,
  POSITIONS,
  TIERS,
  type AttrKey,
  type PersonalityKey,
} from "../model/constants.ts";
import { FORMATION_IDS } from "../tactics/formations.ts";
import { STYLE_IDS } from "../tactics/styles.ts";

/**
 * Facts: the shared input for real and fictional data. Only plain facts, no ratings.
 * The ratings model (engine/ratings/generate.ts) turns facts into a playable DataPack.
 */
export const positionSchema = z.enum(POSITIONS);

/** Two kit colours as "#RRGGBB" strings (validated so bad data can't break the styling). */
export const colorsSchema = z.object({
  primary: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  secondary: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

export const playerFactsSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  shortName: z.string().min(1).max(40),
  birthDate: z.iso.date(),
  nationality: z.string().min(1).max(60),
  foot: z.enum(["L", "R", "B"]),
  heightCm: z.number().int().min(150).max(215),
  position: positionSchema,
  clubId: z.string().min(1),
  marketValue: z.number().nonnegative(),
  /** Shirt number, when known. */
  squadNumber: z.number().int().min(1).max(99).optional(),
  /** Previous-season facts, when known. */
  prev: z
    .object({
      minutes: z.number().nonnegative(),
      goals: z.number().nonnegative(),
      assists: z.number().nonnegative(),
      cards: z.number().nonnegative(),
    })
    .nullable(),
});
export type PlayerFacts = z.infer<typeof playerFactsSchema>;

export const clubFactsSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  shortName: z.string().min(1).max(20),
  stadiumCapacity: z.number().int().min(1000).max(120000),
  /** Most-used formation, when known. */
  formationId: z.enum(FORMATION_IDS).nullable(),
  /** Kit colours, when known (optional: older packs don't have them). */
  colors: colorsSchema.optional(),
  /** Stadium name, when known. */
  stadiumName: z.string().min(1).max(80).optional(),
});
export type ClubFacts = z.infer<typeof clubFactsSchema>;

export const factsSchema = z.object({
  packId: z.string().min(1),
  name: z.string().min(1),
  realPeople: z.boolean(),
  season: z.object({ label: z.string(), startDate: z.iso.date() }),
  clubs: z.array(clubFactsSchema).min(2),
  players: z.array(playerFactsSchema).min(22),
});
export type Facts = z.infer<typeof factsSchema>;

const attrsSchema = z.object(
  Object.fromEntries(ATTR_KEYS.map((k) => [k, z.number().min(1).max(20)])) as Record<
    AttrKey,
    z.ZodNumber
  >,
);
const personalitySchema = z.object(
  Object.fromEntries(PERSONALITY_KEYS.map((k) => [k, z.number().int().min(1).max(20)])) as Record<
    PersonalityKey,
    z.ZodNumber
  >,
);

export const packPlayerSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  shortName: z.string().min(1).max(40),
  birthDate: z.iso.date(),
  nationality: z.string().min(1).max(60),
  foot: z.enum(["L", "R", "B"]),
  heightCm: z.number().int().min(150).max(215),
  clubId: z.string().min(1),
  squadNumber: z.number().int().min(1).max(99),
  naturalPosition: positionSchema,
  positions: z.partialRecord(positionSchema, z.number().min(1).max(20)),
  attrs: attrsSchema,
  personality: personalitySchema,
  potential: z.number().min(1).max(200),
  marketValue: z.number().nonnegative(),
});
export type PackPlayer = z.infer<typeof packPlayerSchema>;

export const packClubSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  shortName: z.string().min(1).max(20),
  stadiumCapacity: z.number().int().min(1000).max(120000),
  squadValue: z.number().nonnegative(),
  tier: z.enum(TIERS),
  reputation: z.number().min(1).max(100),
  formationId: z.enum(FORMATION_IDS),
  styleId: z.enum(STYLE_IDS),
  /** Kit colours and stadium name (optional: packs built before the redesign lack them). */
  colors: colorsSchema.optional(),
  stadiumName: z.string().min(1).max(80).optional(),
});
export type PackClub = z.infer<typeof packClubSchema>;

export const PACK_FORMAT = "terrace-pack";
export const PACK_VERSION = 1;

export const dataPackSchema = z
  .object({
    format: z.literal(PACK_FORMAT),
    version: z.literal(PACK_VERSION),
    id: z.string().min(1),
    name: z.string().min(1),
    realPeople: z.boolean(),
    season: z.object({ label: z.string(), startDate: z.iso.date() }),
    clubs: z.array(packClubSchema).length(20),
    players: z.array(packPlayerSchema),
  })
  .superRefine((pack, ctx) => {
    const clubIds = new Set(pack.clubs.map((c) => c.id));
    const counts = new Map<string, { total: number; gk: number }>();
    for (const p of pack.players) {
      if (!clubIds.has(p.clubId)) {
        ctx.addIssue({ code: "custom", message: `Player ${p.id} has unknown club ${p.clubId}` });
        continue;
      }
      const c = counts.get(p.clubId) ?? { total: 0, gk: 0 };
      c.total += 1;
      if (p.naturalPosition === "GK") c.gk += 1;
      counts.set(p.clubId, c);
    }
    for (const club of pack.clubs) {
      const c = counts.get(club.id) ?? { total: 0, gk: 0 };
      if (c.total < 18 || c.gk < 2) {
        ctx.addIssue({
          code: "custom",
          message: `${club.name} needs at least 18 players and 2 goalkeepers (has ${c.total} and ${c.gk})`,
        });
      }
    }
  });
export type DataPack = z.infer<typeof dataPackSchema>;

/** Validates unknown input as a data pack, returning readable error messages. */
export function parsePack(
  input: unknown,
): { ok: true; pack: DataPack } | { ok: false; errors: string[] } {
  const result = dataPackSchema.safeParse(input);
  if (result.success) return { ok: true, pack: result.data };
  return {
    ok: false,
    errors: result.error.issues
      .slice(0, 8)
      .map((i) => `${i.path.join(".") || "pack"}: ${i.message}`),
  };
}
