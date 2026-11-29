"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  ClipboardList,
  Mail,
  Phone,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { PriorityBadge } from "@/components/shared/priority-badge";
import { cn, fullName } from "@/lib/utils";
import type { Priority } from "@prisma/client";

export type WorklistItem = {
  id: string;
  name: string;
  title?: string | null;
  companyName?: string | null;
  avatarUrl?: string | null;
  priority?: Priority | null;
  statusLabel?: string | null;
  action?: "phone" | "mail" | "other";
};

export type WorklistMetrics = {
  worklist?: number;
  newLeads?: number;
  updates?: number;
  assigned?: number;
};

export function WorklistPanel({
  items = [],
  metrics,
  activeId,
  className,
}: {
  items?: WorklistItem[];
  metrics?: WorklistMetrics;
  activeId?: string;
  className?: string;
}) {
  const cards = [
    {
      label: "Worklist",
      value: metrics?.worklist ?? items.length,
      icon: ClipboardList,
      tone: "bg-lime text-ink",
    },
    {
      label: "New Leads",
      value: metrics?.newLeads ?? 0,
      icon: Sparkles,
      tone: "bg-danger/90 text-white",
    },
    {
      label: "Updates",
      value: metrics?.updates ?? 0,
      icon: Mail,
      tone: "bg-cool text-ink",
    },
    {
      label: "Assigned",
      value: metrics?.assigned ?? 0,
      icon: UserCheck,
      tone: "bg-mid text-ink",
    },
  ];

  return (
    <aside
      className={cn(
        "flex h-full w-[300px] shrink-0 flex-col border-r border-white/5 bg-panel text-white",
        className,
      )}
    >
      <div className="grid grid-cols-2 gap-2.5 p-3.5">
        {cards.map((c) => (
          <div key={c.label} className="rounded-[22px] bg-white/[0.06] p-3">
            <div className={cn("mb-2.5 flex h-8 w-8 items-center justify-center rounded-full", c.tone)}>
              <c.icon className="h-3.5 w-3.5" strokeWidth={2.25} />
            </div>
            <p className="text-[26px] font-bold leading-none tracking-tight">{c.value}</p>
            <p className="mt-1.5 text-[11px] font-medium text-white/45">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto px-3.5 pb-4">
        {items.length === 0 ? (
          <div className="rounded-[22px] bg-white/[0.06] px-4 py-10 text-center text-sm text-white/40">
            Список пуст
          </div>
        ) : (
          [...items]
            .sort((a, b) => Number(b.id === activeId) - Number(a.id === activeId))
            .map((item) => {
            const active = item.id === activeId;
            const ActionIcon = item.action === "mail" ? Mail : Phone;
            return (
              <Link
                key={item.id}
                href={`/companies/${item.id}`}
                className={cn(
                  "group relative block rounded-[24px] p-3 transition",
                  active ? "bg-lime text-ink shadow-soft" : "bg-white/[0.05] hover:bg-white/[0.09]",
                )}
              >
                {active ? (
                  <ArrowUpRight className="absolute right-3 top-3 h-4 w-4 text-ink/60" />
                ) : null}
                <div className="flex items-start gap-3">
                  <Avatar name={item.name} src={item.avatarUrl} active={active} />
                  <div className="min-w-0 flex-1 pr-4">
                    <p className="truncate text-[15px] font-bold tracking-tight">{item.name}</p>
                    <p className={cn("mt-0.5 truncate text-[12px]", active ? "text-ink/55" : "text-white/45")}>
                      {item.title || item.companyName || "Контакт"}
                    </p>
                    <p className={cn("mt-1 truncate text-[11px]", active ? "text-ink/50" : "text-white/35")}>
                      {item.statusLabel || "В работе"}
                    </p>
                    <div className="mt-2.5 flex items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex h-7 w-7 items-center justify-center rounded-full",
                          active ? "bg-black/10" : "bg-black/30",
                        )}
                      >
                        <ActionIcon className="h-3.5 w-3.5" />
                      </span>
                      {item.priority ? <PriorityBadge priority={item.priority} /> : null}
                    </div>
                  </div>
                </div>
              </Link>
            );
          })
        )}
      </div>
    </aside>
  );
}

function Avatar({
  name,
  src,
  active,
}: {
  name: string;
  src?: string | null;
  active?: boolean;
}) {
  const parts = name.split(" ").filter(Boolean);
  const initials = fullName(parts[0], parts[1])
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <div
      className={cn(
        "flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-bold",
        active ? "bg-ink text-lime" : "bg-white/15 text-white",
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} className="h-full w-full object-cover" />
      ) : (
        initials
      )}
    </div>
  );
}
