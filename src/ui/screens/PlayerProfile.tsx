import { PageFrame } from "../components/PageFrame.tsx";
import { BlockBar, PercentBar } from "../components/DataTable.tsx";
import { back, go, run, useStore } from "../store/store.ts";
import {
  ATTR_LABELS,
  GK_ATTRS,
  MENTAL_ATTRS,
  PHYSICAL_ATTRS,
  POSITIONS,
  STATUS_LABELS,
  TECHNICAL_ATTRS,
  type AttrKey,
  type Position,
} from "../../engine/model/constants.ts";
import { overall, roleRating } from "../../engine/ratings/roleRating.ts";
import { rolesForPosition, isKeyAttr, ROLES, type RoleId } from "../../engine/tactics/roles.ts";
import { moraleBand, TALK_TOPICS, TALK_COOLDOWN_WEEKS } from "../../engine/people/morale.ts";
import { describePersonality } from "../../engine/people/personality.ts";
import { injuryLabel } from "../../engine/people/injuries.ts";
import { talk, setTrainingPlan } from "../../engine/game/commands.ts";
import type { IndividualFocus } from "../../engine/model/types.ts";
import { ageOf, avgRating, money } from "../format.ts";
import { FORMATIONS } from "../../engine/tactics/formations.ts";

function AttrGroup({
  title,
  attrs,
  values,
  keyRole,
}: {
  title: string;
  attrs: readonly AttrKey[];
  values: Record<AttrKey, number>;
  keyRole: RoleId | null;
}) {
  return (
    <section>
      <h3>{title}</h3>
      <table className="data">
        <caption className="sr-only">{title} attributes</caption>
        <tbody>
          {attrs.map((a) => {
            const key = keyRole ? isKeyAttr(keyRole, a) : false;
            return (
              <tr key={a}>
                <th scope="row" className={key ? "c-yellow" : undefined}>
                  {ATTR_LABELS[a]}
                  {key ? <span className="sr-only"> (key for role)</span> : null}
                </th>
                <td>
                  <BlockBar value={values[a]} highlight={key} colour={key ? "yellow" : "cyan"} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

export function PlayerProfile() {
  const game = useStore((s) => s.game)!;
  const route = useStore((s) => s.route);
  const userClubId = game.manager.clubId;
  const player =
    route.page === 299
      ? game.players[route.param ?? ""]
      : Object.values(game.players).find(
          (p) => p.clubId === userClubId && p.squadNumber === route.page - 200,
        );

  if (!player) {
    return (
      <PageFrame
        page={route.page}
        title="Player"
        keys={[
          { label: "Back", onSelect: back },
          { label: "Squad 200", onSelect: () => go(200) },
          null,
          null,
        ]}
      >
        <p>No player on this page. Player pages are 201–249, by squad number.</p>
      </PageFrame>
    );
  }

  const mine = player.clubId === userClubId;
  const club = game.clubs[player.clubId]!;
  const slotIndex = mine
    ? game.clubs[userClubId]!.tactics.lineup.findIndex((l) => l.playerId === player.id)
    : -1;
  const currentRole =
    slotIndex >= 0 ? game.clubs[userClubId]!.tactics.lineup[slotIndex]!.roleId : null;
  const roleRows = (Object.entries(player.positions) as [Position, number][])
    .sort((a, b) => b[1] - a[1])
    .flatMap(([pos]) =>
      rolesForPosition(pos).map((r) => ({ pos, role: r, rating: roleRating(player, r.id, pos) })),
    )
    .filter((r, i, all) => all.findIndex((x) => x.role.id === r.role.id) === i)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 8);
  const keyRole = currentRole ?? roleRows[0]?.role.id ?? null;
  const focus = game.training.individual[player.id] ?? { kind: "none" };
  const canTalk = game.week - player.state.lastTalkWeek >= TALK_COOLDOWN_WEEKS;
  const isGk = player.naturalPosition === "GK";

  const setFocus = (f: IndividualFocus) => {
    run(
      setTrainingPlan(game, {
        ...game.training,
        individual: { ...game.training.individual, [player.id]: f },
      }),
      "Individual training updated.",
    );
  };

  return (
    <PageFrame
      page={route.page}
      title={player.name}
      keys={[
        { label: "Back", onSelect: back },
        mine ? { label: "Squad 200", onSelect: () => go(200) } : null,
        mine ? { label: "Tactics 300", onSelect: () => go(300) } : null,
        null,
      ]}
    >
      <p>
        <span className="c-cyan">{player.squadNumber}</span> {player.naturalPosition}, {club.name}.
        Age {ageOf(game, player)}, {player.nationality}, {player.heightCm} cm,{" "}
        {player.foot === "L" ? "left" : player.foot === "R" ? "right" : "both"}-footed. Value{" "}
        {money(player.marketValue)}.
      </p>
      <p>
        Overall <span className="c-cyan">{overall(player)}</span> ·{" "}
        {STATUS_LABELS[player.state.status]} · Condition{" "}
        <span className={player.state.condition < 75 ? "c-red" : "c-cyan"}>
          {Math.round(player.state.condition)}%
        </span>{" "}
        · Morale <span className="c-cyan">{moraleBand(player.state.morale)}</span>
        {player.state.injury && (
          <span className="c-red"> · + {injuryLabel(player.state.injury)}</span>
        )}
        {player.state.suspension > 0 && <span className="c-red"> · Suspended</span>}
        {player.state.absence && (
          <span className="c-magenta"> · Absent: {player.state.absence.reason}</span>
        )}
      </p>
      <p className="dim">
        Game ratings: generated by Terrace, not a real assessment of this player.
      </p>

      <div className="cols">
        <div>
          {isGk ? (
            <>
              <AttrGroup
                title="Goalkeeping"
                attrs={GK_ATTRS}
                values={player.attrs}
                keyRole={keyRole}
              />
              <AttrGroup
                title="Mental"
                attrs={MENTAL_ATTRS}
                values={player.attrs}
                keyRole={keyRole}
              />
              <AttrGroup
                title="Physical"
                attrs={PHYSICAL_ATTRS}
                values={player.attrs}
                keyRole={keyRole}
              />
            </>
          ) : (
            <>
              <AttrGroup
                title="Technical"
                attrs={TECHNICAL_ATTRS}
                values={player.attrs}
                keyRole={keyRole}
              />
              <AttrGroup
                title="Physical"
                attrs={PHYSICAL_ATTRS}
                values={player.attrs}
                keyRole={keyRole}
              />
            </>
          )}
        </div>
        <div>
          {!isGk && (
            <AttrGroup
              title="Mental"
              attrs={MENTAL_ATTRS}
              values={player.attrs}
              keyRole={keyRole}
            />
          )}
          <h3>Character</h3>
          <p>{describePersonality(player.personality).join(", ")}.</p>
          <h3>Positions</h3>
          <p>
            {POSITIONS.filter((pos) => (player.positions[pos] ?? 0) > 0)
              .map(
                (pos) =>
                  `${pos} ${player.positions[pos]! >= 18 ? "natural" : player.positions[pos]! >= 13 ? "good" : "able"}`,
              )
              .join(", ")}
          </p>
        </div>
      </div>

      <h3>Roles</h3>
      <p className="dim">
        Yellow attributes above are key for{" "}
        {keyRole ? ROLES[keyRole].name.toLowerCase() : "his best role"}.
      </p>
      <table className="data">
        <caption className="sr-only">Role ratings and familiarity</caption>
        <thead>
          <tr>
            <th scope="col">Role</th>
            <th scope="col">Pos</th>
            <th scope="col" className="num">
              Rating
            </th>
            <th scope="col">Familiarity</th>
          </tr>
        </thead>
        <tbody>
          {roleRows.map((r) => (
            <tr key={r.role.id} className={r.role.id === currentRole ? "selected" : undefined}>
              <td>{r.role.name}</td>
              <td>{r.pos}</td>
              <td className="num">{r.rating.toFixed(1)}</td>
              <td>
                <PercentBar value={player.roleFamiliarity[r.role.id] ?? 0} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="cols">
        <section>
          <h3>Morale</h3>
          {player.state.moraleLog.length === 0 ? (
            <p className="dim">No recent changes.</p>
          ) : (
            <ul className="plain">
              {[...player.state.moraleLog]
                .reverse()
                .slice(0, 6)
                .map((m, i) => (
                  <li key={i}>
                    <span className={m.delta > 0 ? "c-green" : "c-red"}>
                      {m.delta > 0 ? `▲ +${m.delta}` : `▼ ${m.delta}`}
                    </span>{" "}
                    {m.reason} <span className="dim">(wk {m.week})</span>
                  </li>
                ))}
            </ul>
          )}
          {player.state.perfMods.map((m, i) => (
            <p key={i} className={m.value >= 1 ? "c-green" : "c-red"}>
              {m.value >= 1 ? "▲" : "▼"} {m.reason} ({m.weeksLeft} wk)
            </p>
          ))}
        </section>
        <section>
          <h3>Season</h3>
          <p>
            Apps <span className="c-cyan">{player.stats.apps}</span> ({player.stats.starts} starts)
            · Goals <span className="c-cyan">{player.stats.goals}</span> · Assists{" "}
            <span className="c-cyan">{player.stats.assists}</span> · Avg{" "}
            <span className="c-cyan">{avgRating(player)}</span> · Cards{" "}
            <span className="c-cyan">
              {player.stats.yellows}/{player.stats.reds}
            </span>
          </p>
          <p className="dim">
            Last five ratings: {player.state.form.map((r) => r.toFixed(1)).join(" ") || "none yet"}
          </p>
        </section>
      </div>

      {mine && (
        <div className="cols">
          <section>
            <h3>Talk to him</h3>
            {canTalk ? (
              <ul className="plain">
                {TALK_TOPICS.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => run(talk(game, player.id, t.id))}
                    >
                      {t.label.padEnd(26, " ")}
                      <span className="dim">{t.hint}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dim">
                You spoke recently. You can talk again in week{" "}
                {player.state.lastTalkWeek + TALK_COOLDOWN_WEEKS}.
              </p>
            )}
          </section>
          <section>
            <h3>Individual training</h3>
            <label htmlFor="focus">Focus </label>
            <select
              id="focus"
              value={
                focus.kind === "role"
                  ? `role:${focus.roleId}`
                  : focus.kind === "attrGroup"
                    ? `group:${focus.group}`
                    : "none"
              }
              onChange={(e) => {
                const v = e.target.value;
                if (v === "none") setFocus({ kind: "none" });
                else if (v.startsWith("role:"))
                  setFocus({ kind: "role", roleId: v.slice(5) as RoleId });
                else
                  setFocus({
                    kind: "attrGroup",
                    group: v.slice(6) as "technical" | "mental" | "physical" | "goalkeeping",
                  });
              }}
            >
              <option value="none">None (team training only)</option>
              <optgroup label="Learn a role">
                {(Object.keys(player.positions) as Position[])
                  .flatMap((pos) => rolesForPosition(pos))
                  .filter((r, i, all) => all.findIndex((x) => x.id === r.id) === i)
                  .map((r) => (
                    <option key={r.id} value={`role:${r.id}`}>
                      {r.name} ({player.roleFamiliarity[r.id] ?? 0}%)
                    </option>
                  ))}
              </optgroup>
              <optgroup label="Improve attributes">
                {(isGk
                  ? ["goalkeeping", "mental", "physical"]
                  : ["technical", "mental", "physical"]
                ).map((g) => (
                  <option key={g} value={`group:${g}`}>
                    {g[0]!.toUpperCase() + g.slice(1)}
                  </option>
                ))}
              </optgroup>
            </select>
            <p className="dim">
              {slotIndex >= 0
                ? `In your XI as ${FORMATIONS[game.clubs[userClubId]!.tactics.formationId].slots[slotIndex]!.position}.`
                : "Not in your starting XI."}
            </p>
          </section>
        </div>
      )}
    </PageFrame>
  );
}
