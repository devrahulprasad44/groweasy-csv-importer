"use client";

import { useMemo, useRef, useState, useCallback } from "react";

interface DataTableProps {
  columns: string[];
  rows: Record<string, string | null | undefined>[];
  emptyLabel?: string;
  rowClassName?: (row: Record<string, string | null | undefined>, index: number) => string;
  maxHeight?: string;
}

const ROW_HEIGHT = 44; // px, must match the row's fixed height class below
const OVERSCAN = 8;

/**
 * A responsive table with sticky headers and both-axis scrolling.
 * Uses simple windowed rendering (virtualization) so large CSVs
 * (thousands of rows) don't choke the DOM.
 */
export default function DataTable({
  columns,
  rows,
  emptyLabel = "No rows to display.",
  rowClassName,
  maxHeight = "60vh",
}: DataTableProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(600);

  const onScroll = useCallback(() => {
    if (scrollRef.current) setScrollTop(scrollRef.current.scrollTop);
  }, []);

  const containerRefCallback = useCallback((node: HTMLDivElement | null) => {
    scrollRef.current = node;
    if (node) setViewportHeight(node.clientHeight);
  }, []);

  const totalHeight = rows.length * ROW_HEIGHT;

  const { startIndex, endIndex } = useMemo(() => {
    const visibleCount = Math.ceil(viewportHeight / ROW_HEIGHT);
    const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
    const end = Math.min(rows.length, start + visibleCount + OVERSCAN * 2);
    return { startIndex: start, endIndex: end };
  }, [scrollTop, viewportHeight, rows.length]);

  const visibleRows = rows.slice(startIndex, endIndex);

  if (rows.length === 0) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-dashed border-neutral-300 bg-white py-16 text-neutral-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400">
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
      <div
        ref={containerRefCallback}
        onScroll={onScroll}
        className="overflow-auto"
        style={{ maxHeight }}
      >
        <div style={{ minWidth: "max-content" }}>
          <table className="w-full border-collapse text-sm">
            <thead className="sticky top-0 z-10">
              <tr>
                {columns.map((col) => (
                  <th
                    key={col}
                    className="whitespace-nowrap border-b border-neutral-200 bg-neutral-50 px-4 py-3 text-left font-semibold text-neutral-700 dark:border-neutral-800 dark:bg-neutral-800 dark:text-neutral-200"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody style={{ position: "relative" }}>
              <tr style={{ height: startIndex * ROW_HEIGHT }} aria-hidden="true">
                <td colSpan={columns.length} style={{ padding: 0, border: "none" }} />
              </tr>
              {visibleRows.map((row, i) => {
                const realIndex = startIndex + i;
                return (
                  <tr
                    key={realIndex}
                    style={{ height: ROW_HEIGHT }}
                    className={`border-b border-neutral-100 transition-colors last:border-0 hover:bg-neutral-50 dark:border-neutral-800/60 dark:hover:bg-neutral-800/50 ${
                      rowClassName ? rowClassName(row, realIndex) : ""
                    }`}
                  >
                    {columns.map((col) => (
                      <td
                        key={col}
                        className="whitespace-nowrap px-4 py-2 text-neutral-700 dark:text-neutral-300"
                      >
                        {row[col] === null || row[col] === undefined || row[col] === "" ? (
                          <span className="text-neutral-300 dark:text-neutral-600">—</span>
                        ) : (
                          String(row[col])
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
              <tr
                style={{ height: Math.max(0, totalHeight - endIndex * ROW_HEIGHT) }}
                aria-hidden="true"
              >
                <td colSpan={columns.length} style={{ padding: 0, border: "none" }} />
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
