import { PageFrame } from "../components/PageFrame.tsx";
import { DataTable } from "../components/DataTable.tsx";
import { go, run, useStore } from "../store/store.ts";
import {
  WAGE_RULE,
  wageRatio,
  threeSeasonResult,
  TIER_ECONOMICS,
} from "../../engine/finance/finance.ts";
import { confidenceLabel } from "../../engine/finance/board.ts";
import { askBoard } from "../../engine/game/commands.ts";
import { TIER_LABELS } from "../../engine/model/constants.ts";
import type { LedgerEntry } from "../../engine/model/types.ts";
import { money } from "../format.ts";
import { continueWeek } from "../actions.ts";

const CATEGORY: Record<LedgerEntry["category"], string> = {
  tv: "Broadcasting",
  matchday: "Matchday",
  commercial: "Commercial",
  prize: "Prize money",
  wages: "Wages",
  running: "Running costs",
  event: "Other",
  fine: "Fines",
};

export function Finances() {
  const game = useStore((s) => s.game)!;
  const club = game.clubs[game.manager.clubId]!;
  const f = club.finance;
  const ratio = wageRatio(club);
  const weeksPlayed = Math.min(38, game.week - 1);
  const three = threeSeasonResult(club, weeksPlayed);
  const limit = TIER_ECONOMICS[club.tier].lossLimit;
  const byCategory = new Map<LedgerEntry["category"], number>();
  for (const e of f.ledger)
    byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount);
  const ratioBlocks = Math.round(ratio * 20);
  const limitBlock = Math.round(WAGE_RULE * 20);

  return (
    <PageFrame
      page={500}
      title="Finances"
      keys={[
        { label: "Board 510", onSelect: () => go(510) },
        null,
        null,
        { label: "Continue", onSelect: () => continueWeek(game) },
      ]}
    >
      <p className="dim">
        All figures are game estimates, not real club accounts. {TIER_LABELS[club.tier]} club.
      </p>
      <div className="cols">
        <section>
          <h2>Position</h2>
          <ul className="plain">
            <li>
              Bank balance{" "}
              <span className={f.balance < 0 ? "c-red" : "c-cyan"}>{money(f.balance)}</span>
            </li>
            <li>
              Season so far{" "}
              <span className={f.seasonResult < 0 ? "c-red" : "c-green"}>
                {money(f.seasonResult)}
              </span>
            </li>
            <li>
              Transfer budget <span className="c-cyan">{money(f.budgets.transfer)}</span>{" "}
              <span className="dim">(transfers arrive in a later version)</span>
            </li>
            <li>
              Wage bill <span className="c-cyan">{money(f.wageBill)}</span> a season
            </li>
          </ul>
          <h2>Rules</h2>
          <p>
            Wages vs revenue{" "}
            <span className={ratio > WAGE_RULE ? "c-red" : "c-cyan"}>
              {Math.round(ratio * 100)}%
            </span>{" "}
            (limit 70%)
            <br />
            <span className="blockbar" aria-hidden="true">
              {Array.from({ length: 20 }, (_, i) => (
                <span
                  key={i}
                  className={i === limitBlock ? "c-red" : i < ratioBlocks ? "c-cyan" : "dim"}
                >
                  {i === limitBlock ? "▌" : i < ratioBlocks ? "█" : "░"}
                </span>
              ))}
            </span>
          </p>
          <p>
            Three-season result{" "}
            <span className={three < -limit ? "c-red" : "c-cyan"}>{money(three)}</span> (loss limit{" "}
            {money(limit)})
            <br />
            Status:{" "}
            <span className={f.ruleState === "ok" ? "c-green" : "c-red"}>
              {f.ruleState === "ok"
                ? "Within the rules"
                : f.ruleState === "warning"
                  ? "! Warning"
                  : f.ruleState === "embargo"
                    ? "! Transfer embargo"
                    : "! Points deducted"}
            </span>
          </p>
        </section>
        <section>
          <h2>This season by type</h2>
          <table className="data">
            <caption className="sr-only">Income and costs by type</caption>
            <tbody>
              {[...byCategory.entries()].map(([cat, amount]) => (
                <tr key={cat}>
                  <th scope="row">{CATEGORY[cat]}</th>
                  <td className={amount < 0 ? "num c-red" : "num"}>{money(amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
      <h2>Ledger</h2>
      {f.ledger.length === 0 ? (
        <p className="dim">No transactions yet. Money moves after each matchday.</p>
      ) : (
        <DataTable
          caption="Recent transactions"
          rows={f.ledger
            .map((e, i) => ({ ...e, i }))
            .reverse()
            .slice(0, 30)}
          rowKey={(e) => String(e.i)}
          columns={[
            { key: "wk", label: "Wk", num: true, render: (e) => e.week },
            { key: "type", label: "Type", render: (e) => CATEGORY[e.category] },
            { key: "note", label: "Detail", render: (e) => e.note },
            {
              key: "amt",
              label: "Amount",
              num: true,
              render: (e) => (
                <span className={e.amount < 0 ? "c-red" : undefined}>{money(e.amount)}</span>
              ),
            },
          ]}
        />
      )}
    </PageFrame>
  );
}

export function BoardPage() {
  const game = useStore((s) => s.game)!;
  const club = game.clubs[game.manager.clubId]!;
  const b = club.board;
  const wait = Math.max(0, b.lastRequestWeek + 6 - game.week);
  return (
    <PageFrame
      page={510}
      title="Board"
      keys={[
        { label: "Finances 500", onSelect: () => go(500) },
        null,
        null,
        { label: "Continue", onSelect: () => continueWeek(game) },
      ]}
    >
      <ul className="plain">
        <li>
          Objective <span className="c-yellow">{b.objective.label}</span>
        </li>
        <li>
          Confidence <span className="c-cyan">{Math.round(b.confidence)}%</span>{" "}
          {confidenceLabel(b.confidence)}
        </li>
        <li>
          Relationship <span className="c-cyan">{Math.round(b.relationship)}%</span>
        </li>
      </ul>
      <p className="dim prose">
        If confidence falls too low after the first ten weeks, the board will sack you.
      </p>
      <h2>Requests</h2>
      {wait > 0 ? (
        <p className="dim">
          You asked recently. You can ask again in {wait} week{wait > 1 ? "s" : ""}.
        </p>
      ) : (
        <ul className="plain">
          <li>
            <button type="button" className="btn" onClick={() => run(askBoard(game, "budget"))}>
              Ask for a bigger transfer budget
            </button>
          </li>
          <li>
            <button type="button" className="btn" onClick={() => run(askBoard(game, "facilities"))}>
              Ask to upgrade the training facilities (€3m)
            </button>
          </li>
        </ul>
      )}
      <p className="dim prose">
        Success depends on the club's finances, your relationship with the board, their confidence
        in you and your negotiation skill.
      </p>
    </PageFrame>
  );
}
