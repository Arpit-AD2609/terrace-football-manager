import type { Club, Fixture } from "../model/types.ts";

export interface TableRow {
  clubId: string;
  name: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  deducted: number;
  form: ("W" | "D" | "L")[];
}

/**
 * League table from fixture results, Premier League tiebreakers:
 * points → goal difference → goals scored → head-to-head points → name.
 */
export function computeTable(
  clubs: Record<string, Pick<Club, "id" | "name">>,
  fixtures: readonly Fixture[],
  deductions: Record<string, number> = {},
): TableRow[] {
  const rows = new Map<string, TableRow>();
  for (const club of Object.values(clubs)) {
    rows.set(club.id, {
      clubId: club.id,
      name: club.name,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDifference: 0,
      points: -(deductions[club.id] ?? 0),
      deducted: deductions[club.id] ?? 0,
      form: [],
    });
  }

  const played = fixtures.filter((f) => f.result !== null).sort((a, b) => a.week - b.week);
  for (const f of played) {
    const home = rows.get(f.homeId);
    const away = rows.get(f.awayId);
    const r = f.result;
    if (!home || !away || !r) continue;
    home.played++;
    away.played++;
    home.goalsFor += r.homeGoals;
    home.goalsAgainst += r.awayGoals;
    away.goalsFor += r.awayGoals;
    away.goalsAgainst += r.homeGoals;
    if (r.homeGoals > r.awayGoals) {
      home.won++;
      away.lost++;
      home.points += 3;
      home.form.push("W");
      away.form.push("L");
    } else if (r.homeGoals < r.awayGoals) {
      away.won++;
      home.lost++;
      away.points += 3;
      home.form.push("L");
      away.form.push("W");
    } else {
      home.drawn++;
      away.drawn++;
      home.points++;
      away.points++;
      home.form.push("D");
      away.form.push("D");
    }
  }

  const list = [...rows.values()];
  for (const row of list) {
    row.goalDifference = row.goalsFor - row.goalsAgainst;
    row.form = row.form.slice(-5);
  }

  const primary = (a: TableRow, b: TableRow) =>
    b.points - a.points || b.goalDifference - a.goalDifference || b.goalsFor - a.goalsFor;
  list.sort((a, b) => primary(a, b) || a.name.localeCompare(b.name));

  // Teams still level are separated by a head-to-head mini-league among just those teams
  // (pairwise comparison would not be transitive when three teams beat each other in a circle).
  const result: TableRow[] = [];
  for (let i = 0; i < list.length;) {
    let j = i + 1;
    while (j < list.length && primary(list[i]!, list[j]!) === 0) j++;
    const group = list.slice(i, j);
    if (group.length > 1) {
      const ids = new Set(group.map((r) => r.clubId));
      const mini = new Map<string, number>(group.map((r) => [r.clubId, 0]));
      for (const f of played) {
        const r = f.result;
        if (!r || !ids.has(f.homeId) || !ids.has(f.awayId)) continue;
        const hp = r.homeGoals > r.awayGoals ? 3 : r.homeGoals === r.awayGoals ? 1 : 0;
        const ap = r.awayGoals > r.homeGoals ? 3 : r.homeGoals === r.awayGoals ? 1 : 0;
        mini.set(f.homeId, (mini.get(f.homeId) ?? 0) + hp);
        mini.set(f.awayId, (mini.get(f.awayId) ?? 0) + ap);
      }
      group.sort(
        (a, b) =>
          (mini.get(b.clubId) ?? 0) - (mini.get(a.clubId) ?? 0) || a.name.localeCompare(b.name),
      );
    }
    result.push(...group);
    i = j;
  }
  return result;
}

export function positionOf(table: readonly TableRow[], clubId: string): number {
  return table.findIndex((r) => r.clubId === clubId) + 1;
}
