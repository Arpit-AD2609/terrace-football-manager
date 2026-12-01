/**
 * <PageFrame>: the header and action buttons at the top of every screen.
 *
 * Inside a career the frame sits within the AppShell (sidebar, top bar). On the title and
 * new-career screens (no game loaded yet) it shows a full-screen stage instead.
 *
 * `keys` are the screen's actions. Each one becomes a button here AND keeps its keyboard
 * shortcut (F1–F4 or Shift+1–4, handled in keys.ts), so keyboard players lose nothing.
 * `legacy` wraps screens that haven't been rebuilt yet in the compatibility styles (legacy.css).
 */
import { useEffect, type ReactNode } from "react";
import { useStore } from "../store/store.ts";
import { setKeyHandlers, type KeyDef } from "./keys.ts";
import { Toasts } from "../app/Toasts.tsx";

export function PageFrame({
  page,
  title,
  eyebrow,
  keys = [],
  children,
  legacy = true,
}: {
  page: number;
  title: string;
  /** Optional small label above the title (e.g. "Squad · 26 players"). */
  eyebrow?: string;
  keys?: (KeyDef | null)[];
  children: ReactNode;
  legacy?: boolean;
}) {
  // Whether a career is loaded decides between "inside the shell" and "full-screen stage".
  const inGame = useStore((s) => s.game !== null && s.route.page >= 100);
  // Digits typed so far for a page jump (shown as a small hint while typing).
  const typed = useStore((s) => s.typed);

  // Register this screen's actions for the F1–F4 shortcuts; unregister when it closes.
  useEffect(() => {
    setKeyHandlers(keys);
    return () => setKeyHandlers([]);
  });

  // The browser tab shows the screen name.
  useEffect(() => {
    document.title = `${title} · Terrace`;
  }, [title]);

  // Only the actions that exist (null means "no action in this slot").
  const actions = keys.filter((k): k is KeyDef => k !== null);

  const content = (
    <>
      <div className="page-head">
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1 className="page-head__title">{title}</h1>
        </div>
        <div className="page-head__actions">
          {actions.map((k, i) => (
            // Outside a career the last action is the main one (yellow); in a career the
            // top bar's Continue button is the main action, so these stay secondary.
            <button
              key={k.label}
              type="button"
              className={`ui-btn ${i === actions.length - 1 && !inGame ? "ui-btn--primary" : "ui-btn--secondary"}`}
              onClick={k.onSelect}
              disabled={k.disabled}
              title={`Shortcut: F${keys.indexOf(k) + 1}`}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>
      {/* While typing a page number, show what has been typed so far. */}
      {typed && (
        <p className="ui-muted" role="status">
          Go to page {typed.padEnd(3, "·")}
        </p>
      )}
      {/* Screens not yet rebuilt get the compatibility styles. */}
      {legacy ? <div className="legacy">{children}</div> : children}
    </>
  );

  // Inside a career: the AppShell already provides layout, transitions and toasts.
  if (inGame) return content;

  // Title and new-career screens: a centred full-screen stage with its own toasts.
  return (
    <div className="stage page-enter" data-page={page}>
      <div className="stage__inner">{content}</div>
      <Toasts />
    </div>
  );
}
