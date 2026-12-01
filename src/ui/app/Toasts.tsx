/**
 * <Toasts>: shows the latest message from the store (store.notice) as a small card that slides
 * in at the bottom right. Success messages disappear after a few seconds; errors stay until you
 * close them, so you never miss why something didn't work.
 */
import { useEffect } from "react";
import { X } from "lucide-react";
import { store, useStore } from "../store/store.ts";

export function Toasts() {
  // The current message (or null).
  const notice = useStore((s) => s.notice);

  useEffect(() => {
    // Only success messages close themselves.
    if (!notice || notice.tone === "error") return;
    // Clear the message after 5 seconds…
    const timer = setTimeout(() => store.set({ notice: null }), 5000);
    // …unless a new message replaces it first.
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    // aria-live makes screen readers announce new messages without moving focus.
    <div className="ui-toasts" aria-live="polite">
      {notice && (
        <div
          className={`ui-toast${notice.tone === "error" ? " ui-toast--error" : ""}`}
          role={notice.tone === "error" ? "alert" : "status"}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            className="ui-toast__close"
            aria-label="Close message"
            onClick={() => store.set({ notice: null })}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
