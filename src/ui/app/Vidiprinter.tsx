/**
 * <Vidiprinter>: the retro results ticker along the bottom of the screen, a nod to the
 * teleprinters that typed out football results on Saturday-evening TV.
 *
 * It shows the most recent completed week's results in capitals, scrolling right to left.
 * The text is written twice in a row so the scroll can loop without a gap; the second copy is
 * hidden from screen readers, which read the results once as a normal list.
 */
import type { GameState } from "../../engine/model/types.ts";

export function Vidiprinter({ game }: { game: GameState }) {
  // The last week that has results (one before the current week, or the final week).
  const lastWeek = Math.min(game.week - 1, 38);
  // That week's fixtures that have been played.
  const played = game.fixtures.filter((f) => f.week === lastWeek && f.result);
  // Turn each result into teleprinter text, e.g. "KINGSMERE 0 GREYSTONE 1".
  const lines = played.map((f) => {
    const home = game.clubs[f.homeId]!.shortName.toUpperCase();
    const away = game.clubs[f.awayId]!.shortName.toUpperCase();
    return `${home} ${f.result!.homeGoals} ${away} ${f.result!.awayGoals}`;
  });

  return (
    <footer className="vidi" aria-label="Latest results">
      <span className="ui-pill ui-pill--warn vidi__tag">
        {lines.length > 0 ? `Results · week ${lastWeek}` : "Vidiprinter"}
      </span>
      <div className="vidi__window">
        {lines.length === 0 ? (
          // Before the first matchday there is nothing to print.
          <span className="vidi__text">THE SEASON KICKS OFF THIS WEEK · GOOD LUCK ·</span>
        ) : (
          <>
            {/* Screen readers get a plain list, read once. */}
            <ul className="sr-only">
              {lines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
            {/* Sighted players get the scrolling line (two copies so the loop is seamless). */}
            <div className="vidi__track" aria-hidden="true">
              <span className="vidi__text">{lines.join(" · ")} · </span>
              <span className="vidi__text">{lines.join(" · ")} · </span>
            </div>
          </>
        )}
      </div>
    </footer>
  );
}
