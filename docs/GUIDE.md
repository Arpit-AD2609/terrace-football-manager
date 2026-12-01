# How Terrace fits together

A guide to the code for understanding, debugging and extending it. It grows with each phase;
this version covers the engine, the data flow, the Floodlights interface, assets, theming and
animation. Audio arrives in phase R2.

## 1. The big picture

```
 ┌────────────────────────── browser ───────────────────────────┐
 │                                                              │
 │  Screens (src/ui/screens)        ←─ read ─┐                  │
 │     │ click                               │                  │
 │     ▼                                     │                  │
 │  Commands (engine/game/commands.ts)       │                  │
 │     │ return a NEW GameState              │                  │
 │     ▼                                     │                  │
 │  Store (ui/store/store.ts) ── notifies ───┘ ── autosave ──► IndexedDB
 │                                                              │
 │  Engine (src/engine): pure TypeScript, no React, no browser  │
 └──────────────────────────────────────────────────────────────┘
```

Three rules keep this simple:

1. **The engine knows nothing about the interface.** `src/engine` never imports React or uses `window`/`document` (ESLint enforces it). That's why the same engine runs in the browser, in unit tests and in the Node harness.
2. **The interface never edits game data directly.** Screens call a command (for example `setTactics(game, newTactics)`). The command copies the state, checks the input, applies the change, and returns `{ ok: true, state }` or `{ ok: false, error }`.
3. **The store is the single source of truth for the interface.** `run(result)` puts the new state in the store, schedules an autosave and shows any message. Every component that reads from the store re-renders.

## 2. Following one click

Example: you change the team's mentality on the instructions page.

1. `InstructionsPage` (`ui/screens/Tactics.tsx`) renders radio buttons from `club.tactics.instructions`.
2. On change it calls `run(setTactics(game, { ...tactics, instructions: { ...old, mentality: 4 } }))`.
3. `setTactics` (`engine/game/commands.ts`) validates the formation, roles, players and instruction ranges, then returns a cloned state with the new tactics.
4. `run` (`ui/store/store.ts`) calls `store.set({ game })`.
5. `useStore` (`useSyncExternalStore` under the hood) tells every subscribed component the store changed. Components re-read what they need and React redraws only what differs.
6. After 400 ms without further changes, `scheduleAutosave` writes the state to IndexedDB (`ui/store/persistence.ts`).

## 3. How components receive game data

- **Screens** read the store directly: `const game = useStore((s) => s.game)!`.
- **Shared facts** come from `ui/gameData.ts`, for example `myClub(game)`, `nextMatch(game)` and `leagueTable(game)`. Several screens need the same facts, so they're computed in one place and every screen agrees.
- **Components** (`ui/components/`) receive only the data they need as props, for example `<Crest club={club} size={48} />` or `<Meter value={62} label="Board confidence" />`. They don't know about the store, so they're easy to reuse and reason about.

## 4. The interface layers

| Layer         | Files                                              | Job                                                                     |
| ------------- | -------------------------------------------------- | ----------------------------------------------------------------------- |
| Design tokens | `ui/styles/tokens.css`                             | Every colour, font, size and duration as a CSS variable                 |
| Base          | `ui/styles/base.css`                               | Page defaults, focus ring, shared animations, the reduced-motion switch |
| Components    | `ui/components/*.tsx` + `ui/styles/components.css` | Button, Card, Pill, Meter, Table, Crest, Avatar, StadiumArt…            |
| App shell     | `ui/app/AppShell.tsx` + `ui/styles/shell.css`      | Sidebar, top bar with Continue, page transition, vidiprinter, toasts    |
| Screens       | `ui/screens/*.tsx` + `ui/styles/screens.css`       | One file per area of the game                                           |
| Compatibility | `ui/styles/legacy.css`                             | Restyles screens not rebuilt yet; deleted after R3                      |

**Why plain CSS with tokens, not a CSS library?** The game has its own identity, and plain CSS teaches the fundamentals. Tokens give the consistency a library would. Class names follow `ui-component__part--variant`, so it's always clear which component a rule belongs to.

## 5. Club colours (theming)

`ui/theme/clubTheme.ts` turns a club's kit colours into three variables:

- `--club`: the primary kit colour, for fills;
- `--club-ink`: black or white, whichever is readable on that fill;
- `--club-line`: a kit colour that shows up as a line on the dark background.

`App.tsx` calls `applyClubTheme(club.colors)` whenever the career's club changes, which sets the variables on `<html>`. Every CSS rule that uses `var(--club…)` updates instantly.

It uses the same contrast formula as accessibility checkers (WCAG). Without it, a white kit would be invisible text on white fills, and a black kit would disappear into the background. The tests in `clubTheme.test.ts` check this for white, black, navy, gold and claret kits.

## 6. Images: real when you have them, generated otherwise

```
private-assets/crests/arsenal.png  ──► npm run assets:manifest ──► private-assets/manifest.json
                                                                          │
browser start: loadPrivateAssets() fetches /private/manifest.json ◄───────┘
                     │ (404 on GitHub/production → empty list)
<Crest club={…}>  ── crestUrl(club) ──► "/private/crests/arsenal.png" or null
                                         │ null → draw the generated SVG crest
```

- **Serving:** `tools/assets/privateAssetsPlugin.ts` adds `/private/…` to the dev and preview servers only. It refuses paths outside the folder (`../`) and never copies files into `dist/`. `tools/assets/check-dist.ts` fails the build if anything private ever does.
- **Matching:** `slugify()` turns names into keys (`"Brighton & Hove Albion"` → `brighton-hove-albion`). Files can be named by club or player name, or by id.
- **Fallbacks:** `Crest`, `Avatar` and `StadiumArt` draw original SVG art from the club colours. If a private image file fails to load, `onError` switches back to the drawing.
- **Re-rendering when the manifest arrives:** the manifest loads asynchronously. Components subscribe with `useSyncExternalStore(subscribeAssets, assetsVersion)`, so they redraw once it has loaded.

### Recipe: add your own real crest

1. Save the image as `private-assets/crests/<club name>.png` (or `.svg`, `.webp`, `.jpg`).
2. Run `npm run assets:manifest`.
3. Reload the game (dev or preview server). The crest appears everywhere that club is shown.

Player photos work the same way in `private-assets/players/`, and stadium photos in `private-assets/stadiums/`.

## 7. Animation

| Effect                   | How                                                                                                                        | Where                          |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| Page transition          | The content area's React `key` changes on every navigation, so React re-mounts it and the CSS animation `page-enter` plays | `AppShell.tsx`, `base.css`     |
| Button press             | `transform: scale(0.97)` on `:active`, with a 120 ms transition                                                            | `components.css`               |
| Card hover lift          | `translateY(-2px)` + shadow on `.ui-card--link:hover`                                                                      | `components.css`               |
| Animated bars            | Render at 0%, then one animation frame later set the real width; CSS `transition: width` animates it                       | `Meter.tsx` (`useMounted`)     |
| Counting numbers         | `requestAnimationFrame` loop easing from 0 to the value over 700 ms                                                        | `Meter.tsx` (`CountUp`)        |
| Floodlights on the title | CSS keyframes `lights-on` with a staggered `animation-delay` per light                                                     | `Title.tsx`, `base.css`        |
| Vidiprinter              | Two copies of the text in a row, translated by −50% in a loop                                                              | `Vidiprinter.tsx`, `shell.css` |
| Toasts                   | Slide in with `toast-in`; success messages auto-close after 5 s                                                            | `Toasts.tsx`                   |

**Reduced motion:** `base.css` sets every animation and transition to 1 ms when the system asks for reduced motion, and `CountUp` shows the final number immediately.

**Why CSS and not an animation library:** our motions are short and simple. CSS runs on the browser's compositor (smooth), adds no dependency, and is easy to inspect in DevTools.

## 8. Keyboard

`ui/components/keys.ts` handles global keys:

- three digits jump to a page;
- `Esc` goes back;
- F1–F4 (or Shift+1–4) trigger the current page's actions;
- F4 falls back to Continue on any page without its own fourth action.

Screens register their actions through `PageFrame`'s `keys` prop.

## 9. Recipes

**Add a new screen**

1. Create `ui/screens/MyScreen.tsx` and render `<PageFrame page={123} title="…" legacy={false}>…</PageFrame>`.
2. Add `case 123: return <MyScreen />;` in `App.tsx` and an entry in `PAGE_INDEX` (`ui/pages.ts`).
3. Optionally add a sidebar item in `NAV` (`ui/app/AppShell.tsx`).

**Add a component**

1. Create `ui/components/Thing.tsx`, taking only the props it needs.
2. Add its styles to `components.css` under `.ui-thing`.
3. Use tokens (`var(--…)`), never raw colours.

**Change the game itself**

1. Add or change a command in `engine/game/commands.ts` (validate input, clone state, return a result).
2. Test it in `engine/**/*.test.ts`.
3. If it touches the simulation, run `npm run harness` on both packs.
