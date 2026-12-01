import { useEffect, useRef, useState } from "react";
import { PageFrame } from "../components/PageFrame.tsx";
import { go, notify, run, store, useStore, type LiveMatch } from "../store/store.ts";
import {
  buildMatchInput,
  matchSeed,
  preMatchIssues,
  userFixture,
  ordinal,
} from "../../engine/game/week.ts";
import {
  createMatch,
  stepMatch,
  finishMatch,
  applyChange,
  canSub,
  clockOf,
} from "../../engine/match/engine.ts";
import { createCommentator, type CommentaryLine } from "../../engine/commentary/commentary.ts";
import { playMatchday } from "../../engine/game/commands.ts";
import { computeTable, positionOf } from "../../engine/season/table.ts";
import { INSTRUCTION_LABELS, type Instructions } from "../../engine/tactics/styles.ts";
import { ROLES } from "../../engine/tactics/roles.ts";
import type { MatchState, Side } from "../../engine/match/types.ts";
import type { GameState } from "../../engine/model/types.ts";
import { PercentBar } from "../components/DataTable.tsx";

const SPEED_MS = { 1: 900, 2: 320, 3: 80 } as const;

let commentator: ((e: MatchState["events"][number]) => CommentaryLine[]) | null = null;

function startLive(game: GameState): void {
  const fixture = userFixture(game)!;
  const input = buildMatchInput(game, fixture, true);
  const match = createMatch(input, matchSeed(game));
  const names = new Map<string, string>();
  for (const p of [...input.home.players, ...input.away.players]) names.set(p.id, p.shortName);
  commentator = createCommentator({
    seed: `${matchSeed(game)}|${fixture.id}`,
    name: (id) => names.get(id) ?? "A player",
    club: (side) => input[side].name,
    score: () => [match.sides.home.goals, match.sides.away.goals],
  });
  store.set({
    live: {
      match,
      lines: [],
      running: false,
      speed: 2,
      outcome: null,
      version: 0,
      userSide: fixture.homeId === game.manager.clubId ? "home" : "away",
    },
  });
}

function update(partial: Partial<LiveMatch>): void {
  const live = store.get().live;
  if (live) store.set({ live: { ...live, ...partial, version: live.version + 1 } });
}

export function MatchCentre() {
  const game = useStore((s) => s.game)!;
  const live = useStore((s) => s.live);
  const [flash, setFlash] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const logRef = useRef<HTMLOListElement>(null);
  const fixture = userFixture(game);

  // Advance the live match.
  useEffect(() => {
    if (!live?.running || live.match.finished) return;
    const timer = setInterval(() => {
      const current = store.get().live;
      if (!current || !commentator) return;
      const events = stepMatch(current.match, 1);
      const lines = events.flatMap((e) => commentator!(e));
      let pause = false;
      for (const e of events) {
        if (e.kind === "chance" && e.outcome === "goal") {
          const scorer = lines.find((l) => l.tone === "goal")?.text ?? "Goal!";
          setFlash(scorer);
          setAnnounce(scorer);
          setTimeout(() => setFlash(null), 1300);
        }
        if (e.kind === "halfTime") pause = true;
        if (e.kind === "card" && e.card !== "yellow")
          setAnnounce(lines.find((l) => l.tone === "card")?.text ?? "");
        // Pause so the user can react to an injury in their own team.
        if (e.kind === "injury" && e.side === current.userSide) pause = true;
      }
      if (current.match.finished) {
        update({
          lines: [...current.lines, ...lines],
          running: false,
          outcome: finishMatch(current.match),
        });
        setAnnounce(lines[lines.length - 1]?.text ?? "Full-time");
      } else {
        update({ lines: [...current.lines, ...lines], running: pause ? false : current.running });
      }
    }, SPEED_MS[live.speed]);
    return () => clearInterval(timer);
  }, [live?.running, live?.speed, live?.match]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [live?.version]);

  if (!fixture || game.phase !== "inSeason") {
    return (
      <PageFrame
        page={700}
        title="Match centre"
        keys={[{ label: "Home 100", onSelect: () => go(100) }, null, null, null]}
      >
        <p>No match to play right now.</p>
      </PageFrame>
    );
  }

  const home = game.clubs[fixture.homeId]!;
  const away = game.clubs[fixture.awayId]!;
  const issues = preMatchIssues(game);

  const finishWeek = (outcome: Parameters<typeof playMatchday>[1]) => {
    const week = game.week;
    if (run(playMatchday(game, outcome))) {
      store.set({ live: null });
      go(400, String(week));
    }
  };

  // ---------------------------------------------------------------- before kick-off
  if (!live) {
    const table = computeTable(game.clubs, game.fixtures, game.season.deductions);
    return (
      <PageFrame
        page={700}
        title="Match centre"
        keys={[
          { label: "Tactics 300", onSelect: () => go(300) },
          { label: "Quick result", onSelect: () => finishWeek(null), disabled: issues.length > 0 },
          null,
          {
            label: "Kick off",
            onSelect: () => (issues.length > 0 ? notify(issues[0]!, "error") : startLive(game)),
            disabled: issues.length > 0,
          },
        ]}
      >
        <div className="scoreboard">
          <div className="teams">
            {home.name} v {away.name}
          </div>
          <div className="dim">
            {ordinal(positionOf(table, home.id))} v {ordinal(positionOf(table, away.id))} · Week{" "}
            {game.week}
          </div>
        </div>
        {issues.length > 0 ? (
          <ul className="plain" role="alert">
            {issues.map((i, n) => (
              <li key={n} className="c-red">
                ! {i}
              </li>
            ))}
          </ul>
        ) : (
          <p className="prose">
            Watch the match live and make changes as it unfolds, or get the result straight away
            (your staff manage the game for you).
          </p>
        )}
        <div className="row">
          <button
            type="button"
            className="btn primary"
            disabled={issues.length > 0}
            onClick={() => startLive(game)}
          >
            Watch live
          </button>
          <button
            type="button"
            className="btn"
            disabled={issues.length > 0}
            onClick={() => finishWeek(null)}
          >
            Quick result
          </button>
        </div>
      </PageFrame>
    );
  }

  // ---------------------------------------------------------------- live
  const m = live.match;
  const clock = clockOf(m, Math.max(1, m.tick));
  const scorers = (side: Side) =>
    m.events
      .filter((e) => e.kind === "chance" && e.outcome === "goal" && e.side === side)
      .map((e) => (e.kind === "chance" ? `${nameIn(m, e.shooterId)} ${e.minute}'` : ""))
      .join(", ");
  const h = m.sides.home;
  const a = m.sides.away;
  const totalPoss = h.possessionTicks + a.possessionTicks || 1;
  const user = m.sides[live.userSide];
  const finished = m.finished;

  return (
    <PageFrame
      page={700}
      title="Match centre"
      keys={[
        {
          label: live.running ? "Pause" : finished ? "Paused" : "Play",
          onSelect: () => !finished && update({ running: !live.running }),
          disabled: finished,
        },
        {
          label: `Speed ${live.speed} of 3`,
          onSelect: () => update({ speed: ((live.speed % 3) + 1) as 1 | 2 | 3 }),
          disabled: finished,
        },
        {
          label: "Skip to end",
          onSelect: () => {
            const events = stepMatch(m, 200);
            const lines = events.flatMap((e) => commentator!(e));
            update({ lines: [...live.lines, ...lines], running: false, outcome: finishMatch(m) });
          },
          disabled: finished,
        },
        {
          label: "Continue",
          onSelect: () => live.outcome && finishWeek(live.outcome),
          disabled: !finished,
        },
      ]}
    >
      {flash && (
        <div className="goal-flash" aria-hidden="true">
          <div>
            <div className="big">Goal</div>
            <div>{flash}</div>
          </div>
        </div>
      )}
      <div className="sr-only" aria-live="polite">
        {announce}
      </div>
      <div className="scoreboard">
        <div className="teams">
          {m.input.home.name}{" "}
          <span className="score">
            {h.goals} – {a.goals}
          </span>{" "}
          {m.input.away.name}
        </div>
        <div className="c-cyan">
          {finished
            ? "Full-time"
            : clock.added > 0
              ? `${clock.minute}+${clock.added}'`
              : `${clock.minute}'`}
        </div>
        <div
          className="dim"
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 4ch" }}
        >
          <span style={{ textAlign: "right" }}>{scorers("home")}</span>
          <span style={{ textAlign: "left" }}>{scorers("away")}</span>
        </div>
      </div>

      <div className="cols">
        <section>
          <ol className="commentary" ref={logRef} aria-label="Commentary">
            {live.lines.map((l, i) => (
              <li key={i} className={`tone-${l.tone}`}>
                <span className="min">{l.minute}</span>
                {l.text}
              </li>
            ))}
            {live.lines.length === 0 && <li className="dim">Press Play (F1) to kick off.</li>}
          </ol>
        </section>
        <section>
          <p>
            Possession{" "}
            <span className="c-cyan">{Math.round((h.possessionTicks / totalPoss) * 100)}%</span> –{" "}
            <span className="c-cyan">{Math.round((a.possessionTicks / totalPoss) * 100)}%</span>
            <br />
            Shots <span className="c-cyan">{h.shots}</span> –{" "}
            <span className="c-cyan">{a.shots}</span> · On target{" "}
            <span className="c-cyan">{h.onTarget}</span> –{" "}
            <span className="c-cyan">{a.onTarget}</span>
            <br />
            Corners <span className="c-cyan">{h.corners}</span> –{" "}
            <span className="c-cyan">{a.corners}</span>
          </p>
          <h3>Your XI</h3>
          <table className="data">
            <caption className="sr-only">Your players on the pitch, with condition</caption>
            <tbody>
              {user.onPitch.map((o) => (
                <tr key={o.player.id}>
                  <td>{o.position}</td>
                  <td>
                    {o.player.shortName}
                    {user.yellow.has(o.player.id) ? <span className="c-yellow"> ▮</span> : ""}
                  </td>
                  <td>
                    <PercentBar value={o.player.state.condition} warnBelow={65} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      {!live.running && !finished && (
        <ChangesPanel match={m} side={live.userSide} onChanged={() => update({})} />
      )}
      {finished && (
        <p className="c-green">Full-time. Press Continue to see the rest of the week's results.</p>
      )}
    </PageFrame>
  );
}

function nameIn(m: MatchState, id: string): string {
  for (const side of [m.input.home, m.input.away]) {
    const p = side.players.find((x) => x.id === id);
    if (p) return p.shortName;
  }
  return "";
}

function ChangesPanel({
  match,
  side,
  onChanged,
}: {
  match: MatchState;
  side: Side;
  onChanged: () => void;
}) {
  const s = match.sides[side];
  const [offId, setOffId] = useState("");
  const [onId, setOnId] = useState("");
  const bench = s.bench.filter((p) => !s.usedIds.has(p.id));

  const sub = () => {
    const err = applyChange(match, side, { kind: "sub", offId, onId });
    if (err) return notify(err, "error");
    notify("Substitution made.");
    setOffId("");
    setOnId("");
    onChanged();
  };
  const setInstruction = (key: keyof Instructions, value: number) => {
    const err = applyChange(match, side, {
      kind: "instructions",
      instructions: { ...s.instructions, [key]: value },
    });
    if (err) notify(err, "error");
    onChanged();
  };

  return (
    <section aria-label="Changes">
      <h2>Changes</h2>
      <p className="dim">
        Substitutions used {s.subsUsed}/5{canSub(match, side) ? "" : " (no windows left)"}.
      </p>
      <div className="row">
        <label htmlFor="sub-off">Off</label>
        <select id="sub-off" value={offId} onChange={(e) => setOffId(e.target.value)}>
          <option value="">Choose a player</option>
          {s.onPitch.map((o) => (
            <option key={o.player.id} value={o.player.id}>
              {o.position} {o.player.shortName} ({Math.round(o.player.state.condition)}%,{" "}
              {ROLES[o.roleId].name})
            </option>
          ))}
        </select>
        <label htmlFor="sub-on">On</label>
        <select id="sub-on" value={onId} onChange={(e) => setOnId(e.target.value)}>
          <option value="">Choose a substitute</option>
          {bench.map((p) => (
            <option key={p.id} value={p.id}>
              {p.naturalPosition} {p.shortName}
            </option>
          ))}
        </select>
        <button type="button" className="btn primary" disabled={!offId || !onId} onClick={sub}>
          Make substitution
        </button>
      </div>
      <div className="spacer" />
      {(["mentality", "pressing", "tempo"] as const).map((key) => (
        <fieldset key={key} className="row">
          <legend style={{ minWidth: "12ch", float: "left" }}>
            {INSTRUCTION_LABELS[key].name}
          </legend>
          <div className="scale">
            {INSTRUCTION_LABELS[key].scale.map((label, i) => (
              <label key={label}>
                <input
                  type="radio"
                  name={`live-${key}`}
                  checked={s.instructions[key] === i + 1}
                  onChange={() => setInstruction(key, i + 1)}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </section>
  );
}
