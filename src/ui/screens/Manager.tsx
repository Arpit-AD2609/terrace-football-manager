import { PageFrame } from "../components/PageFrame.tsx";
import { BlockBar } from "../components/DataTable.tsx";
import { go, run, useStore } from "../store/store.ts";
import {
  MANAGER_ATTRS,
  MANAGER_ATTR_LABELS,
  POTENTIAL_LABELS,
} from "../../engine/model/constants.ts";
import {
  BRANCH_ATTRS,
  BRANCH_LABELS,
  PERKS,
  attrCap,
  hasPerk,
  perkCost,
} from "../../engine/manager/manager.ts";
import { spendPoint } from "../../engine/game/commands.ts";
import type { Branch } from "../../engine/manager/questionnaire.ts";
import { continueWeek } from "../actions.ts";

const ATTR_EFFECT: Record<(typeof MANAGER_ATTRS)[number], string> = {
  tacticalKnowledge: "Faster familiarity; in-match changes disrupt less.",
  attackingCoaching: "Better attacking training and chance quality.",
  defensiveCoaching: "Better defensive training and organisation.",
  setPieces: "More dangerous set pieces.",
  manManagement: "Better conversations and event outcomes; calmer egos.",
  motivation: "Morale recovers faster; stronger in big games.",
  youthDevelopment: "Players under 23 develop faster.",
  fitnessCoaching: "Better recovery, fewer training injuries.",
  negotiation: "Better results when asking the board (transfers later).",
  adaptability: "Smaller cost when changing style or formation.",
};

export function ManagerPage() {
  const game = useStore((s) => s.game)!;
  const m = game.manager;
  const cap = attrCap(m);
  const [lo, hi] = m.hintRange;
  const progress = Math.round((m.xp / m.nextPointAt) * 20);

  return (
    <PageFrame
      page={600}
      title={m.name}
      keys={[
        { label: "Home 100", onSelect: () => go(100) },
        null,
        null,
        { label: "Continue", onSelect: () => continueWeek(game) },
      ]}
    >
      <p>
        {m.background} {m.philosophy} Reputation{" "}
        <span className="c-cyan">{Math.round(m.reputation)}/100</span>.
      </p>
      <p>
        Potential:{" "}
        <span className="c-yellow">
          {lo === hi
            ? `pundits see you as ${POTENTIAL_LABELS[lo]} material`
            : `pundits rate you somewhere between ${POTENTIAL_LABELS[lo]} and ${POTENTIAL_LABELS[hi]}`}
        </span>
        <span className="dim"> (the view sharpens each season)</span>
      </p>
      <p>
        Experience <span className="c-cyan">{m.xp}</span> / next point at {m.nextPointAt}{" "}
        <span className="blockbar c-green" aria-hidden="true">
          {"█".repeat(Math.max(0, Math.min(20, progress)))}
          <span className="dim">{"░".repeat(Math.max(0, 20 - progress))}</span>
        </span>
        <br />
        Skill points to spend{" "}
        <span className={m.skillPoints > 0 ? "c-yellow" : "c-cyan"}>{m.skillPoints}</span>
      </p>

      <h2>Attributes</h2>
      <div className="table-wrap">
        <table className="data">
          <caption className="sr-only">Manager attributes</caption>
          <tbody>
            {MANAGER_ATTRS.map((a) => {
              const atCap = m.attrs[a] >= cap;
              return (
                <tr key={a}>
                  <th scope="row">{MANAGER_ATTR_LABELS[a]}</th>
                  <td>
                    <BlockBar value={m.attrs[a]} />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn"
                      disabled={m.skillPoints < 1}
                      onClick={() =>
                        run(
                          spendPoint(game, { kind: "attr", attr: a }),
                          `${MANAGER_ATTR_LABELS[a]} improved.`,
                        )
                      }
                      aria-label={`Spend a point on ${MANAGER_ATTR_LABELS[a]}`}
                    >
                      +1
                    </button>
                  </td>
                  <td className="dim">
                    {atCap && m.skillPoints > 0 ? "You sense a limit here." : ATTR_EFFECT[a]}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h2>Skill tree</h2>
      {(Object.keys(BRANCH_LABELS) as Branch[]).map((branch) => (
        <section key={branch}>
          <h3>
            {BRANCH_LABELS[branch]}
            {m.perks.includes(`discount:${branch}`) ? (
              <span className="c-green"> (cheaper for you)</span>
            ) : null}
          </h3>
          <ul className="plain">
            {PERKS.filter((p) => p.branch === branch).map((p) => {
              const owned = hasPerk(m, p.id);
              const cost = perkCost(m, p);
              const meets = m.attrs[p.requires.attr] >= p.requires.level;
              return (
                <li key={p.id}>
                  {"  "}
                  {owned ? (
                    <span className="c-green">✓ {p.name}</span>
                  ) : (
                    <button
                      type="button"
                      className="btn"
                      disabled={!meets || m.skillPoints < cost}
                      onClick={() =>
                        run(
                          spendPoint(game, { kind: "perk", perkId: p.id }),
                          `Perk unlocked: ${p.name}.`,
                        )
                      }
                    >
                      {p.name} ({cost} pt{cost > 1 ? "s" : ""})
                    </button>
                  )}{" "}
                  <span className="dim">
                    {p.description}{" "}
                    {!owned && !meets
                      ? `Needs ${MANAGER_ATTR_LABELS[p.requires.attr]} ${p.requires.level}.`
                      : ""}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="dim">
            Builds on: {BRANCH_ATTRS[branch].map((a) => MANAGER_ATTR_LABELS[a]).join(", ")}.
          </p>
        </section>
      ))}
    </PageFrame>
  );
}

export function SeasonEnd() {
  const game = useStore((s) => s.game)!;
  const summary = game.summary;
  if (!summary) {
    return (
      <PageFrame
        page={690}
        title="Season review"
        keys={[{ label: "Home 100", onSelect: () => go(100) }, null, null, null]}
      >
        <p>The season isn't over yet. Your review appears here after week 38.</p>
      </PageFrame>
    );
  }
  const player = (id: string | null) => (id ? (game.players[id]?.shortName ?? "-") : "-");
  const [lo, hi] = game.manager.hintRange;
  return (
    <PageFrame
      page={690}
      title={`Season ${summary.label} review`}
      keys={[
        { label: "Table 410", onSelect: () => go(410) },
        { label: "Stats 420", onSelect: () => go(420) },
        { label: "Manager 600", onSelect: () => go(600) },
        { label: "Index 0", onSelect: () => go(0) },
      ]}
    >
      <p>
        Final position <span className="c-yellow">{summary.position}</span> with{" "}
        <span className="c-cyan">{summary.points}</span> points. Objective:{" "}
        {summary.objective.label.toLowerCase()}.
      </p>
      <p className={summary.position <= summary.objective.targetPosition ? "c-green" : "c-red"}>
        {summary.verdict}
      </p>
      <h2>Awards</h2>
      <ul className="plain">
        {summary.awards.map((a) => (
          <li key={a.title}>
            {a.title.padEnd(26, " ")} <span className="c-white">{player(a.playerId)}</span>{" "}
            <span className="c-cyan">{a.value}</span>
          </li>
        ))}
      </ul>
      <h2>Biggest improvers</h2>
      {summary.improvers.length === 0 ? (
        <p className="dim">No one in your squad improved their overall rating this season.</p>
      ) : (
        <ul className="plain">
          {summary.improvers.map((i) => (
            <li key={i.playerId}>
              {player(i.playerId).padEnd(22, " ")}{" "}
              <span className="c-green">
                {i.from} → {i.to}
              </span>
            </li>
          ))}
        </ul>
      )}
      <h2>You</h2>
      <p>
        Experience earned this season: <span className="c-cyan">{summary.xpEarned}</span>. Pundits
        now rate you{" "}
        {lo === hi
          ? `as ${POTENTIAL_LABELS[lo]} material`
          : `between ${POTENTIAL_LABELS[lo]} and ${POTENTIAL_LABELS[hi]}`}
        .
      </p>
      <p className="dim prose">
        This version covers one season. Multiple seasons, transfers and the job market are planned
        for the next milestones. Your save is kept, so it will carry on when they arrive.
      </p>
    </PageFrame>
  );
}
