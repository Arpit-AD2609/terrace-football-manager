import { useEffect } from "react";
import { back, go, notify, store } from "../store/store.ts";
import { PAGE_EXISTS } from "../pages.ts";
import { continueWeek } from "../actions.ts";

export interface KeyDef {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
}

/** The current page's four coloured keys (red, green, yellow, cyan). */
let handlers: (KeyDef | null)[] = [];
export function setKeyHandlers(keys: (KeyDef | null)[]): void {
  handlers = keys;
}

const isTyping = (el: EventTarget | null): boolean =>
  el instanceof HTMLElement &&
  (el.tagName === "INPUT" ||
    el.tagName === "TEXTAREA" ||
    el.tagName === "SELECT" ||
    el.isContentEditable) &&
  !(el instanceof HTMLInputElement && ["radio", "checkbox", "button"].includes(el.type));

/**
 * Global keys (docs/UI.md §3): three digits jump to a page, Esc goes back, 0 opens the index,
 * F1–F4 or Shift+1–4 trigger the coloured keys. Ignored while typing in a text field.
 */
export function useGlobalKeys(): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const fKey = /^F([1-4])$/.exec(e.key);
      const shiftDigit = e.shiftKey && /^Digit([1-4])$/.exec(e.code);
      const keyIndex = fKey ? Number(fKey[1]) - 1 : shiftDigit ? Number(shiftDigit[1]) - 1 : -1;
      if (keyIndex >= 0) {
        if (isTyping(e.target) && !fKey) return;
        const k = handlers[keyIndex];
        e.preventDefault();
        if (k && !k.disabled) k.onSelect();
        // F4 always means "Continue": pages without their own fourth action use the top bar's.
        else if (!k && keyIndex === 3 && store.get().game) continueWeek(store.get().game!);
        return;
      }
      if (isTyping(e.target)) return;
      if (e.key === "Escape") {
        if (store.get().typed) store.set({ typed: "" });
        else back();
        return;
      }
      if (/^[0-9]$/.test(e.key) && !e.shiftKey) {
        const typed = store.get().typed + e.key;
        if (typed === "0") {
          store.set({ typed: "" });
          go(0);
          return;
        }
        if (timer) clearTimeout(timer);
        if (typed.length < 3) {
          store.set({ typed });
          timer = setTimeout(() => store.set({ typed: "" }), 2500);
          return;
        }
        store.set({ typed: "" });
        const page = Number(typed);
        if (PAGE_EXISTS(page)) go(page);
        else notify(`Page ${typed} doesn't exist. Press 0 for the index.`, "error");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (timer) clearTimeout(timer);
    };
  }, []);
}
