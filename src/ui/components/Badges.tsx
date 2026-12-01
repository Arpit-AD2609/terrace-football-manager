/**
 * Small status pieces: <Pill> (a rounded label with a meaning colour) and <FormDots>
 * (the last five results as W/D/L squares).
 *
 * Colour is never the only signal: every pill has words and every form dot has its letter.
 */
import type { ReactNode } from "react";

/** Meaning of a pill, which sets its colours (see .ui-pill--* in components.css). */
export type Tone = "neutral" | "good" | "bad" | "warn" | "club" | "info";

export function Pill({
  tone = "neutral",
  children,
  title,
}: {
  tone?: Tone;
  children: ReactNode;
  title?: string;
}) {
  return (
    <span className={`ui-pill ui-pill--${tone}`} title={title}>
      {children}
    </span>
  );
}

/** Words for each result letter, read out by screen readers. */
const RESULT_WORD = { W: "won", D: "drew", L: "lost" } as const;

export function FormDots({ form, size = 22 }: { form: ("W" | "D" | "L")[]; size?: number }) {
  // Nothing played yet.
  if (form.length === 0) return <span className="ui-muted">No games yet</span>;
  return (
    // One accessible sentence for the whole row, e.g. "Form: won, drew, lost".
    <span
      className="ui-form"
      role="img"
      aria-label={`Form: ${form.map((r) => RESULT_WORD[r]).join(", ")}`}
    >
      {form.map((r, i) => (
        // Each square shows its letter and gets its colour from the result.
        <span
          key={i}
          className={`ui-form__dot ui-form__dot--${r}`}
          style={{ width: size, height: size }}
          aria-hidden="true"
        >
          {r}
        </span>
      ))}
    </span>
  );
}
