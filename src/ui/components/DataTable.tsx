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

/** A teletext block bar: one block per point (1–20), with the number beside it. */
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
  const n = Math.max(0, Math.min(max, Math.round(value)));
  return (
    <span>
      <span
        className={`num c-${highlight ? "yellow" : "white"}`}
        style={{ display: "inline-block", minWidth: "3ch", textAlign: "right" }}
      >
        {Math.floor(value)}
      </span>{" "}
      <span className={`blockbar c-${colour}`} aria-hidden="true">
        {"█".repeat(n)}
        <span className="dim">{"░".repeat(max - n)}</span>
      </span>
    </span>
  );
}

/** A percentage as ten blocks plus the number (familiarity, condition, fit). */
export function PercentBar({
  value,
  colour = "green",
  warnBelow,
}: {
  value: number;
  colour?: string;
  warnBelow?: number;
}) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const n = Math.round(v / 10);
  const c = warnBelow !== undefined && v < warnBelow ? "red" : colour;
  return (
    <span>
      <span
        className="num c-cyan"
        style={{ display: "inline-block", minWidth: "5ch", textAlign: "right" }}
      >
        {v}%
      </span>{" "}
      <span className={`blockbar c-${c}`} aria-hidden="true">
        {"█".repeat(n)}
        <span className="dim">{"░".repeat(10 - n)}</span>
      </span>
    </span>
  );
}
