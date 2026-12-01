/**
 * Club finances (docs/PRODUCT.md §3.8, ARCHITECTURE §9.4). All figures are game estimates in EUR,
 * derived from tier, reputation, stadium size and squad value. They are not real club accounts.
 */
import { clamp } from "../core/math.ts";
import { SEASON_WEEKS, type Tier } from "../model/constants.ts";
import type { Club, ClubFinance, LedgerEntry, Player } from "../model/types.ts";

export const M = 1_000_000;

export const TIER_ECONOMICS: Record<
  Tier,
  { ticket: number; running: number; startBalance: number; lossLimit: number; ownerSupport: number }
> = {
  elite: { ticket: 75, running: 60 * M, startBalance: 80 * M, lossLimit: 120 * M, ownerSupport: 0 },
  established: {
    ticket: 60,
    running: 40 * M,
    startBalance: 50 * M,
    lossLimit: 90 * M,
    ownerSupport: 0,
  },
  midtable: {
    ticket: 50,
    running: 30 * M,
    startBalance: 30 * M,
    lossLimit: 60 * M,
    ownerSupport: 5 * M,
  },
  strugglers: {
    ticket: 45,
    running: 22 * M,
    startBalance: 20 * M,
    lossLimit: 45 * M,
    ownerSupport: 8 * M,
  },
  second: {
    ticket: 30,
    running: 12 * M,
    startBalance: 8 * M,
    lossLimit: 20 * M,
    ownerSupport: 6 * M,
  },
};

/** TV money: an equal share for every PL club plus a merit payment by final position. */
export const TV_EQUAL_SHARE = 105 * M;
export const meritPayment = (position: number): number => Math.max(0, 20 - position + 1) * 3.2 * M;

export const WAGE_RULE = 0.7;

/** Annual wage for a player: a base plus a share of market value. */
export function playerWage(p: Pick<Player, "marketValue">): number {
  return Math.round(0.8 * M + 0.16 * p.marketValue);
}

export function commercialIncome(reputation: number): number {
  return 5 * M + Math.pow(reputation / 100, 2.5) * 300 * M;
}

export function attendanceRate(club: Club, recentForm: ("W" | "D" | "L")[]): number {
  const wins = recentForm.filter((r) => r === "W").length;
  const losses = recentForm.filter((r) => r === "L").length;
  return clamp(0.86 + club.reputation / 1000 + wins * 0.012 - losses * 0.012, 0.75, 1);
}

export function matchdayIncome(club: Club): number {
  return club.stadiumCapacity * attendanceRate(club, club.form) * club.finance.ticketPrice;
}

/** Expected revenue for a full season (used for the wage rule and budgets). */
export function expectedRevenue(club: Club, expectedPosition: number): number {
  const matchday = club.stadiumCapacity * 0.93 * club.finance.ticketPrice * 19;
  return (
    TV_EQUAL_SHARE +
    meritPayment(expectedPosition) +
    matchday +
    club.finance.commercialBase +
    club.finance.ownerSupport
  );
}

export function createFinance(
  club: Pick<Club, "tier" | "reputation" | "stadiumCapacity">,
  squad: Player[],
  expectedPosition: number,
  pastSeed: number,
): ClubFinance {
  const econ = TIER_ECONOMICS[club.tier];
  const wageBill = squad.reduce((s, p) => s + playerWage(p), 0);
  const commercialBase = commercialIncome(club.reputation);
  const finance: ClubFinance = {
    balance: econ.startBalance,
    seasonRevenue: 0,
    seasonWages: 0,
    wageBill,
    expectedRevenue: 0,
    // Plausible recent history: small profits or losses (a seeded value in −0.5…+0.5).
    pastResults: [(pastSeed - 0.5) * econ.lossLimit * 0.5, (0.5 - pastSeed) * econ.lossLimit * 0.3],
    seasonResult: 0,
    budgets: { transfer: 0, wage: 0 },
    ruleState: "ok",
    ticketPrice: econ.ticket,
    commercialBase,
    ownerSupport: econ.ownerSupport,
    ledger: [],
  };
  const tmp = { ...club, finance } as Club;
  finance.expectedRevenue = expectedRevenue(tmp, expectedPosition);
  setBudgets(finance, econ.running);
  return finance;
}

export function setBudgets(f: ClubFinance, runningCosts: number): void {
  const surplus = f.expectedRevenue - f.wageBill - runningCosts;
  f.budgets = {
    transfer: Math.max(
      0,
      Math.round((f.balance * 0.35 + Math.max(0, surplus) * 0.5) / (0.5 * M)) * 0.5 * M,
    ),
    wage: Math.round((f.expectedRevenue * 0.65) / M) * M,
  };
}

function book(f: ClubFinance, entry: LedgerEntry, keepLedger: boolean): void {
  f.balance += entry.amount;
  f.seasonResult += entry.amount;
  if (entry.amount > 0) f.seasonRevenue += entry.amount;
  if (entry.category === "wages") f.seasonWages -= entry.amount;
  if (keepLedger) f.ledger.push(entry);
}

/** Weekly cash flow. `isHome` books matchday income. Only the user's club keeps a ledger. */
export function weeklyFinance(
  club: Club,
  week: number,
  isHome: boolean,
  keepLedger: boolean,
): void {
  const f = club.finance;
  const econ = TIER_ECONOMICS[club.tier];
  const per = (x: number) => Math.round(x / SEASON_WEEKS);
  book(
    f,
    { week, category: "tv", amount: per(TV_EQUAL_SHARE), note: "Broadcasting (equal share)" },
    keepLedger,
  );
  book(
    f,
    {
      week,
      category: "commercial",
      amount: per(f.commercialBase + f.ownerSupport),
      note: "Commercial and owner income",
    },
    keepLedger,
  );
  if (isHome)
    book(
      f,
      {
        week,
        category: "matchday",
        amount: Math.round(matchdayIncome(club)),
        note: "Gate receipts",
      },
      keepLedger,
    );
  book(f, { week, category: "wages", amount: -per(f.wageBill), note: "Wages" }, keepLedger);
  book(
    f,
    { week, category: "running", amount: -per(econ.running), note: "Running costs" },
    keepLedger,
  );
}

export function bookEvent(
  club: Club,
  week: number,
  amount: number,
  note: string,
  keepLedger: boolean,
): void {
  book(club.finance, { week, category: "event", amount: Math.round(amount), note }, keepLedger);
}

export function bookPrize(club: Club, week: number, position: number, keepLedger: boolean): void {
  book(
    club.finance,
    {
      week,
      category: "prize",
      amount: meritPayment(position),
      note: `Merit payment (finished ${position})`,
    },
    keepLedger,
  );
}

export function wageRatio(club: Club): number {
  return club.finance.expectedRevenue > 0
    ? club.finance.wageBill / club.finance.expectedRevenue
    : 1;
}

/** Three-season result: last two seasons plus this season's projection. */
export function threeSeasonResult(club: Club, weeksPlayed: number): number {
  const f = club.finance;
  const projected = weeksPlayed > 0 ? (f.seasonResult / weeksPlayed) * SEASON_WEEKS : 0;
  return f.pastResults.slice(-2).reduce((a, b) => a + b, 0) + projected;
}

export type RuleCheck = {
  state: ClubFinance["ruleState"];
  message: string | null;
  deduction: number;
};

/**
 * The board's two rules: wages ≤ 70% of revenue, and losses over three seasons within the
 * tier limit. Breaches escalate: warning → embargo → points deduction.
 */
export function checkRules(club: Club, weeksPlayed: number): RuleCheck {
  const f = club.finance;
  const limit = TIER_ECONOMICS[club.tier].lossLimit;
  const loss = -threeSeasonResult(club, weeksPlayed);
  const wageBreach = wageRatio(club) > WAGE_RULE;
  const lossBreach = loss > limit;
  if (!wageBreach && !lossBreach) {
    return { state: f.ruleState === "deducted" ? "deducted" : "ok", message: null, deduction: 0 };
  }
  const why = lossBreach
    ? `projected losses over three seasons (€${(loss / M).toFixed(1)}m) exceed the €${(limit / M).toFixed(0)}m limit`
    : `wages are ${(wageRatio(club) * 100).toFixed(0)}% of revenue (limit 70%)`;
  if (f.ruleState === "ok")
    return { state: "warning", message: `Financial warning: ${why}.`, deduction: 0 };
  if (f.ruleState === "warning")
    return { state: "embargo", message: `Transfer embargo imposed: ${why}.`, deduction: 0 };
  if (f.ruleState === "embargo" && lossBreach) {
    return {
      state: "deducted",
      message: `Six-point deduction for breaking the spending rules: ${why}.`,
      deduction: 6,
    };
  }
  return { state: f.ruleState, message: null, deduction: 0 };
}
