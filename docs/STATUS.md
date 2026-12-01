# Status

## Redesign "Floodlights" (docs/REDESIGN.md)

| Phase          | State                                                                                                                                                                                                                                                                                                 |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1 Foundations | **Done** (2026-12-01): club identity and save v2, private asset system, design tokens and fonts, app shell, component library, generated crests, avatars and stadium art; Title, Home, Squad, Player, League and Stats rebuilt; other screens restyled through the compatibility layer; docs/GUIDE.md |
| R2 Audio       | Next: needs your approval of a music shortlist                                                                                                                                                                                                                                                        |
| R3–R6          | Planned                                                                                                                                                                                                                                                                                               |

Known R1 limitations: Inbox, Tactics, Training, Matches, Club, You, New career, Match centre and Season review use the compatibility styles until R3/R4. Some of their spacing (aligned columns of text) looks plainer than the rebuilt screens.

Last updated: 2026-12-01 (v0.1.0). Session history and how to resume: [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md).

## Milestone M1 (one season): implemented

### Done

- **Data:** fictional pack (committed, seeded) and a local-only real 2025/26 importer (587 players, 20 clubs); one documented ratings model for both.
- **Manager:** 7-question questionnaire, hidden potential roll (never shown, hinted), 10 attributes, XP and skill points, 10 perks in 5 branches, capped modifiers.
- **Tactics:** 7 formations, 23 roles, 5 playstyles with 6 adjustable instructions, squad fit, team familiarity, auto-pick.
- **Match engine:** minute-by-minute simulation with roles, styles, counters, set pieces, cards, injuries and AI substitutions. Live commentary with 3 speeds, pause, substitutions (5 subs, 3 windows) and instruction changes. Quick result option.
- **Training:** weekly focus and intensity, individual role or attribute plans, development toward potential, veteran decline, training injuries, weekly report.
- **People:** morale with a logged reason for every change, squad status, playing-time expectations, one-to-one conversations, personality descriptions.
- **Events:** 22 templates (squad, health, form, career, personal, club, finance) with choices; sensitive storylines are neutral for real players (unit-tested).
- **Finances:** tier economics, weekly ledger, 70% wage rule, 3-season loss rule (warning → embargo → points deduction), board confidence and sacking, board requests.
- **Season:** fixtures, table with PL tiebreakers, results, stats leaders, season review with awards and improvers.
- **Saves:** autosave to IndexedDB, 3 manual slots, export/import with checksum, schema validation and migrations.
- **UI:** teletext design system, page-number navigation, coloured keys, all screens from docs/UI.md, keyboard play.

### Verification (2026-12-01)

| Check                                                      | Result                                                                                                                                                                                                                 |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lint, format, type check (app and tools), production build | Pass                                                                                                                                                                                                                   |
| Unit tests                                                 | 43 pass (engine, events policy, saves, selection, a full 38-week season)                                                                                                                                               |
| E2E (Playwright, Chromium)                                 | 2 tests pass, 6/6 repeated runs: new career by keyboard, week one, live match, results, reload restores the autosave; invalid save rejected                                                                            |
| Simulation harness, real pack, 20 seasons                  | All targets met: 2.78 goals per game, 44.7 / 24.4 / 30.9 % H/D/A, 6.0 % 0-0, 0.13 reds per game, strongest XI wins 35 %, a bottom-3 XI relegated 100 %, 8.2 injuries per club, manager 20 vs 5 = +8.5 points           |
| Simulation harness, fictional pack, 20 seasons             | All met except one: the strongest XI wins the league only 15 % of the time (target 25–60 %, which PRODUCT §6 sets for the real pack). The fictional league's top clubs are closer in strength, so titles are more open |

**Not verified:**

- No automated accessibility audit (axe) has been run. Keyboard play is covered by the E2E test; contrast follows the token table in docs/UI.md.
- No manual testing on Safari, Firefox or a real tablet.
- Only one full season is played end to end in the UI tests; full-season runs are covered at engine level (unit test and harness).

## Known limitations

- Reloading the page during a live match restarts that match from kick-off (match state is kept in memory, not saved).
- One season only. After week 38 the season review is shown, and the save is kept for M2.
- The transfer budget is shown, but transfers arrive in M2.
- Fixtures are generated (circle method), not the real 2025/26 calendar.
- Real-player attributes are generated game ratings, not real assessments.
- In the fictional league the favourite wins the title less often (15 %) than in the real one (35 %), because its top clubs are closer in strength. A steeper top end in the fictional generator would fix this.
- The layout is desktop-first. Tablets work; phones are readable but not optimised.
- No deployment set up yet (local only). No licence chosen for the code yet.

## Next

1. Your playtest feedback on M1 (balance, readability, event writing).
2. M2: transfers and contracts, multiple seasons, ageing and youth intake, fictional second division with promotion and relegation.
3. M3: reputation, job market, sackings leading to a job hunt, career history.
