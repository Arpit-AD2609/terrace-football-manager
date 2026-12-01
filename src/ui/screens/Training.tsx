import { PageFrame } from "../components/PageFrame.tsx";
import { go, run, useStore } from "../store/store.ts";
import { setTrainingPlan } from "../../engine/game/commands.ts";
import type { TrainingPlan } from "../../engine/model/types.ts";
import { ROLES } from "../../engine/tactics/roles.ts";
import { openPlayer } from "../format.ts";
import { continueWeek } from "../actions.ts";

const FOCUS: { id: TrainingPlan["focus"]; label: string; hint: string }[] = [
  { id: "tactical", label: "Tactical", hint: "Learn the formation and style fastest." },
  { id: "attacking", label: "Attacking", hint: "Finishing, movement, creativity." },
  { id: "defending", label: "Defending", hint: "Tackling, marking, positioning." },
  { id: "fitness", label: "Fitness", hint: "Pace, stamina, strength. Slows veterans' decline." },
  { id: "recovery", label: "Recovery", hint: "No development; fresh legs and fewer injuries." },
  { id: "matchPrep", label: "Match prep", hint: "Small boost for this week's match." },
];

const INTENSITY: { id: TrainingPlan["intensity"]; label: string; hint: string }[] = [
  { id: "light", label: "Light", hint: "Slower progress, fewer injuries, better recovery." },
  { id: "normal", label: "Normal", hint: "Balanced." },
  { id: "hard", label: "Hard", hint: "Faster progress, more fatigue and injuries." },
];

export function Training() {
  const game = useStore((s) => s.game)!;
  const plan = game.training;
  const report = game.lastTraining;
  const individual = Object.entries(plan.individual);

  const set = (p: Partial<TrainingPlan>) => run(setTrainingPlan(game, { ...plan, ...p }));

  return (
    <PageFrame
      page={320}
      title="Training"
      keys={[
        { label: "Squad 200", onSelect: () => go(200) },
        { label: "Medical 250", onSelect: () => go(250) },
        null,
        {
          label: game.stage === "planning" ? "Continue: Train" : "Continue",
          onSelect: () => continueWeek(game),
        },
      ]}
    >
      {game.stage === "preMatch" && (
        <p className="dim">This week's training is done. Changes apply from next week.</p>
      )}
      <div className="cols">
        <fieldset>
          <legend>
            <h2>Team focus</h2>
          </legend>
          {FOCUS.map((f) => (
            <div key={f.id}>
              <label>
                <input
                  type="radio"
                  name="focus"
                  checked={plan.focus === f.id}
                  onChange={() => set({ focus: f.id })}
                />{" "}
                {f.label.padEnd(11, " ")}
                <span className="dim">{f.hint}</span>
              </label>
            </div>
          ))}
        </fieldset>
        <fieldset>
          <legend>
            <h2>Intensity</h2>
          </legend>
          {INTENSITY.map((f) => (
            <div key={f.id}>
              <label>
                <input
                  type="radio"
                  name="intensity"
                  checked={plan.intensity === f.id}
                  onChange={() => set({ intensity: f.id })}
                />{" "}
                {f.label.padEnd(7, " ")}
                <span className="dim">{f.hint}</span>
              </label>
            </div>
          ))}
        </fieldset>
      </div>

      <h2>Individual plans</h2>
      {individual.length === 0 ? (
        <p className="dim">
          No individual plans. Set one from a player's page (for example, to learn a new role).
        </p>
      ) : (
        <ul className="plain">
          {individual.map(([id, f]) => {
            const p = game.players[id];
            if (!p) return null;
            return (
              <li key={id}>
                <button type="button" className="btn" onClick={() => openPlayer(game, p)}>
                  {p.shortName.padEnd(22, " ")}
                  {f.kind === "role"
                    ? `Learning ${ROLES[f.roleId].name.toLowerCase()} (${p.roleFamiliarity[f.roleId] ?? 0}%)`
                    : f.kind === "attrGroup"
                      ? `Improving ${f.group}`
                      : ""}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <h2>Last report{report ? `: week ${report.week}` : ""}</h2>
      {!report ? (
        <p className="dim">No training yet this season.</p>
      ) : report.lines.length === 0 ? (
        <p>A quiet week: no notable changes. Team familiarity +{report.familiarityGain}.</p>
      ) : (
        <>
          <p>Team familiarity +{report.familiarityGain}.</p>
          <ul className="plain">
            {report.lines.map((l) => {
              const p = game.players[l.playerId];
              if (!p) return null;
              return (
                <li key={l.playerId}>
                  <span className="c-white">{p.shortName.padEnd(22, " ")}</span>
                  {l.improved.length > 0 && (
                    <span className="c-green">▲ {l.improved.join(", ")} </span>
                  )}
                  {l.declined.length > 0 && (
                    <span className="c-red">▼ {l.declined.join(", ")} </span>
                  )}
                  {l.roleProgress && (
                    <span className="c-cyan">
                      {ROLES[l.roleProgress.roleId].name} {l.roleProgress.from}→{l.roleProgress.to}
                      %{" "}
                    </span>
                  )}
                  {l.injury && <span className="c-red">+ {l.injury}</span>}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </PageFrame>
  );
}
