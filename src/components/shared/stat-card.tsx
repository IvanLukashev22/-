"use client";

import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  accent = "white",
  onClick,
  active,
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  accent?: "white" | "lime" | "dark" | "mid" | "cool";
  onClick?: () => void;
  active?: boolean;
  icon?: React.ReactNode;
}) {
  const accents = {
    white: "bg-white text-ink",
    lime: "bg-lime text-ink",
    dark: "bg-ink text-white",
    mid: "bg-mid text-ink",
    cool: "bg-cool text-ink",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={cn(
        "tk-card w-full p-5 text-left transition animate-fadeUp",
        accents[accent],
        onClick && "hover:-translate-y-0.5 hover:shadow-soft",
        active && "ring-2 ring-ink/20",
        !onClick && "cursor-default",
      )}
    >
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm opacity-60">{label}</p>
        {icon}
      </div>
      <p className="font-bold tracking-tight text-3xl leading-none">{value}</p>
      {hint ? <p className="mt-2 text-xs opacity-55">{hint}</p> : null}
    </button>
  );
}
