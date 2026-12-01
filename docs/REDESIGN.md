# Terrace redesign plan: UI/UX, audio and immersion

Status: **proposal for discussion** (2026-12-01). Nothing here is implemented yet.

**Decisions so far (Arpit, 2026-12-01):**

- Visual mockup of Floodlights (Home and Matchday) first, before R1.
- Assets: generated crests and avatars for everyone, plus an optional private `data-local/assets/` folder for real crests and photos (never committed).
- Comments: file headers, a what/why comment on every function and component, comments on non-obvious lines, plus docs/GUIDE.md.
- Gameplay addition: **half-time team talk** with a small morale effect (harness re-checked). Rivalry effects: not now.

## 1. Assessment of the current game

**What's solid and stays:**

- The **engine** (`src/engine`, ~8.5k lines) is pure TypeScript with no UI dependencies. It's calibrated, tested and has versioned saves. The redesign doesn't touch gameplay maths.
- The **command pattern** (UI → `engine/game/commands.ts` → new state) and the **store** (`ui/store/store.ts`) are small and clean. The new UI reuses both unchanged.
- **Screens already show the right data**: squad, roles, morale reasons, finances, events. The problem is presentation, not content.

**What's wrong with the UI (~4.1k lines):**

| Problem                                                                   | Why it hurts                                                              |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Teletext styling everywhere (black, neon, monospace, character grid)      | Feels like a terminal; tiring for long sessions; nothing feels "football" |
| One column of text per page, no hierarchy                                 | Important things (next match, decisions, board mood) don't stand out      |
| Navigation by page numbers and F-keys                                     | Fun but undiscoverable; no persistent menu                                |
| No imagery: no crests, faces, pitch or kit colours                        | Clubs and players are just names                                          |
| Matchday is a text log                                                    | The most exciting moment of the game is the least visual                  |
| Silence                                                                   | No atmosphere at all                                                      |
| Information is computed but hidden (form, rivalries, streaks, milestones) | The world feels static                                                    |

**Architecture changes needed:** small. Add a UI component library, an audio module, an asset layer and a news generator. Plus one save migration (club colours, honours, news), described in section 7.

## 2. Visual direction: "Floodlights"

A Saturday-evening match under floodlights, seen through modern broadcast graphics. Dark but warm, never pure black. The pitch is always present as a motif. Each club's colours tint the interface.

### Palette (tokens)

| Token                 | Hex       | Use                                                      |
| --------------------- | --------- | -------------------------------------------------------- |
| `--night`             | `#0F1820` | App background (deep blue-charcoal, not black)           |
| `--stand`             | `#16232E` | Cards, sidebar                                           |
| `--terrace`           | `#1E2F3D` | Raised surfaces, hover                                   |
| `--chalk`             | `#EEF2EE` | Main text                                                |
| `--mist`              | `#93A4B3` | Secondary text                                           |
| `--turf`              | `#2FB36B` | Positive, wins, pitch                                    |
| `--floodlight`        | `#F4C04E` | Highlight, decisions needed, Continue button             |
| `--card-red`          | `#E5484D` | Losses, red cards, injuries                              |
| `--club` / `--club-2` | per club  | Accent: header band, active nav item, your row in tables |

All text pairs meet WCAG AA. Club colours are used for **accents only**: bands, borders, badges. Text always sits on a token surface, so a yellow club or a white club never breaks contrast.

### Typography

- **Barlow Condensed** (SIL OFL): scoreboards, headings, numbers. It has the broadcast-graphics feel of condensed sports type, with tabular figures for tables and clocks.
- **Barlow** (SIL OFL): body text. Same family, different width, so it's clearly distinct but harmonious.
- **Bedstead** (current teletext font) survives only in the **vidiprinter** results ticker (section 4).

### Layout

```
┌────────────┬────────────────────────────────────────────────────────────┐
│ [crest]    │ Week 14 · Sat 22 Nov   NEXT: (H) v Brighton  Board ▮▮▮▯ 62%  [ Continue ▸ ] │
│ Westcote   ├────────────────────────────────────────────────────────────┤
│            │                                                            │
│ ⌂ Home     │   page content: cards on a 12-column grid,                 │
│ ✉ Inbox 3  │   max width 1440px, responsive down to tablet              │
│ 👥 Squad    │                                                            │
│ ▦ Tactics  │                                                            │
│ ⚡ Training │                                                            │
│ 📅 Matches  │                                                            │
│ 🏆 League   │                                                            │
│ £ Club     │                                                            │
│ ★ You      │                                                            │
│ ⚙ Settings │                                                            │
│ ─────────  │                                                            │
│ ♪ Now playing  ⏮ ⏯ ⏭  │                                              │
└────────────┴────────────────────────────────────────────────────────────┘
```

- **Sidebar**: icons and labels, with the active item marked by the club colour. It collapses to icons on narrow screens.
- **Top bar**: date and week, a next-match chip, a board-confidence meter, and **one Continue button** that is always in the same place (floodlight yellow).
- **Motion**: 150–250 ms page fades and slides, card hover lift, button press feedback, skeleton loaders. Everything respects `prefers-reduced-motion`.

### Retro elements we keep (where they add personality)

1. **Vidiprinter**: the classic teleprinter that types out other results on matchday, in Bedstead.
2. **Page numbers become a command palette**: press `/` or `Ctrl+K` and type "300" or "tactics". Power users keep their shortcuts; nobody is forced to use them.
3. **Matchday programme** styling for match previews (section 4).

## 3. Screen-by-screen plan

| Screen               | Redesign                                                                                                                                                                                                              |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Title**            | Floodlit stadium hero, Continue/New career/Load as large cards, save slots shown with crest, club and week                                                                                                            |
| **New career**       | Stepper with progress; questions as selectable cards with icons; profile as a radar of 10 attributes; the sealed envelope as a short animated reveal; club choice as crest cards (tier, expectation, budget, stadium) |
| **Home (dashboard)** | Next-match card (both crests, venue, form dots, kick-off button); to-do card (training, decisions, team issues); news feed; mini table; squad morale and injuries card; board card                                    |
| **Inbox**            | Two panes: list on the left with type icons and unread dots; message on the right; decisions as choice cards with trade-off hints                                                                                     |
| **Squad**            | Table with avatar, position badge, rating chip, condition bar, morale icon, status, form sparkline; filter chips (position, available, injured)                                                                       |
| **Player**           | Profile header (avatar in club colours, number, position, age, value); attributes in three columns with coloured bars; role-suitability list; morale timeline; season stats cards; talk and training actions          |
| **Tactics**          | Large pitch with draggable player tokens (with keyboard fallback); role picker drawer; bench strip; formation and playstyle selectors; fit and familiarity meters                                                     |
| **Training**         | Focus as six illustrated cards; intensity slider; individual plans list; last report with green/red deltas                                                                                                            |
| **Matches**          | Fixture cards (both crests, score, scorers), week selector, your season strip of W/D/L chips                                                                                                                          |
| **League**           | Table with crests, form chips, movement arrows, relegation/top-four zones shaded; stats leaders as cards                                                                                                              |
| **Club**             | Finance cards (balance, wage gauge vs 70% line, three-season result), income/cost bar chart, ledger; board card with requests                                                                                         |
| **You**              | Manager card, potential hint as a blurred scouting report, skill tree as a visual node graph, trophy cabinet, milestones                                                                                              |
| **Matchday**         | See section 4                                                                                                                                                                                                         |
| **Settings (new)**   | Audio, display (reduced motion, text size), data packs                                                                                                                                                                |
| **Season review**    | Celebration screen: final position, trophy or relegation-survival moment, awards cards, improvers                                                                                                                     |

## 4. Matchday experience

**Pre-match: programme page.** A preview "programme" with form, head-to-head, key players for both sides, the board's expectation, a rivalry badge for derbies, and predicted line-ups. Two buttons: **Kick off** and **Quick result**.

**Live:**

- **Scoreboard**: crests, score, a ticking clock with an added-time badge, scorers under each side.
- **2D pitch**: what we _can_ show honestly from the simulation:
  - a **ball-zone marker** that moves between your half and theirs and between left, centre and right lanes (the engine already decides possession and lane every minute);
  - **chance markers**: a dot for each shot, placed by lane and chance type and sized by xG, coloured by outcome (goal, saved, wide);
  - a **momentum strip** along the bottom (possession share over the last ~5 minutes);
  - both **formations** shown as tokens in their slots.

  No fake player movement. The engine doesn't simulate positions, so we won't pretend it does.

- **Commentary** with icons; goals, cards and injuries as highlighted banners.
- **Live stats** with possession, shots, on target, corners and xG bars.
- **Latest scores**: other matches are simulated in advance and revealed minute by minute in the vidiprinter, the way you'd follow the rest of the league on a real Saturday.
- **Goal moment**: the scoreboard pulses in the scorer's club colours, the crowd roars, and a scorer banner appears. It respects reduced motion.
- **Controls**: play/pause, 3 speeds, substitutions panel, tactics quick-changes. These already exist and will be restyled.
- **Half-time and full-time summaries**: stats, ratings, a one-line verdict, and a "team talk" moment (cosmetic in M1 unless we want a morale effect; see section 10).

**Atmosphere**: crowd ambience loop (louder for home matches and close scores), whistles at kick-off, half-time and full-time, an "ooh" on near misses, a roar on goals, a groan when you concede.

## 5. Audio implementation strategy

**One audio module, used everywhere (`src/ui/audio/`):**

```
audioEngine.ts   one Web Audio context; channels: master → music, ui, ambience, match
musicPlayer.ts   playlist, shuffle/repeat, previous/next, crossfade (two players, 2 s fade)
sfx.ts           named sounds ("click", "whistle", "goal") → decoded once, played on demand
settings.ts      volumes and toggles, saved in localStorage
matchAudio.ts    maps match events (goal, near miss, card, half-time) to sounds
useAudio.ts      React hook for the settings page and the mini player
```

- **Browser autoplay rules:** nothing plays until the first click or keypress. The title screen shows a small "Sound on" hint. After that, music keeps playing across pages because the player lives outside the page components, in the app shell.
- **Pages never touch audio directly.** Buttons play their click through the shared `Button` component; matchday sounds come from `matchAudio.ts` listening to match events. One place to change, easy to debug.
- **UI sounds are synthesised** with Web Audio (soft clicks and confirm chimes, a few lines each): no files and no licensing.
- **Settings:** master, music, interface, ambience and match volumes; mute all; music, effects and atmosphere toggles. Everything persists.

## 6. Asset sourcing (licences checked; not legal advice)

| Asset                                         | Plan                                                                                                                                                                                           | Why                                                                                                                                                                                                      |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Club crests**                               | **Generated original crests**: SVG shields with each club's colours and a monogram, for every club (fictional and real)                                                                        | Real crests are copyrighted trademarks. Wikimedia Commons [does not accept them](https://commons.wikimedia.org/wiki/Commons:Fair_use), and they can't go in a public repo                                |
| **Club colours**                              | Fictional: generated. Real: primary and secondary colours as plain facts in the local import                                                                                                   | Colours are facts, not artwork                                                                                                                                                                           |
| **Player portraits**                          | **Generated avatars**: a stylised silhouette in club kit colours with the shirt number                                                                                                         | Photos of real people carry copyright and personality rights; most players have no free photo                                                                                                            |
| **Real crests and photos (optional)**         | A **local-only asset pack**: you drop your own files into `data-local/assets/` and the import script bundles them into your private pack. Never committed                                      | Lets you see real crests on your own machine without publishing them                                                                                                                                     |
| **Stadium images**                            | Fictional clubs: generated SVG stadium illustrations (stands, floodlights). Optional real photos only in the local pack                                                                        | Some stadium photos on Commons are CC BY-SA, but each needs individual checking and attribution                                                                                                          |
| **Competition branding**                      | No Premier League logo. Real pack: plain text "Premier League"; fictional: our own league name and trophy art                                                                                  | Trademark                                                                                                                                                                                                |
| **Trophies, icons, pitch**                    | Our own SVGs; icons from Lucide (ISC licence)                                                                                                                                                  | Free to ship                                                                                                                                                                                             |
| **Music**                                     | 6–10 instrumental tracks from **CC0 sources** (e.g. FreePD, OpenGameArt CC0) and **CC BY** (e.g. [Kevin MacLeod / incompetech](https://incompetech.com/music/royalty-free/faq.html), credited) | Clear redistribution rights. I'd avoid Pixabay: its licence [restricts distributing files on a standalone basis](https://pixabay.com/service/terms/), which a public repo of raw audio files arguably is |
| **Stadium SFX** (crowd, whistle, roar, groan) | Freesound with the CC0 filter, checking each file's licence; any CC BY ones get credited                                                                                                       | Many Freesound sounds [aren't CC0](https://freesound.org/s/90743), so every file is checked individually                                                                                                 |

Every asset is recorded in **`assets/CREDITS.md`**: file, author, source URL, licence, date checked. A unit test checks that every audio and image file has a credits entry. The game also gets a Credits screen.

Size budget: music encoded as Opus/OGG at about 96 kbps (about 2 MB per track, about 15–20 MB total); SFX under 1 MB.

## 7. File hierarchy changes

```
src/
  engine/                 (unchanged, except:)
    news/                 NEW: headline, preview and report generators from game data (pure, tested)
    model/types.ts        + club colours, rival, honours, news log (save version 2)
    save/save.ts          + migration v1 → v2 (fills colours, empty honours and news)
  ui/
    app/                  NEW: AppShell (sidebar, top bar, page transition), CommandPalette
    components/           NEW library: Button, Card, Badge, Crest, Avatar, Meter, StatBar,
                          FormDots, Pitch, FixtureCard, Modal, Tabs, Toast, Skeleton, Icon
    audio/                NEW: audioEngine, musicPlayer, sfx, matchAudio, settings, useAudio
    screens/              existing screens rebuilt one by one on the new components
    styles/               tokens.css (palette, type, spacing), base.css, per-component CSS
public/
  audio/music/*.ogg       licensed tracks
  audio/sfx/*.ogg         licensed effects
assets/CREDITS.md         every third-party asset with source and licence
data-local/assets/        (gitignored) your private crests and photos
docs/GUIDE.md             NEW: "how Terrace fits together" learning guide
```

## 8. Technologies and dependencies

| Add                                                        | Why                                                       | Alternative rejected                         |
| ---------------------------------------------------------- | --------------------------------------------------------- | -------------------------------------------- |
| `@fontsource/barlow`, `@fontsource/barlow-condensed` (OFL) | Bundled fonts, work offline                               | Google Fonts CDN (network calls)             |
| `lucide-react` (ISC)                                       | About 40 consistent icons; only the ones used are bundled | Hand-drawing every icon (slow, inconsistent) |

**Not adding:**

- **Animation library** (Framer Motion): CSS transitions and the Web Animations API cover our needs.
- **Audio library** (Howler.js): the Web Audio API is enough and teaches you more.
- **UI kit** (MUI/shadcn): we want our own identity.
- **Chart library**: a few simple bars and sparklines in SVG.
- **Router**: the existing store-based navigation stays.
- **Optional dev dependency:** `@axe-core/playwright` to automate an accessibility audit. I'd add it; it's dev-only.

## 9. Phased plan (each phase playable, tested and committed)

| Phase                    | Contents                                                                                                                                                           | Rough effort |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ |
| **R1 Foundations**       | Tokens, fonts, AppShell (sidebar, top bar, Continue), component library, generated crests and avatars, save v2 migration; rebuild **Home, Squad, Player, League**  | 2 days       |
| **R2 Remaining screens** | Inbox, Tactics (pitch with drag and keyboard), Training, Matches, Club, You, Title, New career, Season review, Settings shell, command palette                     | 2 days       |
| **R3 Audio**             | Audio engine, mini player, synthesised UI sounds, licensed music and SFX with credits, settings page, autoplay handling                                            | 1–1.5 days   |
| **R4 Matchday**          | Programme preview, scoreboard, 2D pitch (ball zone, chance map, momentum, formations), live latest scores (vidiprinter), crowd audio, goal moment, HT/FT summaries | 2 days       |
| **R5 Living world**      | News feed (results, streaks, upsets, title and relegation races, top-scorer race, milestones), post-match reports, rivalries, trophy cabinet, board reactions      | 1.5 days     |
| **R6 Polish**            | Accessibility audit (axe), reduced motion, performance pass, optional local real-asset pack, docs/GUIDE.md, screenshots for the README                             | 1 day        |

Total about 10 days of focused work. Each phase ends with the full check, the E2E test updated, before/after screenshots, and a commit.

## 10. Risks and limitations

1. **Scope.** This is as big as M1. Mitigation: strict phases; quality over quantity; the gameplay engine is frozen during the redesign.
2. **Music quality and fit.** Free tracks vary; finding 6–10 that sound like a football menu takes curation. You'll get a shortlist to approve before anything is committed.
3. **Licence mistakes.** Mitigation: CREDITS.md, a test that enforces it, and only CC0/CC BY sources.
4. **No real crests or photos in the public game.** Generated art must look good enough. I'll prototype crests and avatars first (R1) so you can judge early.
5. **2D pitch honesty.** It shows zones and chances, not players running. It will read as "match tracker", not "highlights".
6. **Repo size** grows by about 20 MB of audio. Acceptable without Git LFS.
7. **Accessibility**: motion and sound must be optional. Reduced motion and mute are respected everywhere.
8. **Save compatibility**: M1 saves migrate to v2 automatically (tested with a fixture save).
9. **Gameplay changes I'd suggest but keep out unless you agree:** a half-time team talk with a small morale effect, and rivalry matches counting as "big games" (more pressure, larger morale swings).

## 11. Learning support

- Every file starts with a plain-language header: what it does, why it exists, and who calls it.
- Every function and component gets a comment explaining what and why. Non-obvious lines get their own comment.
- **docs/GUIDE.md** walks through the whole flow: a click → command → engine → new state → store → screen → sound. It includes a diagram and "how to add a new screen / sound / news template" recipes.
