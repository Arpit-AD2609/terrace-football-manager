/**
 * Read-only helpers that turn the raw GameState into the facts screens need ("my club",
 * "next opponent", "league position"…).
 *
 * Why a separate file: several screens need the same facts. Computing them in one place keeps
 * the screens short and makes sure they all agree. Nothing here changes the game; changes always
 * go through engine commands (engine/game/commands.ts).
 */
import type { Club, Fixture, GameState, Player } from "../engine/model/types.ts";
import { computeTable, positionOf, type TableRow } from "../engine/season/table.ts";
import { userFixture } from "../engine/game/week.ts";
import { mean } from "../engine/core/math.ts";

/** The manager's club. */
export const myClub = (game: GameState): Club => game.clubs[game.manager.clubId]!;

/** All players of a club. */
export const squadOf = (game: GameState, clubId: string): Player[] =>
  Object.values(game.players).filter((p) => p.clubId === clubId);

/** The current league table (with any points deductions applied). */
export const leagueTable = (game: GameState): TableRow[] =>
  computeTable(game.clubs, game.fixtures, game.season.deductions);

/** This week's match for my club, seen from my side: opponent, venue, positions. */
export function nextMatch(game: GameState): {
  fixture: Fixture;
  opponent: Club;
  home: boolean;
  myPosition: number;
  theirPosition: number;
} | null {
  // No more matches once the season is over.
  if (game.phase !== "inSeason") return null;
  const fixture = userFixture(game);
  if (!fixture) return null;
  // Am I the home side?
  const home = fixture.homeId === game.manager.clubId;
  const opponent = game.clubs[home ? fixture.awayId : fixture.homeId]!;
  // Positions from the current table.
  const table = leagueTable(game);
  return {
    fixture,
    opponent,
    home,
    myPosition: positionOf(table, game.manager.clubId),
    theirPosition: positionOf(table, opponent.id),
  };
}

/** My most recent result, seen from my side, e.g. { gf: 2, ga: 1, outcome: "W" }. */
export function lastResult(
  game: GameState,
): { fixture: Fixture; opponent: Club; gf: number; ga: number; outcome: "W" | "D" | "L" } | null {
  // Last week's fixture for my club.
  const fixture = userFixture(game, game.week - 1);
  if (!fixture?.result) return null;
  const home = fixture.homeId === game.manager.clubId;
  // Goals for and against from my point of view.
  const gf = home ? fixture.result.homeGoals : fixture.result.awayGoals;
  const ga = home ? fixture.result.awayGoals : fixture.result.homeGoals;
  return {
    fixture,
    opponent: game.clubs[home ? fixture.awayId : fixture.homeId]!,
    gf,
    ga,
    outcome: gf > ga ? "W" : gf === ga ? "D" : "L",
  };
}

/** Average of the last five match ratings (6.5 when a player hasn't played yet). */
export const formRating = (p: Player): number => (p.state.form.length ? mean(p.state.form) : 6.5);

/** The club's best-performing player recently (at least two recent ratings), or null. */
export function inFormPlayer(game: GameState, clubId: string): Player | null {
  const candidates = squadOf(game, clubId).filter((p) => p.state.form.length >= 2);
  // Highest recent average rating wins.
  return candidates.sort((a, b) => formRating(b) - formRating(a))[0] ?? null;
}

/** A club's top scorer so far, or null before anyone has scored. */
export function topScorer(game: GameState, clubId: string): Player | null {
  const best = squadOf(game, clubId).sort((a, b) => b.stats.goals - a.stats.goals)[0];
  return best && best.stats.goals > 0 ? best : null;
}

/** The earlier meeting between two clubs this season, if it has been played. */
export function previousMeeting(game: GameState, a: string, b: string): Fixture | null {
  return (
    game.fixtures.find(
      (f) => f.result && ((f.homeId === a && f.awayId === b) || (f.homeId === b && f.awayId === a)),
    ) ?? null
  );
}
