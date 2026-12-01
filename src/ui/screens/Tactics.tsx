import { useState } from "react";
import { PageFrame } from "../components/PageFrame.tsx";
import { go, run, useStore } from "../store/store.ts";
import { FORMATIONS, FORMATION_IDS, type FormationId } from "../../engine/tactics/formations.ts";
import { ROLES, rolesForPosition, type RoleId } from "../../engine/tactics/roles.ts";
import {
  STYLES,
  STYLE_IDS,
  INSTRUCTION_KEYS,
  INSTRUCTION_LABELS,
  type Instructions,
  type StyleId,
} from "../../engine/tactics/styles.ts";
import {
  autoPick,
  isAvailable,
  styleSuitability,
  unavailableReason,
  validateLineup,
  MAX_SUBS,
} from "../../engine/tactics/selection.ts";
import { positionFit, roleRating } from "../../engine/ratings/roleRating.ts";
import { setTactics, applyStylePreset } from "../../engine/game/commands.ts";
import { teamFamiliarity } from "../../engine/tactics/familiarity.ts";
import type { Player, TeamTactics } from "../../engine/model/types.ts";
import { PercentBar } from "../components/DataTable.tsx";
import { availabilityMarker } from "../components/markers.tsx";
import { continueWeek } from "../actions.ts";

export function Tactics() {
  const game = useStore((s) => s.game)!;
  const club = game.clubs[game.manager.clubId]!;
  const tactics = club.tactics;
  const formation = FORMATIONS[tactics.formationId];
  const squad = Object.values(game.players).filter((p) => p.clubId === club.id);
  const [slot, setSlot] = useState(0);
  const selected = formation.slots[slot] ?? formation.slots[0]!;
  const entry = tactics.lineup[slot]!;
  const inSlot = entry.playerId ? game.players[entry.playerId] : undefined;
  const issues = validateLineup(tactics, game.players);
  const lineupPlayers = tactics.lineup.map((l) =>
    l.playerId ? (game.players[l.playerId] ?? null) : null,
  );
  const fam = teamFamiliarity(
    club.familiarity.formation[tactics.formationId] ?? 0,
    club.familiarity.style[tactics.styleId] ?? 0,
  );
  const fit = styleSuitability(lineupPlayers, tactics.styleId);

  const save = (t: TeamTactics, message?: string) => run(setTactics(game, t), message);

  const changeFormation = (id: FormationId) => {
    const pick = autoPick(squad, id, null);
    save(
      { ...tactics, formationId: id, ...pick },
      `Switched to ${id}. Your line-up was re-picked for the new shape.`,
    );
    setSlot(0);
  };

  const putInSlot = (p: Player) => {
    const lineup = tactics.lineup.map((l) => ({ ...l }));
    let subs = [...tactics.subs];
    const from = lineup.findIndex((l) => l.playerId === p.id);
    const current = lineup[slot]!.playerId;
    if (from >= 0) lineup[from]!.playerId = current;
    else if (subs.includes(p.id))
      subs = subs.map((s) => (s === p.id ? (current ?? "") : s)).filter(Boolean);
    lineup[slot]!.playerId = p.id;
    save({ ...tactics, lineup, subs });
  };

  const setRole = (roleId: RoleId) => {
    const lineup = tactics.lineup.map((l, i) => (i === slot ? { ...l, roleId } : l));
    save({ ...tactics, lineup });
  };

  const toggleSub = (p: Player) => {
    if (tactics.subs.includes(p.id))
      save({ ...tactics, subs: tactics.subs.filter((s) => s !== p.id) });
    else if (tactics.subs.length < MAX_SUBS) save({ ...tactics, subs: [...tactics.subs, p.id] });
  };

  const candidates = squad
    .map((p) => ({
      p,
      rating: roleRating(p, entry.roleId, selected.position),
      fit: positionFit(p, selected.position),
    }))
    .sort((a, b) => Number(isAvailable(b.p)) - Number(isAvailable(a.p)) || b.rating - a.rating);

  return (
    <PageFrame
      page={300}
      title="Tactics"
      keys={[
        {
          label: "Auto-pick",
          onSelect: () =>
            save(
              { ...tactics, ...autoPick(squad, tactics.formationId, null) },
              "Best available XI and roles picked.",
            ),
        },
        { label: "Instructions 310", onSelect: () => go(310) },
        { label: "Squad 200", onSelect: () => go(200) },
        { label: "Continue", onSelect: () => continueWeek(game) },
      ]}
    >
      <div className="row">
        <label htmlFor="formation">Formation</label>
        <select
          id="formation"
          value={tactics.formationId}
          onChange={(e) => changeFormation(e.target.value as FormationId)}
        >
          {FORMATION_IDS.map((f) => (
            <option key={f} value={f}>
              {f} (familiarity {Math.round(club.familiarity.formation[f] ?? 0)}%)
            </option>
          ))}
        </select>
        <span>
          Style <span className="c-cyan">{STYLES[tactics.styleId].name}</span>
        </span>
        <span>
          Squad fit <span className="c-cyan">{fit}%</span>
        </span>
        <span>
          Familiarity <span className="c-cyan">{fam}%</span>
        </span>
      </div>
      <div className="spacer" />
      {issues.length > 0 && (
        <ul className="plain" role="alert">
          {issues.map((i, n) => (
            <li key={n} className="c-red">
              ! {i.message}
            </li>
          ))}
        </ul>
      )}

      <div className="cols">
        <section aria-label="Pitch">
          <div
            className="pitch"
            role="group"
            aria-label={`Formation ${formation.name}. Use the buttons to choose a position.`}
          >
            {formation.slots.map((s, i) => {
              const p = tactics.lineup[i]?.playerId
                ? game.players[tactics.lineup[i]!.playerId!]
                : undefined;
              const warn = !p || positionFit(p, s.position) < 0.85 || !isAvailable(p);
              return (
                <button
                  key={i}
                  type="button"
                  className={`slot${i === slot ? " selected" : ""}${warn ? " warn" : ""}`}
                  style={{ gridColumn: Math.round(s.x) + 1, gridRow: 6 - Math.round(s.y) }}
                  aria-pressed={i === slot}
                  aria-label={`${s.position}: ${p ? `${p.shortName}, ${ROLES[tactics.lineup[i]!.roleId].name}` : "empty"}${warn ? ", needs attention" : ""}`}
                  onClick={() => setSlot(i)}
                >
                  {p ? String(p.squadNumber).padStart(2, " ") : "··"}
                </button>
              );
            })}
          </div>
          <h3>
            Bench ({tactics.subs.length}/{MAX_SUBS})
          </h3>
          <ul className="plain">
            {tactics.subs.map((id) => {
              const p = game.players[id];
              if (!p) return null;
              return (
                <li key={id}>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => toggleSub(p)}
                    aria-label={`Remove ${p.shortName} from the bench`}
                  >
                    <span className="c-cyan">{String(p.squadNumber).padStart(2, " ")}</span>{" "}
                    {p.shortName.padEnd(20, " ")} {p.naturalPosition} {availabilityMarker(p)}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-label="Selected position">
          <h2>
            {selected.position}: {inSlot ? inSlot.shortName : "empty"}
          </h2>
          <fieldset>
            <legend>Role</legend>
            {rolesForPosition(selected.position).map((r) => (
              <div key={r.id}>
                <label>
                  <input
                    type="radio"
                    name="role"
                    checked={entry.roleId === r.id}
                    onChange={() => setRole(r.id)}
                  />{" "}
                  {r.name.padEnd(24, " ")}
                  {inSlot && (
                    <span className="c-cyan">
                      {roleRating(inSlot, r.id, selected.position).toFixed(1)}
                    </span>
                  )}
                  {inSlot && (
                    <span className="dim"> {inSlot.roleFamiliarity[r.id] ?? 0}% known</span>
                  )}
                </label>
              </div>
            ))}
          </fieldset>
          <p className="dim prose">{ROLES[entry.roleId].description}</p>
        </section>
      </div>

      <h2>
        Choose a player for {selected.position} ({ROLES[entry.roleId].name})
      </h2>
      <div className="table-wrap">
        <table className="data">
          <caption className="sr-only">Players ranked for this position and role</caption>
          <thead>
            <tr>
              <th scope="col" className="num">
                No
              </th>
              <th scope="col">Name</th>
              <th scope="col">Pos</th>
              <th scope="col" className="num">
                Rating
              </th>
              <th scope="col">Fit</th>
              <th scope="col" className="num">
                Cond
              </th>
              <th scope="col">Now</th>
              <th scope="col">Bench</th>
            </tr>
          </thead>
          <tbody>
            {candidates.map(({ p, rating, fit: f }) => {
              const xi = tactics.lineup.findIndex((l) => l.playerId === p.id);
              const reason = unavailableReason(p);
              return (
                <tr key={p.id} className={xi === slot ? "selected" : reason ? "dim" : undefined}>
                  <td className="num">{p.squadNumber}</td>
                  <td>
                    <button
                      type="button"
                      className="btn"
                      disabled={!!reason}
                      onClick={() => putInSlot(p)}
                      title={reason ?? `Pick for ${selected.position}`}
                    >
                      {p.shortName}
                    </button>{" "}
                    {availabilityMarker(p)}
                  </td>
                  <td>{p.naturalPosition}</td>
                  <td className="num">{rating.toFixed(1)}</td>
                  <td className={f >= 0.95 ? "c-green" : f >= 0.85 ? "c-yellow" : "c-red"}>
                    {f >= 0.95
                      ? "Natural"
                      : f >= 0.85
                        ? "Good"
                        : f >= 0.7
                          ? "Poor"
                          : "Out of position"}
                  </td>
                  <td className="num">{Math.round(p.state.condition)}%</td>
                  <td>
                    {xi >= 0
                      ? FORMATIONS[tactics.formationId].slots[xi]!.position
                      : tactics.subs.includes(p.id)
                        ? "Sub"
                        : ""}
                  </td>
                  <td>
                    {xi < 0 && !reason && (
                      <button
                        type="button"
                        className="btn"
                        onClick={() => toggleSub(p)}
                        disabled={!tactics.subs.includes(p.id) && tactics.subs.length >= MAX_SUBS}
                      >
                        {tactics.subs.includes(p.id) ? "Remove" : "Add"}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </PageFrame>
  );
}

export function InstructionsPage() {
  const game = useStore((s) => s.game)!;
  const club = game.clubs[game.manager.clubId]!;
  const tactics = club.tactics;
  const xi = tactics.lineup.map((l) => (l.playerId ? (game.players[l.playerId] ?? null) : null));

  const setPreset = (styleId: StyleId) =>
    run(
      setTactics(game, applyStylePreset(tactics, styleId)),
      `Playstyle set to ${STYLES[styleId].name}.`,
    );
  const setInstruction = (key: keyof Instructions, value: number) =>
    run(setTactics(game, { ...tactics, instructions: { ...tactics.instructions, [key]: value } }));

  return (
    <PageFrame
      page={310}
      title="Team instructions"
      keys={[
        { label: "Tactics 300", onSelect: () => go(300) },
        { label: "Training 320", onSelect: () => go(320) },
        null,
        { label: "Continue", onSelect: () => continueWeek(game) },
      ]}
    >
      <h2>Playstyle</h2>
      <div className="table-wrap">
        <table className="data">
          <caption className="sr-only">Playstyles with squad fit and familiarity</caption>
          <thead>
            <tr>
              <th scope="col">Style</th>
              <th scope="col">Squad fit</th>
              <th scope="col">Familiarity</th>
              <th scope="col">What it means</th>
            </tr>
          </thead>
          <tbody>
            {STYLE_IDS.map((id) => (
              <tr key={id} className={tactics.styleId === id ? "selected" : undefined}>
                <td>
                  <button
                    type="button"
                    className="btn"
                    aria-pressed={tactics.styleId === id}
                    onClick={() => setPreset(id)}
                  >
                    {STYLES[id].name}
                  </button>
                </td>
                <td>
                  <PercentBar value={styleSuitability(xi, id)} />
                </td>
                <td className="num">{Math.round(club.familiarity.style[id] ?? 0)}%</td>
                <td className="dim">{STYLES[id].description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="dim prose">
        Choosing a style resets the instructions to its defaults. Switching often costs familiarity,
        so give a new style a few weeks of tactical training.
      </p>

      <h2>Instructions</h2>
      {INSTRUCTION_KEYS.map((key) => (
        <fieldset key={key} className="row">
          <legend style={{ minWidth: "16ch", float: "left" }}>
            {INSTRUCTION_LABELS[key].name}
          </legend>
          <div className="scale">
            {INSTRUCTION_LABELS[key].scale.map((label, i) => (
              <label key={label}>
                <input
                  type="radio"
                  name={key}
                  checked={tactics.instructions[key] === i + 1}
                  onChange={() => setInstruction(key, i + 1)}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <p className="dim prose">
        Every setting has a cost: pressing wins the ball high but tires legs and leaves space
        behind; a high line squeezes the pitch but invites balls over the top.
      </p>
    </PageFrame>
  );
}
