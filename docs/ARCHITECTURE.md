# Terrace: architecture (draft)

Status: **approved; M1 implemented** (2026-12-01). Implements [PRODUCT.md](PRODUCT.md) revision 3. Constants are tuned with the simulation harness (section 11) and recorded in the code next to each constant. Section 16 lists where the implementation differs from the original draft.

## 1. Overview

A single-page web app with **no backend**. All game logic lives in a pure TypeScript **engine** that has no dependency on React or the browser, so it can run in the UI, in unit tests and in a Node harness that simulates thousands of seasons.

```
 ┌───────────── build time (Node, local) ─────────────┐        ┌──────────────── browser ────────────────┐
 │ transfermarkt CSVs ──► tools/import ──► facts.json │        │  React UI (screens, components)         │
 │                                     │              │        │        │ commands        ▲ snapshots     │
 │ tools/generate (seeded) ──► facts ──┤              │        │        ▼                 │               │
 │                                     ▼              │        │  GameStore (useSyncExternalStore)       │
 │                       engine/ratings ──► pack.json ─┼──────► │        │                                 │
 └────────────────────────────────────────────────────┘ load   │        ▼                                 │
                                                               │  ENGINE (pure TS): week loop, match,     │
 ┌──── Node harness ────┐                                      │  training, morale, events, finance, …    │
 │ tools/harness ──► ENGINE (1,000+ seasons) ──► metrics │    │        │                                 │
 └──────────────────────┘                                      │        ▼                                 │
                                                               │  IndexedDB: saves, imported packs        │
                                                               └──────────────────────────────────────────┘
```

## 2. Technology choices

### 2.1 Options considered

|                              | A. Browser-only SPA (**chosen**) | B. Next.js + PostgreSQL | C. React + FastAPI + DB |
| ---------------------------- | -------------------------------- | ----------------------- | ----------------------- |
| Fits single-player, offline  | Yes                              | Needs a running server  | Needs a running server  |
| Hosting                      | Any static host, free            | Server + DB             | Server + DB             |
| Engine testable in isolation | Yes (pure TS)                    | Yes                     | Yes (Python)            |
| One language end to end      | Yes                              | Yes                     | No                      |
| SQL practice                 | Low (only in analysis)           | High                    | High                    |
| Future online features       | Add a backend later              | Ready                   | Ready                   |

**Why A:** a career save is one document owned by one player, and the main workload is CPU simulation, not shared data. A server would add latency, cost and setup without benefit. If online leagues come later, the pure engine can move to a server unchanged.

### 2.2 Stack and versions (checked on npm, 2026-12-01)

| Concern       | Choice                                     | Version           | Reason                                                                                                      |
| ------------- | ------------------------------------------ | ----------------- | ----------------------------------------------------------------------------------------------------------- |
| Language      | TypeScript                                 | **6.0.x** (not 7) | typescript-eslint 8.74 requires `<6.1`                                                                      |
| UI            | React + react-dom                          | 19.3              | Known stack; good for dense, stateful screens                                                               |
| Build/dev     | Vite + @vitejs/plugin-react                | 8.4 / 6.3         | Fast, simple static build                                                                                   |
| Unit tests    | Vitest                                     | 5.1               | Shares the Vite config                                                                                      |
| E2E           | @playwright/test                           | 1.65.1 (pinned)   | Matches the cached browser in this environment                                                              |
| Lint/format   | ESLint 10 + typescript-eslint 8 + Prettier | —                 | Workspace convention                                                                                        |
| Validation    | Zod                                        | 4.6               | Validates data packs and **imported save files** (untrusted input)                                          |
| Storage       | IndexedDB via `idb`                        | 8.0               | Saves grow to several MB across seasons; localStorage (~5 MB, synchronous) is too small and blocks the page |
| Tools/harness | Node 26 running `.ts` directly             | 26.13             | No extra build step for scripts (verified)                                                                  |

**Deliberately not used:** a state library (a ~40-line store on `useSyncExternalStore` is enough), a router library (a hash-based screen switcher; a game has a handful of screens and no SEO), CSS frameworks (the retro look is custom CSS with variables), a CSV library (a small, tested parser in `tools/`), and Web Workers (added only if profiling misses the performance targets).

## 3. Repository layout

```
terrace/
├── src/
│   ├── engine/              # pure TS, no DOM/React imports (lint-enforced)
│   │   ├── core/            # rng, ids, math helpers, constants
│   │   ├── model/           # types: Player, Club, Manager, GameState, …
│   │   ├── pack/            # data-pack schema (Zod) + loader
│   │   ├── ratings/         # facts → attributes, role ratings, overall
│   │   ├── tactics/         # formations, roles, styles, fit, familiarity
│   │   ├── match/           # match simulator (stepper) + player ratings
│   │   ├── commentary/      # structured events → text (templates)
│   │   ├── people/          # morale, personality, conversations
│   │   ├── training/        # weekly training and development
│   │   ├── fitness/         # condition, injuries
│   │   ├── events/          # event templates, scheduler, effects
│   │   ├── finance/         # revenue, costs, ledger, rules, budgets
│   │   ├── manager/         # attributes, potential, XP, skill tree, modifiers
│   │   ├── season/          # fixtures, table, stats, suspensions, awards
│   │   ├── ai/              # AI club decisions (selection, training, events)
│   │   ├── game/            # commands + week pipeline (the public engine API)
│   │   └── save/            # save schema, versioning, migrations
│   ├── ui/
│   │   ├── store/           # GameStore, persistence adapter (IndexedDB)
│   │   ├── screens/         # Title, NewCareer, Home, Squad, Player, Tactics, Training, Inbox, Match, Fixtures, Table, Finance, Manager, SeasonEnd
│   │   ├── components/      # DataTable, AttrBar, Panel, Nav, Dialog, …
│   │   └── styles/
│   └── data/fictional-pack.json   # generated, committed
├── tools/
│   ├── import-tm/           # transfermarkt CSVs → facts.json (local only)
│   ├── generate/            # seeded fictional clubs/players/names → facts.json
│   ├── build-pack/          # facts.json → pack.json (uses engine/ratings)
│   └── harness/             # season simulations + metric checks
├── e2e/                     # Playwright tests (fictional pack)
├── data-local/              # gitignored: raw downloads, real pack
└── docs/
```

The fictional and real packs go through **the same** `build-pack` step and the same ratings code, so both are generated consistently.

## 4. Domain model (core types, abbreviated)

```ts
type AttrKey =
  | "finishing"
  | "longShots"
  | "passing"
  | "crossing"
  | "dribbling"
  | "firstTouch"
  | "tackling"
  | "marking"
  | "heading" // technical
  | "vision"
  | "decisions"
  | "positioning"
  | "offTheBall"
  | "composure"
  | "workRate"
  | "aggression" // mental
  | "pace"
  | "stamina"
  | "strength"
  | "jumping" // physical
  | "handling"
  | "reflexes"
  | "oneOnOnes"
  | "aerialReach"
  | "commandOfArea"
  | "distribution"; // GK

type Position =
  "GK" | "CB" | "LB" | "RB" | "LWB" | "RWB" | "DM" | "CM" | "AM" | "LM" | "RM" | "LW" | "RW" | "ST";

interface Player {
  id: string;
  name: string;
  birthDate: string;
  nationality: string;
  foot: "L" | "R" | "B";
  heightCm: number;
  positions: Partial<Record<Position, number>>; // 0–20 proficiency
  attrs: Record<AttrKey, number>; // 1–20, stored with 1 decimal for growth
  personality: {
    professionalism;
    temperament;
    adaptability;
    bigGameNerve;
    resilience;
    ego: number;
  };
  potential: number; // hidden, 1–200 ability scale
  roleFamiliarity: Partial<Record<RoleId, number>>; // 0–100
  state: {
    morale: number /* 0–100 */;
    moraleLog: MoraleEntry[];
    condition: number;
    injury?: Injury;
    absence?: Absence;
    suspensionMatches: number;
    yellows: number;
    status: SquadStatus;
  };
  contract?: Contract; // M2
  clubId: string;
  real: boolean; // `real` drives the sensitive-event policy
}

interface Club {
  id;
  name;
  shortName;
  tier: Tier;
  reputation: number;
  stadiumCapacity: number;
  finance: ClubFinance;
  tactics: TeamTactics;
  familiarity: { formation: number; style: number };
  board: { confidence: number; objective: Objective; relationship: number };
  aiProfile?: AiProfile;
}

interface Manager {
  name;
  background;
  philosophy;
  personality;
  attrs: Record<ManagerAttr, number>;
  potentialTier: PotentialTier /* hidden */;
  xp: number;
  skillPoints: number;
  perks: PerkId[];
  reputation: number;
  hintRange: [PotentialTier, PotentialTier];
  clubId: string | null;
  history: CareerEntry[];
}

interface GameState {
  version: number;
  seed: string;
  packId: string;
  season: SeasonState;
  week: number;
  phase: "preseason" | "inSeason" | "seasonEnd";
  clubs: Record<string, Club>;
  players: Record<string, Player>;
  manager: Manager;
  competitions: Competition[];
  inbox: InboxItem[];
  activeEvents: ActiveEvent[];
  ledger: LedgerEntry[];
  stats: SeasonStats;
  history: SeasonSummary[];
}
```

Everything the game needs is inside `GameState`. The data pack is used only to create a new career; saves never depend on a pack file still being available.

## 5. Data pipeline and ratings model

### 5.1 Facts (shared input for real and fictional data)

`facts.json` holds only facts per player: name, DOB, nationality, foot, height, sub-position, club, start-of-season market value, previous-season minutes/goals/assists/cards (when known). Clubs: name, stadium capacity, squad value.

- **Real (tools/import-tm):** reads `games`, `appearances`, `players`, `player_valuations`, `clubs` from `data-local/raw/` (the user downloads them; the script prints the URLs). Rules: squad = first PL club with an appearance before 2026-01-01; market value = latest valuation on or before 2025-09-01, otherwise the position median for the player's age band; previous-season stats come from 2024/25 appearances in any competition in the dataset.
- **Fictional (tools/generate):** a seeded generator produces 20 PL-level clubs (and 24 second-division clubs in M2), names from our own hand-written name lists (committed, original), market values sampled to match the real distribution's shape (median ~€18m for PL level).

### 5.2 Facts → attributes (engine/ratings)

1. **Ability level** `A` (1–200 scale, shown to the user as an overall 1–100):
   `A = 125 + 36 · log10(marketValue / €20m)` (an **absolute** scale: €1m → 78, €5m → 103, €20m → 125, €100m → 150), adjusted by age (value overrates teenagers' current ability: `−8` at 18, `0` from 23 to 29, `+4` from 32, since veterans' value underrates ability) and lightly by previous-season minutes (`±6`). The first draft used a percentile within the pack, which stretched every league from worst to best and made the bottom club far too weak (9 points a season in calibration).
2. **Position template:** each sub-position has an attribute profile (offsets from the mean). For example, CB: tackling +4, marking +4, heading +4, strength +3, finishing −5, dribbling −3.
3. **Attributes:** `attr = clamp(1, 20, base(A) + template[pos][attr] + noise + nudges)`, where `base(A)` maps A to a mean (A 60 → 7, A 170 → 15), `noise ~ N(0, 1.4)` is seeded per player and attribute, and the nudges are:
   - goals per 90 → finishing, offTheBall;
   - assists per 90 → passing, vision, crossing (wide players);
   - height → heading, jumping, aerialReach (GK) and −pace for very tall players;
   - cards per 90 → aggression +, temperament −;
   - age → pace/stamina decline from 30, decisions/composure gain with age.
4. **Personality:** seeded random values with mild links to facts (many cards → lower temperament). Ego rises with ability and market value.
5. **Potential:** `A + headroom(age)` (age ≤ 19: +20 to +60; 23: +0 to +15; 27+: 0), seeded.
6. **Secondary positions:** neighbouring positions get proficiency 8–14 (CB↔DM, LB↔LWB, AM↔CM, W↔ST), so players can be used, with a fit penalty, outside their main position.

All randomness in pack building is seeded by `(packSeed, playerId)`, so building the same facts always gives the same pack.

## 6. Tactics and role ratings

- **Formation** = 11 slots with a `Position`, a pitch zone (lane × line) and a default role.
- **Role** = key attributes with weights + match behaviour:

```ts
interface RoleDef {
  id;
  position: Position[];
  weights: Partial<Record<AttrKey, number>>; // sum = 1
  behaviour: {
    involvement: number;
    creation: number;
    shooting: number;
    pressing: number;
    defensiveCover: number;
    runsInBehind: number;
    staminaCost: number;
  };
}
```

- **Role rating** (0–20) = `Σ weights·attrs` × positionFit × familiarityFactor, where
  - `positionFit` = 1.0 at proficiency 20, down to 0.75 at proficiency ~5;
  - `familiarityFactor` = 0.9 + 0.1 · familiarity/100.
- **Effective player strength in a match** = roleRating × conditionFactor × moraleFactor × managerMods × (temporary event modifiers). Morale is limited to ±8%, condition goes from 1.0 down to 0.8 at 50% condition.
- **Style** sets team-level modifiers: possession bias, tempo (actions per minute), pressing (ball recovery ↑, condition cost ↑, space behind ↑), width (wide vs central chance share), passing directness (long-ball chance type share), defensive line (offside traps vs chances in behind).
- **Style suitability** = weighted average of the attributes each style relies on, across the XI.
- **Team familiarity** for formation and style (0–100): grows each training week (more with Tactical focus and Tactical Knowledge), grows a little per match, and drops when changed (less with Adaptability). It multiplies team unit strength between 0.92 and 1.0.

## 7. Match engine

### 7.1 Model

A **minute-by-minute probabilistic stepper**. Each minute:

1. **Unit strengths** are computed for each side from the players on the pitch: Control (midfield), Attack per lane (left/centre/right), Defence per lane, Goalkeeping, Pressing. They come from the effective strengths and role behaviours.
2. **Possession:** `P(home has the ball) = C_h^k / (C_h^k + C_a^k)` with `k ≈ 2` (tuned), adjusted by style possession bias and home advantage.
3. **Attack attempt:** with a probability set by tempo and mentality, the team in possession attacks a lane (chosen by width and where its creative roles are).
4. **Chance creation:** `p = σ(α + β·(Attack_lane − Defence_lane) + styleMods)`. A pressing defence can win the ball back early (this can lead to a counter-attack chance for them).
5. **Chance type and quality:** open play, cross/header, through ball (runsInBehind against the defensive line), long shot, counter, set piece. Each type has an xG distribution. Set pieces come from corners and fouls, and their xG is scaled by Set Pieces (manager) and heading/delivery attributes.
6. **Shooter and assister:** weighted random by role shooting/creation behaviour × relevant attributes.
7. **Shot outcome:** on target from finishing/composure (longShots for long shots); goal if `rng < xG × finisherFactor / gkFactor` (reflexes, handling, oneOnOnes, aerialReach depending on type); otherwise save, block or miss. Big-Game Nerve adjusts composure in high-stakes matches.
8. **Discipline:** foul probability from pressing and aggression; cards from temperament and referee strictness (seeded per match).
9. **Condition:** each player loses `staminaCost × styleCost / stamina` per minute. Injury hazard rises when condition is low and in Hard training weeks.
10. **AI decisions** (AI sides, and the user's side in quick-sim): substitutions for tired, injured or booked players; tactical shifts when chasing or protecting a result.

**Calibration:** α, β, k, type frequencies, xG levels and home advantage are tuned in the harness to hit the targets in PRODUCT section 6. The independence assumption of a simple Poisson model under-predicts 0-0 and 1-1 draws ([Dixon & Coles 1997](https://eprints.lancs.ac.uk/id/eprint/19492)). A small "game state" effect (the leading team becomes more cautious) adds that realism and is checked against the 0-0 share target.

### 7.2 Determinism and in-match changes

- **RNG:** a small fast PRNG (sfc32/mulberry32) seeded from a string hash. Streams are derived per purpose: `rng(seed, 'match', matchId, minute)`. Results do not depend on the order in which matches are simulated, and the same inputs always give the same match.
- A user change (substitution, role or style change) creates a new `MatchState` from minute _m_ on. Minutes after _m_ still use their own per-minute streams, so replaying the same choices gives the same result.

### 7.3 API

```ts
createMatch(input: MatchInput, seed: string): MatchState
stepMatch(state: MatchState, minutes: number): MatchEvent[]   // advances the clock
applyChange(state: MatchState, side: Side, change: TacticalChange): Result<void, ChangeError>
finishMatch(state: MatchState): MatchResult                   // ratings, stats, injuries, cards
quickSim(input: MatchInput, seed: string): MatchResult        // runs to the end with AI decisions
```

### 7.4 Commentary

The engine emits **structured events** only (`{minute, type, side, playerIds, detail}`). `commentary/` turns them into text using template variants (`"{shooter} curls it towards the far corner…"`), choosing variants with a seeded RNG and avoiding recent repeats. Because text is produced from events, the commentary always matches the score and stats. Templates are original writing.

## 8. The week pipeline (engine/game)

The UI talks to the engine only through **commands**. Each command returns a new `GameState` (the engine works on a `structuredClone` of the state, which is small enough, at under ~2 MB in M1) plus messages for the UI.

```
advanceWeek(state, userPlan):
  1. training      → familiarity, development, condition, training injuries   (all clubs)
  2. events        → roll new events, apply ongoing effects, expire old ones   (player, squad, club, finance)
  3. ai            → AI clubs: pick training, respond to events, choose XI/roles
  4. pre-match gate → stop here if the user has unanswered decisions or an invalid XI
  5. matchday      → the user's match is played interactively (or quick-simmed); all others quick-sim
  6. post-match    → table, stats, suspensions, morale (results, minutes vs status), injuries,
                     match ratings, board confidence, manager XP
  7. finance       → weekly ledger: matchday income, wages, running costs, event entries; rule checks
  8. housekeeping  → inbox messages, hints, season-end detection
```

Other commands: `newCareer(pack, managerSetup, clubId, seed)`, `setTactics`, `setTrainingPlan`, `answerEvent(eventId, choiceId)`, `talkToPlayer(playerId, topic)`, `spendSkillPoint`, `askBoard(request)`, and in M2/M3 transfer, contract and job commands. Each command validates its input and returns a typed error rather than throwing on game-rule violations.

## 9. Subsystems

### 9.1 Training and development

- Per player each week: `gain = baseRate(age) × (potential − A)/scale × professionalismF × moraleF × intensityF × managerCoachF(focus)`, spread over the focused attribute group or role familiarity.
- Hard intensity: about ×1.3 gain, ×1.6 injury hazard, more condition cost. Recovery: no gain, faster condition.
- Players aged 31+ get a weekly decline in physical attributes, which training slows down.

### 9.2 Morale and conversations

- Morale is 0–100 and shown as 5 bands. Every change is logged with a reason (shown on the player profile).
- Drift toward a baseline set by playing time vs status, results and form. Ego increases sensitivity to playing time.
- Conversations: topic × manager approach → outcome distribution depending on personality, morale and Man-Management. There is a cooldown per player.

### 9.3 Events

```ts
interface EventTemplate {
  id; category; scope: 'player' | 'squad' | 'club' | 'finance'; sensitivity: 'normal' | 'sensitive';
  when(ctx): boolean;                 // conditions (morale, age, nationality vs club country, results, finances…)
  weight(ctx): number;                // base rate × personality/morale/manager modifiers
  text: { full: TextTemplate; neutral?: TextTemplate };   // neutral required when sensitivity = 'sensitive'
  choices?: Choice[];                 // each: label, outcome table → Effect[]
  effects?: Effect[]; durationWeeks?: [min, max]; cooldownWeeks: number;
}
type Effect = { kind: 'morale' | 'condition' | 'unavailable' | 'perfModifier' | 'relationship'
  | 'boardConfidence' | 'ledger' | 'familiarity' | 'injury'; … };
```

- **Real-person policy, enforced in code:** when a `sensitive` template targets a player with `real: true`, the `neutral` text is used. A unit test ensures every sensitive template has neutral text and that no real player ever receives `full` text for one.
- A scheduler limits frequency (global and per-category cooldowns, at most N active events per club) to hit the "1 every 2–3 weeks" target.

### 9.4 Finance

- `ClubFinance { balance, revenueHistory, wageBill, budgets: { transfer, wage }, ruleState }`.
- Revenue per season by tier (TV equal share + merit by position, matchday = capacity × attendance% × ticket × home games, commercial = f(reputation)). It is booked weekly or at fixed dates so the balance moves through the season.
- **Rules:** wages/revenue ≤ 0.70 (rolling 12 months; signings blocked when over), and the 3-season loss limit by tier (warning → embargo → points deduction applied to the table).
- Finance events are ordinary event templates with `ledger` effects.

### 9.5 Manager

- The **questionnaire** maps answers to attribute deltas and cheaper skill-tree branches (a data table, so it's easy to adjust).
- **Potential tier** is rolled once at career creation: `rng(seed, 'potential')` with the PRODUCT weights. It is stored in the save but never shown. The UI receives only `hintRange`.
- **XP and skill points:** XP comes from wins weighted by underdog odds (the pre-match strength difference), milestones and the season result vs objective. XP rate and attribute caps per tier come from a table.
- **Modifiers:** one function `managerMods(manager): Mods` returns capped multipliers used by training, events, morale, the match (set pieces, in-match change strength) and finance negotiations. This is the only place manager attributes enter the engine, which makes the "max ~8–10 points per season" balance target easy to test.

### 9.6 Season and competitions

- **Fixtures:** circle method for a single round robin (19 rounds for 20 clubs), mirrored for the second half, then home/away alternation fixed (Berger tables). M1 uses this for both packs (we don't import the real calendar). It is a pure function, `generateFixtures(clubIds, seed)`, with tests for 38 rounds, 19 home and 19 away, and every pair meeting twice.
- **Table:** points → goal difference → goals scored → head-to-head points → name. Points deductions are supported.
- **M2:** `Competition` is generic (list of clubs, format, promotion/relegation rules), so the 24-club 2nd division (46 rounds plus 3rd–6th play-offs) uses the same code.

### 9.7 AI clubs

- Selection: best role ratings for their preferred formation and style, with rotation when condition is below ~80%.
- Training: a balanced plan that shifts to Recovery during busy runs.
- Events: choose options by a simple utility (morale vs availability).
- In M2: transfers by squad needs, budget and the finance rules.

## 10. Persistence and saves

- IndexedDB database `terrace`, with stores:
  - `saves` `{ id, slot, version, meta: { manager, club, season, week, updatedAt }, state }`;
  - `packs` (imported real pack, so new careers work offline).
- **Autosave** after every week (and after each match), plus 3 manual slots.
- **Export:** a JSON file `{ format: 'terrace-save', version, checksum, state }`.
- **Import:** size limit, Zod schema validation, checksum check, migrations, then load. On failure nothing changes and a clear error is shown.
- **Versioning:** `state.version` and an ordered list of `migrations[n](state) → state`, tested with fixture saves from each version, so M1 saves load in M2 and M3.
- **Size control (M2+):** finished seasons are compacted into `SeasonSummary` (table, awards, key stats), and per-match event logs are dropped after the week.

## 11. Testing and verification

| Layer   | What                                                                                                                                                                                                                                | Tool                                                                                                      |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Unit    | RNG determinism, CSV parser, fixtures, table/tiebreakers, ratings mapping, role ratings, match invariants (stats match events), training, morale bounds, event policy (sensitive/neutral), finance rules, migrations                | Vitest                                                                                                    |
| Harness | Full-pipeline season runs with every metric from PRODUCT section 6 (goals/game, H/D/A split, 0-0 share, favourite title %, relegation, cards, injuries, events, manager-attribute effect, finance rule breaches); exits 1 on a miss | `npm run harness -- <pack> <seasons>` (CI runs a 4-season smoke; per-season percentages need 10+ seasons) |
| E2E     | New career → set tactics → train → answer event → play live match with a substitution → table → save → reload → export/import                                                                                                       | Playwright, fictional pack                                                                                |
| Static  | `tsc --noEmit`, ESLint (including a rule forbidding DOM/React imports in `src/engine`), Prettier                                                                                                                                    | npm scripts                                                                                               |

## 12. Performance budget

| Operation                                          | Target                | Approach                                                       |
| -------------------------------------------------- | --------------------- | -------------------------------------------------------------- |
| Quick-sim one match                                | < 5 ms                | Plain loops, no allocation per minute where avoidable          |
| Full week (10 matches + training/events, 20 clubs) | < 300 ms              | Measured in the harness; move to a Web Worker only if missed   |
| Live match rendering                               | 60 fps                | Commentary list rendered in batches; virtualise only if needed |
| Save write                                         | < 100 ms for M1 state | One IndexedDB put per autosave                                 |

## 13. Security and privacy

- No network calls after load, no accounts, no analytics.
- Imported saves and packs are untrusted. They are validated with Zod, size-limited and never evaluated as code. Text from them is rendered as text (React escaping); `dangerouslySetInnerHTML` is never used.
- The real-player pack and raw data are gitignored. CI uses only the fictional pack.

## 14. Decision log

| #   | Decision                                                 | Reason                                                                                                   |
| --- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| D1  | Browser-only SPA, no backend                             | Single-player, offline, free hosting; engine stays portable                                              |
| D2  | Pure TS engine isolated from UI                          | Testable, harness-friendly, reusable on a server later                                                   |
| D3  | TypeScript 6.0.x                                         | typescript-eslint does not support TS ≥ 6.1 yet                                                          |
| D4  | Data pack built from "facts" via one ratings model       | Real and fictional packs are consistent; licensing-safe                                                  |
| D5  | Seeded per-purpose RNG streams                           | Reproducible matches, order-independent sims, reliable tests                                             |
| D6  | Minute-stepper match engine with structured events       | Supports live play, in-match changes and truthful commentary                                             |
| D7  | Manager attributes only via `managerMods` with caps      | Enforces "skill beats luck" and makes it testable                                                        |
| D8  | IndexedDB + versioned saves with migrations              | Saves outgrow localStorage; milestones must not break saves                                              |
| D9  | No state/router/CSS/CSV libraries                        | Few dependencies; small and readable                                                                     |
| D10 | Real fixture calendar not imported                       | Generated schedule is simpler and works for future fictional seasons                                     |
| D11 | Absolute market-value scale for ability                  | Comparable across packs and leagues (needed for the M2 second division); fixed the over-stretched spread |
| D12 | Overall rating subtracts each position's template bonus  | Otherwise strikers and centre-backs always out-rate midfielders of the same level                        |
| D13 | Staff repair the line-up when players become unavailable | Events and training injuries happen after team selection; the user is told every change                  |

## 15. M1 build order

1. Scaffold (Vite, TS, lint, Vitest, Playwright, CI workflow) and engine core (RNG, types).
2. Facts → pack: fictional generator, ratings model, pack schema; real importer (local).
3. Season: fixtures, table, quick-sim match engine v1. Harness and first calibration.
4. Tactics: formations, roles, styles, familiarity. Match engine v2 (roles/styles). Recalibrate.
5. People: condition/injuries, morale, conversations, training.
6. Events system and templates (player and finance); finances and board.
7. Manager: questionnaire, potential, modifiers, XP/skill tree.
8. Week pipeline and commands; saves (IndexedDB, export/import, versioning).
9. UI screens (after the stage 4 UI/UX plan), live match with commentary.
10. E2E tests, harness at full size, docs (README, STATUS), polish.

## 16. Implementation notes (M1)

Where the build differs from, or adds to, the draft above:

- **Ratings:** absolute value scale (D11) and position-neutral overall (D12). `overall = (best role score − template bonus) × 5 + 15`.
- **AI selection:** auto-pick judges each candidate in his _best_ role for the slot when no roles are fixed. Using the formation's default roles handicapped some clubs (e.g. a poacher played as a pressing forward).
- **Match engine additions found during calibration:**
  - Counter-attacks after the _opponent's_ failed attack (fast, deep sides break into the space left behind). Without this, Counter-attack was 0.3 points per game worse than Possession.
  - Deep defensive lines add defensive weight (Low block was all cost and no gain).
  - Booked players are more careful, so second yellows are rarer.
  - Level games get cagey after 75 minutes; leaders sit back. This produced a realistic draw rate.
  - Possession exponent lowered from 2.4 to 1.8, so midfield control matters without making possession free.
- **Calibrated results (full pipeline, real 2025/26 pack, 12 seasons):** 2.79 goals per game, 44.4 / 24.3 / 31.3 % home/draw/away, 5.6 % 0-0, 0.13 reds per game, manager attributes 20 vs 5 worth about 8 points a season.
- **Line-up repair (D13):** runs after training, events and decisions, with an inbox note.
- **Fonts:** Bedstead (public domain/CC0, bundled `.otf`) and Atkinson Hyperlegible Mono (`@fontsource`). The VT323 fallback was not needed.
- **Live match state** is kept in memory only. Reloading mid-match restarts that match from kick-off (see STATUS.md).
