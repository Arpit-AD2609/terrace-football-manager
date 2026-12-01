/**
 * <AppShell>: the frame around every in-game screen.
 *
 *   ┌ sidebar ┬ top bar (date · next match · board · Continue) ┐
 *   │ crest   │ page content (fades in on every navigation)    │
 *   │ menu    │                                                │
 *   │         ├ vidiprinter (latest results)                   │
 *   └─────────┴────────────────────────────────────────────────┘
 *
 * Why a shell: the menu, the Continue button and (from R2) the music player stay mounted while
 * pages change, so music never restarts and the important controls never move.
 * The shell reads game data from the store (useStore) and never changes it directly: every
 * action goes through engine commands (store.run) or navigation (store.go).
 */
import type { ReactNode } from "react";
import {
  CalendarDays,
  ChevronRight,
  Dumbbell,
  House,
  Landmark,
  LayoutGrid,
  ListOrdered,
  Mail,
  Star,
  Trophy,
  Users,
} from "lucide-react";
import { go, useStore } from "../store/store.ts";
import { continueWeek } from "../actions.ts";
import { Crest } from "../components/Crest.tsx";
import { Meter } from "../components/Meter.tsx";
import { Toasts } from "./Toasts.tsx";
import { Vidiprinter } from "./Vidiprinter.tsx";
import { userFixture } from "../../engine/game/week.ts";
import { formatWeekDate } from "../format.ts";
import { confidenceLabel } from "../../engine/finance/board.ts";
import type { GameState } from "../../engine/model/types.ts";

/** One entry in the sidebar menu. `pages` lists the page numbers that count as "inside" it. */
interface NavItem {
  label: string;
  page: number;
  icon: ReactNode;
  match: (page: number) => boolean;
  badge?: (game: GameState) => { text: string; tone: "warn" | "good" } | null;
}

/** The sidebar menu, in order. Icons come from lucide-react (ISC licence). */
const NAV: NavItem[] = [
  { label: "Home", page: 100, icon: <House size={20} />, match: (p) => p === 100 },
  {
    label: "Inbox",
    page: 110,
    icon: <Mail size={20} />,
    match: (p) => p === 110 || p === 111,
    // Yellow badge with the number of decisions waiting, otherwise unread messages.
    badge: (g) => {
      const pending = g.events.filter(
        (e) => e.status === "awaitingChoice" && e.clubId === g.manager.clubId,
      ).length;
      const unread = g.inbox.filter((i) => !i.read).length;
      return pending > 0
        ? { text: String(pending), tone: "warn" }
        : unread > 0
          ? { text: String(unread), tone: "good" }
          : null;
    },
  },
  { label: "Squad", page: 200, icon: <Users size={20} />, match: (p) => p >= 200 && p < 300 },
  {
    label: "Tactics",
    page: 300,
    icon: <LayoutGrid size={20} />,
    match: (p) => p === 300 || p === 310,
  },
  { label: "Training", page: 320, icon: <Dumbbell size={20} />, match: (p) => p === 320 },
  {
    label: "Matches",
    page: 400,
    icon: <CalendarDays size={20} />,
    match: (p) => p === 400 || p === 700,
  },
  { label: "League", page: 410, icon: <Trophy size={20} />, match: (p) => p === 410 || p === 420 },
  { label: "Club", page: 500, icon: <Landmark size={20} />, match: (p) => p === 500 || p === 510 },
  {
    label: "You",
    page: 600,
    icon: <Star size={20} />,
    match: (p) => p === 600 || p === 690,
    // Green badge when skill points are waiting to be spent.
    badge: (g) =>
      g.manager.skillPoints > 0 ? { text: `+${g.manager.skillPoints}`, tone: "good" } : null,
  },
  { label: "Saves & keys", page: 0, icon: <ListOrdered size={20} />, match: (p) => p === 0 },
];

/** Label for the Continue button, so you always know what pressing it will do. */
function continueLabel(game: GameState): string {
  if (game.phase === "seasonEnd") return "Season review";
  if (game.phase === "sacked") return "Read the news";
  return game.stage === "planning" ? "Continue: Train" : "Continue: Match";
}

export function AppShell({ children }: { children: ReactNode }) {
  // Everything the shell shows comes from the current game in the store.
  const game = useStore((s) => s.game)!;
  const route = useStore((s) => s.route);
  // The manager's club, used for the crest, name and colours.
  const club = game.clubs[game.manager.clubId]!;
  // This week's match for the "Next" chip (none after the season ends).
  const fixture = game.phase === "inSeason" ? userFixture(game) : undefined;
  const home = fixture?.homeId === club.id;
  const opponent = fixture ? game.clubs[home ? fixture.awayId : fixture.homeId] : undefined;

  return (
    <div className="shell">
      {/* ---------------- Sidebar ---------------- */}
      <nav className="shell__nav" aria-label="Main">
        <div className="shell__club">
          <Crest club={club} size={40} />
          <div className="shell__club-text">
            <span className="shell__club-name">{club.name}</span>
            <span className="ui-muted">Manager · {game.manager.name}</span>
          </div>
        </div>
        <ul className="shell__menu">
          {NAV.map((item) => {
            // Highlight the menu item for the current page.
            const active = item.match(route.page);
            const badge = item.badge?.(game) ?? null;
            return (
              <li key={item.label}>
                <button
                  type="button"
                  className={`shell__link${active ? " is-active" : ""}`}
                  aria-current={active ? "page" : undefined}
                  onClick={() => go(item.page)}
                >
                  <span aria-hidden="true">{item.icon}</span>
                  <span>{item.label}</span>
                  {badge && (
                    <span className={`ui-pill ui-pill--${badge.tone} shell__badge`}>
                      {badge.text}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        {/* The music player joins here in phase R2. */}
      </nav>

      <div className="shell__main">
        {/* ---------------- Top bar ---------------- */}
        <header className="shell__top">
          <div className="shell__when">
            <span className="eyebrow">
              {game.realPeople ? "Premier League" : "The League"} · {game.season.label}
            </span>
            <span className="shell__date">
              Week {Math.min(game.week, 38)} · {formatWeekDate(game.season.startDate, game.week)}
            </span>
          </div>
          {/* Next match chip: venue and opponent with their crest. */}
          {opponent && (
            <button
              type="button"
              className="shell__next"
              onClick={() => go(700)}
              aria-label={`Next match: ${home ? "home" : "away"} against ${opponent.name}`}
            >
              <span className="ui-pill">{home ? "H" : "A"}</span>
              <Crest club={opponent} size={22} />
              <span>{opponent.shortName}</span>
            </button>
          )}
          {/* Board confidence as an animated bar. */}
          <div className="shell__board" title={confidenceLabel(club.board.confidence)}>
            <span className="ui-muted">Board</span>
            <Meter value={club.board.confidence} label="Board confidence" />
          </div>
          {/* The one Continue button, always in the same place. */}
          <button
            type="button"
            className="ui-btn ui-btn--primary shell__continue"
            onClick={() => continueWeek(game)}
          >
            {continueLabel(game)}
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </header>

        {/* ---------------- Page content ---------------- */}
        {/* The key changes on every navigation, so React re-mounts the page and the CSS
            entrance animation (.page-enter) plays again. */}
        <main className="shell__content page-enter" key={`${route.page}:${route.param ?? ""}`}>
          {children}
        </main>

        {/* ---------------- Vidiprinter (the signature retro touch) ---------------- */}
        <Vidiprinter game={game} />
      </div>
      <Toasts />
    </div>
  );
}
