# Terrace — Football Management Simulator

A local-first football management game for the browser. Take charge of a small club, shape how
your team plays, develop your players, manage morale and the club's money, and follow every match
through live commentary. All of it runs on your own computer: no accounts, no servers, no paid
APIs and no AI. Every result comes from Terrace's own simulation engine.

> **Version 0.1.0.** One full, playable season. The game is in the middle of a visual redesign
> called **Floodlights**: some screens are already rebuilt, others are scheduled (see
> [Roadmap](#roadmap)).

![Title screen](docs/screenshots/01-title.png)

| Home dashboard                            | Squad                                        |
| ----------------------------------------- | -------------------------------------------- |
| ![Home](docs/screenshots/05-home.png)     | ![Squad](docs/screenshots/07-squad.png)      |
| **Player profile**                        | **Live match**                               |
| ![Player](docs/screenshots/08-player.png) | ![Match](docs/screenshots/09-match-live.png) |

_Screenshots show the built-in fictional league._

## Contents

- [What you can do today](#what-you-can-do-today)
- [Technology](#technology)
- [Architecture](#architecture)
- [Run it locally](#run-it-locally)
- [How to play](#how-to-play)
- [Current limitations](#current-limitations)
- [Roadmap](#roadmap)
- [Learning objectives](#learning-objectives)
- [Data, assets and licensing](#data-assets-and-licensing)

## What you can do today

These features are **implemented and tested**.

**Your career**

- Create a manager through a seven-question questionnaire. Your answers shape ten manager attributes (tactics, set pieces, man-management…).
- Your potential is rolled once and kept hidden; pundits' hints narrow as your career goes on.
- Earn experience and spend skill points on attributes and perks.
- Start at a lower-table club with a board objective. The board's confidence rises and falls with results, and if it drops far enough you're sacked.

**Your team**

- 7 formations, 23 player roles (e.g. box-to-box midfielder, poacher, inverted full-back) and 5 playstyles with adjustable instructions.
- Every player has 20 outfield or 6 goalkeeping attributes, a hidden personality, morale, condition and familiarity with each role.
- Weekly training: team focus, intensity, and individual plans to learn a new role or improve attributes.
- One-to-one conversations whose outcome depends on the player's personality.
- Morale changes always show their reason.
- Injuries, suspensions and fitness. Your staff fix the team sheet when a selected player becomes unavailable, and tell you what they changed.

**Matches and the season**

- A minute-by-minute simulation with live text commentary. Watch at three speeds, pause, make up to five substitutions, change instructions, or get a quick result.
- The simulation is calibrated against the real 2025/26 Premier League: about 2.8 goals per game and realistic home, draw and away rates.
- A full 38-week season with fixtures, a league table using Premier League tie-breakers, statistics leaders and a season review with awards.

**The club**

- Club finances: income from TV, matchday and commercial deals; wages and running costs; a weekly ledger.
- Two spending rules (wages at most 70% of revenue, and a limit on losses over three seasons) with warnings, a transfer embargo and points deductions.
- 22 kinds of random events: dressing-room fights, illness, homesickness, agent talk, sponsorship offers, owner investment and more. Most come with decisions that have consequences.

**Saving and playing**

- Autosave after every action, three manual save slots, and export/import of save files (validated on import).
- Keyboard play throughout: type a page number to jump (`100` home, `200` squad, `300` tactics…), F1–F4 for page actions, F4 to continue.

**Football worlds**

- A built-in fictional league: 20 invented clubs with their own kits and grounds.
- Optionally, the real 2025/26 Premier League squads, built on your own computer from public data (see [below](#optional-real-202526-squads-local-only)).

**Interface (Floodlights redesign, phase 1)**

- New look with club-colour theming, animated bars and page transitions, and the retro **vidiprinter** results ticker.
- Rebuilt screens: Title, Home, Squad, Player profile, League table and Stats.
- Every other screen already uses the new colours and fonts, and gets its full redesign in the next phases.
- Generated club crests, player avatars and stadium art. Real crests and photos can be added privately on your own computer (never published).

## Technology

| Part            | Choice                                          | Why                                                                                     |
| --------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------- |
| Language        | TypeScript 6                                    | Types catch mistakes early across a large codebase                                      |
| Game engine     | Pure TypeScript (`src/engine`)                  | No UI code inside, so it runs in the browser, in tests and in a Node simulation harness |
| Interface       | React 19, Vite 8, plain CSS with design tokens  | A fast, small app; our own visual identity without a UI framework                       |
| Icons and fonts | Lucide icons, Barlow, Bedstead                  | Bundled locally, so the game works offline                                              |
| Storage         | IndexedDB (via `idb`)                           | Saves stay in your browser; no server needed                                            |
| Validation      | Zod                                             | Imported saves and data packs are checked before use                                    |
| Testing         | Vitest, a season simulation harness, Playwright | Unit tests, balance checks over many seasons, and a real-browser test                   |
| CI              | GitHub Actions                                  | Lint, types, tests, harness smoke run, build and end-to-end test on every push          |

## Architecture

```
 Screens (React) ──click──► Commands (engine/game/commands.ts) ──new state──► Store ──► Screens re-render
                                                                                │
                                                                                └──► Autosave (IndexedDB)
```

- The **engine** holds all game rules and never touches the browser.
- Screens never change game data directly. They call a **command**, which checks the input and returns a new game state.
- The **store** keeps the current state, redraws the screens and saves automatically.

[docs/GUIDE.md](docs/GUIDE.md) walks through this flow step by step.

```
src/
  engine/         game rules (no UI): match engine, ratings, tactics, training, people,
                  events, finances, manager, season, saves
  ui/
    app/          app shell: sidebar, top bar, vidiprinter, toasts
    components/   reusable pieces: buttons, cards, tables, crests, avatars, meters
    screens/      one file per area of the game
    styles/       design tokens and styles
    store/        state store and browser storage
    assets/       fonts and the private-image lookup
  data/           the built-in fictional league
tools/
  import-tm/      builds the optional real-data pack on your computer
  build-pack/     rebuilds the fictional league
  harness/        simulates many seasons to check the game's balance
  assets/         private-image manifest and build safety check
e2e/              browser tests (Playwright)
docs/             product, architecture, UI, redesign, guide, status and development log
```

## Run it locally

You need [Node.js](https://nodejs.org/) 26 or newer (see `.nvmrc`).

```bash
git clone <this repository>
cd terrace-football-manager
npm ci              # install exact dependency versions from the lockfile
npm run dev         # start the game at http://127.0.0.1:5173
```

### Useful commands

| Command                           | What it does                                                    |
| --------------------------------- | --------------------------------------------------------------- |
| `npm run dev`                     | Run the game locally with live reloading                        |
| `npm run check`                   | Lint, format check, type check, unit tests and production build |
| `npm test`                        | Unit tests only                                                 |
| `npm run test:e2e`                | Builds the game and plays the first week in a real browser      |
| `npm run harness`                 | Simulates seasons and checks the balance targets                |
| `npm run pack:real -- --download` | Builds the optional real-squads pack (see below)                |
| `npm run assets:manifest`         | Indexes your private crests and photos (see below)              |

### Optional: real 2025/26 squads (local only)

```bash
npm run pack:real -- --download   # downloads about 190 MB of public data into data-local/
```

This creates `data-local/real-2025-pack.json`. Load it from the title screen with **Load a data pack**, then start a new career with it. The file stays on your computer and is never committed.

### Optional: your own crests and photos (local only)

Put image files in `private-assets/crests/`, `private-assets/players/` or `private-assets/stadiums/`, named after the club or player (e.g. `arsenal.png`, `firstname-lastname.jpg`). Then run `npm run assets:manifest` and restart `npm run dev`.

The folder is ignored by Git and is never copied into a build. Without it, the game uses its own generated crests and avatars.

## How to play

1. On the title screen choose **Start a new career**, enter your name, answer the questions and pick a club.
2. Each week:
   - **Training** (sidebar, or page `320`): choose a focus and intensity.
   - Press **Continue** (top right, or F4) to run training. News and decisions may arrive.
   - **Inbox**: answer any decisions marked as waiting.
   - **Tactics** (page `300`): check your team. **Auto-pick** chooses a sensible XI.
   - Press **Continue** and choose **Watch live** or **Quick result**.
3. Keep the board happy, meet your objective, and reach week 38 for your season review.

Tips: the board meter in the top bar shows how safe your job is. Player pages show why each player's morale changed. Hover the vidiprinter to pause it.

## Current limitations

- **One season only.** After week 38 you get the season review. Transfers, contracts, more seasons and promotion/relegation are planned.
- **The transfer budget is displayed, but there is no transfer market yet.**
- **Redesign in progress.** Inbox, Tactics, Training, Matches, Club, You, New career, the match centre and the season review still use the older layouts (in the new colours).
- **Reloading the page during a live match** restarts that match from kick-off. Everything else is saved.
- **Player ratings are game ratings** generated from a few public facts, not real assessments.
- **Balance:** in the fictional league the strongest team wins the title a little less often than intended (about 20% against a 25% target). The real-squads pack meets all targets.
- No automated accessibility audit has been run yet. Desktop-first layout; tablets work, phones are not optimised.

## Roadmap

**Floodlights redesign** (approved; plan in [docs/REDESIGN.md](docs/REDESIGN.md)):

| Phase                | Contents                                                                                                              | Status         |
| -------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------- |
| R1 Foundations       | Design system, app shell, club colours, private assets, Title, Home, Squad, Player and League screens                 | Done           |
| R2 Audio             | Licensed menu soundtrack with a player (shuffle, repeat, crossfades), interface sounds, audio settings                | Planned (next) |
| R3 Remaining screens | Inbox, Tactics pitch editor, Training, Matches, Club, You, New career, Season review                                  | Planned        |
| R4 Matchday          | Pitch tracker with chance map and momentum, crowd and whistle audio, goal moments, half-time team talk, match reports | Planned        |
| R5 Living world      | News feed, achievements, milestones, trophy cabinet, career history                                                   | Planned        |
| R6 Polish            | Accessibility audit, performance, final visual pass                                                                   | Planned        |

**Gameplay milestones after the redesign:**

- **M2:** transfers and contracts, multiple seasons, ageing and youth players, a fictional second division with promotion and relegation.
- **M3:** manager reputation, job offers, moving clubs, career history.

## Learning objectives

Terrace is also a learning project. It is built to practise:

- designing a non-trivial TypeScript codebase with a clear split between game rules and interface;
- simulation and probability: calibrating a match engine against real data, and testing balance over thousands of simulated seasons;
- a React interface with a hand-made design system, accessibility, animation and keyboard support;
- local-first data: browser storage, versioned save files and migrations;
- working with public data responsibly: licensing, privacy, and keeping private files out of a public repository;
- testing at several levels (unit, simulation, browser) and continuous integration.

[docs/GUIDE.md](docs/GUIDE.md) explains how the pieces fit together.

## Data, assets and licensing

- **Code licence:** none yet, so all rights are reserved. You are welcome to read the code and run it locally; reusing or redistributing it needs the author's permission. A licence may be added later.
- **Fictional league** (`src/data/fictional-pack.json`): generated by Terrace from invented names and clubs. Any resemblance to real people is coincidental.
- **Real squads (optional, local only):** built on your machine from [transfermarkt-datasets](https://github.com/dcaribou/transfermarkt-datasets). That repository is CC0, but the underlying data comes from Transfermarkt, whose terms restrict redistribution. So the raw files and the generated pack stay in the ignored `data-local/` folder and are never published.
- **Player ratings** are generated by Terrace's own model. No ratings from other games are used.
- **Real-person policy:** sensitive storylines (bereavement, mental health, relationships) appear in full only for fictional players. Real players get neutral wording with the same gameplay effect, and a unit test enforces this.
- **Crests, photos and logos:** the public game contains no club badges, kits, player photos or league logos. Generated art is used instead; your own images stay in the ignored `private-assets/` folder.
- **Fonts:**
  - [Barlow](https://github.com/jpt/barlow) (SIL Open Font License);
  - [Bedstead](https://bjh21.me.uk/bedstead/) by Ben Harris (public domain).
- **Icons:** [Lucide](https://lucide.dev/) (ISC licence).
- **Research sources and calibration data:** [docs/RESEARCH.md](docs/RESEARCH.md).

## Project documents

- [docs/PRODUCT.md](docs/PRODUCT.md): requirements and acceptance criteria
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): technical design and decisions
- [docs/REDESIGN.md](docs/REDESIGN.md): the Floodlights redesign plan
- [docs/GUIDE.md](docs/GUIDE.md): how the code fits together, with recipes
- [docs/STATUS.md](docs/STATUS.md): what's done, what's next, known limitations
- [docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md): development history and how to resume
- [docs/RESEARCH.md](docs/RESEARCH.md): data sources and calibration targets
- [docs/UI.md](docs/UI.md): the original teletext design (superseded by REDESIGN.md)
