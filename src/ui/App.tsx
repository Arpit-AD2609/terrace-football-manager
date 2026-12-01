import { Component, useEffect, type ReactNode } from "react";
import { AppShell } from "./app/AppShell.tsx";
import { applyClubTheme } from "./theme/clubTheme.ts";
import { loadPrivateAssets } from "./assets/privateAssets.ts";
import { useGlobalKeys } from "./components/keys.ts";
import { go, setGame, useStore } from "./store/store.ts";
import { PAGE_EXISTS } from "./pages.ts";
import { Title } from "./screens/Title.tsx";
import { NewCareer } from "./screens/NewCareer.tsx";
import { Index } from "./screens/Index.tsx";
import { Home } from "./screens/Home.tsx";
import { Inbox, InboxItemPage } from "./screens/Inbox.tsx";
import { Squad, Medical } from "./screens/Squad.tsx";
import { PlayerProfile } from "./screens/PlayerProfile.tsx";
import { Tactics, InstructionsPage } from "./screens/Tactics.tsx";
import { Training } from "./screens/Training.tsx";
import { Fixtures, LeagueTable, Stats } from "./screens/League.tsx";
import { Finances, BoardPage } from "./screens/Club.tsx";
import { ManagerPage, SeasonEnd } from "./screens/Manager.tsx";
import { MatchCentre } from "./screens/Match.tsx";

function Screen({ page }: { page: number }) {
  switch (page) {
    case 0:
      return <Index />;
    case 1:
      return <Title />;
    case 2:
      return <NewCareer />;
    case 100:
      return <Home />;
    case 110:
      return <Inbox />;
    case 111:
      return <InboxItemPage />;
    case 200:
      return <Squad />;
    case 250:
      return <Medical />;
    case 300:
      return <Tactics />;
    case 310:
      return <InstructionsPage />;
    case 320:
      return <Training />;
    case 400:
      return <Fixtures />;
    case 410:
      return <LeagueTable />;
    case 420:
      return <Stats />;
    case 500:
      return <Finances />;
    case 510:
      return <BoardPage />;
    case 600:
      return <ManagerPage />;
    case 690:
      return <SeasonEnd />;
    case 700:
      return <MatchCentre />;
    default:
      if ((page > 200 && page < 250) || page === 299) return <PlayerProfile />;
      return <Title />;
  }
}

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  override render() {
    if (!this.state.error) return this.props.children;
    // A friendly error page on the stage layout, with a way back to safety.
    return (
      <div className="stage">
        <div className="stage__inner">
          <p className="eyebrow">Something went wrong</p>
          <h1 className="page-head__title">That screen couldn't be shown</h1>
          <p style={{ color: "var(--card-red-text)", margin: "16px 0" }}>
            {this.state.error.message}
          </p>
          <p style={{ marginBottom: 24 }}>
            Your last autosave is safe. Return to the title screen and continue from there.
          </p>
          <button
            type="button"
            className="ui-btn ui-btn--primary"
            onClick={() => {
              // Leave the broken career screen and clear the error.
              setGame(null);
              go(1);
              this.setState({ error: null });
            }}
          >
            Back to the title screen
          </button>
        </div>
      </div>
    );
  }
}

export function App() {
  // Global keyboard shortcuts (page numbers, Esc, F1–F4) work on every screen.
  useGlobalKeys();
  // Which page to show, and the current career (null on the title screen).
  const route = useStore((s) => s.route);
  const game = useStore((s) => s.game);
  // In-game pages (100 and up, plus the index while a career is loaded) need a career.
  const needsGame = route.page >= 100;
  // The club's kit colours, used to tint the whole interface.
  const colors = game ? game.clubs[game.manager.clubId]?.colors : null;

  // Look for your private crests and photos once, when the app starts.
  useEffect(() => {
    void loadPrivateAssets();
  }, []);

  // Re-tint the interface whenever the club changes (or reset it on the title screen).
  useEffect(() => {
    applyClubTheme(colors ?? null);
  }, [colors]);

  // Fall back to the title screen for pages that don't exist or need a career we don't have.
  const page =
    needsGame && !game
      ? 1
      : PAGE_EXISTS(route.page) || route.page === 2 || route.page === 111 || route.page === 299
        ? route.page
        : 1;

  // The screen itself, protected so a rendering error shows a friendly page, not a blank one.
  const screen = (
    <ErrorBoundary key={page}>
      <Screen page={page} />
    </ErrorBoundary>
  );

  // In a career, every screen (including the index, page 0) sits inside the app shell.
  if (game && (page >= 100 || page === 0)) return <AppShell>{screen}</AppShell>;
  // Title and new-career screens use the full-screen stage instead.
  return screen;
}
