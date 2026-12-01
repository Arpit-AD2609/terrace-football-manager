import type { GameState, Player } from "../engine/model/types.ts";
import { go } from "./store/store.ts";
import { playerPageFor } from "./pages.ts";
import { addDays } from "../engine/core/math.ts";

export const money = (eur: number): string => {
  const sign = eur < 0 ? "−" : "";
  const abs = Math.abs(eur);
  if (abs >= 1_000_000) return `${sign}€${(abs / 1_000_000).toFixed(abs >= 100_000_000 ? 0 : 1)}m`;
  if (abs >= 1_000) return `${sign}€${Math.round(abs / 1_000)}k`;
  return `${sign}€${Math.round(abs)}`;
};

export function ageOf(game: GameState, p: Player): number {
  const start = new Date(game.season.startDate);
  const b = new Date(p.birthDate);
  let age = start.getUTCFullYear() - b.getUTCFullYear();
  if (
    start.getUTCMonth() < b.getUTCMonth() ||
    (start.getUTCMonth() === b.getUTCMonth() && start.getUTCDate() < b.getUTCDate())
  )
    age--;
  return age;
}

export function openPlayer(game: GameState, p: Player): void {
  const page = p.clubId === game.manager.clubId ? playerPageFor(p.squadNumber) : null;
  if (page) go(page);
  else go(299, p.id);
}

export const avgRating = (p: Player): string =>
  p.stats.apps > 0 ? (p.stats.ratingSum / p.stats.apps).toFixed(2) : "-";

export function formatWeekDate(startDate: string, week: number): string {
  const d = new Date(`${addDays(startDate, (Math.min(week, 38) - 1) * 7)}T12:00:00Z`);
  return d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
