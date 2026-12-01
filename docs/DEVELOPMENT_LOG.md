# Development log

A running record of what was built, why, and where to pick up. Newest session first.

---

## Session 1: 2026-12-01 (release v0.1.0)

### What was built

The planning stages came first; implementation started only once each was approved.

1. **Discovery and research.** Data sources, licensing and calibration targets ([RESEARCH.md](RESEARCH.md)).
2. **Product spec.** Revision 3 ([PRODUCT.md](PRODUCT.md)): milestones M1 (one season), M2 (multi-season, transfers) and M3 (career).
3. **System design** ([ARCHITECTURE.md](ARCHITECTURE.md)): a browser-only app with a pure TypeScript engine, seeded randomness and versioned saves.
4. **First UI plan** ([UI.md](UI.md)): a teletext look, later replaced by the Floodlights redesign.
5. **Milestone M1, implemented and tested:**
   - Engine: ratings model, 7 formations, 23 roles, 5 playstyles, and a minute-by-minute match engine calibrated against the real 2025/26 Premier League.
   - Weekly training, morale and conversations, injuries and suspensions, 22 event types, finances with spending rules, the board, and the manager (questionnaire, hidden potential, XP, skill tree).
   - Full 38-week season, season review, saves (IndexedDB, export/import, migrations), a real-data importer (local only), the simulation harness, and Playwright E2E tests.
6. **Floodlights redesign: plan approved** ([REDESIGN.md](REDESIGN.md), revision 2) **and phase R1 done:**
   - Engine: club identity (kit colours, stadium names) and save format v2 with a migration.
   - Private asset system: a gitignored `private-assets/` folder, served by the dev and preview servers only, never included in builds.
   - Design tokens, Barlow fonts, club-colour theming with contrast handling.
   - App shell: sidebar, top bar with Continue, page transitions, vidiprinter, toasts.
   - Components: Button, Card, Pill, FormDots, Meter, StatBar, CountUp, Table, Crest, Avatar, StadiumArt.
   - Rebuilt screens: Title, Home, Squad, Player profile, League table, Stats.
   - Compatibility layer (`legacy.css`) so the screens not yet rebuilt still look consistent.
   - [GUIDE.md](GUIDE.md), the learning guide.
7. **Release preparation:** README with screenshots, a stricter `.gitignore`, this log, the `v0.1.0` tag, and publication as the public GitHub repository `terrace-football-manager`.

### Verification at the end of the session

| Check                                                     | Result                                                                                                                               |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Lint, format check, type check (app and tools)            | Pass                                                                                                                                 |
| Unit tests                                                | 51 passed (12 files)                                                                                                                 |
| Production build                                          | Pass; check confirms no private assets in `dist/`                                                                                    |
| E2E (Playwright, Chromium)                                | 2 passed: new career via keyboard, training, live match, results, reload restores the autosave; invalid save rejected                |
| Full-season UI check (one-off)                            | A season played to week 38 by the engine was imported in the browser. The season review and 12 other screens rendered with no errors |
| Simulation harness, fictional pack, 10 seasons            | All targets met except "strongest XI wins the league" (20%, target 25–60%); see Known issues                                         |
| Simulation harness, real pack, 20 seasons (earlier today) | All targets met                                                                                                                      |
| `npm audit` (runtime dependencies)                        | 0 vulnerabilities                                                                                                                    |

### Important decisions (and why)

| Decision                                                       | Reason                                                               |
| -------------------------------------------------------------- | -------------------------------------------------------------------- |
| Browser-only app with no backend                               | Single-player and offline; a save is one document; free to host      |
| Pure TypeScript engine, separate from the UI                   | Testable; runs in a Node harness that simulates thousands of seasons |
| Seeded random-number streams per purpose                       | Same inputs give the same results (reliable tests, fair replays)     |
| Ratings from an absolute market-value scale                    | Comparable across leagues; fixed a too-wide spread between clubs     |
| Manager attributes enter the game only through `managerMods()` | Keeps "skill beats luck" testable (at most about 10 points a season) |
| Real data and images only on your machine                      | Licensing and personal rights; the public repo stays clean           |
| Sensitive events use neutral text for real people              | Never publish invented private stories about real individuals        |
| Floodlights redesign with plain CSS tokens, no UI library      | Own identity; teaches the fundamentals; few dependencies             |
| Private assets served by a Vite plugin, never `public/`        | `public/` would copy private files into builds                       |

### Known issues and limitations

- One season only; no transfer market yet (the budget is shown).
- Inbox, Tactics, Training, Matches, Club, You, New career, Match centre and Season review still use the compatibility styles. The Medical and Fixtures pages too.
- Reloading during a live match restarts that match from kick-off.
- Fictional league balance: the favourite wins the title about 20% of the time (target 25–60%), because its top clubs are too evenly matched. Likely fix: a steeper top end in `generateFictionalFacts` (`src/engine/pack/fictional.ts`), then `npm run pack:fictional` and rerunning the harness.
- No automated accessibility audit yet; phone layouts are not optimised.
- No code licence (decided 2026-12-01): all rights reserved for now; it can be added later.

---

## Resuming development (next session)

### Tomorrow's priorities (in order)

1. **R2 Audio** (the agreed next phase, and a top priority):
   1. Research freely licensed instrumental tracks (CC0: FreePD, OpenGameArt CC0; CC BY: Kevin MacLeod/incompetech) and stadium sound effects (Freesound, CC0 filter).
   2. **Present a shortlist for approval before downloading or committing anything** (title, artist, licence, feel, length).
   3. Build `src/ui/audio/`: audio engine with channels, music player (playlist, shuffle, repeat, previous/next, crossfade), synthesised interface sounds, settings saved in localStorage, autoplay handling, and a mini player in the sidebar.
   4. Add `assets/CREDITS.md` plus a test that every audio file has a credit entry.
   5. Add a Settings page (audio volumes and toggles).
2. Then **R3**: rebuild the remaining screens on the new components and delete `legacy.css`.

### Files and systems to review first

| Area                                   | Files                                                                  |
| -------------------------------------- | ---------------------------------------------------------------------- |
| The plan                               | `docs/REDESIGN.md` (phases, audio plan), `docs/STATUS.md`              |
| How things connect                     | `docs/GUIDE.md`                                                        |
| App shell (where the mini player goes) | `src/ui/app/AppShell.tsx`, `src/ui/styles/shell.css`                   |
| Shared button (where click sounds go)  | `src/ui/components/Button.tsx`                                         |
| Tokens and components                  | `src/ui/styles/tokens.css`, `src/ui/styles/components.css`             |
| Store and saving                       | `src/ui/store/store.ts`, `src/ui/store/persistence.ts`                 |
| Match events (for R4 crowd audio)      | `src/engine/match/types.ts` (`MatchEvent`), `src/ui/screens/Match.tsx` |

### Commands to run at the start of a session

```bash
cd ~/Projects/project-builds/flagship-projects/terrace
git status && git log --oneline | head -5   # confirm a clean tree and the latest commit
npm ci                                       # if dependencies changed
npm run check                                # lint, types, tests, build
npm run test:e2e                             # browser test
npm run dev                                  # play at http://127.0.0.1:5173
```

### Instructions for a new Claude Code session

Start the session in `~/Projects/project-builds/flagship-projects/terrace` and say something like:

> Continue Terrace. Read CLAUDE.md, docs/DEVELOPMENT_LOG.md (latest session), docs/REDESIGN.md
> and docs/STATUS.md, then start phase R2 (audio) by researching licensed music and presenting a
> shortlist for my approval.

Points a new session must keep to (also in the project's CLAUDE.md):

- Simple comments on every meaningful line of new code, and update docs/GUIDE.md for new systems.
- Never commit `data-local/` or `private-assets/`. Never add real crests, photos or audio without a verified licence.
- Run `npm run check` and `npm run test:e2e` before calling anything done. Run the harness after any engine change.
- Ask before pushing, creating releases, or adding dependencies beyond the approved ones.
