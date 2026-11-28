"use client";

import { cn } from "@/lib/utils";

export type PeriodKey = "7d" | "30d" | "90d" | "ytd" | "all";

const options: { key: PeriodKey; label: string }[] = [
  { key: "7d", label: "7 дней" },
  { key: "30d", label: "30 дней" },
  { key: "90d", label: "90 дней" },
  { key: "ytd", label: "С начала года" },
  { key: "all", label: "Всё время" },
];

export function PeriodFilter({
  value,
  onChange,
  className,
}: {
  value: PeriodKey;
  onChange: (value: PeriodKey) => void;
  className?: string;
}) {
  return (
    <div className={cn("inline-flex flex-wrap gap-1 rounded-full bg-white p-1 shadow-card", className)}>
      {options.map((opt) => (
        <button
          key={opt.key}
          type="button"
          onClick={() => onChange(opt.key)}
          className={cn(
            "rounded-full px-3 py-1.5 text-xs font-medium transition",
            value === opt.key ? "bg-lime text-ink" : "text-ink/55 hover:bg-soft",
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
