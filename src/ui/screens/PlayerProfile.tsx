/**
 * Player profile (pages 201–249 for your players by squad number, 299 for anyone else).
 *
 * Layout: a "player card" header (picture, number, position, overall, status), then attributes
 * in three groups with animated bars, role suitability, season numbers, morale history, and the
 * two things you can do with your own players: talk to them and plan their training.
 *
 * Data flow: reads the player from the store. The two actions call engine commands
 * (talk, setTrainingPlan) through store.run, which saves the new state and shows a message.
 */
import { MessageCircle, Dumbbell } from "lucide-react";
import { PageFrame } from "../components/PageFrame.tsx";
import { Card } from "../components/Card.tsx";
import { Avatar } from "../components/Avatar.tsx";
import { Crest } from "../components/Crest.tsx";
import { Pill } from "../components/Badges.tsx";
import { CountUp, Meter } from "../components/Meter.tsx";
import { Button } from "../components/Button.tsx";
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
import type { IndividualFocus, Player } from "../../engine/model/types.ts";
import { ageOf, avgRating, money } from "../format.ts";

/**
 * One group of attributes (e.g. Technical) with a bar per attribute. Attributes that matter
 * most for the player's role are highlighted in floodlight yellow.
 */
function AttributeGroup({
  title,
  attrs,
  player,
  keyRole,
}: {
  title: string;
  attrs: readonly AttrKey[];
  player: Player;
  keyRole: RoleId | null;
}) {
  return (
    <Card title={title}>
      <ul className="attr-list">
        {attrs.map((attr) => {
          // Is this one of the role's key attributes?
          const key = keyRole ? isKeyAttr(keyRole, attr) : false;
          // Attributes are stored with decimals (training adds fractions); show whole numbers.
          const value = Math.floor(player.attrs[attr]);
          return (
            <li key={attr} className={key ? "is-key" : undefined}>
              <span className="attr-list__name">
                {ATTR_LABELS[attr]}
                {key && <span className="sr-only"> (key for this role)</span>}
              </span>
              {/* Bar out of 20 without a separate number (the value is shown on the right). */}
              <span className="attr-list__bar">
                <Meter
                  value={value}
                  max={20}
                  tone={key ? "warn" : value >= 15 ? "good" : value <= 5 ? "bad" : "neutral"}
                  label={ATTR_LABELS[attr]}
                  showValue={false}
                />
              </span>
              <span className="attr-list__value num">{value}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export function PlayerProfile() {
  // Read the career and the current page from the store.
  const game = useStore((s) => s.game)!;
  const route = useStore((s) => s.route);
  const myClubId = game.manager.clubId;
  // Page 299 carries a player id; pages 201–249 mean "my player with this squad number".
  const player =
    route.page === 299
      ? game.players[route.param ?? ""]
      : Object.values(game.players).find(
          (p) => p.clubId === myClubId && p.squadNumber === route.page - 200,
        );

  // Missing player (e.g. a typed page number nobody wears): explain instead of crashing.
  if (!player) {
    return (
      <PageFrame
        page={route.page}
        title="Player not found"
        legacy={false}
        keys={[
          { label: "Back", onSelect: back },
          { label: "Squad", onSelect: () => go(200) },
          null,
          null,
        ]}
      >
        <p className="ui-muted">
          No player wears that number. Your players' pages are 201–249, by squad number.
        </p>
      </PageFrame>
    );
  }

  const mine = player.clubId === myClubId;
  const club = game.clubs[player.clubId]!;
  // His slot in my starting XI (−1 if not starting), and the role he plays there.
  const slotIndex = mine ? club.tactics.lineup.findIndex((l) => l.playerId === player.id) : -1;
  const currentRole = slotIndex >= 0 ? club.tactics.lineup[slotIndex]!.roleId : null;

  // Role suitability: every role at every position he can play, best first, top eight.
  const roleRows = (Object.entries(player.positions) as [Position, number][])
    .sort((a, b) => b[1] - a[1])
    .flatMap(([pos]) =>
      rolesForPosition(pos).map((r) => ({ pos, role: r, rating: roleRating(player, r.id, pos) })),
    )
    .filter((r, i, all) => all.findIndex((x) => x.role.id === r.role.id) === i)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 8);
  // Highlight attributes for his current role, or his best role if he isn't starting.
  const keyRole = currentRole ?? roleRows[0]?.role.id ?? null;
  const isGk = player.naturalPosition === "GK";
  // Can I talk to him yet? (one conversation every few weeks)
  const canTalk = game.week - player.state.lastTalkWeek >= TALK_COOLDOWN_WEEKS;
  const focus = game.training.individual[player.id] ?? { kind: "none" };

  // Changes his individual training plan via the engine command.
  const setFocus = (f: IndividualFocus) =>
    run(
      setTrainingPlan(game, {
        ...game.training,
        individual: { ...game.training.individual, [player.id]: f },
      }),
      "Individual training updated.",
    );

  // Status pill: the most important availability fact.
  const status = player.state.injury
    ? { tone: "bad" as const, text: `Injured: ${injuryLabel(player.state.injury)}` }
    : player.state.suspension > 0
      ? { tone: "bad" as const, text: `Suspended (${player.state.suspension})` }
      : player.state.absence
        ? { tone: "warn" as const, text: `Away: ${player.state.absence.reason}` }
        : { tone: "good" as const, text: "Available" };

  return (
    <PageFrame
      page={route.page}
      title={player.name}
      legacy={false}
      keys={[
        { label: "Back", onSelect: back },
        mine ? { label: "Squad", onSelect: () => go(200) } : null,
        mine ? { label: "Tactics", onSelect: () => go(300) } : null,
        null,
      ]}
    >
      {/* ---------------- Player card ---------------- */}
      <section className="player-card" aria-label="Player summary">
        <div className="player-card__picture">
          <Avatar player={player} club={club} size={112} />
        </div>
        <div className="player-card__main">
          <div className="player-card__line">
            <span className="player-card__number">{player.squadNumber}</span>
            <span className="pos-badge">{player.naturalPosition}</span>
            <Crest club={club} size={26} />
            <span className="ui-muted">{club.name}</span>
          </div>
          <dl className="player-card__facts">
            <div>
              <dt>Age</dt>
              <dd>{ageOf(game, player)}</dd>
            </div>
            <div>
              <dt>Nationality</dt>
              <dd>{player.nationality}</dd>
            </div>
            <div>
              <dt>Height</dt>
              <dd>{player.heightCm} cm</dd>
            </div>
            <div>
              <dt>Foot</dt>
              <dd>{player.foot === "L" ? "Left" : player.foot === "R" ? "Right" : "Both"}</dd>
            </div>
            <div>
              <dt>Value</dt>
              <dd>{money(player.marketValue)}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{STATUS_LABELS[player.state.status]}</dd>
            </div>
          </dl>
          <div className="player-card__pills">
            <Pill tone={status.tone}>{status.text}</Pill>
            <Pill
              tone={
                player.state.morale >= 60 ? "good" : player.state.morale >= 40 ? "neutral" : "bad"
              }
            >
              Morale: {moraleBand(player.state.morale)}
            </Pill>
            <Pill>{describePersonality(player.personality).join(" · ")}</Pill>
          </div>
        </div>
        {/* The big overall number counts up when the card appears. */}
        <div className="player-card__overall" aria-label={`Overall rating ${overall(player)}`}>
          <span className="player-card__overall-num" aria-hidden="true">
            <CountUp value={overall(player)} />
          </span>
          <span className="eyebrow">Overall</span>
          <span className="player-card__condition">
            <Meter value={player.state.condition} label="Condition" />
          </span>
        </div>
      </section>
      <p className="ui-muted player-disclaimer">
        Game ratings generated by Terrace, not a real assessment of this player.
      </p>

      {/* ---------------- Attributes ---------------- */}
      <div className="grid-12 player-attrs">
        {isGk ? (
          <>
            <div className="span-4">
              <AttributeGroup
                title="Goalkeeping"
                attrs={GK_ATTRS}
                player={player}
                keyRole={keyRole}
              />
            </div>
            <div className="span-4">
              <AttributeGroup
                title="Mental"
                attrs={MENTAL_ATTRS}
                player={player}
                keyRole={keyRole}
              />
            </div>
            <div className="span-4">
              <AttributeGroup
                title="Physical"
                attrs={PHYSICAL_ATTRS}
                player={player}
                keyRole={keyRole}
              />
            </div>
          </>
        ) : (
          <>
            <div className="span-4">
              <AttributeGroup
                title="Technical"
                attrs={TECHNICAL_ATTRS}
                player={player}
                keyRole={keyRole}
              />
            </div>
            <div className="span-4">
              <AttributeGroup
                title="Mental"
                attrs={MENTAL_ATTRS}
                player={player}
                keyRole={keyRole}
              />
            </div>
            <div className="span-4">
              <AttributeGroup
                title="Physical"
                attrs={PHYSICAL_ATTRS}
                player={player}
                keyRole={keyRole}
              />
            </div>
          </>
        )}
      </div>

      <div className="grid-12">
        {/* ---------------- Roles ---------------- */}
        <Card className="span-6" title="Roles">
          <p className="ui-muted">
            Yellow attributes are key for{" "}
            {keyRole ? ROLES[keyRole].name.toLowerCase() : "his best role"}. Positions:{" "}
            {POSITIONS.filter((pos) => (player.positions[pos] ?? 0) > 0)
              .map(
                (pos) =>
                  `${pos} (${player.positions[pos]! >= 18 ? "natural" : player.positions[pos]! >= 13 ? "good" : "able"})`,
              )
              .join(", ")}
          </p>
          <table className="ui-table">
            <caption className="sr-only">Role ratings and how well he knows each role</caption>
            <thead>
              <tr>
                <th scope="col">Role</th>
                <th scope="col">Pos</th>
                <th scope="col" className="num">
                  Rating
                </th>
                <th scope="col">Knows the role</th>
              </tr>
            </thead>
            <tbody>
              {roleRows.map((r) => (
                <tr key={r.role.id} className={r.role.id === currentRole ? "is-mine" : undefined}>
                  <td>
                    {r.role.name}
                    {r.role.id === currentRole && <span className="ui-muted"> · current</span>}
                  </td>
                  <td>{r.pos}</td>
                  <td className="num">{r.rating.toFixed(1)}</td>
                  <td>
                    <Meter
                      value={player.roleFamiliarity[r.role.id] ?? 0}
                      tone="club"
                      label={`${r.role.name} familiarity`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        {/* ---------------- Season and morale ---------------- */}
        <div className="span-6 player-side">
          <Card title="This season">
            <dl className="stat-tiles">
              <div>
                <dt>Apps</dt>
                <dd>
                  <CountUp value={player.stats.apps} />
                </dd>
              </div>
              <div>
                <dt>Goals</dt>
                <dd>
                  <CountUp value={player.stats.goals} />
                </dd>
              </div>
              <div>
                <dt>Assists</dt>
                <dd>
                  <CountUp value={player.stats.assists} />
                </dd>
              </div>
              <div>
                <dt>Avg rating</dt>
                <dd>{avgRating(player)}</dd>
              </div>
            </dl>
            <p className="ui-muted">
              Last five ratings:{" "}
              {player.state.form.map((r) => r.toFixed(1)).join(", ") || "none yet"} · Cards{" "}
              {player.stats.yellows} yellow, {player.stats.reds} red
            </p>
          </Card>
          <Card title="Morale">
            {player.state.moraleLog.length === 0 ? (
              <p className="ui-muted">No recent changes.</p>
            ) : (
              <ul className="morale-log">
                {[...player.state.moraleLog]
                  .reverse()
                  .slice(0, 6)
                  .map((m, i) => (
                    <li key={i}>
                      <Pill tone={m.delta > 0 ? "good" : "bad"}>
                        {m.delta > 0 ? `+${m.delta}` : m.delta}
                      </Pill>
                      <span>{m.reason}</span>
                      <span className="ui-muted">week {m.week}</span>
                    </li>
                  ))}
              </ul>
            )}
            {/* Temporary performance boosts or dips from events and conversations. */}
            {player.state.perfMods.map((m, i) => (
              <p key={i} className="ui-muted">
                {m.value >= 1 ? "Boost" : "Dip"}: {m.reason} ({m.weeksLeft} wk left)
              </p>
            ))}
          </Card>
        </div>
      </div>

      {/* ---------------- Actions for your own players ---------------- */}
      {mine && (
        <div className="grid-12">
          <Card className="span-6" title="Talk to him">
            {canTalk ? (
              <div className="talk-grid">
                {TALK_TOPICS.map((t) => (
                  <Button
                    key={t.id}
                    icon={<MessageCircle size={16} />}
                    onClick={() => run(talk(game, player.id, t.id))}
                    title={t.hint}
                  >
                    {t.label}
                  </Button>
                ))}
              </div>
            ) : (
              <p className="ui-muted">
                You spoke recently. You can talk again in week{" "}
                {player.state.lastTalkWeek + TALK_COOLDOWN_WEEKS}.
              </p>
            )}
          </Card>
          <Card className="span-6" title="Individual training">
            <label htmlFor="focus" className="ui-muted">
              <Dumbbell size={14} aria-hidden="true" /> Focus for this player
            </label>
            <select
              id="focus"
              className="ui-select"
              value={
                focus.kind === "role"
                  ? `role:${focus.roleId}`
                  : focus.kind === "attrGroup"
                    ? `group:${focus.group}`
                    : "none"
              }
              onChange={(e) => {
                // The option value encodes the choice, e.g. "role:poacher" or "group:mental".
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
                      {r.name} ({player.roleFamiliarity[r.id] ?? 0}% known)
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
            <p className="ui-muted">
              {slotIndex >= 0
                ? `Starting as ${club.tactics.lineup[slotIndex] ? ROLES[club.tactics.lineup[slotIndex]!.roleId].name.toLowerCase() : ""}.`
                : "Not in your starting XI."}{" "}
              Progress depends on his age, professionalism and morale.
            </p>
          </Card>
        </div>
      )}
    </PageFrame>
  );
}
