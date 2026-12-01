import { PageFrame } from "../components/PageFrame.tsx";
import { go, useStore } from "../store/store.ts";
import { continueWeek } from "../actions.ts";
import { preMatchIssues, userFixture, ordinal, fixturesOfWeek } from "../../engine/game/week.ts";
import { computeTable, positionOf } from "../../engine/season/table.ts";
import { confidenceLabel } from "../../engine/finance/board.ts";
import { moraleBand } from "../../engine/people/morale.ts";

export function Home() {
  const game = useStore((s) => s.game)!;
  const club = game.clubs[game.manager.clubId]!;
  const table = computeTable(game.clubs, game.fixtures, game.season.deductions);
  const position = positionOf(table, club.id);
  const fixture = userFixture(game);
  const lastFixture = userFixture(game, game.week - 1);
  const pending = game.events.filter(
    (e) => e.status === "awaitingChoice" && e.clubId === club.id,
  ).length;
  const unread = game.inbox.filter((i) => !i.read).length;
  const squad = Object.values(game.players).filter((p) => p.clubId === club.id);
  const injured = squad.filter((p) => p.state.injury).length;
  const avgMorale = squad.reduce((s, p) => s + p.state.morale, 0) / Math.max(1, squad.length);
  const issues = game.stage === "preMatch" ? preMatchIssues(game) : [];

  const opponent = fixture
    ? game.clubs[fixture.homeId === club.id ? fixture.awayId : fixture.homeId]!
    : null;
  const oppPos = opponent ? positionOf(table, opponent.id) : 0;
  const idx = table.findIndex((r) => r.clubId === club.id);
  const snippet = table.slice(
    Math.max(0, Math.min(idx - 2, table.length - 5)),
    Math.max(0, Math.min(idx - 2, table.length - 5)) + 5,
  );

  const nextLabel =
    game.phase === "seasonEnd"
      ? "Season review"
      : game.phase === "sacked"
        ? "Inbox"
        : game.stage === "planning"
          ? "Train"
          : "Match";

  return (
    <PageFrame
      page={100}
      title={club.name}
      keys={[
        { label: `Inbox 110${unread ? ` (${unread})` : ""}`, onSelect: () => go(110) },
        { label: "Squad 200", onSelect: () => go(200) },
        { label: "Tactics 300", onSelect: () => go(300) },
        { label: `Continue: ${nextLabel}`, onSelect: () => continueWeek(game) },
      ]}
    >
      {game.phase === "sacked" && (
        <p className="c-red">
          ! You have been sacked. Start a new career from the title screen (page 001).
        </p>
      )}
      {game.phase === "seasonEnd" && (
        <p className="c-green">The season is over. See your review on page 690.</p>
      )}

      <div className="cols">
        <section>
          <h2>This week</h2>
          {fixture && opponent ? (
            <p>
              Week {game.week}:{" "}
              <span className="c-yellow">{fixture.homeId === club.id ? "Home" : "Away"}</span> v{" "}
              <span className="c-white">{opponent.name}</span>{" "}
              <span className="dim">
                ({ordinal(oppPos)}, form {opponent.form.join("") || "-"})
              </span>
            </p>
          ) : (
            <p className="dim">No match this week.</p>
          )}
          <ol className="plain">
            <li className={game.stage === "planning" ? "c-white" : "c-green"}>
              {game.stage === "planning"
                ? "1 Set training (page 320), then press Continue."
                : "1 Training done."}
            </li>
            <li className={pending ? "c-magenta" : game.stage === "preMatch" ? "c-green" : "dim"}>
              {pending
                ? `2 ? ${pending} decision${pending > 1 ? "s" : ""} waiting in your inbox.`
                : "2 No decisions waiting."}
            </li>
            <li className={issues.some((i) => !i.includes("decision")) ? "c-red" : "dim"}>
              {issues.filter((i) => !i.includes("decision") && !i.includes("training"))[0]
                ? `3 ! ${issues.filter((i) => !i.includes("decision") && !i.includes("training"))[0]}`
                : "3 Team selection is valid."}
            </li>
            <li className="dim">4 Press Continue to play the match.</li>
          </ol>

          {lastFixture?.result && (
            <>
              <h2>Last result</h2>
              <p>
                {game.clubs[lastFixture.homeId]!.shortName} {lastFixture.result.homeGoals}–
                {lastFixture.result.awayGoals} {game.clubs[lastFixture.awayId]!.shortName}{" "}
                <button type="button" className="btn" onClick={() => go(400)}>
                  All results 400
                </button>
              </p>
            </>
          )}
        </section>

        <section>
          <h2>Club</h2>
          <ul className="plain">
            <li>
              League position <span className="c-cyan">{ordinal(position)}</span>{" "}
              <span className="dim">(target: {club.board.objective.label.toLowerCase()})</span>
            </li>
            <li>
              Board <span className="c-cyan">{Math.round(club.board.confidence)}%</span>{" "}
              {confidenceLabel(club.board.confidence)}
            </li>
            <li>
              Squad morale <span className="c-cyan">{moraleBand(avgMorale)}</span>, injuries{" "}
              <span className={injured ? "c-red" : "c-cyan"}>{injured ? `+ ${injured}` : "0"}</span>
            </li>
            <li>
              Training <span className="c-cyan">{game.training.focus}</span>,{" "}
              {game.training.intensity} intensity
            </li>
            <li>
              Skill points <span className="c-cyan">{game.manager.skillPoints}</span>
            </li>
          </ul>
          <h2>Table</h2>
          <div className="table-wrap">
            <table className="data">
              <caption className="sr-only">League table around your club</caption>
              <tbody>
                {snippet.map((r) => (
                  <tr
                    key={r.clubId}
                    className={r.clubId === club.id ? "mine" : undefined}
                    onClick={() => go(410)}
                  >
                    <td className="num">{positionOf(table, r.clubId)}</td>
                    <td>{game.clubs[r.clubId]!.shortName}</td>
                    <td className="num">{r.played}</td>
                    <td className="num">
                      {r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference}
                    </td>
                    <td className="num">{r.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="dim">{fixturesOfWeek(game).length} matches this week.</p>
        </section>
      </div>
    </PageFrame>
  );
}
