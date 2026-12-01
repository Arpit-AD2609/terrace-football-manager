import { PageFrame } from "../components/PageFrame.tsx";
import { Card } from "../components/Card.tsx";
import { Table } from "../components/Table.tsx";
import { Crest } from "../components/Crest.tsx";
import { Avatar } from "../components/Avatar.tsx";
import { FormDots, Pill } from "../components/Badges.tsx";
import { leagueTable } from "../gameData.ts";
import { go, useStore } from "../store/store.ts";
import { positionOf, type TableRow } from "../../engine/season/table.ts";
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

/** Table zones: positions that mean something (European places, relegation). */
function zoneOf(position: number): { label: string; className: string } | null {
  if (position <= 4) return { label: "Top four", className: "is-top" };
  if (position >= 18) return { label: "Relegation", className: "is-danger" };
  return null;
}

/**
 * League table (page 410): every club with crest, record, goal difference, points and form.
 * Rows are tinted for your club, the top four and the relegation zone (with words in a column
 * too, so the meaning never depends on colour alone).
 */
export function LeagueTable() {
  // The career, read-only.
  const game = useStore((s) => s.game)!;
  const table = leagueTable(game);
  const myId = game.manager.clubId;
  return (
    <PageFrame
      page={410}
      title="League table"
      eyebrow={`${game.realPeople ? "Premier League" : "The League"} · ${game.season.label}`}
      legacy={false}
      keys={[
        { label: "Results", onSelect: () => go(400) },
        { label: "Stats leaders", onSelect: () => go(420) },
        null,
        null,
      ]}
    >
      <Card padded={false}>
        <Table<TableRow>
          caption="League table"
          rows={table}
          rowKey={(r) => r.clubId}
          // Clicking a club opens its fixtures and results.
          rowClass={(r) =>
            r.clubId === myId ? "is-mine" : zoneOf(positionOf(table, r.clubId))?.className
          }
          columns={[
            { key: "pos", label: "#", num: true, render: (r) => positionOf(table, r.clubId) },
            {
              key: "club",
              label: "Club",
              render: (r) => (
                <span className="league-club">
                  <Crest club={game.clubs[r.clubId]!} size={24} />
                  <strong>{game.clubs[r.clubId]!.name}</strong>
                  {/* Points deductions from the spending rules. */}
                  {r.deducted > 0 && <Pill tone="bad">−{r.deducted} pts</Pill>}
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
            {
              key: "pts",
              label: "Pts",
              title: "Points",
              num: true,
              render: (r) => <strong className="league-pts">{r.points}</strong>,
            },
            { key: "form", label: "Form", render: (r) => <FormDots form={r.form} size={20} /> },
            {
              key: "zone",
              label: "Zone",
              render: (r) => zoneOf(positionOf(table, r.clubId))?.label ?? "",
            },
          ]}
        />
      </Card>
    </PageFrame>
  );
}

/** One leaderboard card (goals, assists, ratings…) with pictures and club crests. */
function Leaders({
  title,
  players,
  value,
}: {
  title: string;
  players: Player[];
  value: (p: Player) => string;
}) {
  // The career, for club lookups and opening player pages.
  const game = useStore((s) => s.game)!;
  return (
    <Card title={title}>
      {players.length === 0 ? (
        <p className="ui-muted">No data yet. Play a few matches.</p>
      ) : (
        <ol className="leaders">
          {players.map((p, i) => {
            const club = game.clubs[p.clubId]!;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  className={`leaders__row${p.clubId === game.manager.clubId ? " is-mine" : ""}`}
                  onClick={() => openPlayer(game, p)}
                >
                  <span className="leaders__rank num">{i + 1}</span>
                  <Avatar player={p} club={club} size={30} />
                  <span className="leaders__name">
                    <strong>{p.shortName}</strong>
                    <span className="ui-muted">{club.shortName}</span>
                  </span>
                  <span className="leaders__value num">{value(p)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

/** Season stats (page 420): leaderboards across the whole league. */
export function Stats() {
  const game = useStore((s) => s.game)!;
  const players = Object.values(game.players);
  // Top N players by a score, ignoring anyone with a score of zero.
  const top = (score: (p: Player) => number, n = 8) =>
    players
      .filter((p) => score(p) > 0)
      .sort((a, b) => score(b) - score(a))
      .slice(0, n);
  return (
    <PageFrame
      page={420}
      title="Season stats"
      legacy={false}
      keys={[{ label: "League table", onSelect: () => go(410) }, null, null, null]}
    >
      <div className="grid-12">
        <div className="span-4">
          <Leaders
            title="Goals"
            players={top((p) => p.stats.goals)}
            value={(p) => String(p.stats.goals)}
          />
        </div>
        <div className="span-4">
          <Leaders
            title="Assists"
            players={top((p) => p.stats.assists)}
            value={(p) => String(p.stats.assists)}
          />
        </div>
        <div className="span-4">
          <Leaders
            title="Average rating (5+ apps)"
            players={top((p) => (p.stats.apps >= 5 ? p.stats.ratingSum / p.stats.apps : 0))}
            value={avgRating}
          />
        </div>
        <div className="span-6">
          <Leaders
            title="Clean sheets"
            players={top((p) => (p.naturalPosition === "GK" ? p.stats.cleanSheets : 0), 5)}
            value={(p) => String(p.stats.cleanSheets)}
          />
        </div>
        <div className="span-6">
          <Leaders
            title="Cards"
            players={top((p) => p.stats.yellows + p.stats.reds * 3, 5)}
            value={(p) => `${p.stats.yellows}Y ${p.stats.reds}R`}
          />
        </div>
      </div>
    </PageFrame>
  );
}
