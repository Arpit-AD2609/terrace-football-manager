import { useEffect, type ReactNode } from "react";
import { go, useStore } from "../store/store.ts";
import { formatWeekDate } from "../format.ts";
import { confidenceLabel } from "../../engine/finance/board.ts";
import { setKeyHandlers, type KeyDef } from "./keys.ts";

const KEY_COLOURS = ["red", "green", "yellow", "cyan"] as const;

export function PageFrame({
  page,
  title,
  keys = [],
  children,
}: {
  page: number;
  title: string;
  keys?: (KeyDef | null)[];
  children: ReactNode;
}) {
  const game = useStore((s) => s.game);
  const typed = useStore((s) => s.typed);
  const notice = useStore((s) => s.notice);
  const saveStatus = useStore((s) => s.saveStatus);
  const club = game ? game.clubs[game.manager.clubId] : null;

  useEffect(() => {
    setKeyHandlers(keys);
    return () => setKeyHandlers([]);
  });

  useEffect(() => {
    document.title = `P${String(page).padStart(3, "0")} ${title} · Terrace`;
  }, [page, title]);

  return (
    <div className="frame">
      <div className="header" role="banner">
        <span className={`pageno${typed ? " typing" : ""}`} aria-label={`Page ${page}`}>
          P{typed ? typed.padEnd(3, "·") : String(page).padStart(3, "0")}
        </span>
        <span className="service">Terrace</span>
        {game && (
          <>
            <span className="date">
              Wk {Math.min(game.week, 38)} · {formatWeekDate(game.season.startDate, game.week)}
            </span>
            {club && (
              <span className="club" title={`Board: ${confidenceLabel(club.board.confidence)}`}>
                {club.shortName} {Math.round(club.board.confidence)}%
              </span>
            )}
            <span className="sr-only" aria-live="polite">
              {saveStatus === "saved" ? "Game saved" : ""}
            </span>
          </>
        )}
        <a
          href="#index"
          className="dim"
          onClick={(e) => {
            e.preventDefault();
            go(0);
          }}
        >
          Index 0
        </a>
      </div>
      <div className="band" aria-hidden="true" />
      <h1 className="title">{title}</h1>
      <main>
        {notice && (
          <p
            className={`notice ${notice.tone}`}
            role={notice.tone === "error" ? "alert" : "status"}
          >
            {notice.tone === "error" ? "! " : ""}
            {notice.text}
          </p>
        )}
        {children}
      </main>
      <nav className="keybar" aria-label="Page actions">
        {KEY_COLOURS.map((colour, i) => {
          const k = keys[i];
          if (!k) return <span key={colour} />;
          return (
            <button
              key={colour}
              type="button"
              className={`key key-${colour}`}
              onClick={k.onSelect}
              disabled={k.disabled}
              aria-keyshortcuts={`F${i + 1} Shift+${i + 1}`}
            >
              <span className="swatch" aria-hidden="true">
                ▓▓
              </span>
              <span>{k.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
