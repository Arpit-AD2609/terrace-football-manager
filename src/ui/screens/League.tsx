import { PageFrame } from "../components/PageFrame.tsx";
import { DataTable } from "../components/DataTable.tsx";
import { go, useStore } from "../store/store.ts";
import { computeTable, positionOf, type TableRow } from "../../engine/season/table.ts";
import type { Fixture, Player } from "../../engine/model/types.ts";
import { avgRating, openPlayer } from "../format.ts";
import { continueWeek } from "../actions.ts";

export function Fixtures() {
  const game = useStore((s) => s.game)!;
  const param = useStore((s) => s.route.param);
  const userId = game.manager.clubId;
  const currentWeek = Math.min(game.week, 38);
  const week = param
    ? Math.min(38, Math.max(1, Number(param) || currentWeek))
    : Math.max(1, Math.min(38, game.week - (game.stage === "planning" ? 1 : 0)) || 1);
  const weekFixtures = game.fixtures.filter((f) => f.week === week);
  const mine = game.fixtures.filter((f) => f.homeId === userId || f.awayId === userId);
  const name = (id: string) => game.clubs[id]!.shortName;
  const score = (f: Fixture) => (f.result ? `${f.result.homeGoals}–${f.result.awayGoals}` : "v");

  return (
    <PageFrame
      page={400}
      title="Fixtures and results"
      keys={[
        { label: "Previous week", onSelect: () => go(400, String(week - 1)), disabled: week <= 1 },
        { label: "Next week", onSelect: () => go(400, String(week + 1)), disabled: week >= 38 },
        { label: "Table 410", onSelect: () => go(410) },
        { label: "Continue", onSelect: () => continueWeek(game) },
      ]}
    >
      <h2>Week {week}</h2>
      <table className="data">
        <caption className="sr-only">Matches in week {week}</caption>
        <tbody>
          {weekFixtures.map((f) => {
            const isMine = f.homeId === userId || f.awayId === userId;
            const scorers = f.result?.scorers
              .map(
                (s) =>
                  `${game.players[s.playerId]?.shortName ?? "?"} ${s.minute}'${s.penalty ? " (pen)" : ""}`,
              )
              .join(", ");
            return (
              <tr key={f.id} className={isMine ? "mine" : undefined}>
                <td style={{ textAlign: "right" }}>{name(f.homeId)}</td>
                <td className="num" style={{ textAlign: "center", minWidth: "5ch" }}>
                  {score(f)}
                </td>
                <td>{name(f.awayId)}</td>
                <td className="dim">{scorers}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="spacer" />
      <h2>Your season</h2>
      <div className="table-wrap">
        <table className="data">
          <caption className="sr-only">Your fixtures</caption>
          <thead>
            <tr>
              <th scope="col" className="num">
                Wk
              </th>
              <th scope="col">Venue</th>
              <th scope="col">Opponent</th>
              <th scope="col">Result</th>
            </tr>
          </thead>
          <tbody>
            {mine.map((f) => {
              const home = f.homeId === userId;
              const opp = home ? f.awayId : f.homeId;
              let res = "";
              let cls = "";
              if (f.result) {
                const gf = home ? f.result.homeGoals : f.result.awayGoals;
                const ga = home ? f.result.awayGoals : f.result.homeGoals;
                res = `${gf > ga ? "W" : gf === ga ? "D" : "L"} ${gf}–${ga}`;
                cls = gf > ga ? "c-green" : gf === ga ? "c-white" : "c-red";
              }
              return (
                <tr
                  key={f.id}
                  className={
                    f.week === currentWeek && game.phase === "inSeason" ? "selected" : undefined
                  }
                  onClick={() => go(400, String(f.week))}
                >
                  <td className="num">{f.week}</td>
                  <td>{home ? "Home" : "Away"}</td>
                  <td>{game.clubs[opp]!.name}</td>
                  <td className={cls}>{res || (f.week === currentWeek ? "Next" : "")}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </PageFrame>
  );
}

export function LeagueTable() {
  const game = useStore((s) => s.game)!;
  const table = computeTable(game.clubs, game.fixtures, game.season.deductions);
  const userId = game.manager.clubId;
  return (
    <PageFrame
      page={410}
      title="League table"
      keys={[
        { label: "Results 400", onSelect: () => go(400) },
        { label: "Stats 420", onSelect: () => go(420) },
        null,
        { label: "Continue", onSelect: () => continueWeek(game) },
      ]}
    >
      <DataTable<TableRow>
        caption="League table"
        rows={table}
        rowKey={(r) => r.clubId}
        rowClass={(r) => (r.clubId === userId ? "mine" : undefined)}
        columns={[
          { key: "pos", label: "Pos", num: true, render: (r) => positionOf(table, r.clubId) },
          {
            key: "club",
            label: "Club",
            render: (r) => (
              <span
                className={
                  positionOf(table, r.clubId) > 17 && r.clubId !== userId ? "c-red" : undefined
                }
              >
                {game.clubs[r.clubId]!.name}
                {r.deducted ? <span className="c-red"> (−{r.deducted})</span> : null}
              </span>
            ),
          },
          { key: "p", label: "P", title: "Played", num: true, render: (r) => r.played },
          { key: "w", label: "W", title: "Won", num: true, render: (r) => r.won },
          { key: "d", label: "D", title: "Drawn", num: true, render: (r) => r.drawn },
          { key: "l", label: "L", title: "Lost", num: true, render: (r) => r.lost },
          { key: "gf", label: "F", title: "Goals for", num: true, render: (r) => r.goalsFor },
          {
            key: "ga",
            label: "A",
            title: "Goals against",
            num: true,
            render: (r) => r.goalsAgainst,
          },
          {
            key: "gd",
            label: "GD",
            title: "Goal difference",
            num: true,
            render: (r) => (r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference),
          },
          { key: "pts", label: "Pts", title: "Points", num: true, render: (r) => r.points },
          {
            key: "form",
            label: "Form",
            render: (r) => (
              <span>
                {r.form.map((x, i) => (
                  <span key={i} className={x === "W" ? "c-green" : x === "L" ? "c-red" : "c-white"}>
                    {x}
                  </span>
                ))}
              </span>
            ),
          },
        ]}
      />
      <p className="dim">The bottom three are relegated (shown in red).</p>
    </PageFrame>
  );
}

export function Stats() {
  const game = useStore((s) => s.game)!;
  const players = Object.values(game.players);
  const top = (score: (p: Player) => number, n = 10) =>
    players
      .filter((p) => score(p) > 0)
      .sort((a, b) => score(b) - score(a))
      .slice(0, n);
  const list = (title: string, rows: Player[], value: (p: Player) => string) => (
    <section>
      <h2>{title}</h2>
      {rows.length === 0 ? (
        <p className="dim">No data yet.</p>
      ) : (
        <ol className="plain">
          {rows.map((p, i) => (
            <li key={p.id}>
              <button
                type="button"
                className={`btn${p.clubId === game.manager.clubId ? " c-yellow" : ""}`}
                onClick={() => openPlayer(game, p)}
              >
                {String(i + 1).padStart(2, " ")} {p.shortName.padEnd(20, " ")}{" "}
                {game.clubs[p.clubId]!.shortName.padEnd(13, " ")}
                <span className="c-cyan">{value(p)}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
  return (
    <PageFrame
      page={420}
      title="Season stats"
      keys={[
        { label: "Table 410", onSelect: () => go(410) },
        null,
        null,
        { label: "Continue", onSelect: () => continueWeek(game) },
      ]}
    >
      <div className="cols">
        {list(
          "Goals",
          top((p) => p.stats.goals),
          (p) => String(p.stats.goals),
        )}
        {list(
          "Assists",
          top((p) => p.stats.assists),
          (p) => String(p.stats.assists),
        )}
        {list(
          "Average rating (5+ apps)",
          top((p) => (p.stats.apps >= 5 ? p.stats.ratingSum / p.stats.apps : 0)),
          avgRating,
        )}
        {list(
          "Clean sheets",
          top((p) => (p.naturalPosition === "GK" ? p.stats.cleanSheets : 0), 5),
          (p) => String(p.stats.cleanSheets),
        )}
        {list(
          "Cards",
          top((p) => p.stats.yellows + p.stats.reds * 3, 5),
          (p) => `${p.stats.yellows}Y ${p.stats.reds}R`,
        )}
      </div>
    </PageFrame>
  );
}
