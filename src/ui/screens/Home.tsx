/**
 * Home (page 100): the manager's dashboard.
 *
 * Layout (12-column grid): next-match hero (8) + this week's to-do list (4);
 * inbox highlights (5) + league snapshot (4) + squad pulse (3).
 *
 * Data flow: everything is read from the current GameState via useStore and the helpers in
 * gameData.ts. Buttons only navigate (go) or move the week on (continueWeek); they never change
 * the game directly.
 */
import { CircleCheck, Circle, Mail, ShieldAlert } from "lucide-react";
import { PageFrame } from "../components/PageFrame.tsx";
import { Card } from "../components/Card.tsx";
import { Crest } from "../components/Crest.tsx";
import { Avatar } from "../components/Avatar.tsx";
import { StadiumArt } from "../components/StadiumArt.tsx";
import { FormDots, Pill } from "../components/Badges.tsx";
import { Meter } from "../components/Meter.tsx";
import { Button } from "../components/Button.tsx";
import { go, useStore } from "../store/store.ts";
import { continueWeek } from "../actions.ts";
import { preMatchIssues, ordinal } from "../../engine/game/week.ts";
import { positionOf } from "../../engine/season/table.ts";
import { moraleBand } from "../../engine/people/morale.ts";
import { STYLES } from "../../engine/tactics/styles.ts";
import { FORMATIONS } from "../../engine/tactics/formations.ts";
import { styleSuitability } from "../../engine/tactics/selection.ts";
import {
  formRating,
  inFormPlayer,
  lastResult,
  leagueTable,
  myClub,
  nextMatch,
  previousMeeting,
  squadOf,
  topScorer,
} from "../gameData.ts";
import { openPlayer } from "../format.ts";

export function Home() {
  // The whole career; this screen only reads from it.
  const game = useStore((s) => s.game)!;
  const club = myClub(game);
  const squad = squadOf(game, club.id);
  const match = nextMatch(game);
  const last = lastResult(game);
  const table = leagueTable(game);

  // --- To-do list for the week ---------------------------------------------------------
  // Decisions waiting in the inbox (events you must answer before kick-off).
  const pending = game.events.filter(
    (e) => e.status === "awaitingChoice" && e.clubId === club.id,
  ).length;
  // Team-sheet problems (injured or suspended players selected, etc.).
  const lineupIssues =
    game.stage === "preMatch"
      ? preMatchIssues(game).filter((i) => !i.includes("decision") && !i.includes("training"))
      : [];
  // Training runs when you first press Continue in a week.
  const trained = game.stage === "preMatch";

  // --- Squad pulse ---------------------------------------------------------------------
  const averageMorale =
    squad.reduce((sum, p) => sum + p.state.morale, 0) / Math.max(1, squad.length);
  const injured = squad.filter((p) => p.state.injury).length;
  const averageCondition =
    squad.reduce((sum, p) => sum + p.state.condition, 0) / Math.max(1, squad.length);
  const star = inFormPlayer(game, club.id);

  // --- League snapshot: five rows around my position ------------------------------------
  const myIndex = table.findIndex((r) => r.clubId === club.id);
  const from = Math.max(0, Math.min(myIndex - 2, table.length - 5));
  const snippet = table.slice(from, from + 5);

  // --- Inbox highlights: decisions first, then unread, newest first ----------------------
  const pendingIds = new Set(
    game.events.filter((e) => e.status === "awaitingChoice").map((e) => e.id),
  );
  const isDecision = (item: (typeof game.inbox)[number]) =>
    !!item.eventId && pendingIds.has(item.eventId);
  const highlights = [...game.inbox]
    .sort(
      (a, b) => Number(isDecision(b)) - Number(isDecision(a)) || Number(a.read) - Number(b.read),
    )
    .slice(0, 4);

  // My starting XI, for the "your team" summary under the next match.
  const xi = club.tactics.lineup.map((l) =>
    l.playerId ? (game.players[l.playerId] ?? null) : null,
  );

  // The earlier meeting with this week's opponent, and their top scorer.
  const meeting = match ? previousMeeting(game, club.id, match.opponent.id) : null;
  const danger = match ? topScorer(game, match.opponent.id) : null;

  return (
    <PageFrame
      page={100}
      title={club.name}
      eyebrow={`${club.stadiumName} · ${club.board.objective.label}`}
      legacy={false}
    >
      {/* Season-over and sacked banners take priority over everything else. */}
      {game.phase === "seasonEnd" && (
        <Card style={{ marginBottom: 20 }}>
          <p>The season is over. Your review is ready.</p>
          <Button variant="primary" onClick={() => go(690)}>
            See your season review
          </Button>
        </Card>
      )}
      {game.phase === "sacked" && (
        <Card style={{ marginBottom: 20 }}>
          <p style={{ color: "var(--card-red-text)" }}>
            The board has relieved you of your duties.
          </p>
          <Button onClick={() => go(1)}>Back to the title screen</Button>
        </Card>
      )}

      <div className="grid-12">
        {/* ---------------- Next match hero ---------------- */}
        {match ? (
          <Card className="span-8 home-match" padded={false}>
            {/* The home side's ground as the backdrop. */}
            <div className="home-match__art">
              <StadiumArt club={match.home ? club : match.opponent} height={200} />
            </div>
            <div className="home-match__body">
              <div className="home-match__head">
                <p className="eyebrow">
                  Week {game.week} · {match.home ? "Home" : "Away"} ·{" "}
                  {(match.home ? club : match.opponent).stadiumName}
                </p>
                <Pill tone="warn">
                  {ordinal(match.myPosition)} v {ordinal(match.theirPosition)}
                </Pill>
              </div>
              {/* Both clubs facing each other (home side on the left), with crests and form. */}
              <div className="home-match__teams">
                {[match.home ? club : match.opponent, match.home ? match.opponent : club].map(
                  (c, i) => (
                    <div
                      key={c.id}
                      className={`home-match__team${i === 0 ? " home-match__team--left" : ""}`}
                    >
                      <Crest club={c} size={64} />
                      <div className="home-match__team-text">
                        <span className="home-match__name">{c.shortName}</span>
                        <FormDots form={c.form} size={20} />
                      </div>
                    </div>
                  ),
                )}
                <span className="home-match__vs" aria-hidden="true">
                  v
                </span>
              </div>
              <Button variant="primary" onClick={() => continueWeek(game)}>
                {game.stage === "planning" ? "Train, then play" : "Go to the match"}
              </Button>
            </div>
            {/* Facts strip along the bottom. */}
            <dl className="home-match__facts">
              <div>
                <dt className="eyebrow">Last meeting</dt>
                <dd>
                  {meeting?.result
                    ? `${game.clubs[meeting.homeId]!.shortName} ${meeting.result.homeGoals}–${meeting.result.awayGoals} ${game.clubs[meeting.awayId]!.shortName}`
                    : "First meeting this season"}
                </dd>
              </div>
              <div>
                <dt className="eyebrow">Their danger man</dt>
                <dd>
                  {danger
                    ? `${danger.shortName} · ${danger.stats.goals} goals`
                    : "No goals yet this season"}
                </dd>
              </div>
              <div>
                <dt className="eyebrow">Your team</dt>
                <dd>
                  {FORMATIONS[club.tactics.formationId].name} · {STYLES[club.tactics.styleId].name}{" "}
                  · fit {styleSuitability(xi, club.tactics.styleId)}%
                </dd>
              </div>
            </dl>
          </Card>
        ) : (
          <Card className="span-8" title="Next match">
            <p className="ui-muted">No match to play.</p>
          </Card>
        )}

        {/* ---------------- This week ---------------- */}
        <Card className="span-4" title="This week">
          <ol className="todo">
            {/* Step 1: training. */}
            <li className={trained ? "is-done" : "is-current"}>
              {trained ? (
                <CircleCheck size={22} aria-hidden="true" />
              ) : (
                <Circle size={22} aria-hidden="true" />
              )}
              <div>
                <span className="todo__title">{trained ? "Training done" : "Set training"}</span>
                <span className="ui-muted">
                  {game.training.focus} · {game.training.intensity} intensity
                </span>
              </div>
            </li>
            {/* Step 2: decisions. */}
            <li className={pending > 0 ? "is-attention" : trained ? "is-done" : ""}>
              {pending > 0 ? (
                <Mail size={22} aria-hidden="true" />
              ) : (
                <CircleCheck size={22} aria-hidden="true" />
              )}
              <div>
                <span className="todo__title">
                  {pending > 0
                    ? `${pending} decision${pending > 1 ? "s" : ""} waiting`
                    : "No decisions waiting"}
                </span>
                <span className="ui-muted">
                  {pending > 0
                    ? "Answer them in your inbox"
                    : "Your staff will report after training"}
                </span>
              </div>
            </li>
            {/* Step 3: team selection. */}
            <li className={lineupIssues.length > 0 ? "is-attention" : "is-done"}>
              {lineupIssues.length > 0 ? (
                <ShieldAlert size={22} aria-hidden="true" />
              ) : (
                <CircleCheck size={22} aria-hidden="true" />
              )}
              <div>
                <span className="todo__title">
                  {lineupIssues.length > 0 ? "Team sheet needs attention" : "Team selection valid"}
                </span>
                <span className="ui-muted">
                  {lineupIssues[0] ??
                    `${FORMATIONS[club.tactics.formationId].name}, ${club.tactics.subs.length} on the bench`}
                </span>
              </div>
            </li>
            {/* Step 4: the match. */}
            <li>
              <Circle size={22} aria-hidden="true" />
              <div>
                <span className="todo__title">Matchday</span>
                <span className="ui-muted">Watch live or get a quick result</span>
              </div>
            </li>
          </ol>
          <div className="todo__actions">
            <Button onClick={() => go(320)}>Training</Button>
            <Button onClick={() => go(300)}>Tactics</Button>
          </div>
        </Card>

        {/* ---------------- Inbox highlights ---------------- */}
        <Card
          className="span-5"
          title="Inbox"
          action={
            <Button variant="ghost" onClick={() => go(110)}>
              Open inbox
            </Button>
          }
        >
          {highlights.length === 0 ? (
            <p className="ui-muted">No messages yet. Your staff will report here after training.</p>
          ) : (
            <ul className="home-inbox">
              {highlights.map((item) => {
                const decision = isDecision(item);
                // The pill says what kind of message it is.
                const tone = decision
                  ? "warn"
                  : item.kind === "match"
                    ? "club"
                    : item.kind === "board" || item.kind === "finance"
                      ? "info"
                      : "neutral";
                const kind = decision
                  ? "Decision"
                  : item.kind === "match"
                    ? "Result"
                    : item.kind[0]!.toUpperCase() + item.kind.slice(1);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="home-inbox__item"
                      onClick={() => go(111, item.id)}
                    >
                      <Pill tone={tone}>{kind}</Pill>
                      <span
                        className={
                          item.read && !decision ? "home-inbox__title is-read" : "home-inbox__title"
                        }
                      >
                        {item.title}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {/* Last result in one line. */}
          {last && (
            <p className="home-last">
              Last result:{" "}
              <Pill tone={last.outcome === "W" ? "good" : last.outcome === "L" ? "bad" : "neutral"}>
                {last.outcome === "W" ? "Won" : last.outcome === "L" ? "Lost" : "Drew"} {last.gf}–
                {last.ga}
              </Pill>{" "}
              v {last.opponent.shortName}
            </p>
          )}
        </Card>

        {/* ---------------- League snapshot ---------------- */}
        <Card
          className="span-4"
          title="League"
          action={
            <Button variant="ghost" onClick={() => go(410)}>
              Full table
            </Button>
          }
        >
          <table className="ui-table">
            <caption className="sr-only">League table around your club</caption>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Club</th>
                <th scope="col" className="num" title="Played">
                  P
                </th>
                <th scope="col" className="num" title="Goal difference">
                  GD
                </th>
                <th scope="col" className="num" title="Points">
                  Pts
                </th>
              </tr>
            </thead>
            <tbody>
              {snippet.map((row) => {
                const pos = positionOf(table, row.clubId);
                const mine = row.clubId === club.id;
                return (
                  <tr
                    key={row.clubId}
                    className={mine ? "is-mine" : pos > 17 ? "is-danger" : undefined}
                  >
                    <td className="num">{pos}</td>
                    <td>
                      <span className="home-table__club">
                        <Crest club={game.clubs[row.clubId]!} size={18} />
                        {game.clubs[row.clubId]!.shortName}
                      </span>
                    </td>
                    <td className="num">{row.played}</td>
                    <td className="num">
                      {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                    </td>
                    <td className="num">
                      <strong>{row.points}</strong>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="ui-muted">Red edge: relegation zone.</p>
        </Card>

        {/* ---------------- Squad pulse ---------------- */}
        <Card className="span-3" title="Squad pulse">
          <dl className="pulse">
            <div>
              <dt>Morale</dt>
              <dd>
                <Pill tone={averageMorale >= 60 ? "good" : averageMorale >= 40 ? "neutral" : "bad"}>
                  {moraleBand(averageMorale)}
                </Pill>
              </dd>
            </div>
            <div>
              <dt>Injured</dt>
              <dd>
                <Pill tone={injured > 0 ? "bad" : "good"}>
                  {injured > 0 ? `${injured} out` : "None"}
                </Pill>
              </dd>
            </div>
            <div className="pulse__wide">
              <dt>Condition</dt>
              <dd>
                <Meter value={averageCondition} label="Average squad condition" />
              </dd>
            </div>
          </dl>
          {/* The player in the best recent form, with his picture. */}
          {star && (
            <button type="button" className="pulse__star" onClick={() => openPlayer(game, star)}>
              <Avatar player={star} club={club} size={40} />
              <span>
                <span className="ui-muted">In form</span>
                <br />
                <strong>{star.shortName}</strong> · avg {formRating(star).toFixed(1)}
              </span>
            </button>
          )}
        </Card>
      </div>
    </PageFrame>
  );
}
