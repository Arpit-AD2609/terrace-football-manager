/**
 * Minute-by-minute match simulator (docs/ARCHITECTURE.md section 7).
 *
 * Each tick (one match minute):
 *   possession → attack attempt → (turnover / counter) → chance → shooter → shot outcome,
 *   plus fouls, cards, condition drain, injuries and (for auto-managed sides) substitutions.
 * Every tick draws from its own seeded stream, so the same inputs and the same in-match
 * changes always give the same match.
 *
 * Constants marked TUNED are calibrated with the season harness (tools/harness) against
 * the real 2025/26 Premier League averages in docs/PRODUCT.md section 6.
 */
import { clamp, sigmoid } from "../core/math.ts";
import { rngFor, type Rng } from "../core/rng.ts";
import type { Player } from "../model/types.ts";
import { roleRating } from "../ratings/roleRating.ts";
import { FORMATIONS, type Lane } from "../tactics/formations.ts";
import { ROLES } from "../tactics/roles.ts";
import type { Instructions } from "../tactics/styles.ts";
import {
  other,
  type ChanceType,
  type MatchEvent,
  type MatchInput,
  type MatchOutcome,
  type MatchState,
  type OnPitch,
  type PlayerMatchOutcome,
  type ShotOutcome,
  type Side,
  type SideState,
  type TacticalChange,
  type Units,
} from "./types.ts";

// ---------------------------------------------------------------------------------------------
// Constants (TUNED)
// ---------------------------------------------------------------------------------------------
export const ENGINE = {
  possessionK: 1.8,
  homeControl: 1.05,
  homeChanceLogit: 0.28,
  attackBase: 0.53,
  chanceLogitBase: -0.76,
  chanceQualitySlope: 0.13,
  presenceSlope: 0.45,
  turnoverBase: 0.06,
  breakBase: 0.05,
  counterChance: 0.22,
  penaltyShare: 0.02,
  foulBase: 0.115,
  yellowPerFoul: 0.25,
  redPerFoul: 0.002,
  cornerAfterSave: 0.4,
  cornerAfterBlock: 0.6,
  cornerChance: 0.22,
  freeKickShot: 0.05,
  injuryHazard: 0.00006,
  drainPerMinute: 0.3,
  xgBase: {
    open: 0.095,
    cross: 0.08,
    through: 0.21,
    long: 0.033,
    counter: 0.15,
    corner: 0.07,
    freeKick: 0.06,
    penalty: 0.76,
  } as Record<ChanceType, number>,
  /** Leading teams sit back a little: realistic game-state effect (more 0-0/1-1, fewer blowouts). */
  leadDampen: 0.78,
  levelLateDampen: 0.8,
};

const LINE_DEF_WEIGHT: Record<string, number> = {
  GK: 0,
  DEF: 1,
  DM: 0.75,
  MID: 0.45,
  AM: 0.2,
  FWD: 0.1,
};
const LINE_ATT_WEIGHT: Record<string, number> = {
  GK: 0,
  DEF: 0.15,
  DM: 0.3,
  MID: 0.6,
  AM: 0.9,
  FWD: 1,
};

function laneShare(playerLane: Lane, lane: Lane): number {
  if (playerLane === lane) return 1;
  if (playerLane === "C") return 0.35;
  if (lane === "C") return 0.3;
  return 0;
}

// ---------------------------------------------------------------------------------------------
// Player strength
// ---------------------------------------------------------------------------------------------
export const conditionFactor = (condition: number): number =>
  0.78 + (0.22 * clamp(condition, 0, 100)) / 100;
export const moraleFactor = (morale: number): number => 0.92 + (0.16 * clamp(morale, 0, 100)) / 100;

function effFactor(state: MatchState, side: SideState, p: Player): number {
  let f = conditionFactor(p.state.condition) * moraleFactor(p.state.morale);
  f *= 0.92 + (0.08 * clamp(side.input.familiarity, 0, 100)) / 100;
  for (const m of p.state.perfMods) f *= m.value;
  if (state.input.bigGame)
    f *= 1 + (p.personality.bigGameNerve - 10) * 0.004 * side.input.mods.bigGame;
  return f * (1 + side.input.prepBonus);
}

const passQ = (p: Player) =>
  p.attrs.passing * 0.35 +
  p.attrs.vision * 0.2 +
  p.attrs.firstTouch * 0.2 +
  p.attrs.decisions * 0.15 +
  p.attrs.composure * 0.1;
const defQ = (p: Player) =>
  p.attrs.tackling * 0.3 +
  p.attrs.marking * 0.3 +
  p.attrs.positioning * 0.25 +
  p.attrs.strength * 0.075 +
  p.attrs.heading * 0.075;
const pressQ = (p: Player) =>
  p.attrs.workRate * 0.4 + p.attrs.stamina * 0.3 + p.attrs.pace * 0.2 + p.attrs.aggression * 0.1;
const gkQ = (p: Player) =>
  p.attrs.reflexes * 0.3 +
  p.attrs.handling * 0.2 +
  p.attrs.oneOnOnes * 0.2 +
  p.attrs.aerialReach * 0.1 +
  p.attrs.commandOfArea * 0.1 +
  p.attrs.positioning * 0.1;
const aerialQ = (p: Player) =>
  p.attrs.heading * 0.45 + p.attrs.jumping * 0.35 + p.attrs.strength * 0.2;

export function computeUnits(state: MatchState, side: SideState): Units {
  const lanes: Lane[] = ["L", "C", "R"];
  const attackQ = { L: 0, C: 0, R: 0 };
  const attackW = { L: 0, C: 0, R: 0 };
  const defenceQ = { L: 0, C: 0, R: 0 };
  const defenceW = { L: 0, C: 0, R: 0 };
  let control = 0;
  let press = 0;
  let gk = 4;
  const aerials: number[] = [];
  let delivery = 6;
  const ins = side.instructions;
  const mentality = ins.mentality - 3;

  for (const op of side.onPitch) {
    const p = op.player;
    const eff = effFactor(state, side, p);
    if (op.position === "GK") {
      gk = gkQ(p) * eff * (op.player.naturalPosition === "GK" ? 1 : 0.4);
      continue;
    }
    const role = ROLES[op.roleId].behaviour;
    const rr = roleRating(p, op.roleId, op.position) * eff;
    control += role.involvement * passQ(p) * eff;
    press += role.pressing * pressQ(p) * eff;
    aerials.push(aerialQ(p) * eff);
    delivery = Math.max(delivery, p.attrs.crossing * eff);

    const attWeight =
      (role.creation + role.shooting + role.runsInBehind) *
      (LINE_ATT_WEIGHT[op.line] ?? 0.5) *
      (1 + 0.15 * mentality);
    const defWeight =
      role.defensiveCover *
      (LINE_DEF_WEIGHT[op.line] ?? 0.5) *
      (1 - 0.07 * mentality) *
      (1 + 0.07 * (3 - ins.line));
    for (const lane of lanes) {
      const share = laneShare(op.lane, lane);
      if (share === 0) continue;
      attackQ[lane] += rr * attWeight * share;
      attackW[lane] += attWeight * share;
      defenceQ[lane] += defQ(p) * eff * defWeight * share * side.input.mods.defence;
      defenceW[lane] += defWeight * share;
    }
  }
  for (const lane of lanes) {
    attackQ[lane] = attackW[lane] > 0 ? attackQ[lane] / attackW[lane] : 0;
    defenceQ[lane] = defenceW[lane] > 0 ? defenceQ[lane] / defenceW[lane] : 0;
  }
  aerials.sort((a, b) => b - a);
  const aerial =
    aerials.slice(0, 4).reduce((a, b) => a + b, 0) / Math.max(1, Math.min(4, aerials.length));
  // Long balls lose possession more often; patient play keeps it.
  control *= 1 - 0.05 * (ins.directness - 3);
  control *= 1 + 0.02 * (3 - ins.tempo);
  press *= (1 + 0.25 * (ins.pressing - 3)) * (1 + 0.08 * (ins.line - 3));
  return {
    control: Math.max(control, 1),
    attackQ,
    attackW,
    defenceQ,
    defenceW,
    gk,
    press: press / 11,
    aerial,
    delivery,
  };
}

function units(state: MatchState, side: SideState): Units {
  if (!side.units) side.units = computeUnits(state, side);
  return side.units;
}

// ---------------------------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------------------------
function createSide(input: MatchInput["home"]): SideState {
  const formation = FORMATIONS[input.tactics.formationId];
  const byId = new Map(input.players.map((p) => [p.id, p]));
  const onPitch: OnPitch[] = [];
  input.tactics.lineup.forEach((entry, i) => {
    const slot = formation.slots[i];
    const p = entry.playerId ? byId.get(entry.playerId) : undefined;
    if (!slot || !p) return;
    onPitch.push({
      player: p,
      slotIndex: i,
      roleId: entry.roleId,
      position: slot.position,
      lane: slot.lane,
      line: slot.line,
      enteredAt: 0,
    });
  });
  const bench = input.tactics.subs.map((id) => byId.get(id)).filter((p): p is Player => !!p);
  const minutes = new Map<string, number>();
  const rating = new Map<string, number>();
  for (const op of onPitch) {
    minutes.set(op.player.id, 0);
    rating.set(op.player.id, 0);
  }
  return {
    input,
    instructions: { ...input.tactics.instructions },
    onPitch,
    bench,
    usedIds: new Set(onPitch.map((o) => o.player.id)),
    subsUsed: 0,
    windowsUsed: 0,
    lastWindowTick: -1,
    yellow: new Set(),
    sentOff: new Set(),
    injuredOff: new Set(),
    goals: 0,
    shots: 0,
    onTarget: 0,
    corners: 0,
    fouls: 0,
    xg: 0,
    possessionTicks: 0,
    units: null,
    rating,
    minutes,
    injured: new Set(),
  };
}

export function createMatch(input: MatchInput, seed: string): MatchState {
  const rng = rngFor(seed, "match", input.id, "setup");
  const firstHalfEnd = 45 + rng.int(1, 4);
  const totalTicks = firstHalfEnd + 45 + rng.int(3, 7);
  return {
    input,
    seed,
    tick: 0,
    firstHalfEnd,
    totalTicks,
    sides: { home: createSide(input.home), away: createSide(input.away) },
    events: [],
    finished: false,
    quietTicks: 0,
  };
}

/** Display minute for a tick: 45+2 in first-half stoppage, 90+4 in second-half stoppage. */
export function clockOf(state: MatchState, tick: number): { minute: number; added: number } {
  if (tick <= state.firstHalfEnd)
    return tick <= 45 ? { minute: tick, added: 0 } : { minute: 45, added: tick - 45 };
  const second = 45 + (tick - state.firstHalfEnd);
  return second <= 90 ? { minute: second, added: 0 } : { minute: 90, added: second - 90 };
}

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------
function rate(side: SideState, id: string, delta: number): void {
  side.rating.set(id, (side.rating.get(id) ?? 0) + delta);
}

function keeper(side: SideState): OnPitch | undefined {
  return side.onPitch.find((o) => o.position === "GK");
}

function pickWeighted(rng: Rng, items: OnPitch[], weight: (o: OnPitch) => number): OnPitch | null {
  if (items.length === 0) return null;
  const i = rng.weightedIndex(items.map(weight));
  return i < 0 ? null : (items[i] ?? null);
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

function emit(state: MatchState, event: DistributiveOmit<MatchEvent, "minute" | "added">): void {
  const clock = clockOf(state, state.tick);
  state.events.push({ ...clock, ...event } as MatchEvent);
}

// ---------------------------------------------------------------------------------------------
// One tick
// ---------------------------------------------------------------------------------------------
function chooseLane(rng: Rng, att: Units, ins: Instructions): Lane {
  const wide = 1 + 0.25 * (ins.width - 3);
  const w = [
    att.attackQ.L * att.attackW.L * wide,
    att.attackQ.C * att.attackW.C,
    att.attackQ.R * att.attackW.R * wide,
  ];
  const i = rng.weightedIndex(w);
  return (["L", "C", "R"] as const)[i < 0 ? 1 : i] ?? "C";
}

function chooseChanceType(rng: Rng, lane: Lane, att: SideState, def: SideState): ChanceType {
  const a = att.instructions;
  const d = def.instructions;
  const runners = att.onPitch.reduce(
    (s, o) => s + ROLES[o.roleId].behaviour.runsInBehind * (o.player.attrs.pace / 12),
    0,
  );
  const weights: Record<
    Exclude<ChanceType, "counter" | "corner" | "freeKick" | "penalty">,
    number
  > = {
    open: 0.5,
    cross: lane === "C" ? 0.05 : 0.34 * (1 + 0.2 * (a.width - 3)) * (1 + 0.15 * (a.directness - 3)),
    through: 0.1 * (runners / 1.5) * (1 + 0.2 * (d.line - 3)) * (1 + 0.1 * (a.directness - 3)),
    long: 0.16 * (1 - 0.12 * (d.line - 3)) * (1 + 0.1 * (3 - d.mentality)),
  };
  const keys = Object.keys(weights) as (keyof typeof weights)[];
  return rng.weighted(
    keys,
    keys.map((k) => weights[k]),
  );
}

function shooterWeight(o: OnPitch, type: ChanceType, lane: Lane): number {
  if (o.position === "GK") return 0;
  const b = ROLES[o.roleId].behaviour;
  const p = o.player.attrs;
  const laneW = laneShare(o.lane, lane) + 0.15;
  switch (type) {
    case "cross":
    case "corner":
      return (
        (b.shooting + 0.2 + (o.line === "DEF" && type === "corner" ? 0.5 : 0)) *
        (p.heading + p.jumping) *
        laneW
      );
    case "long":
      return (b.shooting + b.involvement * 0.5) * p.longShots * laneW;
    case "through":
      return (b.runsInBehind + 0.05) * (p.pace + p.offTheBall) * laneW;
    case "freeKick":
      return (b.creation + 0.1) * (p.longShots + p.crossing);
    default:
      return (
        (b.shooting + 0.05) *
        (p.finishing + p.offTheBall * 0.5) *
        laneW *
        (LINE_ATT_WEIGHT[o.line] ?? 0.5)
      );
  }
}

function assisterWeight(o: OnPitch, type: ChanceType, lane: Lane, shooterId: string): number {
  if (o.player.id === shooterId || o.position === "GK") return 0;
  const b = ROLES[o.roleId].behaviour;
  const p = o.player.attrs;
  if (type === "cross") return (b.creation + 0.05) * p.crossing * (o.lane === lane ? 1.5 : 0.4);
  if (type === "through") return (b.creation + 0.05) * (p.passing + p.vision);
  return (
    (b.creation + 0.05) *
    (p.passing + p.vision + p.dribbling * 0.5) *
    (laneShare(o.lane, lane) + 0.3)
  );
}

function shotSkill(p: Player, type: ChanceType): number {
  const a = p.attrs;
  switch (type) {
    case "cross":
    case "corner":
      return a.heading * 0.6 + a.jumping * 0.2 + a.composure * 0.2;
    case "long":
    case "freeKick":
      return a.longShots * 0.7 + a.composure * 0.15 + a.finishing * 0.15;
    case "penalty":
      return a.finishing * 0.5 + a.composure * 0.5;
    default:
      return a.finishing * 0.65 + a.composure * 0.2 + a.firstTouch * 0.15;
  }
}

function keeperSkill(side: SideState, type: ChanceType, eff: number): number {
  const k = keeper(side);
  if (!k) return 2;
  const a = k.player.attrs;
  const base =
    type === "through" || type === "counter"
      ? a.oneOnOnes * 0.5 + a.reflexes * 0.3 + a.positioning * 0.2
      : type === "cross" || type === "corner"
        ? a.aerialReach * 0.35 + a.commandOfArea * 0.25 + a.reflexes * 0.4
        : a.reflexes * 0.55 + a.handling * 0.25 + a.positioning * 0.2;
  return base * (k.player.naturalPosition === "GK" ? 1 : 0.35) * eff;
}

function takeShot(
  state: MatchState,
  rng: Rng,
  attSide: Side,
  type: ChanceType,
  lane: Lane,
  qualityDiff: number,
  forcedShooter?: OnPitch,
): void {
  const att = state.sides[attSide];
  const def = state.sides[other(attSide)];
  const shooter =
    forcedShooter ?? pickWeighted(rng, att.onPitch, (o) => shooterWeight(o, type, lane));
  if (!shooter) return;
  const assister =
    type === "penalty" || type === "freeKick" || (type === "long" && rng.chance(0.4))
      ? null
      : pickWeighted(rng, att.onPitch, (o) => assisterWeight(o, type, lane, shooter.player.id));

  let xg = ENGINE.xgBase[type];
  if (type !== "penalty") {
    xg *=
      Math.exp(0.045 * qualityDiff) * Math.exp(rng.normal(0, 0.45)) * att.input.mods.chanceQuality;
    if (type === "corner" || type === "freeKick") xg *= att.input.mods.setPieces;
    xg = clamp(xg, 0.01, 0.85);
  }
  const shooterEff = effFactor(state, att, shooter.player);
  const k = keeper(def);
  const keeperEff = k ? effFactor(state, def, k.player) : 1;
  const sf = Math.exp(0.045 * (shotSkill(shooter.player, type) * shooterEff - 12));
  const gf = Math.exp(0.045 * (keeperSkill(def, type, keeperEff) - 12));
  const pGoal = clamp((xg * sf) / gf, 0.005, 0.95);

  att.shots++;
  att.xg += xg;
  let outcome: ShotOutcome;
  if (rng.chance(pGoal)) {
    outcome = "goal";
  } else {
    // Of non-goals: on target (saved), blocked, or off target.
    const onTargetShare = clamp(0.25 + 0.02 * (shotSkill(shooter.player, type) - 11), 0.15, 0.5);
    const r = rng.next();
    if (type === "penalty") outcome = r < 0.6 ? "saved" : r < 0.75 ? "post" : "wide";
    else if (r < onTargetShare) outcome = "saved";
    else if (r < onTargetShare + (type === "long" ? 0.35 : 0.24)) outcome = "blocked";
    else if (r < onTargetShare + 0.27) outcome = "post";
    else outcome = rng.chance(0.55) ? "wide" : "over";
  }

  const assistId =
    outcome === "goal" ? (assister?.player.id ?? null) : (assister?.player.id ?? null);
  emit(state, {
    kind: "chance",
    side: attSide,
    chanceType: type,
    shooterId: shooter.player.id,
    assisterId: assistId,
    keeperId: k?.player.id ?? null,
    outcome,
    xg: Math.round(xg * 100) / 100,
    lane,
  });

  if (outcome === "goal") {
    att.goals++;
    att.onTarget++;
    rate(att, shooter.player.id, 1.0);
    if (assister) rate(att, assister.player.id, 0.6);
    for (const o of def.onPitch)
      if (o.line === "DEF" || o.position === "GK") rate(def, o.player.id, -0.25);
  } else if (outcome === "saved") {
    att.onTarget++;
    rate(att, shooter.player.id, 0.1);
    if (k) rate(def, k.player.id, 0.12 + xg);
    if (rng.chance(ENGINE.cornerAfterSave)) corner(state, rng, attSide);
  } else if (outcome === "blocked") {
    if (rng.chance(ENGINE.cornerAfterBlock)) corner(state, rng, attSide);
  } else {
    rate(att, shooter.player.id, -0.05);
  }
  if (assister && outcome !== "goal") rate(att, assister.player.id, 0.08);
  att.units = null;
}

function corner(state: MatchState, rng: Rng, attSide: Side): void {
  const att = state.sides[attSide];
  const def = state.sides[other(attSide)];
  att.corners++;
  emit(state, { kind: "corner", side: attSide });
  const ua = units(state, att);
  const ud = units(state, def);
  const p =
    ENGINE.cornerChance *
    (1 + 0.06 * (ua.aerial - ud.aerial)) *
    (1 + 0.03 * (ua.delivery - 12)) *
    att.input.mods.setPieces;
  if (rng.chance(clamp(p, 0.05, 0.6)))
    takeShot(state, rng, attSide, "corner", "C", ua.aerial - ud.aerial);
}

function foul(state: MatchState, rng: Rng, foulingSide: Side): void {
  const side = state.sides[foulingSide];
  const victimSide = state.sides[other(foulingSide)];
  const offender = pickWeighted(rng, side.onPitch, (o) =>
    o.position === "GK"
      ? 0.02
      : (ROLES[o.roleId].behaviour.defensiveCover + ROLES[o.roleId].behaviour.pressing) *
        (0.5 + o.player.attrs.aggression / 20),
  );
  if (!offender) return;
  const victim = pickWeighted(rng, victimSide.onPitch, (o) =>
    o.position === "GK" ? 0 : ROLES[o.roleId].behaviour.involvement + o.player.attrs.dribbling / 20,
  );
  side.fouls++;
  emit(state, {
    kind: "foul",
    side: foulingSide,
    playerId: offender.player.id,
    victimId: victim?.player.id ?? null,
  });

  const p = offender.player;
  const strict = 0.85 + rngFor(state.seed, "match", state.input.id, "referee").next() * 0.3;
  // Booked players are more careful, so second yellows are rarer than first ones.
  const booked = side.yellow.has(p.id) ? 0.4 : 1;
  const temperBoost =
    (1 + (p.attrs.aggression - 10) * 0.04) * (1 + (10 - p.personality.temperament) * 0.04) * booked;
  if (rng.chance(ENGINE.redPerFoul * temperBoost * strict)) {
    sendOff(state, foulingSide, offender, "red");
  } else if (rng.chance(ENGINE.yellowPerFoul * temperBoost * strict)) {
    if (side.yellow.has(p.id)) {
      sendOff(state, foulingSide, offender, "secondYellow");
    } else {
      side.yellow.add(p.id);
      rate(side, p.id, -0.3);
      emit(state, { kind: "card", side: foulingSide, playerId: p.id, card: "yellow" });
    }
  }
  // Dangerous free kicks.
  if (rng.chance(ENGINE.freeKickShot)) takeShot(state, rng, other(foulingSide), "freeKick", "C", 0);
}

function sendOff(
  state: MatchState,
  sideKey: Side,
  op: OnPitch,
  card: "red" | "secondYellow",
): void {
  const side = state.sides[sideKey];
  side.sentOff.add(op.player.id);
  side.onPitch = side.onPitch.filter((o) => o !== op);
  rate(side, op.player.id, -1.5);
  side.units = null;
  emit(state, { kind: "card", side: sideKey, playerId: op.player.id, card });
}

function drainAndInjuries(state: MatchState, rng: Rng, sideKey: Side): void {
  const side = state.sides[sideKey];
  const ins = side.instructions;
  for (const op of [...side.onPitch]) {
    const p = op.player;
    side.minutes.set(p.id, (side.minutes.get(p.id) ?? 0) + 1);
    const role = ROLES[op.roleId].behaviour;
    const style = 1 + 0.08 * (ins.pressing - 3) + 0.05 * (ins.tempo - 3);
    const staminaF = 1.35 - (p.attrs.stamina / 20) * 0.7;
    const drain =
      (ENGINE.drainPerMinute * (op.position === "GK" ? 0.3 : role.staminaCost) * style * staminaF) /
      side.input.mods.conditioning;
    p.state.condition = clamp(p.state.condition - drain, 0, 100);
    const hazard = ENGINE.injuryHazard * (1 + Math.max(0, 70 - p.state.condition) / 15);
    if (rng.chance(hazard)) {
      side.injured.add(p.id);
      emit(state, { kind: "injury", side: sideKey, playerId: p.id });
      // Injured players must come off; if no subs are left the side plays on with ten.
      if (!autoSub(state, sideKey, op, "injury")) {
        side.onPitch = side.onPitch.filter((o) => o !== op);
        side.injuredOff.add(p.id);
      }
    }
  }
  side.units = null;
}

/** Substitution respecting the 5-subs / 3-windows rule (half-time is a free window). */
export function canSub(state: MatchState, sideKey: Side): boolean {
  const side = state.sides[sideKey];
  if (side.subsUsed >= 5) return false;
  const atHalfTime = state.tick === state.firstHalfEnd;
  const sameWindow = side.lastWindowTick === state.tick;
  return atHalfTime || sameWindow || side.windowsUsed < 3;
}

function doSub(
  state: MatchState,
  sideKey: Side,
  off: OnPitch,
  on: Player,
  reason: "tactical" | "injury" | "tired",
  roleId = off.roleId,
): boolean {
  const side = state.sides[sideKey];
  if (!canSub(state, sideKey)) return false;
  if (!side.bench.includes(on) || side.usedIds.has(on.id)) return false;
  const atHalfTime = state.tick === state.firstHalfEnd;
  if (!atHalfTime && side.lastWindowTick !== state.tick) side.windowsUsed++;
  side.lastWindowTick = state.tick;
  side.subsUsed++;
  side.bench = side.bench.filter((p) => p !== on);
  side.usedIds.add(on.id);
  const idx = side.onPitch.indexOf(off);
  const entry: OnPitch = { ...off, player: on, roleId, enteredAt: state.tick };
  if (idx >= 0) side.onPitch[idx] = entry;
  side.minutes.set(on.id, 0);
  side.rating.set(on.id, 0);
  side.units = null;
  emit(state, { kind: "sub", side: sideKey, offId: off.player.id, onId: on.id, reason });
  return true;
}

function bestReplacement(side: SideState, op: OnPitch): Player | null {
  let best: Player | null = null;
  let bestScore = -1;
  for (const p of side.bench) {
    if (side.usedIds.has(p.id)) continue;
    if (op.position === "GK" ? p.naturalPosition !== "GK" : p.naturalPosition === "GK") continue;
    const score = roleRating(p, op.roleId, op.position) * conditionFactor(p.state.condition);
    if (score > bestScore) {
      best = p;
      bestScore = score;
    }
  }
  return best;
}

function autoSub(
  state: MatchState,
  sideKey: Side,
  op: OnPitch,
  reason: "tactical" | "injury" | "tired",
): boolean {
  const side = state.sides[sideKey];
  const replacement = bestReplacement(side, op);
  if (!replacement) return false;
  if (reason === "injury") {
    // An injured player always leaves; the engine makes the substitution for user sides too.
    const ok = doSub(state, sideKey, op, replacement, reason);
    if (ok) side.injuredOff.add(op.player.id);
    return ok;
  }
  return doSub(state, sideKey, op, replacement, reason);
}

/** AI management: substitutions and simple game-state tactical shifts. */
function aiManage(state: MatchState, sideKey: Side): void {
  const side = state.sides[sideKey];
  if (!side.input.autoManage) return;
  const t = state.tick;
  const clock = clockOf(state, t);
  const isHalfTime = t === state.firstHalfEnd;
  const windowMinute = clock.added === 0 && [60, 68, 76, 84].includes(clock.minute);
  const diff = side.goals - state.sides[other(sideKey)].goals;

  if (isHalfTime || windowMinute) {
    const candidates = side.onPitch
      .filter((o) => o.position !== "GK")
      .map((o) => ({
        o,
        need:
          (o.player.state.condition < 64 ? (70 - o.player.state.condition) / 10 : 0) +
          (side.yellow.has(o.player.id) && o.line === "DEF" && clock.minute >= 60 ? 0.6 : 0) +
          ((side.rating.get(o.player.id) ?? 0) < -0.4 && clock.minute >= 60 ? 0.8 : 0),
      }))
      .filter((c) => c.need > 0.5)
      .sort((a, b) => b.need - a.need);
    let made = 0;
    for (const { o } of candidates) {
      if (made >= 2 || !canSub(state, sideKey)) break;
      if (isHalfTime && o.player.state.condition > 55) continue;
      if (autoSub(state, sideKey, o, o.player.state.condition < 64 ? "tired" : "tactical")) made++;
    }
  }

  if (clock.added === 0 && clock.minute === 70) {
    if (diff < 0 && side.instructions.mentality < 5) {
      side.instructions = { ...side.instructions, mentality: side.instructions.mentality + 1 };
      side.units = null;
      emit(state, { kind: "tactic", side: sideKey, description: "push more players forward" });
    }
  }
  if (clock.added === 0 && clock.minute === 80 && diff > 0 && side.instructions.mentality > 1) {
    side.instructions = { ...side.instructions, mentality: side.instructions.mentality - 1 };
    side.units = null;
    emit(state, { kind: "tactic", side: sideKey, description: "drop deeper to protect the lead" });
  }
}

function tickOnce(state: MatchState): void {
  state.tick++;
  const rng = rngFor(state.seed, "match", state.input.id, state.tick);
  const home = state.sides.home;
  const away = state.sides.away;

  if (state.tick === 1) emit(state, { kind: "kickoff" });

  const uh = units(state, home);
  const ua = units(state, away);
  const ch = uh.control * ENGINE.homeControl;
  const ca = ua.control;
  const k = ENGINE.possessionK;
  const pHome = Math.pow(ch, k) / (Math.pow(ch, k) + Math.pow(ca, k));
  const attSide: Side = rng.chance(pHome) ? "home" : "away";
  const defSide = other(attSide);
  const att = state.sides[attSide];
  const def = state.sides[defSide];
  att.possessionTicks++;
  const uAtt = attSide === "home" ? uh : ua;
  const uDef = attSide === "home" ? ua : uh;
  const ins = att.instructions;

  let eventful = false;

  // Pressing turnover → possible counter-attack for the pressing side.
  const turnoverP =
    ENGINE.turnoverBase * clamp(uDef.press / Math.max(4, uAtt.control / 6), 0.3, 2.5);
  if (rng.chance(turnoverP)) {
    const counterP =
      ENGINE.counterChance *
      (1 + 0.12 * (def.instructions.tempo - 3)) *
      (1 + 0.15 * (ins.line - 3));
    if (rng.chance(counterP)) {
      const lane = chooseLane(rng, uDef, def.instructions);
      takeShot(state, rng, defSide, "counter", lane, uDef.attackQ[lane] - uAtt.defenceQ[lane]);
      eventful = true;
    }
  } else {
    const diff = att.goals - def.goals;
    const late = clockOf(state, state.tick).minute >= 75;
    // Game state: leaders sit back; level games late on get cagey (more realistic draw rate).
    const leadF = diff > 0 ? ENGINE.leadDampen : diff === 0 && late ? ENGINE.levelLateDampen : 1;
    const attemptP =
      ENGINE.attackBase * (1 + 0.12 * (ins.mentality - 3)) * (1 + 0.08 * (ins.tempo - 3)) * leadF;
    if (rng.chance(clamp(attemptP, 0.1, 0.9))) {
      const lane = chooseLane(rng, uAtt, ins);
      const qDiff = uAtt.attackQ[lane] - uDef.defenceQ[lane];
      const presence = Math.log((uAtt.attackW[lane] + 0.2) / (uDef.defenceW[lane] + 0.2));
      const logit =
        ENGINE.chanceLogitBase +
        ENGINE.chanceQualitySlope * qDiff +
        ENGINE.presenceSlope * presence -
        0.05 * (ins.tempo - 3) -
        0.04 * (ins.directness - 3) +
        (attSide === "home" ? ENGINE.homeChanceLogit : 0) -
        0.04 * (def.instructions.line - 3);
      if (rng.chance(sigmoid(logit))) {
        eventful = true;
        if (lane === "C" && rng.chance(ENGINE.penaltyShare)) {
          const taker = [...att.onPitch].sort(
            (a, b) => shotSkill(b.player, "penalty") - shotSkill(a.player, "penalty"),
          )[0];
          takeShot(state, rng, attSide, "penalty", "C", 0, taker);
        } else {
          takeShot(state, rng, attSide, chooseChanceType(rng, lane, att, def), lane, qDiff);
        }
      } else if (lane !== "C" && rng.chance(0.14)) {
        corner(state, rng, attSide);
        eventful = true;
      } else {
        // Failed attack: a quick, deep side can break into the space left behind.
        const d = def.instructions;
        const pace =
          def.onPitch.reduce(
            (sum, o) => sum + o.player.attrs.pace * ROLES[o.roleId].behaviour.runsInBehind,
            0,
          ) / 2;
        const counterP =
          ENGINE.breakBase *
          (1 + 0.3 * (d.tempo - 3)) *
          (1 + 0.25 * (ins.line - 3)) *
          (1 + 0.2 * (3 - d.mentality)) *
          clamp(pace / 12, 0.6, 1.5);
        if (rng.chance(clamp(counterP, 0, 0.2))) {
          const counterLane = chooseLane(rng, uDef, d);
          takeShot(
            state,
            rng,
            defSide,
            "counter",
            counterLane,
            uDef.attackQ[counterLane] - uAtt.defenceQ[counterLane],
          );
          eventful = true;
        }
      }
    }
  }

  // Fouls: the side without the ball commits most of them.
  const foulP = ENGINE.foulBase * (1 + 0.15 * (def.instructions.pressing - 3));
  if (rng.chance(foulP)) foul(state, rng, defSide);
  if (rng.chance(ENGINE.foulBase * 0.18)) foul(state, rng, attSide);

  drainAndInjuries(state, rng, "home");
  drainAndInjuries(state, rng, "away");
  aiManage(state, "home");
  aiManage(state, "away");

  // Flavour lines when nothing has happened for a while.
  state.quietTicks = eventful ? 0 : state.quietTicks + 1;
  if (state.quietTicks >= 4 && rng.chance(0.35)) {
    state.quietTicks = 0;
    const phase =
      att.instructions.pressing >= 4 && attSide !== "home"
        ? "pressing"
        : att.instructions.directness >= 4
          ? "direct"
          : att.instructions.width >= 4
            ? "wide"
            : pHome > 0.58 || pHome < 0.42
              ? "possession"
              : "defending";
    emit(state, { kind: "spell", side: attSide, phase });
  }

  if (state.tick === state.firstHalfEnd) {
    emit(state, { kind: "halfTime" });
    for (const sideKey of ["home", "away"] as const) {
      const boost = state.sides[sideKey].input.mods.halfTimeBoost;
      if (boost > 0)
        for (const o of state.sides[sideKey].onPitch)
          o.player.state.condition = clamp(o.player.state.condition + boost, 0, 100);
    }
  }
  if (state.tick >= state.totalTicks) {
    state.finished = true;
    emit(state, { kind: "fullTime" });
  }
}

/** Advances the match by up to `ticks` minutes and returns the new events. */
export function stepMatch(state: MatchState, ticks: number): MatchEvent[] {
  const start = state.events.length;
  for (let i = 0; i < ticks && !state.finished; i++) tickOnce(state);
  return state.events.slice(start);
}

/** Applies a user change during a pause. Returns an error message, or null on success. */
export function applyChange(
  state: MatchState,
  sideKey: Side,
  change: TacticalChange,
): string | null {
  const side = state.sides[sideKey];
  if (state.finished) return "The match is over.";
  switch (change.kind) {
    case "sub": {
      const off = side.onPitch.find((o) => o.player.id === change.offId);
      const on = side.bench.find((p) => p.id === change.onId);
      if (!off) return "That player is not on the pitch.";
      if (!on || side.usedIds.has(change.onId)) return "That player is not available on the bench.";
      if (side.subsUsed >= 5) return "You have used all five substitutions.";
      if (!canSub(state, sideKey)) return "You have used all three substitution windows.";
      if (off.position === "GK" && on.naturalPosition !== "GK")
        return "Bring on a goalkeeper to replace a goalkeeper.";
      doSub(state, sideKey, off, on, "tactical", change.roleId ?? off.roleId);
      return null;
    }
    case "instructions":
      side.input.familiarity = Math.max(
        35,
        side.input.familiarity - 4 / side.input.mods.changeImpact,
      );
      side.instructions = { ...change.instructions };
      side.units = null;
      emit(state, { kind: "tactic", side: sideKey, description: "change the team instructions" });
      return null;
    case "role": {
      const op = side.onPitch.find((o) => o.player.id === change.playerId);
      if (!op) return "That player is not on the pitch.";
      if (!ROLES[change.roleId].positions.includes(op.position))
        return "That role doesn't fit his position.";
      op.roleId = change.roleId;
      side.units = null;
      return null;
    }
    case "formation": {
      const formation = FORMATIONS[change.tactics.formationId];
      const byId = new Map(side.onPitch.map((o) => [o.player.id, o]));
      const next: OnPitch[] = [];
      change.tactics.lineup.forEach((entry, i) => {
        const slot = formation.slots[i];
        const current = entry.playerId ? byId.get(entry.playerId) : undefined;
        if (!slot || !current) return;
        next.push({
          ...current,
          slotIndex: i,
          roleId: entry.roleId,
          position: slot.position,
          lane: slot.lane,
          line: slot.line,
        });
      });
      if (next.length !== side.onPitch.length) return "The new shape must use the same players.";
      side.onPitch = next;
      side.input.familiarity = Math.max(
        30,
        side.input.familiarity - 10 / side.input.mods.changeImpact,
      );
      side.instructions = { ...change.tactics.instructions };
      side.units = null;
      emit(state, { kind: "tactic", side: sideKey, description: `switch to ${formation.name}` });
      return null;
    }
  }
}

/** Runs a whole match with both sides auto-managed (user's side included when quick-simming). */
export function quickSim(input: MatchInput, seed: string): MatchOutcome {
  const state = createMatch(input, seed);
  stepMatch(state, 200);
  return finishMatch(state);
}

export function finishMatch(state: MatchState): MatchOutcome {
  if (!state.finished) stepMatch(state, 200);
  const players: PlayerMatchOutcome[] = [];
  const goalsBy = new Map<string, number>();
  const assistsBy = new Map<string, number>();
  for (const e of state.events) {
    if (e.kind === "chance" && e.outcome === "goal") {
      goalsBy.set(e.shooterId, (goalsBy.get(e.shooterId) ?? 0) + 1);
      if (e.assisterId) assistsBy.set(e.assisterId, (assistsBy.get(e.assisterId) ?? 0) + 1);
    }
  }
  let motm: { id: string; rating: number } | null = null;
  for (const sideKey of ["home", "away"] as const) {
    const side = state.sides[sideKey];
    const opp = state.sides[other(sideKey)];
    const won = side.goals > opp.goals;
    const draw = side.goals === opp.goals;
    const rng = rngFor(state.seed, "match", state.input.id, "ratings", sideKey);
    for (const p of side.input.players) {
      const minutes = side.minutes.get(p.id);
      if (minutes === undefined) continue;
      const op = side.onPitch.find((o) => o.player.id === p.id);
      const line = op?.line ?? "MID";
      let rating =
        6.2 + (side.rating.get(p.id) ?? 0) + (won ? 0.3 : draw ? 0 : -0.25) + rng.normal(0, 0.3);
      if (opp.goals === 0 && (line === "DEF" || line === "GK") && minutes >= 60) rating += 0.5;
      if (minutes < 20) rating = 6 + (rating - 6) * 0.5;
      rating = clamp(Math.round(rating * 10) / 10, 3, 10);
      const outcome: PlayerMatchOutcome = {
        playerId: p.id,
        side: sideKey,
        minutes: Math.min(minutes, 90),
        started: state.input[sideKey].tactics.lineup.some((l) => l.playerId === p.id),
        rating,
        goals: goalsBy.get(p.id) ?? 0,
        assists: assistsBy.get(p.id) ?? 0,
        yellow: side.yellow.has(p.id),
        red: side.sentOff.has(p.id),
        injured: side.injured.has(p.id),
        conditionEnd: Math.round(p.state.condition),
      };
      players.push(outcome);
      if (!motm || rating > motm.rating) motm = { id: p.id, rating };
    }
  }
  const h = state.sides.home;
  const a = state.sides.away;
  const totalPossession = h.possessionTicks + a.possessionTicks || 1;
  return {
    homeGoals: h.goals,
    awayGoals: a.goals,
    events: state.events,
    players,
    stats: {
      possessionHome: Math.round((h.possessionTicks / totalPossession) * 100),
      shots: [h.shots, a.shots],
      onTarget: [h.onTarget, a.onTarget],
      corners: [h.corners, a.corners],
      fouls: [h.fouls, a.fouls],
      xg: [Math.round(h.xg * 100) / 100, Math.round(a.xg * 100) / 100],
    },
    motm: motm?.id ?? null,
  };
}
