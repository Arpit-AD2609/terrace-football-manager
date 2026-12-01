import { rngFor } from "../core/rng.ts";
import type { Tier } from "../model/constants.ts";
import type { Club, GameState, Player, TeamTactics } from "../model/types.ts";
import type { DataPack, PackClub } from "../pack/schema.ts";
import { packPlayerToPlayer } from "../ratings/generate.ts";
import { overall } from "../ratings/roleRating.ts";
import { initRoleFamiliarity } from "../tactics/familiarity.ts";
import { autoPick } from "../tactics/selection.ts";
import { STYLES } from "../tactics/styles.ts";
import { generateFixtures } from "../season/fixtures.ts";
import { assignStatuses } from "../people/morale.ts";
import { createFinance } from "../finance/finance.ts";
import { createBoard } from "../finance/board.ts";
import { createManager } from "../manager/manager.ts";
import { answersComplete, type Answers } from "../manager/questionnaire.ts";
import { generatedColors, generatedStadiumName } from "../identity/clubIdentity.ts";

/** Save format version. 2 added club colours and stadium names (see save/save.ts migrations). */
export const SAVE_VERSION = 2;

export interface CareerSetup {
  managerName: string;
  answers: Answers;
  clubId: string;
  seed: string;
}

/** Which clubs a new manager may take over: lower-tier clubs only (PRODUCT §3.10). */
export function clubChoices(
  pack: DataPack,
  answers: Answers,
): { club: PackClub; allowed: boolean; reason: string | null }[] {
  const exPro = answers.playing === "topFlight";
  return [...pack.clubs]
    .sort((a, b) => a.squadValue - b.squadValue)
    .map((club) => {
      const allowed: Record<Tier, boolean> = {
        strugglers: true,
        midtable: exPro,
        second: true,
        established: false,
        elite: false,
      };
      const ok = allowed[club.tier];
      return {
        club,
        allowed: ok,
        reason: ok
          ? null
          : club.tier === "midtable"
            ? "Needs a top-flight playing career behind you."
            : "Too big a job for a new manager. Earn it.",
      };
    });
}

export function xiStrength(squad: Player[], tactics: TeamTactics): number {
  const ids = tactics.lineup.map((l) => l.playerId).filter((id): id is string => !!id);
  const xi = squad.filter((p) => ids.includes(p.id));
  return xi.length === 0 ? 0 : xi.reduce((s, p) => s + overall(p), 0) / xi.length;
}

export function newCareer(
  pack: DataPack,
  setup: CareerSetup,
): { ok: true; state: GameState } | { ok: false; error: string } {
  const name = setup.managerName.trim();
  if (name.length < 1 || name.length > 30)
    return { ok: false, error: "Enter a manager name of 1 to 30 characters." };
  if (!answersComplete(setup.answers)) return { ok: false, error: "Answer every question first." };
  const choice = clubChoices(pack, setup.answers).find((c) => c.club.id === setup.clubId);
  if (!choice) return { ok: false, error: "That club is not in this data pack." };
  if (!choice.allowed) return { ok: false, error: choice.reason ?? "That club is not available." };

  const seed = setup.seed;
  const players: Record<string, Player> = {};
  for (const pp of pack.players) {
    const p = packPlayerToPlayer(pp, pack.realPeople);
    p.roleFamiliarity = initRoleFamiliarity(p);
    p.state.morale = Math.round(rngFor(seed, "morale", p.id).range(55, 75));
    players[p.id] = p;
  }

  const squads = new Map<string, Player[]>();
  for (const p of Object.values(players))
    squads.set(p.clubId, [...(squads.get(p.clubId) ?? []), p]);

  // Tactics first (strength ranks depend on the XI).
  const tactics = new Map<string, TeamTactics>();
  for (const c of pack.clubs) {
    const squad = squads.get(c.id) ?? [];
    assignStatuses(squad, pack.season.startDate);
    const pick = autoPick(squad, c.formationId, null);
    tactics.set(c.id, {
      formationId: c.formationId,
      styleId: c.styleId,
      instructions: { ...STYLES[c.styleId].instructions },
      ...pick,
    });
  }
  const ranked = [...pack.clubs]
    .map((c) => ({ id: c.id, s: xiStrength(squads.get(c.id) ?? [], tactics.get(c.id)!) }))
    .sort((a, b) => b.s - a.s);
  const rankOf = (id: string) => ranked.findIndex((r) => r.id === id);

  const clubs: Record<string, Club> = {};
  for (const c of pack.clubs) {
    const squad = squads.get(c.id) ?? [];
    const rank = rankOf(c.id);
    clubs[c.id] = {
      id: c.id,
      name: c.name,
      shortName: c.shortName,
      tier: c.tier,
      reputation: c.reputation,
      stadiumCapacity: c.stadiumCapacity,
      // Identity: from the pack when present, otherwise generated (older packs lack it).
      stadiumName: c.stadiumName ?? generatedStadiumName(c.id, c.shortName),
      colors: c.colors ? { ...c.colors } : generatedColors(c.id),
      squadValue: c.squadValue,
      finance: createFinance(c, squad, rank + 1, rngFor(seed, "past-finance", c.id).next()),
      tactics: tactics.get(c.id)!,
      familiarity: { formation: { [c.formationId]: 80 }, style: { [c.styleId]: 80 } },
      board: createBoard(c.tier, rank),
      preferred: { formationId: c.formationId, styleId: c.styleId },
      form: [],
    };
  }

  const manager = createManager(name, setup.answers, setup.clubId, seed);
  const userClub = clubs[setup.clubId]!;
  const seasonStartOverall = Object.fromEntries(
    Object.values(players).map((p) => [p.id, overall(p)]),
  );

  const state: GameState = {
    version: SAVE_VERSION,
    seed,
    packId: pack.id,
    realPeople: pack.realPeople,
    season: { label: pack.season.label, startDate: pack.season.startDate, deductions: {} },
    week: 1,
    stage: "planning",
    phase: "inSeason",
    clubs,
    players,
    manager,
    fixtures: generateFixtures(
      pack.clubs.map((c) => c.id),
      seed,
    ),
    inbox: [],
    events: [],
    training: { focus: "tactical", intensity: "normal", individual: {} },
    lastTraining: null,
    eventCooldowns: {},
    seasonStartOverall,
    summary: null,
    idCounter: 0,
  };

  state.inbox.push(
    {
      id: "in-welcome",
      week: 1,
      kind: "board",
      title: `Welcome to ${userClub.name}`,
      body: [
        `The board has appointed ${manager.name} as manager on a one-season deal.`,
        `Their objective for 2025/26: ${userClub.board.objective.label.toLowerCase()}.`,
        "Set your training plan, pick your team and press Continue when you are ready.",
      ],
      read: false,
    },
    {
      id: "in-scout",
      week: 1,
      kind: "manager",
      title: "What the pundits say about you",
      body: ["Pundits know little about you yet. Your results will do the talking."],
      read: false,
    },
  );
  return { ok: true, state };
}
