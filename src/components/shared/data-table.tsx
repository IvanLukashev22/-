"use client";

import { cn } from "@/lib/utils";
import { Empty } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";

export type Column<T> = {
  key: string;
  header: string;
  className?: string;
  render: (row: T) => React.ReactNode;
};

export function DataTable<T extends { id: string }>({
  columns,
  rows,
  loading,
  emptyTitle,
  emptyDescription,
  onRowClick,
  selectedIds,
  onToggle,
}: {
  columns: Column<T>[];
  rows: T[];
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: T) => void;
  selectedIds?: Set<string>;
  onToggle?: (id: string) => void;
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-[28px] bg-white py-16 shadow-card">
        <Spinner className="h-7 w-7" />
      </div>
    );
  }

  if (!rows.length) {
    return <Empty title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="overflow-hidden rounded-[28px] bg-white shadow-card animate-fadeUp">
      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-black/5 bg-soft/50 text-xs uppercase tracking-wide text-ink/45">
            <tr>
              {onToggle ? <th className="w-12 px-4 py-3" /> : null}
              {columns.map((col) => (
                <th key={col.key} className={cn("px-4 py-3 font-semibold", col.className)}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                className={cn(
                  "border-b border-black/5 last:border-0 transition hover:bg-soft/40",
                  onRowClick && "cursor-pointer",
                )}
                onClick={() => onRowClick?.(row)}
              >
                {onToggle ? (
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selectedIds?.has(row.id) || false}
                      onChange={() => onToggle(row.id)}
                      className="h-4 w-4 rounded border-black/20"
                    />
                  </td>
                ) : null}
                {columns.map((col) => (
                  <td key={col.key} className={cn("px-4 py-3", col.className)}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
