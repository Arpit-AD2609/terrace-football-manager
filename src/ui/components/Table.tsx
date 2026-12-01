/**
 * <Table>: the sortable data table used by the rebuilt screens (squad, league).
 *
 * How it receives data: the screen passes `rows` (any objects) and `columns`. Each column says
 * how to draw a cell (`render`) and, optionally, how to sort by it (`sort`). The table owns only
 * one piece of state, the current sort, and never changes game data.
 *
 * Accessibility: a real <table> with <th scope="col">, aria-sort on the sorted column, and rows
 * you can reach with Tab, move between with ↑/↓ and open with Enter.
 */
import { useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";

export interface TableColumn<T> {
  key: string;
  /** Short header text. */
  label: string;
  /** Full name read by screen readers and shown on hover, when the label is abbreviated. */
  title?: string;
  /** Right-align numbers. */
  num?: boolean;
  render: (row: T) => ReactNode;
  /** Value to sort by; columns without it can't be sorted. */
  sort?: (row: T) => number | string;
}

export function Table<T>({
  caption,
  columns,
  rows,
  rowKey,
  onOpen,
  rowClass,
  initialSort,
}: {
  caption: string;
  columns: TableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onOpen?: (row: T) => void;
  rowClass?: (row: T) => string | undefined;
  initialSort?: { key: string; dir: 1 | -1 };
}) {
  // The current sort: which column and which direction (1 = ascending, -1 = descending).
  const [sort, setSort] = useState(initialSort ?? null);

  // Sorted copy of the rows, recalculated only when the rows or the sort change.
  const sorted = useMemo(() => {
    const column = sort ? columns.find((c) => c.key === sort.key) : undefined;
    // No sort (or the column can't sort): keep the order we were given.
    if (!sort || !column?.sort) return rows;
    const value = column.sort;
    return [...rows].sort((a, b) => {
      const x = value(a);
      const y = value(b);
      // Numbers compare by size, text alphabetically; then flip for descending.
      const order =
        typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
      return order * sort.dir;
    });
  }, [rows, sort, columns]);

  // Clicking a header sorts by it; clicking again reverses the direction.
  const toggleSort = (column: TableColumn<T>) =>
    setSort((current) => ({
      key: column.key,
      // Numbers start biggest-first (usually what you want); text starts A–Z.
      dir: current?.key === column.key ? (-current.dir as 1 | -1) : column.num ? -1 : 1,
    }));

  // Keyboard on a row: Enter opens it, ↑/↓ move to the neighbouring row.
  const onRowKey = (event: KeyboardEvent<HTMLTableRowElement>, row: T) => {
    if (event.key === "Enter" && onOpen) {
      event.preventDefault();
      onOpen(row);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next =
        event.key === "ArrowDown"
          ? event.currentTarget.nextElementSibling
          : event.currentTarget.previousElementSibling;
      (next as HTMLElement | null)?.focus();
    }
  };

  return (
    <div className="ui-table-wrap">
      <table className="ui-table">
        {/* The caption names the table for screen readers. */}
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => {
              const sorted = sort?.key === c.key;
              return (
                <th
                  key={c.key}
                  scope="col"
                  className={c.num ? "num" : undefined}
                  aria-sort={sorted ? (sort!.dir === 1 ? "ascending" : "descending") : undefined}
                >
                  {c.sort ? (
                    <button
                      type="button"
                      title={c.title ?? `Sort by ${c.label}`}
                      onClick={() => toggleSort(c)}
                    >
                      {c.label}
                      {/* Arrow showing the current sort direction. */}
                      {sorted &&
                        (sort!.dir === 1 ? (
                          <ArrowUp size={12} aria-hidden="true" />
                        ) : (
                          <ArrowDown size={12} aria-hidden="true" />
                        ))}
                    </button>
                  ) : (
                    <span title={c.title}>{c.label}</span>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr
              key={rowKey(row)}
              // Only openable rows can be focused and clicked.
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
          {/* Empty state: say so instead of showing a blank table. */}
          {sorted.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="ui-muted">
                Nothing to show with these filters.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
