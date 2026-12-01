import { Component, useEffect, type ReactNode } from "react";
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
    return (
      <div className="frame">
        <div className="header">
          <span className="pageno">P999</span>
          <span className="service">Terrace</span>
        </div>
        <div className="band" />
        <h1 className="title">Something went wrong</h1>
        <main>
          <p className="c-red">! {this.state.error.message}</p>
          <p className="prose">
            Your last autosave is safe. Return to the title screen and continue from there.
          </p>
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              setGame(null);
              go(1);
              this.setState({ error: null });
            }}
          >
            Back to the title screen
          </button>
        </main>
      </div>
    );
  }
}

export function App() {
  useGlobalKeys();
  const route = useStore((s) => s.route);
  const game = useStore((s) => s.game);
  const calm = useStore((s) => s.calm);
  const needsGame = route.page >= 100;

  useEffect(() => {
    document.documentElement.classList.toggle("calm", calm);
  }, [calm]);

  const page =
    needsGame && !game
      ? 1
      : PAGE_EXISTS(route.page) || route.page === 2 || route.page === 111 || route.page === 299
        ? route.page
        : 1;
  return (
    <ErrorBoundary key={page}>
      <Screen page={page} />
    </ErrorBoundary>
  );
}
