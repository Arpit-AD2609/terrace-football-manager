import { useState } from "react";
import { PageFrame } from "../components/PageFrame.tsx";
import { Card } from "../components/Card.tsx";
import { Table } from "../components/Table.tsx";
import { Avatar } from "../components/Avatar.tsx";
import { Pill } from "../components/Badges.tsx";
import { Meter } from "../components/Meter.tsx";
import { isAvailable } from "../../engine/tactics/selection.ts";
import { myClub, squadOf } from "../gameData.ts";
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

/** Position groups for the filter chips. */
const GROUPS: { id: string; label: string; positions: string[] }[] = [
  { id: "all", label: "All", positions: [] },
  { id: "gk", label: "Goalkeepers", positions: ["GK"] },
  { id: "def", label: "Defenders", positions: ["CB", "LB", "RB", "LWB", "RWB"] },
  { id: "mid", label: "Midfielders", positions: ["DM", "CM", "AM", "LM", "RM"] },
  { id: "att", label: "Attackers", positions: ["LW", "RW", "ST"] },
];

/** Order positions run in when sorting by position (goal to attack). */
const POSITION_ORDER = [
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
];

/**
 * Squad (page 200): every player at the club in one sortable table, with filters by position
 * and availability. Click a row (or press Enter) to open the player's profile.
 */
export function Squad() {
  // The career, read-only.
  const game = useStore((s) => s.game)!;
  const club = myClub(game);
  // Filter state lives in the screen: which position group, and whether to hide unavailable players.
  const [group, setGroup] = useState("all");
  const [availableOnly, setAvailableOnly] = useState(false);
  // My starting XI and bench, to mark each player's role in the current team.
  const starters = new Set(club.tactics.lineup.map((l) => l.playerId));
  const subs = new Set(club.tactics.subs);

  // Apply the filters.
  const positions = GROUPS.find((g) => g.id === group)!.positions;
  const rows = squadOf(game, club.id).filter(
    (p) =>
      (positions.length === 0 || positions.includes(p.naturalPosition)) &&
      (!availableOnly || isAvailable(p)),
  );

  return (
    <PageFrame
      page={200}
      title="Squad"
      eyebrow={`${squadOf(game, club.id).length} players · ${FORMATIONS[club.tactics.formationId].name}`}
      legacy={false}
      keys={[
        { label: "Medical", onSelect: () => go(250) },
        { label: "Tactics", onSelect: () => go(300) },
        { label: "Training", onSelect: () => go(320) },
        null,
      ]}
    >
      {/* Filter chips: real toggle buttons, so screen readers announce which is on. */}
      <div className="squad-filters" role="group" aria-label="Filter players">
        {GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            className="chip"
            aria-pressed={group === g.id}
            onClick={() => setGroup(g.id)}
          >
            {g.label}
          </button>
        ))}
        <button
          type="button"
          className="chip"
          aria-pressed={availableOnly}
          onClick={() => setAvailableOnly((v) => !v)}
        >
          Available only
        </button>
      </div>

      <Card padded={false}>
        <Table
          caption="Your squad"
          rows={rows}
          rowKey={(p) => p.id}
          onOpen={(p) => openPlayer(game, p)}
          initialSort={{ key: "pos", dir: 1 }}
          columns={[
            {
              key: "name",
              label: "Player",
              sort: (p) => p.name,
              render: (p) => (
                <span className="squad-player">
                  <Avatar player={p} club={club} size={34} />
                  <span className="squad-player__text">
                    <strong>{p.shortName}</strong>
                    {/* Where he fits in the current team. */}
                    <span className="ui-muted">
                      #{p.squadNumber} ·{" "}
                      {starters.has(p.id)
                        ? "Starting XI"
                        : subs.has(p.id)
                          ? "Substitute"
                          : "Not selected"}
                    </span>
                  </span>
                  {/* Availability: injured, suspended or away (word + colour). */}
                  {p.state.injury && (
                    <Pill tone="bad" title={injuryLabel(p.state.injury)}>
                      Injured
                    </Pill>
                  )}
                  {p.state.suspension > 0 && <Pill tone="bad">Suspended</Pill>}
                  {p.state.absence && (
                    <Pill tone="warn" title={p.state.absence.reason}>
                      Away
                    </Pill>
                  )}
                </span>
              ),
            },
            {
              key: "pos",
              label: "Pos",
              title: "Position",
              sort: (p) => POSITION_ORDER.indexOf(p.naturalPosition),
              render: (p) => <span className="pos-badge">{p.naturalPosition}</span>,
            },
            {
              key: "age",
              label: "Age",
              num: true,
              sort: (p) => ageOf(game, p),
              render: (p) => ageOf(game, p),
            },
            {
              key: "ovr",
              label: "Ovr",
              title: "Overall rating",
              num: true,
              sort: (p) => overall(p),
              render: (p) => <span className="ovr-chip">{overall(p)}</span>,
            },
            {
              key: "cond",
              label: "Condition",
              sort: (p) => p.state.condition,
              render: (p) => <Meter value={p.state.condition} label={`${p.shortName} condition`} />,
            },
            {
              key: "morale",
              label: "Morale",
              sort: (p) => p.state.morale,
              render: (p) => (
                <Pill
                  tone={p.state.morale >= 60 ? "good" : p.state.morale >= 40 ? "neutral" : "bad"}
                >
                  {moraleBand(p.state.morale)}
                  {moraleTrend(p)}
                </Pill>
              ),
            },
            {
              key: "status",
              label: "Status",
              sort: (p) => STATUS_ORDER.indexOf(p.state.status),
              render: (p) => STATUS_LABELS[p.state.status],
            },
            {
              key: "apps",
              label: "Apps",
              title: "Appearances",
              num: true,
              sort: (p) => p.stats.apps,
              render: (p) => p.stats.apps,
            },
            {
              key: "gls",
              label: "Gls",
              title: "Goals",
              num: true,
              sort: (p) => p.stats.goals,
              render: (p) => p.stats.goals,
            },
            {
              key: "ast",
              label: "Ast",
              title: "Assists",
              num: true,
              sort: (p) => p.stats.assists,
              render: (p) => p.stats.assists,
            },
            {
              key: "avg",
              label: "Avg",
              title: "Average match rating",
              num: true,
              sort: (p) => (p.stats.apps ? p.stats.ratingSum / p.stats.apps : 0),
              render: avgRating,
            },
          ]}
        />
      </Card>
    </PageFrame>
  );
}

/** Order of squad statuses when sorting (most important first). */
const STATUS_ORDER = ["key", "regular", "rotation", "backup", "prospect"];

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
