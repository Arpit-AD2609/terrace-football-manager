import { go, notify, run } from "./store/store.ts";
import { runTraining } from "../engine/game/commands.ts";
import { preMatchIssues } from "../engine/game/week.ts";
import type { GameState } from "../engine/model/types.ts";

/** The cyan Continue key: moves the week on one step, or explains what is blocking it. */
export function continueWeek(game: GameState): void {
  if (game.phase === "seasonEnd") return go(690);
  if (game.phase === "sacked") return go(110);
  if (game.stage === "planning") {
    if (run(runTraining(game)))
      notify("Training done. Check your inbox, pick your team, then press Continue for the match.");
    return;
  }
  const issues = preMatchIssues(game);
  if (issues.length > 0) {
    notify(issues[0]!, "error");
    if (issues[0]!.includes("decision")) go(110);
    else go(300);
    return;
  }
  go(700);
}
