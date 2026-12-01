/**
 * Seeded generator for fictional clubs and players (facts only). All club and town names are
 * invented for Terrace; name lists are hand-written and generic. Any resemblance of a generated
 * full name to a real person is coincidental.
 */
import { clamp } from "../core/math.ts";
import { rngFor, type Rng } from "../core/rng.ts";
import type { Position } from "../model/constants.ts";
import type { ClubFacts, Facts, PlayerFacts } from "./schema.ts";

interface NameGroup {
  nationalities: string[];
  first: string[];
  last: string[];
  weight: number;
}

const NAME_GROUPS: NameGroup[] = [
  {
    nationalities: ["England", "England", "England", "Wales", "Scotland", "Ireland"],
    first: [
      "Callum",
      "Reece",
      "Jordan",
      "Harvey",
      "Lewis",
      "Owen",
      "Jamie",
      "Connor",
      "Toby",
      "Ellis",
      "Kieran",
      "Ashley",
      "Dean",
      "Ryan",
      "Josh",
      "Liam",
      "Mason",
      "Tyler",
      "Bradley",
      "Nathan",
    ],
    last: [
      "Hartwell",
      "Pembury",
      "Ashdown",
      "Calloway",
      "Thorne",
      "Fenwick",
      "Marsden",
      "Bramley",
      "Kettering",
      "Holloway",
      "Whitlock",
      "Sumner",
      "Brierley",
      "Lacey",
      "Oakes",
      "Penrose",
      "Rudd",
      "Stanway",
      "Tolland",
      "Wilder",
      "Garside",
      "Hollins",
      "Mabbutt",
      "Coyle",
      "Danning",
    ],
    weight: 40,
  },
  {
    nationalities: ["France", "Belgium", "Switzerland"],
    first: [
      "Mathis",
      "Lucas",
      "Théo",
      "Enzo",
      "Hugo",
      "Bastien",
      "Rémi",
      "Yanis",
      "Loïc",
      "Florian",
      "Quentin",
      "Maxime",
    ],
    last: [
      "Dufresne",
      "Lemaire",
      "Garnier",
      "Vasseur",
      "Roussel",
      "Bréval",
      "Chauvin",
      "Delorme",
      "Marchand",
      "Perrot",
      "Tessier",
      "Vidal",
    ],
    weight: 10,
  },
  {
    nationalities: ["Spain", "Portugal", "Brazil", "Argentina", "Uruguay", "Colombia"],
    first: [
      "Álvaro",
      "Diego",
      "Tiago",
      "Rafael",
      "Mateo",
      "Iker",
      "Gonzalo",
      "Rodrigo",
      "Bruno",
      "Nicolás",
      "Santiago",
      "Joaquín",
    ],
    last: [
      "Ferreiro",
      "Montaño",
      "Quintela",
      "Barros",
      "Echeverri",
      "Saldaña",
      "Arriaga",
      "Couto",
      "Peralta",
      "Benítez Ruiz",
      "Valdés",
      "Ourique",
    ],
    weight: 14,
  },
  {
    nationalities: ["Nigeria", "Ghana", "Senegal", "Ivory Coast", "Cameroon", "Mali"],
    first: [
      "Kwame",
      "Ibrahima",
      "Chidi",
      "Moussa",
      "Kofi",
      "Samuel",
      "Emeka",
      "Abdoulaye",
      "Yaw",
      "Seydou",
      "Tunde",
      "Cheikh",
    ],
    last: [
      "Adebayo",
      "Mensah",
      "Diallo",
      "Okonkwo",
      "Boateng",
      "Traoré",
      "Asante",
      "Ndiaye",
      "Eze",
      "Konaté",
      "Owusu",
      "Sarr",
    ],
    weight: 12,
  },
  {
    nationalities: ["Netherlands", "Denmark", "Norway", "Sweden", "Germany"],
    first: [
      "Jesper",
      "Lars",
      "Daan",
      "Mikkel",
      "Sander",
      "Niklas",
      "Bram",
      "Tobias",
      "Emil",
      "Jonas",
      "Ruben",
      "Fabian",
    ],
    last: [
      "Vermeulen",
      "Kristoffersen",
      "Lindqvist",
      "Haugen",
      "de Wit",
      "Brandt",
      "Søndergaard",
      "Hollander",
      "Nyberg",
      "Kessler",
      "van Rooij",
      "Aasen",
    ],
    weight: 14,
  },
  {
    nationalities: ["Croatia", "Serbia", "Poland", "Czechia", "Ukraine"],
    first: [
      "Luka",
      "Marko",
      "Filip",
      "Jakub",
      "Ivan",
      "Dominik",
      "Matej",
      "Oleksandr",
      "Petar",
      "Kamil",
    ],
    last: [
      "Horvatić",
      "Kovačević",
      "Nowicki",
      "Dvořák",
      "Petrović",
      "Marić",
      "Zieliński",
      "Bondarenko",
      "Novák",
      "Jurić",
    ],
    weight: 10,
  },
];

/**
 * The fictional league's clubs. Each has hand-picked kit colours and a ground name so the
 * redesigned interface can give every club its own identity.
 */
export const FICTIONAL_CLUBS: {
  name: string;
  shortName: string;
  capacity: number;
  colors: { primary: string; secondary: string };
  stadiumName: string;
}[] = [
  {
    name: "Kingsmere United",
    shortName: "Kingsmere",
    capacity: 61000,
    colors: { primary: "#1F4E9E", secondary: "#FFFFFF" },
    stadiumName: "Kingsmere Park",
  },
  {
    name: "Corvenhurst City",
    shortName: "Corvenhurst",
    capacity: 55000,
    colors: { primary: "#6FB1E0", secondary: "#13294B" },
    stadiumName: "The Citadel",
  },
  {
    name: "Ravensholt Athletic",
    shortName: "Ravensholt",
    capacity: 52000,
    colors: { primary: "#5B3E8E", secondary: "#E0B13A" },
    stadiumName: "The Raven's Nest",
  },
  {
    name: "Harbourside FC",
    shortName: "Harbourside",
    capacity: 48000,
    colors: { primary: "#14325C", secondary: "#F28C28" },
    stadiumName: "Quayside Stadium",
  },
  {
    name: "Wexley Wanderers",
    shortName: "Wexley",
    capacity: 40000,
    colors: { primary: "#E8731A", secondary: "#1A1A1A" },
    stadiumName: "Old Mill Lane",
  },
  {
    name: "Ashcombe Albion",
    shortName: "Ashcombe",
    capacity: 39000,
    colors: { primary: "#2E7D4F", secondary: "#FFFFFF" },
    stadiumName: "Ashcombe Road",
  },
  {
    name: "Mardale Town",
    shortName: "Mardale",
    capacity: 33000,
    colors: { primary: "#6E1E34", secondary: "#8CC8E8" },
    stadiumName: "Fellside",
  },
  {
    name: "Saltmarsh Rovers",
    shortName: "Saltmarsh",
    capacity: 32000,
    colors: { primary: "#1D5C8C", secondary: "#FFFFFF" },
    stadiumName: "Saltmarsh Park",
  },
  {
    name: "Brackenford United",
    shortName: "Brackenford",
    capacity: 31000,
    colors: { primary: "#C8202F", secondary: "#FFFFFF" },
    stadiumName: "Bracken Lane",
  },
  {
    name: "Ironbridge Forge",
    shortName: "Ironbridge",
    capacity: 30000,
    colors: { primary: "#2B2B2B", secondary: "#F2A900" },
    stadiumName: "The Foundry",
  },
  {
    name: "Elmstead Park",
    shortName: "Elmstead",
    capacity: 28000,
    colors: { primary: "#F2C230", secondary: "#1F6B3A" },
    stadiumName: "Elmstead Common",
  },
  {
    name: "Northgate Celtic",
    shortName: "Northgate",
    capacity: 27500,
    colors: { primary: "#1E8C4E", secondary: "#FFFFFF" },
    stadiumName: "Northgate Road",
  },
  {
    name: "Hollowbrook FC",
    shortName: "Hollowbrook",
    capacity: 26000,
    colors: { primary: "#1A8A8A", secondary: "#FFFFFF" },
    stadiumName: "The Hollow",
  },
  {
    name: "Castlereach City",
    shortName: "Castlereach",
    capacity: 25500,
    colors: { primary: "#7B1F2B", secondary: "#FFFFFF" },
    stadiumName: "Castle Mound",
  },
  {
    name: "Duncliffe Athletic",
    shortName: "Duncliffe",
    capacity: 24000,
    colors: { primary: "#B3202A", secondary: "#1A1A1A" },
    stadiumName: "Cliff Top",
  },
  {
    name: "Fernley Vale",
    shortName: "Fernley",
    capacity: 21000,
    colors: { primary: "#6BA539", secondary: "#1C2B4A" },
    stadiumName: "Valley Road",
  },
  {
    name: "Tidewater Town",
    shortName: "Tidewater",
    capacity: 20000,
    colors: { primary: "#2E7D5B", secondary: "#F0C93A" },
    stadiumName: "Tidewater Meadow",
  },
  {
    name: "Greystone Rangers",
    shortName: "Greystone",
    capacity: 18500,
    colors: { primary: "#5E6B78", secondary: "#C8202F" },
    stadiumName: "The Quarry End",
  },
  {
    name: "Millbourne Orient",
    shortName: "Millbourne",
    capacity: 16000,
    colors: { primary: "#D9822B", secondary: "#1C2B4A" },
    stadiumName: "Millbourne Road",
  },
  {
    name: "Westcote Borough",
    shortName: "Westcote",
    capacity: 12500,
    colors: { primary: "#7A263A", secondary: "#E0B13A" },
    stadiumName: "The Borough Ground",
  },
];

/** Squad template: positions and counts (26 players). */
const SQUAD: [Position, number][] = [
  ["GK", 3],
  ["CB", 5],
  ["LB", 2],
  ["RB", 2],
  ["DM", 2],
  ["CM", 4],
  ["AM", 1],
  ["LW", 1],
  ["LM", 1],
  ["RW", 1],
  ["RM", 1],
  ["ST", 3],
];

const G90: Partial<Record<Position, number>> = {
  CB: 0.04,
  LB: 0.03,
  RB: 0.03,
  DM: 0.05,
  CM: 0.1,
  AM: 0.22,
  LW: 0.27,
  RW: 0.27,
  LM: 0.2,
  RM: 0.2,
  ST: 0.42,
};
const A90: Partial<Record<Position, number>> = {
  CB: 0.03,
  LB: 0.09,
  RB: 0.09,
  DM: 0.07,
  CM: 0.12,
  AM: 0.2,
  LW: 0.2,
  RW: 0.2,
  LM: 0.2,
  RM: 0.2,
  ST: 0.12,
};

function poisson(rng: Rng, lambda: number): number {
  const l = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rng.next();
  } while (p > l && k < 60);
  return k - 1;
}

function heightFor(position: Position, rng: Rng): number {
  const mean = position === "GK" ? 191 : position === "CB" ? 188 : position === "ST" ? 184 : 178;
  return Math.round(clamp(rng.normal(mean, position === "GK" ? 3.5 : 5.5), 163, 204));
}

function birthDate(age: number, rng: Rng, seasonStart: string): string {
  const startYear = Number(seasonStart.slice(0, 4));
  const year = startYear - age - 1;
  const month = rng.int(1, 12);
  const day = rng.int(1, 28);
  // Born between mid-(start-age-1) and mid-(start-age) → age at season start ≈ `age`.
  const d = new Date(Date.UTC(month >= 8 ? year : year + 1, month - 1, day));
  return d.toISOString().slice(0, 10);
}

export function generatePerson(rng: Rng): { name: string; shortName: string; nationality: string } {
  const group = rng.weighted(
    NAME_GROUPS,
    NAME_GROUPS.map((g) => g.weight),
  );
  const first = rng.pick(group.first);
  const last = rng.pick(group.last);
  return {
    name: `${first} ${last}`,
    shortName: `${first[0]}. ${last}`,
    nationality: rng.pick(group.nationalities),
  };
}

/**
 * Generates fictional facts for a 20-club top division. Club strength is spread from a rich
 * elite (value factor ~2.6) to small strugglers (~0.35), around a ~€18m median player value.
 */
export function generateFictionalFacts(seed: string, startDate = "2025-08-16"): Facts {
  const clubs: ClubFacts[] = [];
  const players: PlayerFacts[] = [];
  const usedNames = new Set<string>();

  FICTIONAL_CLUBS.forEach((c, index) => {
    const clubId = `f-${c.shortName.toLowerCase()}`;
    clubs.push({
      id: clubId,
      name: c.name,
      shortName: c.shortName,
      stadiumCapacity: c.capacity,
      formationId: null,
      // Identity facts for the interface: kit colours and the ground's name.
      colors: { ...c.colors },
      stadiumName: c.stadiumName,
    });
    const clubRng = rngFor(seed, "fictional-club", clubId);
    const factor =
      2.6 * Math.pow(0.35 / 2.6, index / (FICTIONAL_CLUBS.length - 1)) * clubRng.range(0.9, 1.1);

    let n = 0;
    for (const [position, count] of SQUAD) {
      for (let i = 0; i < count; i++) {
        n++;
        const rng = rngFor(seed, "fictional-player", clubId, n);
        let person = generatePerson(rng);
        let guard = 0;
        while (usedNames.has(person.name) && guard++ < 20) person = generatePerson(rng);
        usedNames.add(person.name);

        // Earlier squad members at each position are the regular starters.
        const starter = i === 0 || (position === "CB" && i === 1) || (position === "CM" && i <= 1);
        const age = Math.round(clamp(rng.normal(starter ? 27 : 24.5, 4), 17, 35));
        const value = Math.exp(
          rng.normal(Math.log(18_000_000 * factor) + (starter ? 0.35 : -0.35), 0.6),
        );
        const minutes = starter ? rng.int(1900, 3300) : rng.int(150, 1600);
        const g = poisson(rng, ((G90[position] ?? 0) * minutes) / 90);
        const a = poisson(rng, ((A90[position] ?? 0) * minutes) / 90);
        const cards = poisson(rng, (0.15 * minutes) / 90);

        players.push({
          id: `${clubId}-${n}`,
          name: person.name,
          shortName: person.shortName,
          birthDate: birthDate(age, rng, startDate),
          nationality: person.nationality,
          foot: rng.chance(0.24) ? "L" : rng.chance(0.06) ? "B" : "R",
          heightCm: heightFor(position, rng),
          position,
          clubId,
          marketValue: Math.round(value / 100_000) * 100_000,
          prev: { minutes, goals: g, assists: a, cards },
        });
      }
    }
  });

  return {
    packId: "fictional-2025",
    name: "Fictional league (2025/26)",
    realPeople: false,
    season: { label: "2025/26", startDate },
    clubs,
    players,
  };
}
