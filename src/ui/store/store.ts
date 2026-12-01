import { useSyncExternalStore } from "react";
import type { GameState } from "../../engine/model/types.ts";
import type { CommandResult } from "../../engine/game/commands.ts";
import type { MatchState, MatchOutcome } from "../../engine/match/types.ts";
import type { CommentaryLine } from "../../engine/commentary/commentary.ts";
import { writeSlot } from "./persistence.ts";

export interface Route {
  page: number;
  param?: string;
}

export interface LiveMatch {
  match: MatchState;
  lines: CommentaryLine[];
  running: boolean;
  speed: 1 | 2 | 3;
  outcome: MatchOutcome | null;
  version: number;
  userSide: "home" | "away";
}

export interface UiState {
  game: GameState | null;
  route: Route;
  history: Route[];
  notice: { text: string; tone: "ok" | "error" } | null;
  live: LiveMatch | null;
  saveStatus: "idle" | "saving" | "saved" | "error";
  /** Digits typed so far for a page jump. */
  typed: string;
  calm: boolean;
}

type Listener = () => void;

let state: UiState = {
  game: null,
  route: { page: 1 },
  history: [],
  notice: null,
  live: null,
  saveStatus: "idle",
  typed: "",
  calm: localStorage.getItem("terrace-calm") === "1",
};
const listeners = new Set<Listener>();

export const store = {
  get: (): UiState => state,
  set(partial: Partial<UiState>): void {
    state = { ...state, ...partial };
    for (const l of listeners) l();
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function useStore<T>(selector: (s: UiState) => T): T {
  return useSyncExternalStore(store.subscribe, () => selector(store.get()));
}

// ---------------------------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------------------------
export function go(page: number, param?: string): void {
  const current = store.get().route;
  if (current.page === page && current.param === param) return;
  store.set({
    route: { page, ...(param !== undefined ? { param } : {}) },
    history: [...store.get().history, current].slice(-30),
    notice: null,
  });
}

export function back(): void {
  const history = store.get().history;
  const prev = history[history.length - 1];
  if (!prev) return;
  store.set({ route: prev, history: history.slice(0, -1), notice: null });
}

export function notify(text: string, tone: "ok" | "error" = "ok"): void {
  store.set({ notice: { text, tone } });
}

// ---------------------------------------------------------------------------------------------
// Commands and autosave
// ---------------------------------------------------------------------------------------------
let saveTimer: ReturnType<typeof setTimeout> | null = null;

export function scheduleAutosave(): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const game = store.get().game;
    if (!game) return;
    store.set({ saveStatus: "saving" });
    writeSlot("auto", game)
      .then(() => store.set({ saveStatus: "saved" }))
      .catch(() => {
        store.set({ saveStatus: "error" });
        notify("Autosave failed. Export your save from the title screen to be safe.", "error");
      });
  }, 400);
}

/** Applies a command result: updates the game and autosaves, or shows the error. */
export function run(result: CommandResult, okMessage?: string): boolean {
  if (!result.ok) {
    notify(result.error, "error");
    return false;
  }
  store.set({
    game: result.state,
    notice:
      result.message || okMessage ? { text: result.message ?? okMessage ?? "", tone: "ok" } : null,
  });
  scheduleAutosave();
  return true;
}

export function setGame(game: GameState | null): void {
  store.set({ game, live: null });
  if (game) scheduleAutosave();
}

export function requireGame(): GameState {
  const g = store.get().game;
  if (!g) throw new Error("No game loaded");
  return g;
}
