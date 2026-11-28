"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  UserPlus,
  Users,
  History,
  CheckSquare,
  RefreshCw,
  Briefcase,
  Globe,
  BarChart3,
  Wallet,
  Settings,
  Asterisk,
  type LucideIcon,
} from "lucide-react";
import { navItems } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { NotificationBell } from "./notification-bell";

const iconMap: Record<string, LucideIcon> = {
  LayoutDashboard,
  Building2,
  UserPlus,
  Users,
  History,
  CheckSquare,
  RefreshCw,
  Briefcase,
  Globe,
  BarChart3,
  Wallet,
  Settings,
};

export function IconRail({
  userName,
  avatarUrl,
}: {
  userName?: string;
  avatarUrl?: string | null;
}) {
  const pathname = usePathname();
  const initials = (userName || "TK")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <aside className="flex h-full w-[72px] shrink-0 flex-col items-center bg-ink py-4 text-white">
      <Link
        href="/"
        className="mb-5 flex h-11 w-11 items-center justify-center rounded-full bg-lime text-ink transition hover:scale-105"
        aria-label="Tolkapak"
      >
        <Asterisk className="h-6 w-6" strokeWidth={2.5} />
      </Link>

      <nav className="flex flex-1 flex-col items-center gap-2 overflow-y-auto px-2">
        {navItems.map((item) => {
          const Icon = iconMap[item.icon] || LayoutDashboard;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              className={cn(
                "flex h-11 w-11 items-center justify-center rounded-full transition",
                active ? "bg-lime text-ink shadow-soft" : "text-white/55 hover:bg-white/10 hover:text-white",
              )}
            >
              <Icon className="h-5 w-5" />
            </Link>
          );
        })}
      </nav>

      <div className="mt-3 flex flex-col items-center gap-3">
        <NotificationBell />
        <div
          className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-white/15 text-xs font-semibold"
          title={userName || "Пользователь"}
        >
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt={userName || ""} className="h-full w-full object-cover" />
          ) : (
            initials
          )}
        </div>
      </div>
    </aside>
  );
}
