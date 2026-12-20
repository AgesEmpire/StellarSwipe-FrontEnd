"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Generic responsive data table.
 *
 * Addresses #1222 — on narrow viewports the table overflows horizontally
 * inside a scroll container (instead of squeezing columns unreadable), with
 * a sticky first column so row labels stay visible while scrolling, plus
 * subtle edge-fade affordances hinting more content is scrollable.
 */
export interface ResponsiveDataTableColumn<T> {
  key: string;
  header: React.ReactNode;
  cell: (row: T) => React.ReactNode;
  /** Keep this column pinned to the left while the rest scrolls. */
  sticky?: boolean;
  align?: "left" | "right" | "center";
  className?: string;
}

interface ResponsiveDataTableProps<T> {
  columns: ResponsiveDataTableColumn<T>[];
  data: T[];
  getRowKey: (row: T, index: number) => string;
  caption?: string;
  emptyMessage?: string;
  className?: string;
}

export function ResponsiveDataTable<T>({
  columns,
  data,
  getRowKey,
  caption,
  emptyMessage = "No data to display.",
  className,
}: ResponsiveDataTableProps<T>) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = React.useState(false);
  const [canScrollRight, setCanScrollRight] = React.useState(false);

  const updateScrollState = React.useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  }, []);

  React.useEffect(() => {
    updateScrollState();
    const el = scrollRef.current;
    if (!el) return;
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateScrollState, data.length]);

  return (
    <div className={cn("relative", className)}>
      {/* Edge fade affordances — hint there's more content off-screen */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-background to-transparent transition-opacity",
          canScrollLeft ? "opacity-100" : "opacity-0"
        )}
      />
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-background to-transparent transition-opacity",
          canScrollRight ? "opacity-100" : "opacity-0"
        )}
      />

      <div
        ref={scrollRef}
        onScroll={updateScrollState}
        role="region"
        aria-label={caption ?? "Data table"}
        tabIndex={0}
        className="overflow-x-auto scrollbar-thin focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg border"
      >
        <table className="w-full min-w-[640px] border-collapse text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="border-b bg-muted/40">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn(
                    "px-3 py-2 text-left font-medium text-muted-foreground whitespace-nowrap",
                    col.align === "right" && "text-right",
                    col.align === "center" && "text-center",
                    col.sticky &&
                      "sticky left-0 z-[1] bg-muted/40 backdrop-blur-sm",
                    col.className
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-3 py-6 text-center text-muted-foreground"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((row, index) => (
                <tr
                  key={getRowKey(row, index)}
                  className="border-b last:border-b-0 hover:bg-accent/40 transition-colors"
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        "px-3 py-2 whitespace-nowrap",
                        col.align === "right" && "text-right",
                        col.align === "center" && "text-center",
                        col.sticky &&
                          "sticky left-0 z-[1] bg-background hover:bg-accent/40",
                        col.className
                      )}
                    >
                      {col.cell(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
