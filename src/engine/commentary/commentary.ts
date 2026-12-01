/**
 * Structured match events → commentary lines (docs/ARCHITECTURE.md §7.4). Because text is built
 * from the events, commentary always matches the score and stats. All lines are original.
 * Variants are chosen with a seeded RNG and recently used variants are skipped.
 */
import { rngFor } from "../core/rng.ts";
import type { ChanceType, MatchEvent, Side } from "../match/types.ts";

export type Tone = "play" | "chance" | "goal" | "card" | "injury" | "tactic" | "info";

export interface CommentaryLine {
  minute: string;
  text: string;
  tone: Tone;
  side: Side | null;
}

export interface CommentaryContext {
  seed: string;
  name: (playerId: string) => string;
  club: (side: Side) => string;
  score: () => [number, number];
}

const BUILD: Record<ChanceType, string[]> = {
  open: [
    "{a} threads it into {s} on the edge of the area…",
    "Neat interplay from {club}, and {s} has a sight of goal…",
    "{a} picks out {s} in space…",
    "{club} work it patiently into the box. {s} shapes to shoot…",
  ],
  cross: [
    "{a} whips a cross in from the flank… {s} rises…",
    "In comes the cross from {a}, and {s} attacks it…",
    "{a} hangs it up at the far post for {s}…",
  ],
  through: [
    "{a} slides a pass in behind and {s} is away!",
    "Brilliant ball from {a}! {s} races clear…",
    "{s} times his run perfectly onto {a}'s pass…",
  ],
  long: [
    "{s} has a go from distance…",
    "Space opens up 25 yards out and {s} lets fly…",
    "{s} tries his luck from range…",
  ],
  counter: [
    "{club} break at speed! {s} is driving forward…",
    "Turnover, and {club} are off! {a} finds {s}…",
    "A lightning counter from {club}, {s} bearing down on goal…",
  ],
  corner: [
    "The corner is swung in… {s} gets his head to it…",
    "Corner to {club}. It's flicked on and {s} is there…",
    "From the corner, {s} climbs highest…",
  ],
  freeKick: ["{s} stands over the free kick…", "Free kick in a dangerous area. {s} steps up…"],
  penalty: [
    "Penalty to {club}! {s} places the ball on the spot…",
    "{s} to take the penalty for {club}…",
  ],
};

const OUTCOME: Record<string, string[]> = {
  goal: [
    "GOAL! {s} scores! {home} {hg}–{ag} {away}.",
    "IT'S IN! {s} finds the net. {home} {hg}–{ag} {away}.",
    "GOAL for {club}! {s} makes no mistake. {home} {hg}–{ag} {away}.",
  ],
  saved: [
    "…but {k} gets down well to save.",
    "…straight at {k}.",
    "…and {k} pushes it round the post.",
    "…a fine stop from {k}!",
  ],
  blocked: [
    "…blocked by a desperate defender.",
    "…charged down before it reaches goal.",
    "…deflected away for a corner.",
  ],
  wide: ["…dragged wide of the post.", "…past the far post.", "…well off target."],
  over: ["…over the bar.", "…sails over the crossbar.", "…high and wide."],
  post: ["…off the post! So close!", "…crashes against the woodwork!"],
};

const SPELL: Record<string, string[]> = {
  possession: [
    "{club} keep the ball well, probing for an opening.",
    "Patient possession from {club}.",
    "{club} are dominating the ball.",
  ],
  pressing: [
    "{club} press high and force a hurried clearance.",
    "{club} hunt in packs, giving no time on the ball.",
  ],
  direct: [
    "{club} go long early, looking for second balls.",
    "Another direct ball forward from {club}.",
  ],
  wide: ["{club} try to stretch play down the flanks.", "{club} work it wide again."],
  defending: [
    "A scrappy spell in midfield.",
    "Neither side can get a grip on the game.",
    "Lots of effort, little quality at the moment.",
  ],
};

export function createCommentator(ctx: CommentaryContext) {
  const recent = new Map<string, number[]>();
  let n = 0;

  const choose = (key: string, variants: string[]): string => {
    const rng = rngFor(ctx.seed, "commentary", n++);
    const used = recent.get(key) ?? [];
    const options = variants.map((_, i) => i).filter((i) => !used.includes(i));
    const i = options.length > 0 ? rng.pick(options) : rng.int(0, variants.length - 1);
    recent.set(key, [...used, i].slice(-Math.max(1, variants.length - 1)));
    return variants[i]!;
  };

  const fill = (t: string, vars: Record<string, string>) =>
    t.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? "");

  return function linesFor(e: MatchEvent): CommentaryLine[] {
    const minute = e.added > 0 ? `${e.minute}+${e.added}'` : `${e.minute}'`;
    const [hg, ag] = ctx.score();
    const base = { home: ctx.club("home"), away: ctx.club("away"), hg: String(hg), ag: String(ag) };
    switch (e.kind) {
      case "kickoff":
        return [
          {
            minute,
            text: `We're under way. ${base.home} v ${base.away}.`,
            tone: "info",
            side: null,
          },
        ];
      case "halfTime":
        return [
          {
            minute,
            text: `Half-time: ${base.home} ${hg}–${ag} ${base.away}.`,
            tone: "info",
            side: null,
          },
        ];
      case "fullTime":
        return [
          {
            minute,
            text: `Full-time: ${base.home} ${hg}–${ag} ${base.away}.`,
            tone: "info",
            side: null,
          },
        ];
      case "chance": {
        const vars = {
          ...base,
          club: ctx.club(e.side),
          s: ctx.name(e.shooterId),
          a: e.assisterId ? ctx.name(e.assisterId) : "a teammate",
          k: e.keeperId ? ctx.name(e.keeperId) : "the keeper",
        };
        const build = fill(choose(`b-${e.chanceType}`, BUILD[e.chanceType]), vars);
        const result = fill(choose(`o-${e.outcome}`, OUTCOME[e.outcome]!), vars);
        return [
          { minute, text: build, tone: "chance", side: e.side },
          { minute, text: result, tone: e.outcome === "goal" ? "goal" : "chance", side: e.side },
        ];
      }
      case "corner":
        return [];
      case "foul":
        return [];
      case "card": {
        const who = ctx.name(e.playerId);
        const text =
          e.card === "yellow"
            ? `Yellow card for ${who} (${ctx.club(e.side)}).`
            : e.card === "secondYellow"
              ? `Second yellow! ${who} is sent off. ${ctx.club(e.side)} are down to ten.`
              : `RED CARD! ${who} is sent off for ${ctx.club(e.side)}.`;
        return [{ minute, text, tone: "card", side: e.side }];
      }
      case "injury":
        return [
          {
            minute,
            text: `${ctx.name(e.playerId)} is down and receiving treatment. It doesn't look good.`,
            tone: "injury",
            side: e.side,
          },
        ];
      case "sub": {
        const why = e.reason === "injury" ? " (injury)" : "";
        return [
          {
            minute,
            text: `Substitution, ${ctx.club(e.side)}: ${ctx.name(e.onId)} replaces ${ctx.name(e.offId)}${why}.`,
            tone: "tactic",
            side: e.side,
          },
        ];
      }
      case "tactic":
        return [
          { minute, text: `${ctx.club(e.side)} ${e.description}.`, tone: "tactic", side: e.side },
        ];
      case "spell":
        return [
          {
            minute,
            text: fill(choose(`s-${e.phase}`, SPELL[e.phase]!), { club: ctx.club(e.side) }),
            tone: "play",
            side: e.side,
          },
        ];
    }
  };
}
