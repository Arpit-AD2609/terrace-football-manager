import { store } from "./store/store.ts";

/** The teletext page index (docs/UI.md §3). */
export const PAGE_INDEX: { page: number; title: string; needsGame: boolean }[] = [
  { page: 1, title: "Title screen", needsGame: false },
  { page: 100, title: "Home", needsGame: true },
  { page: 110, title: "Inbox", needsGame: true },
  { page: 200, title: "Squad", needsGame: true },
  { page: 250, title: "Medical", needsGame: true },
  { page: 300, title: "Tactics", needsGame: true },
  { page: 310, title: "Team instructions", needsGame: true },
  { page: 320, title: "Training", needsGame: true },
  { page: 400, title: "Fixtures and results", needsGame: true },
  { page: 410, title: "League table", needsGame: true },
  { page: 420, title: "Season stats", needsGame: true },
  { page: 500, title: "Finances", needsGame: true },
  { page: 510, title: "Board", needsGame: true },
  { page: 600, title: "Manager", needsGame: true },
  { page: 690, title: "Season review", needsGame: true },
  { page: 700, title: "Match centre", needsGame: true },
];

/** Player profiles live on 2nn, where nn is the squad number of one of your players. */
export function playerPageFor(squadNumber: number): number | null {
  return squadNumber >= 1 && squadNumber <= 49 ? 200 + squadNumber : null;
}

export function PAGE_EXISTS(page: number): boolean {
  const game = store.get().game;
  if (page === 0) return true;
  const entry = PAGE_INDEX.find((p) => p.page === page);
  if (entry) return !entry.needsGame || game !== null;
  if (page > 200 && page < 250 && game) {
    return Object.values(game.players).some(
      (p) => p.clubId === game.manager.clubId && p.squadNumber === page - 200,
    );
  }
  return false;
}
