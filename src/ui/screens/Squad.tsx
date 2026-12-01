import { PageFrame } from "../components/PageFrame.tsx";
import { DataTable } from "../components/DataTable.tsx";
import { go, useStore } from "../store/store.ts";
import { overall } from "../../engine/ratings/roleRating.ts";
import { moraleBand } from "../../engine/people/morale.ts";
import { STATUS_LABELS } from "../../engine/model/constants.ts";
import { injuryLabel } from "../../engine/people/injuries.ts";
import { availabilityMarker, moraleTrend } from "../components/markers.tsx";
import { FORMATIONS } from "../../engine/tactics/formations.ts";
import { ageOf, avgRating, openPlayer } from "../format.ts";
import { continueWeek } from "../actions.ts";

export function Squad() {
  const game = useStore((s) => s.game)!;
  const club = game.clubs[game.manager.clubId]!;
  const squad = Object.values(game.players).filter((p) => p.clubId === club.id);
  const starters = new Set(club.tactics.lineup.map((l) => l.playerId));
  const subs = new Set(club.tactics.subs);

  return (
    <PageFrame
      page={200}
      title="Squad"
      keys={[
        { label: "Medical 250", onSelect: () => go(250) },
        { label: "Tactics 300", onSelect: () => go(300) },
        { label: "Training 320", onSelect: () => go(320) },
        { label: "Continue", onSelect: () => continueWeek(game) },
      ]}
    >
      <p className="dim">
        {FORMATIONS[club.tactics.formationId].name} · {squad.length} players · XI in white,
        substitutes in cyan. + injured, S suspended, A absent.
      </p>
      <DataTable
        caption="Your squad"
        rows={squad}
        rowKey={(p) => p.id}
        onOpen={(p) => openPlayer(game, p)}
        initialSort={{ key: "pos", dir: 1 }}
        columns={[
          {
            key: "no",
            label: "No",
            num: true,
            render: (p) => p.squadNumber,
            sort: (p) => p.squadNumber,
          },
          {
            key: "name",
            label: "Name",
            render: (p) => (
              <span className={starters.has(p.id) ? "c-white" : subs.has(p.id) ? "c-cyan" : "dim"}>
                {p.shortName} {availabilityMarker(p)}
              </span>
            ),
            sort: (p) => p.name,
          },
          {
            key: "pos",
            label: "Pos",
            render: (p) => p.naturalPosition,
            sort: (p) =>
              [
                "GK",
                "CB",
                "LB",
                "RB",
                "LWB",
                "RWB",
                "DM",
                "CM",
                "AM",
                "LM",
                "RM",
                "LW",
                "RW",
                "ST",
              ].indexOf(p.naturalPosition),
          },
          {
            key: "age",
            label: "Age",
            num: true,
            render: (p) => ageOf(game, p),
            sort: (p) => ageOf(game, p),
          },
          {
            key: "ovr",
            label: "Ovr",
            title: "Overall rating",
            num: true,
            render: (p) => overall(p),
            sort: (p) => overall(p),
          },
          {
            key: "cond",
            label: "Cond",
            title: "Condition",
            num: true,
            render: (p) => (
              <span className={p.state.condition < 75 ? "c-red" : undefined}>
                {Math.round(p.state.condition)}%
              </span>
            ),
            sort: (p) => p.state.condition,
          },
          {
            key: "morale",
            label: "Morale",
            render: (p) => `${moraleBand(p.state.morale)}${moraleTrend(p)}`,
            sort: (p) => p.state.morale,
          },
          {
            key: "status",
            label: "Status",
            render: (p) => STATUS_LABELS[p.state.status],
            sort: (p) =>
              ["key", "regular", "rotation", "backup", "prospect"].indexOf(p.state.status),
          },
          {
            key: "apps",
            label: "Apps",
            num: true,
            render: (p) => p.stats.apps,
            sort: (p) => p.stats.apps,
          },
          {
            key: "gls",
            label: "Gls",
            title: "Goals",
            num: true,
            render: (p) => p.stats.goals,
            sort: (p) => p.stats.goals,
          },
          {
            key: "ast",
            label: "Ast",
            title: "Assists",
            num: true,
            render: (p) => p.stats.assists,
            sort: (p) => p.stats.assists,
          },
          {
            key: "avg",
            label: "Avg",
            title: "Average match rating",
            num: true,
            render: avgRating,
            sort: (p) => (p.stats.apps ? p.stats.ratingSum / p.stats.apps : 0),
          },
        ]}
      />
    </PageFrame>
  );
}

export function Medical() {
  const game = useStore((s) => s.game)!;
  const squad = Object.values(game.players).filter((p) => p.clubId === game.manager.clubId);
  const out = squad.filter((p) => p.state.injury || p.state.absence || p.state.suspension > 0);
  return (
    <PageFrame
      page={250}
      title="Medical"
      keys={[
        { label: "Squad 200", onSelect: () => go(200) },
        { label: "Training 320", onSelect: () => go(320) },
        null,
        { label: "Continue", onSelect: () => continueWeek(game) },
      ]}
    >
      <h2>Unavailable</h2>
      {out.length === 0 ? (
        <p className="c-green">Everyone is available.</p>
      ) : (
        <ul className="plain">
          {out.map((p) => (
            <li key={p.id}>
              <button type="button" className="btn" onClick={() => openPlayer(game, p)}>
                {availabilityMarker(p)} {p.shortName.padEnd(22, " ")}
                {p.state.injury
                  ? injuryLabel(p.state.injury)
                  : p.state.absence
                    ? `${p.state.absence.reason} (${p.state.absence.weeksLeft} wk)`
                    : `Suspended (${p.state.suspension} match)`}
              </button>
            </li>
          ))}
        </ul>
      )}
      <h2>Condition</h2>
      <DataTable
        caption="Player condition"
        rows={squad}
        rowKey={(p) => p.id}
        onOpen={(p) => openPlayer(game, p)}
        initialSort={{ key: "cond", dir: 1 }}
        columns={[
          { key: "name", label: "Name", render: (p) => p.shortName, sort: (p) => p.name },
          { key: "pos", label: "Pos", render: (p) => p.naturalPosition },
          {
            key: "cond",
            label: "Condition",
            num: true,
            render: (p) => (
              <span className={p.state.condition < 75 ? "c-red" : "c-green"}>
                {Math.round(p.state.condition)}%
              </span>
            ),
            sort: (p) => p.state.condition,
          },
          {
            key: "mins",
            label: "Recent minutes",
            render: (p) => p.state.recentMinutes.join(" ") || "-",
          },
        ]}
      />
    </PageFrame>
  );
}
