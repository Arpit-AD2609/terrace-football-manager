# CLAUDE.md

Terrace: offline football management game. Pure TypeScript engine (`src/engine`) + React/Vite UI (`src/ui`). Workspace rules in ~/Projects/project-builds/CLAUDE.md apply.

## Commands

- `npm run check`: lint, format check, types, unit tests, build. Run before saying work is done.
- `npm run test:e2e`: Playwright builds and serves on 127.0.0.1:4173 inside one command (works in the sandbox). `SHOTS=1` saves screenshots to `test-results/shots/` (Playwright clears `test-results/` each run).
- `npm run harness -- <pack> <seasons>`: full-pipeline simulation targets (PRODUCT.md §6). Use 10+ seasons for the per-season percentages.
- `node tools/harness/calibrate.ts <pack> <seasons>`: fast match-engine-only calibration.
- `npm run pack:fictional` after changing the ratings model or fictional generator (a unit test checks the committed pack is up to date).

## Rules

- `src/engine` must not import React, the DOM or `src/ui` (lint-enforced). All randomness goes through `rngFor(seed, ...purpose)`.
- Manager attributes affect the simulation only through `managerMods()` (balance target: ≤ 10 points per season).
- Sensitive event templates need neutral text; real players never get the full text (tested in `events.test.ts`).
- `data-local/` (real pack, raw downloads) is gitignored and must never be committed or published.
- After engine constant changes, rerun the harness on both packs and update ARCHITECTURE.md §16.
- TypeScript stays 6.0.x and ESLint 9.x until typescript-eslint / jsx-a11y support newer majors.

## Docs

Keep docs/PRODUCT.md, docs/ARCHITECTURE.md, docs/UI.md and docs/STATUS.md current.
