/**
 * Animated numbers and bars: <Meter> (one bar that fills to a percentage), <StatBar> (two teams
 * sharing one bar, e.g. possession) and <CountUp> (a number that counts up when it appears).
 *
 * How the animation works: the bar starts at 0% width, then one frame later we set the real
 * width. The CSS `transition` on width (components.css) animates between the two. People who
 * prefer reduced motion get the final value straight away (base.css switches transitions off).
 */
import { useEffect, useState } from "react";

/** Returns false on the first render and true right after, so CSS can animate from 0. */
function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    // Wait one animation frame so the browser has painted the 0% state first.
    const frame = requestAnimationFrame(() => setMounted(true));
    // Clean up if the component disappears before the frame runs.
    return () => cancelAnimationFrame(frame);
  }, []);
  return mounted;
}

/** Colour of the bar fill. "auto" picks red / yellow / green from the value. */
type MeterTone = "club" | "good" | "warn" | "bad" | "neutral" | "auto";

export function Meter({
  value,
  max = 100,
  tone = "auto",
  label,
  showValue = true,
  suffix = "%",
}: {
  value: number;
  max?: number;
  tone?: MeterTone;
  /** What the meter measures, for screen readers (e.g. "Board confidence"). */
  label: string;
  showValue?: boolean;
  suffix?: string;
}) {
  const mounted = useMounted();
  // Percentage of the bar to fill, kept between 0 and 100.
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  // "auto" tone: low is bad, middle is a warning, high is good.
  const resolved = tone === "auto" ? (pct < 35 ? "bad" : pct < 60 ? "warn" : "good") : tone;
  return (
    <span className="ui-meter">
      {/* role="meter" tells assistive technology this is a measurement with a value. */}
      <span
        className="ui-meter__track"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.round(value)}
      >
        {/* The fill animates from 0 to its width once mounted. */}
        <span
          className={`ui-meter__fill ui-meter__fill--${resolved}`}
          style={{ width: mounted ? `${pct}%` : "0%" }}
        />
      </span>
      {showValue && (
        <span className="ui-meter__value num">
          {Math.round(value)}
          {suffix}
        </span>
      )}
    </span>
  );
}

/** Two sides of one statistic (home vs away) sharing a single bar. */
export function StatBar({
  label,
  home,
  away,
  format = (v: number) => String(v),
}: {
  label: string;
  home: number;
  away: number;
  format?: (v: number) => string;
}) {
  const mounted = useMounted();
  // Share of the bar for the home side (50/50 when both are zero).
  const total = home + away;
  const homePct = total > 0 ? (home / total) * 100 : 50;
  return (
    <div className="ui-statbar">
      <div className="ui-statbar__row">
        <span className="ui-statbar__num num">{format(home)}</span>
        <span className="ui-statbar__label">{label}</span>
        <span className="ui-statbar__num ui-statbar__num--right num">{format(away)}</span>
      </div>
      {/* Decorative: the numbers above already say everything. */}
      <div className="ui-statbar__track" aria-hidden="true">
        <span className="ui-statbar__home" style={{ width: mounted ? `${homePct}%` : "50%" }} />
        <span className="ui-statbar__away" />
      </div>
    </div>
  );
}

/** A number that counts up from 0 over about 0.7 s (instantly with reduced motion). */
export function CountUp({ value, decimals = 0 }: { value: number; decimals?: number }) {
  // People who ask for reduced motion simply see the final number (checked once).
  const [reduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  // The number currently on screen while counting.
  const [shown, setShown] = useState(0);
  useEffect(() => {
    // No animation needed: the render below shows `value` directly.
    if (reduced) return;
    // When the animation started.
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      // Progress from 0 to 1 over 700 ms.
      const t = Math.min(1, (now - start) / 700);
      // Ease out: fast at first, gently settling at the end.
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(value * eased);
      // Keep going until we reach the end.
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // Stop the animation if the value changes or the component disappears.
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);
  return <span className="num">{(reduced ? value : shown).toFixed(decimals)}</span>;
}
