/**
 * Builds the LOCAL-ONLY real 2025/26 Premier League pack from transfermarkt-datasets.
 *
 *   npm run pack:real              # uses files already in data-local/raw/
 *   npm run pack:real -- --download  # downloads the needed files first (~190 MB)
 *
 * Output: data-local/real-2025-pack.json (gitignored, never publish it: see docs/PRODUCT.md §8).
 * Load it in the game from the title screen ("Load a data pack").
 *
 * Rules (docs/ARCHITECTURE.md §5.1):
 * - squad = players named in a PL matchday squad (starting or bench) before 2026-01-01, at the
 *   first PL club they were named for that season;
 * - market value = latest valuation on or before 2025-09-01 (fallback: position/age median);
 * - previous-season facts = 2024/25 appearances in any competition in the dataset.
 */
import { createWriteStream, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { readCsvGz } from "./csv.ts";
import {
  factsSchema,
  parsePack,
  type ClubFacts,
  type Facts,
  type PlayerFacts,
} from "../../src/engine/pack/schema.ts";
import { buildPack } from "../../src/engine/ratings/generate.ts";
import type { Position } from "../../src/engine/model/constants.ts";
import type { FormationId } from "../../src/engine/tactics/formations.ts";

const BASE = "https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data";
const FILES = [
  "games",
  "game_lineups",
  "appearances",
  "players",
  "player_valuations",
  "clubs",
] as const;
const RAW = new URL("../../data-local/raw/", import.meta.url);
const OUT = new URL("../../data-local/real-2025-pack.json", import.meta.url);

const SEASON = "2025";
const SEASON_START = "2025-08-15";
const SQUAD_CUTOFF = "2026-01-01";
const VALUE_CUTOFF = "2025-09-01";
const PREV_FROM = "2024-07-01";
const PREV_TO = "2025-06-30";

const path = (name: string) => new URL(`${name}.csv.gz`, RAW).pathname;

async function download(): Promise<void> {
  mkdirSync(RAW, { recursive: true });
  for (const f of FILES) {
    const res = await fetch(`${BASE}/${f}.csv.gz`);
    if (!res.ok || !res.body) throw new Error(`Download failed for ${f}: HTTP ${res.status}`);
    await pipeline(Readable.fromWeb(res.body as never), createWriteStream(path(f)));
    console.log(`downloaded ${f}`);
  }
}

const POSITION_MAP: Record<string, Position> = {
  Goalkeeper: "GK",
  "Centre-Back": "CB",
  "Left-Back": "LB",
  "Right-Back": "RB",
  "Defensive Midfield": "DM",
  "Central Midfield": "CM",
  "Attacking Midfield": "AM",
  "Left Midfield": "LM",
  "Right Midfield": "RM",
  "Left Winger": "LW",
  "Right Winger": "RW",
  "Centre-Forward": "ST",
  "Second Striker": "ST",
};

const FORMATION_MAP: Record<string, FormationId> = {
  "4-2-3-1": "4-2-3-1",
  "4-3-3 Attacking": "4-3-3",
  "4-3-3 Defending": "4-3-3",
  "4-3-3": "4-3-3",
  "3-4-2-1": "3-4-3",
  "3-4-3": "3-4-3",
  "3-4-1-2": "3-5-2",
  "3-5-2 flat": "3-5-2",
  "3-5-2": "3-5-2",
  "3-1-4-2": "3-5-2",
  "4-1-4-1": "4-1-4-1",
  "4-4-1-1": "4-4-2",
  "4-4-2": "4-4-2",
  "4-4-2 double 6": "4-4-2",
  "4-4-2 Diamond": "4-4-2",
  "5-4-1": "5-3-2",
  "5-3-2": "5-3-2",
};

const SHORT_NAMES: Record<string, string> = {
  "Manchester City": "Man City",
  "Manchester United": "Man Utd",
  "Wolverhampton Wanderers": "Wolves",
  "Brighton & Hove Albion": "Brighton",
  "Nottingham Forest": "Nott'm Forest",
  "Tottenham Hotspur": "Spurs",
  "West Ham United": "West Ham",
  "Newcastle United": "Newcastle",
  "Leeds United": "Leeds",
  "Crystal Palace": "C. Palace",
  "Aston Villa": "Aston Villa",
};

/**
 * Kit colours of the 2025/26 Premier League clubs (primary, secondary). Colours are plain facts,
 * not artwork, so this small table can live in the public repo. Clubs not listed get generated
 * colours.
 */
const REAL_COLORS: Record<string, { primary: string; secondary: string }> = {
  Arsenal: { primary: "#EF0107", secondary: "#FFFFFF" },
  "Aston Villa": { primary: "#670E36", secondary: "#95BFE5" },
  Bournemouth: { primary: "#DA291C", secondary: "#000000" },
  Brentford: { primary: "#E30613", secondary: "#FFFFFF" },
  "Brighton & Hove Albion": { primary: "#0057B8", secondary: "#FFFFFF" },
  Burnley: { primary: "#6C1D45", secondary: "#99D6EA" },
  Chelsea: { primary: "#034694", secondary: "#FFFFFF" },
  "Crystal Palace": { primary: "#1B458F", secondary: "#C4122E" },
  Everton: { primary: "#003399", secondary: "#FFFFFF" },
  Fulham: { primary: "#FFFFFF", secondary: "#000000" },
  "Leeds United": { primary: "#FFFFFF", secondary: "#1D428A" },
  Liverpool: { primary: "#C8102E", secondary: "#00B2A9" },
  "Manchester City": { primary: "#6CABDD", secondary: "#1C2C5B" },
  "Manchester United": { primary: "#DA291C", secondary: "#FBE122" },
  "Newcastle United": { primary: "#241F20", secondary: "#FFFFFF" },
  "Nottingham Forest": { primary: "#DD0000", secondary: "#FFFFFF" },
  Sunderland: { primary: "#EB172B", secondary: "#FFFFFF" },
  "Tottenham Hotspur": { primary: "#132257", secondary: "#FFFFFF" },
  "West Ham United": { primary: "#7A263A", secondary: "#1BB1E7" },
  "Wolverhampton Wanderers": { primary: "#FDB913", secondary: "#231F20" },
};

const cleanClubName = (name: string) =>
  name
    .replace(/^AFC /, "")
    .replace(/ (A?FC)$/, "")
    .trim();

async function main(): Promise<void> {
  if (process.argv.includes("--download")) await download();
  for (const f of FILES) {
    if (!existsSync(path(f))) {
      console.error(`Missing data-local/raw/${f}.csv.gz. Run: npm run pack:real -- --download`);
      process.exit(1);
    }
  }

  // 1. League games of the season.
  const gameIds = new Set<string>();
  const clubNames = new Map<string, string>();
  const formations = new Map<string, Map<string, number>>();
  for await (const g of readCsvGz(path("games"))) {
    if (g.competition_id !== "GB1" || g.season !== SEASON) continue;
    gameIds.add(g.game_id!);
    for (const side of ["home", "away"] as const) {
      const club = g[`${side}_club_id`]!;
      clubNames.set(club, g[`${side}_club_name`]!);
      const f = g[`${side}_club_formation`];
      if (f) {
        const m = formations.get(club) ?? new Map<string, number>();
        m.set(f, (m.get(f) ?? 0) + 1);
        formations.set(club, m);
      }
    }
  }
  console.log(`games: ${gameIds.size}, clubs: ${clubNames.size}`);

  // 2. Squads from matchday lineups before the cut-off (first club wins).
  const firstClub = new Map<string, { date: string; club: string; number?: number }>();
  for await (const l of readCsvGz(path("game_lineups"))) {
    if (!gameIds.has(l.game_id!) || l.date! >= SQUAD_CUTOFF) continue;
    const current = firstClub.get(l.player_id!);
    if (!current || l.date! < current.date) {
      const n = Number(l.number);
      firstClub.set(l.player_id!, {
        date: l.date!,
        club: l.club_id!,
        ...(n >= 1 && n <= 99 ? { number: n } : {}),
      });
    }
  }
  console.log(`players in matchday squads: ${firstClub.size}`);

  // 3. Previous-season facts.
  const prev = new Map<
    string,
    { minutes: number; goals: number; assists: number; cards: number }
  >();
  for await (const a of readCsvGz(path("appearances"))) {
    if (!firstClub.has(a.player_id!) || a.date! < PREV_FROM || a.date! > PREV_TO) continue;
    const p = prev.get(a.player_id!) ?? { minutes: 0, goals: 0, assists: 0, cards: 0 };
    p.minutes += Number(a.minutes_played) || 0;
    p.goals += Number(a.goals) || 0;
    p.assists += Number(a.assists) || 0;
    p.cards += (Number(a.yellow_cards) || 0) + (Number(a.red_cards) || 0);
    prev.set(a.player_id!, p);
  }

  // 4. Start-of-season market values.
  const values = new Map<string, { date: string; value: number }>();
  for await (const v of readCsvGz(path("player_valuations"))) {
    if (!firstClub.has(v.player_id!) || v.date! > VALUE_CUTOFF) continue;
    const cur = values.get(v.player_id!);
    if (!cur || v.date! > cur.date)
      values.set(v.player_id!, { date: v.date!, value: Number(v.market_value_in_eur) });
  }

  // 5. Player details.
  const players: PlayerFacts[] = [];
  const missingValue: PlayerFacts[] = [];
  for await (const p of readCsvGz(path("players"))) {
    const squad = firstClub.get(p.player_id!);
    if (!squad) continue;
    const position =
      POSITION_MAP[p.sub_position!] ?? (p.position === "Goalkeeper" ? "GK" : undefined);
    if (!position || !p.date_of_birth) continue;
    const first = p.first_name?.trim() ?? "";
    const last = p.last_name?.trim() || p.name!;
    const height = Number(p.height_in_cm);
    const facts: PlayerFacts = {
      id: `tm-${p.player_id}`,
      name: p.name!,
      shortName: first ? `${first[0]}. ${last}` : last,
      birthDate: p.date_of_birth.slice(0, 10),
      nationality: p.country_of_citizenship || "Unknown",
      foot: p.foot === "left" ? "L" : p.foot === "both" ? "B" : "R",
      heightCm: height >= 150 && height <= 215 ? height : position === "GK" ? 190 : 180,
      position,
      clubId: `tm-${squad.club}`,
      marketValue: values.get(p.player_id!)?.value ?? -1,
      ...(squad.number !== undefined ? { squadNumber: squad.number } : {}),
      prev: prev.get(p.player_id!) ?? null,
    };
    if (facts.marketValue < 0) missingValue.push(facts);
    players.push(facts);
  }
  // Fallback value: 60% of the median value of the same position (mostly young academy players).
  for (const f of missingValue) {
    const same = players
      .filter((p) => p.position === f.position && p.marketValue >= 0)
      .map((p) => p.marketValue)
      .sort((a, b) => a - b);
    f.marketValue =
      Math.round(((same[Math.floor(same.length / 2)] ?? 2_000_000) * 0.6) / 100_000) * 100_000;
  }

  // 6. Clubs.
  const clubs: ClubFacts[] = [];
  for await (const c of readCsvGz(path("clubs"))) {
    if (!clubNames.has(c.club_id!)) continue;
    const name = cleanClubName(clubNames.get(c.club_id!)!);
    const counts = formations.get(c.club_id!);
    const top = counts ? [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] : undefined;
    clubs.push({
      id: `tm-${c.club_id}`,
      name,
      shortName: SHORT_NAMES[name] ?? name.split(" ")[0]!,
      stadiumCapacity: Math.max(1000, Number(c.stadium_seats) || 20000),
      formationId: (top && FORMATION_MAP[top]) || null,
      // Identity facts: kit colours from the table above, ground name from the dataset.
      ...(REAL_COLORS[name] ? { colors: REAL_COLORS[name] } : {}),
      ...(c.stadium_name ? { stadiumName: c.stadium_name.slice(0, 80) } : {}),
    });
  }

  const facts: Facts = factsSchema.parse({
    packId: "real-pl-2025",
    name: "Premier League 2025/26 (local)",
    realPeople: true,
    season: { label: "2025/26", startDate: SEASON_START },
    clubs,
    players,
  });
  const pack = buildPack(facts, "terrace-real-v1");
  const checked = parsePack(pack);
  if (!checked.ok) {
    console.error("Pack failed validation:\n" + checked.errors.join("\n"));
    process.exit(1);
  }
  writeFileSync(OUT, JSON.stringify(pack));
  console.log(
    `Wrote ${pack.clubs.length} clubs and ${pack.players.length} players to data-local/real-2025-pack.json`,
  );
  console.log(`(${missingValue.length} players used the fallback market value)`);
}

await main();
