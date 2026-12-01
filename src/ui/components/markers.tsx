import type { Player } from "../../engine/model/types.ts";
import { injuryLabel } from "../../engine/people/injuries.ts";

export function availabilityMarker(p: Player) {
  if (p.state.injury)
    return (
      <span className="c-red" title={injuryLabel(p.state.injury)}>
        +
      </span>
    );
  if (p.state.suspension > 0)
    return (
      <span className="c-red" title="Suspended">
        S
      </span>
    );
  if (p.state.absence)
    return (
      <span className="c-magenta" title={p.state.absence.reason}>
        A
      </span>
    );
  return null;
}

export function moraleTrend(p: Player) {
  const last = p.state.moraleLog[p.state.moraleLog.length - 1];
  if (!last) return "";
  return last.delta > 0 ? " ▲" : " ▼";
}
