# Terrace: UI/UX plan (draft)

Status: **draft for approval** (2026-12-01). Covers M1 screens; M2/M3 screens follow the same system.

## 1. Concept: a teletext football service

British football fans of the 1980s–2000s followed results, tables and transfer gossip on **teletext**: pages of blocky coloured text on a black screen, reached by typing a three-digit page number, with four coloured shortcut keys along the bottom. Terrace's interface is built as **your club's own teletext service**.

Why this direction:

- It is retro and specific to English football culture, without copying any management game's screens.
- It suits the content: management games are mostly tables, lists and short news items, which is what teletext pages were.
- Its devices are **functional**, not decoration:
  - **Page numbers** are real navigation addresses: type `410` to open the league table.
  - **The four coloured keys** are the context actions on every page, always in the same place.
  - **The fixed character grid** keeps table columns aligned.

What we take from teletext: the palette, the page/number system, double-height headings, block-mosaic graphics, the coloured shortcut bar. What we do **not** take: any broadcaster's name, logo or page layouts (no "Ceefax" or "Teletext" branding), and the 40-column limit (we use a wider grid on large screens).

## 2. Design tokens

### 2.1 Colour

Pure, flat teletext primaries on true black. Each colour has a fixed **meaning**, so colour is information. Colour is never the only signal; text or symbols always accompany it.

| Token       | Hex       | Meaning                                                                                                                                            | Contrast on black |
| ----------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| `--ink`     | `#000000` | Screen background                                                                                                                                  | —                 |
| `--white`   | `#FFFFFF` | Body text, names                                                                                                                                   | 21:1              |
| `--yellow`  | `#FFFF00` | Page titles, headings, your club                                                                                                                   | 19.6:1            |
| `--cyan`    | `#00FFFF` | Data and numbers, links, selected row                                                                                                              | 16.7:1            |
| `--green`   | `#00FF00` | Good news, wins, pitch graphics, "available"                                                                                                       | 15.3:1            |
| `--red`     | `#FF0000` | Losses, red cards, injuries, rule breaches (always with a symbol)                                                                                  | 5.3:1             |
| `--magenta` | `#FF00FF` | Events and inbox items needing a decision                                                                                                          | 6.7:1             |
| `--blue`    | `#0000FF` | **Background bands only** (headers, highlighted rows) with white or yellow text (8.6:1 / 8.0:1). Never used as text colour on black (2.4:1, fails) | —                 |

All text pairs meet WCAG AA, and most meet AAA.

### 2.2 Type

| Role    | Typeface                                                                   | Licence                                                                              | Use                                                                            |
| ------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Display | **Bedstead** (an outline font based on the classic teletext character set) | Public domain per the author ([bjh21.me.uk/bedstead](https://bjh21.me.uk/bedstead/)) | Page titles, double-height headings, live score, the goal moment, page numbers |
| Text    | **Atkinson Hyperlegible Mono**                                             | SIL OFL 1.1 (`@fontsource/atkinson-hyperlegible-mono`)                               | Everything else: tables, commentary, inbox, forms                              |

- Both fonts are bundled locally (no network font loading). The README credits them.
- **Fallback:** if Bedstead's status becomes a concern, swap the display face to VT323 (OFL). Only one CSS variable changes.
- **Scale:** text 16px (1rem) on a 24px line grid. Small 14px for secondary columns. Double-height headings use Bedstead at 2× line height (48px), the way teletext did it. The live score is 4× (96px). No other sizes.
- **Case:** sentence case throughout. Teletext pages often shouted in capitals; we don't, for readability.
- **Line length:** prose (inbox stories, player conversations) max 64 characters.

### 2.3 Layout grid

- The page is a **character grid**: one cell = 1ch × 24px.
  - Desktop: 96 columns (centred, with black margins).
  - Tablet: 72 columns.
  - Phone: 40 columns, the original teletext width. Wide tables scroll sideways, with the first column fixed.
- Every page has the same frame:

```
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│ P410  Terrace                          Wk 14 · Sat 22 Nov 2025                  Burnley  42% │  ← header row: page no., service, date, your club, board confidence
│▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀│
│  League table                                                    (double-height, yellow)     │  ← page title
│                                                                                              │
│  … page content on the character grid …                                                      │
│                                                                                              │
│ ▓▓ Results 400 ▓▓ Form guide 411 ▓▓ Stats 420  ▓▓ Continue ▶                                 │  ← coloured key bar: red / green / yellow / cyan
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```

- **Alignment:** everything is left-aligned to the grid. Numbers are right-aligned in their columns. Nothing is centred except the live score.
- **No cards, shadows, gradients or rounded corners.** Grouping comes from blue bands, blank rows and colour.

### 2.4 Principles

1. **One bold thing: the teletext frame.** Everything inside it is quiet, dense and disciplined.
2. **Every page has a number, and every number works.** Page numbers are shown everywhere a page is mentioned.
3. **Colour means something.** Yellow = heading/you, cyan = data, green = good, red = bad, magenta = needs your decision.
4. **Keyboard first, mouse equal.** Everything reachable by keys is also clickable.
5. **The game never talks like a dashboard.** Copy reads like a football results service: short, factual, specific.

## 3. Navigation: the page index

| Page | Screen                                                         | Milestone |
| ---- | -------------------------------------------------------------- | --------- |
| 100  | Home: this week, next match, inbox summary, table snippet      | M1        |
| 110  | Inbox                                                          | M1        |
| 200  | Squad                                                          | M1        |
| 2nn  | Player profile (`2` + squad number, e.g. 209 for the number 9) | M1        |
| 250  | Medical (injuries, condition)                                  | M1        |
| 300  | Tactics (formation, XI, roles)                                 | M1        |
| 310  | Team instructions and playstyle                                | M1        |
| 320  | Training                                                       | M1        |
| 400  | Fixtures and results                                           | M1        |
| 410  | League table                                                   | M1        |
| 420  | Season stats                                                   | M1        |
| 500  | Finances                                                       | M1        |
| 510  | Board (expectations, requests)                                 | M1        |
| 600  | Manager profile and skill tree                                 | M1        |
| 700  | Match centre (live)                                            | M1        |
| 800  | Transfers                                                      | M2        |
| 900  | Career and jobs                                                | M3        |

**How to move around:**

- Type any 3 digits to jump to a page. The number appears in the header as you type, like on a real TV.
- `Esc` goes back. `0` opens the index (also a visible "Index" link in the header).
- The four coloured keys (`F1`–`F4`, or `Shift+1`–`4` on laptops without function keys) trigger the four actions in the key bar. They are also buttons.
- `Enter` / `Space` on the "Continue" key advances to the next step of the week. The Continue key is always the cyan one, bottom right, so there is one consistent place to move the game forward.
- In tables: `↑ ↓` move the row selection, `Enter` opens the row, and `s` + column letter sorts the table.

## 4. Key screens (wireframes, desktop)

### 4.1 Title and new career (P001–P010)

A sequence of pages, one question per page, like a teletext quiz:

```
P003  New career                                                    Question 3 of 7

  How would you describe your playing days?

  1  Professional, top flight.          Players respect you; analysts don't.
  2  Professional, lower leagues.       You know a dressing room.
  3  Sunday league.                     Everything to prove.
  4  Never played, always watched.      You see what others miss.

  Press 1–4, or click an answer.

▓▓ Back        ▓▓              ▓▓               ▓▓ Next ▶
```

After the last question, a summary page shows the starting attributes and _why_ ("Ex-pro: +3 Man-Management"). Then a **sealed envelope** moment: "Your potential has been assessed. Nobody, including you, knows the result yet." Then club choice (lower-tier clubs only), shown as a table with tier, expectation, budget and squad strength.

### 4.2 Squad (P200)

```
P200  Squad                                         Formation 4-2-3-1 · Familiarity 64%

  No Name                 Pos  Age  Ovr  Cond  Morale  Status     Apps  Gls  Ast  Avg
  ▀▀ ▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀ ▀▀▀  ▀▀▀  ▀▀▀  ▀▀▀▀  ▀▀▀▀▀▀  ▀▀▀▀▀▀▀▀▀  ▀▀▀▀  ▀▀▀  ▀▀▀  ▀▀▀
   1 J. Example           GK    29   71   100  Good    Key        14    0    0  7.0
   4 A. Sample            CB    24   68    92  Okay    Regular    13    1    0  6.8
   9 R. Placeholder       ST    27   74    85  Superb  Key        14    8    2  7.4
  17 K. Demo        +     CM    19   58    —   Low ▼   Prospect    3    0    0  6.4   ← "+" injured (red), "▼" falling morale
  ...

▓▓ Medical 250 ▓▓ Tactics 300 ▓▓ Training 320 ▓▓ Continue ▶
```

(Names here are placeholders for the wireframe.)

### 4.3 Player profile (P2nn)

Attributes are shown as **teletext block bars** (one block = 1 point, up to 20) beside the number, grouped by Technical/Mental/Physical, with the role's key attributes in yellow. Right column: positions (a mini mosaic pitch), role ratings and familiarity, personality description ("Model professional, temperamental"), the morale log with reasons, and season stats.

```
  Finishing    14 ██████████████
  Passing      11 ███████████
  Off the ball 16 ████████████████      ← key attribute for Poacher (yellow)
```

### 4.4 Tactics (P300)

The pitch is drawn in green **block-mosaic graphics** (the teletext way of drawing pictures) with shirt numbers on it. Beside it is the selected slot's role list with suitability ratings.

```
P300  Tactics                                   4-2-3-1 · Counter-attack · Fit 78%

  ▐▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▌      Slot: ST (9 R. Placeholder)
  ▐            9             ▌      Role                  Rating  Familiar
  ▐  11        10        7   ▌    ▶ Poacher               15.2    ████████ 100
  ▐       6          8       ▌      Pressing forward      13.1    █████     60
  ▐  3     5      4      2   ▌      Target forward        11.4    ██        20
  ▐            1             ▌      False nine            10.8    ─          0
  ▐▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▌
  Subs: 12 13 14 15 16 18 21        Warning: 6 is out of position (CM in DM slot)

▓▓ Formation  ▓▓ Instructions 310 ▓▓ Auto-pick ▓▓ Continue ▶
```

Keyboard: arrow keys move between slots on the pitch, `Enter` opens the player picker, and `r` cycles through roles.

### 4.5 Inbox (P110) and events

Event items needing a decision are magenta, with a `?` marker, and are listed first. An event page reads like a short news story (max 64 characters per line) followed by numbered choices, each with a one-line hint of the trade-off:

```
P112  Inbox                                                      Needs your decision

  Training ground scuffle

  Two senior players clashed after Tuesday's session. Staff
  separated them quickly, but the squad noticed.

  1  Fine both players.          Discipline holds. Both unhappy.
  2  Speak to them together.     Depends on your man-management.
  3  Let it go.                  Quietest now. Could happen again.
```

### 4.6 Match centre (P700)

The live match is Terrace's centrepiece:

- **Top:** a 4×-height score in Bedstead, the minute, and the scorers.
- **Middle:** commentary lines scrolling upwards, newest at the bottom, colour-coded (white for play, cyan for chances, yellow for goals, red for cards and injuries, magenta for tactical changes).
- **Right:** live stats (possession, shots, on target, condition bars for your XI).

```
P700  Match centre                                              Speed: ▶▶ (2 of 3)

        Burnley  1 – 0  Brighton                           63'
        Placeholder 41'

  58'  Brighton push higher, pressing your centre-backs.
  60'  Sample wins it back and plays it long.
  61'  Chance! Placeholder runs in behind… dragged wide.
  63'  Yellow card for Demo after a late tackle.

  Possession  44% ████████░░░░░░░░░ 56%     Shots  6 – 9   On target  3 – 2

▓▓ Pause/subs ▓▓ Tactics  ▓▓ Speed     ▓▓ Skip to end ▶
```

**The goal moment** (the one orchestrated animation): the whole screen flips to a **double-height "Goal" headline**, the scorer and the new score. On teletext this used the "flash" attribute. We flash at most twice, at under 3 flashes per second (WCAG 2.3.1). With `prefers-reduced-motion`, there's no flash: the screen shows the headline in inverse colours (yellow background) for 2 seconds.

Accessibility: a polite live region announces goals, cards and the final score. The commentary log is an ordered list that screen readers can read back.

### 4.7 Other M1 screens (same system)

- **Training (P320):** weekly team focus and intensity selectors at the top; a table of players with individual focus; last week's report below.
- **Table (P410):** blue band on your club's row; form shown as `W D L` letters in green/white/red.
- **Finances (P500):** a ledger table, the wage-to-revenue ratio as a block bar with the 70% limit marked, and the 3-season result against the limit.
- **Manager (P600):** attributes as block bars; the skill tree as an indented list of branches (not a graphical tree, which suits the medium and keyboard use); the potential hint as text ("Pundits rate you somewhere between Journeyman and Promising").
- **Season end (P690):** a full-page report in the style of a teletext results summary.

## 5. States

| State                | Treatment                                                                                                                                                                               |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading (pack, save) | Header row shows the page number counting up, the way teletext "searched" for a page (`P410 … searching`), then the page appears. Never longer than ~1 s for real loads; no fake delay. |
| Empty                | Plain text with the next action. Example (inbox): "No messages. Your staff will report here after training."                                                                            |
| Error                | Red text with a `!` marker that says what went wrong and what to do: "This save file isn't a Terrace save (missing version). Choose another file."                                      |
| Blocked action       | Explains the rule: "Pick a goalkeeper before kick-off. Slot 1 is empty."                                                                                                                |

## 6. Voice and copy

- Short and factual, like a results service. Present tense for news, past tense for results.
- Name things by what they mean to the player: "Board confidence", not "boardConfidence score".
- An action keeps the same name throughout: the "Continue" key always advances; "Save game" leads to "Game saved".
- Errors don't apologise; they say what happened and how to fix it.
- Commentary avoids clichés where possible, varies its lines, and is never mocking about injuries or personal events.

## 7. Accessibility checklist

- Semantic HTML: `<main>`, page `<h1>` (the page title), real `<table>` elements with `<th scope>`, `<button>` for actions, `<label>` for every control.
- Visible focus: a cyan block cursor (inverse colours) on the focused element, matching the teletext style.
- All colour meanings are also given in text or symbols (`+` injured, `▼` falling, `?` decision needed, `!` error).
- Block bars include the number beside them; screen readers get the number only (`aria-hidden` on the bar).
- `prefers-reduced-motion` respected (no flash, no scrolling animation).
- Zoom to 200% without loss: the grid reflows to fewer columns.
- An optional **"Calm screen"** setting (lower-saturation palette, still AA) for long sessions. This is the only theme setting in M1.

## 8. Implementation notes for the UI

- CSS custom properties for the tokens; one global stylesheet plus a small file per component.
- The grid is plain CSS: `font-family` monospace, `ch` units, `line-height: 24px`. The mosaic graphics are Unicode block elements (`▀ ▄ █ ▌ ▐`), not images.
- Components: `PageFrame` (header + title + key bar), `KeyBar`, `DataTable` (sortable, keyboard rows), `BlockBar`, `MosaicPitch`, `ChoiceList`, `Commentary`, `LiveScore`.
- A single key-handling hook manages the page-number input, coloured keys and `Esc`, and ignores keys while focus is in a text field.
- Playwright E2E runs the core flow by keyboard alone at least once.
