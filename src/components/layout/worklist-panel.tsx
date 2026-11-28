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
      label: "Список задач",
      value: metrics?.worklist ?? items.length,
      icon: ClipboardList,
      tone: "bg-cool/30 text-cool",
    },
    {
      label: "Новые лиды",
      value: metrics?.newLeads ?? 0,
      icon: Sparkles,
      tone: "bg-lime/25 text-lime",
    },
    {
      label: "Обновления",
      value: metrics?.updates ?? 0,
      icon: Mail,
      tone: "bg-mid/30 text-mid",
    },
    {
      label: "Назначено",
      value: metrics?.assigned ?? 0,
      icon: UserCheck,
      tone: "bg-danger/25 text-danger",
    },
  ];

  return (
    <aside
      className={cn(
        "flex h-full w-[320px] shrink-0 flex-col bg-panel text-white",
        className,
      )}
    >
      <div className="grid grid-cols-2 gap-2 p-3">
        {cards.map((c) => (
          <div key={c.label} className="rounded-3xl bg-white/5 p-3 animate-fadeUp">
            <div className={cn("mb-2 flex h-8 w-8 items-center justify-center rounded-full", c.tone)}>
              <c.icon className="h-4 w-4" />
            </div>
            <p className="text-2xl font-semibold leading-none">{c.value}</p>
            <p className="mt-1 text-xs text-white/45">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto px-3 pb-4">
        {items.length === 0 ? (
          <div className="rounded-3xl bg-white/5 px-4 py-10 text-center text-sm text-white/40">
            Список пуст
          </div>
        ) : (
          items.map((item) => {
            const active = item.id === activeId;
            const ActionIcon = item.action === "mail" ? Mail : Phone;
            return (
              <Link
                key={item.id}
                href={`/companies/${item.id}`}
                className={cn(
                  "group relative block rounded-[24px] p-3 transition animate-fadeUp",
                  active ? "bg-lime text-ink" : "bg-white/5 hover:bg-white/10",
                )}
              >
                {active ? (
                  <ArrowUpRight className="absolute right-3 top-3 h-4 w-4 text-ink/70" />
                ) : null}
                <div className="flex items-start gap-3">
                  <Avatar name={item.name} src={item.avatarUrl} active={active} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{item.name}</p>
                    <p className={cn("truncate text-xs", active ? "text-ink/60" : "text-white/45")}>
                      {item.title || item.companyName || "Контакт"}
                    </p>
                    <p className={cn("mt-1 truncate text-xs", active ? "text-ink/55" : "text-white/35")}>
                      {item.statusLabel || "В работе"}
                    </p>
                    <div
                      className={cn(
                        "mt-2 inline-flex items-center gap-2 rounded-full px-2 py-1",
                        active ? "bg-black/10" : "bg-black/25",
                      )}
                    >
                      <ActionIcon className="h-3.5 w-3.5" />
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
  const initials = fullName(name.split(" ")[0], name.split(" ")[1])
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <div
      className={cn(
        "flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-bold",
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
