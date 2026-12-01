import { useMemo, useState, type KeyboardEvent, type ReactNode } from "react";

export interface Column<T> {
  key: string;
  label: string;
  /** Full name for screen readers when the label is abbreviated. */
  title?: string;
  num?: boolean;
  render: (row: T) => ReactNode;
  sort?: (row: T) => number | string;
}

/**
 * Teletext-style data table: semantic <table>, sortable headers, keyboard rows
 * (Tab/↑/↓ to move, Enter to open).
 */
export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  onOpen,
  rowClass,
  initialSort,
}: {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onOpen?: (row: T) => void;
  rowClass?: (row: T) => string | undefined;
  initialSort?: { key: string; dir: 1 | -1 };
}) {
  const [sort, setSort] = useState(initialSort ?? null);
  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sort) return rows;
    const get = col.sort;
    return [...rows].sort((a, b) => {
      const x = get(a);
      const y = get(b);
      return (
        (typeof x === "number" && typeof y === "number"
          ? x - y
          : String(x).localeCompare(String(y))) * sort.dir
      );
    });
  }, [rows, sort, columns]);

  const onRowKey = (e: KeyboardEvent<HTMLTableRowElement>, row: T) => {
    if (e.key === "Enter" && onOpen) {
      e.preventDefault();
      onOpen(row);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next =
        e.key === "ArrowDown"
          ? e.currentTarget.nextElementSibling
          : e.currentTarget.previousElementSibling;
      (next as HTMLElement | null)?.focus();
    }
  };

  return (
    <div className="table-wrap">
      <table className="data">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={c.num ? "num" : undefined}
                aria-sort={
                  sort?.key === c.key ? (sort.dir === 1 ? "ascending" : "descending") : undefined
                }
              >
                {c.sort ? (
                  <button
                    type="button"
                    title={c.title ?? `Sort by ${c.label}`}
                    onClick={() =>
                      setSort((s) => ({
                        key: c.key,
                        dir: s?.key === c.key ? (-s.dir as 1 | -1) : c.num ? -1 : 1,
                      }))
                    }
                  >
                    {c.label}
                    {sort?.key === c.key ? (sort.dir === 1 ? "▲" : "▼") : ""}
                  </button>
                ) : (
                  <span title={c.title}>{c.label}</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr
              key={rowKey(row)}
              tabIndex={onOpen ? 0 : undefined}
              className={rowClass?.(row)}
              onClick={onOpen ? () => onOpen(row) : undefined}
              onKeyDown={(e) => onRowKey(e, row)}
            >
              {columns.map((c) => (
                <td key={c.key} className={c.num ? "num" : undefined}>
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
          {sorted.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="dim">
                Nothing to show.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** Maps the old colour names used by legacy screens onto the new meaning colours. */
const BAR_COLOUR: Record<string, string> = {
  cyan: "var(--fog)",
  yellow: "var(--floodlight)",
  green: "var(--turf)",
  red: "var(--card-red)",
  white: "var(--chalk)",
};

/**
 * An attribute bar (1–20 scale): the number, then a thin bar filled to value / max.
 * Kept with its old props so screens not yet rebuilt keep working.
 */
export function BlockBar({
  value,
  max = 20,
  colour = "cyan",
  highlight = false,
}: {
  value: number;
  max?: number;
  colour?: string;
  highlight?: boolean;
}) {
  // How full the bar is, between 0% and 100%.
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      {/* The number, highlighted for key attributes. */}
      <span
        className="num"
        style={{
          minWidth: "2.5ch",
          textAlign: "right",
          fontWeight: 600,
          color: highlight ? "var(--floodlight)" : "var(--chalk)",
        }}
      >
        {Math.floor(value)}
      </span>
      {/* The bar itself is decoration: the number above already says it. */}
      <span
        aria-hidden="true"
        style={{
          width: 120,
          height: 6,
          borderRadius: 999,
          background: "var(--line)",
          overflow: "hidden",
          display: "inline-block",
        }}
      >
        <span
          style={{
            display: "block",
            height: "100%",
            width: `${pct}%`,
            background: BAR_COLOUR[highlight ? "yellow" : colour] ?? "var(--fog)",
          }}
        />
      </span>
    </span>
  );
}

/** A percentage bar (familiarity, condition, fit). Red below `warnBelow`. */
export function PercentBar({
  value,
  colour = "green",
  warnBelow,
}: {
  value: number;
  colour?: string;
  warnBelow?: number;
}) {
  // Round and keep within 0–100.
  const v = Math.max(0, Math.min(100, Math.round(value)));
  // Turn red when the value is below the warning level.
  const c = warnBelow !== undefined && v < warnBelow ? "red" : colour;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      <span className="num" style={{ minWidth: "4.5ch", textAlign: "right" }}>
        {v}%
      </span>
      <span
        aria-hidden="true"
        style={{
          width: 100,
          height: 6,
          borderRadius: 999,
          background: "var(--line)",
          overflow: "hidden",
          display: "inline-block",
        }}
      >
        <span
          style={{
            display: "block",
            height: "100%",
            width: `${v}%`,
            background: BAR_COLOUR[c] ?? "var(--turf)",
          }}
        />
      </span>
    </span>
  );
}
