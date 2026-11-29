"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { IconRail } from "./icon-rail";
import { GlobalSearch } from "./global-search";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function AppShell({
  children,
  secondary,
  userName,
  avatarUrl,
  showSearch = true,
  title,
}: {
  children: React.ReactNode;
  secondary?: React.ReactNode;
  userName?: string;
  avatarUrl?: string | null;
  showSearch?: boolean;
  title?: string;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const workspaceMode = pathname.startsWith("/companies/");

  return (
    <div className="flex h-screen overflow-hidden bg-soft">
      <div className="hidden md:flex">
        <IconRail userName={userName} avatarUrl={avatarUrl} />
      </div>

      {secondary ? <div className="hidden lg:flex">{secondary}</div> : null}

      <div className="flex min-w-0 flex-1 flex-col bg-soft">
        {!workspaceMode ? (
          <header className="flex items-center gap-3 px-4 py-3 md:px-6">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Меню"
            >
              <Menu className="h-5 w-5" />
            </Button>
            {title ? (
              <h1 className="text-xl font-bold tracking-tight text-ink md:text-2xl">{title}</h1>
            ) : null}
            {showSearch ? <GlobalSearch className="ml-auto" /> : <div className="ml-auto" />}
          </header>
        ) : (
          <div className="flex items-center gap-3 px-3 py-2 md:hidden">
            <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)} aria-label="Меню">
              <Menu className="h-5 w-5" />
            </Button>
          </div>
        )}
        <main
          className={cn(
            "min-h-0 flex-1 overflow-y-auto",
            workspaceMode ? "p-3 md:p-4" : "p-4 md:p-6",
          )}
        >
          {children}
        </main>
      </div>

      <div
        className={cn(
          "fixed inset-0 z-50 md:hidden",
          mobileOpen ? "pointer-events-auto" : "pointer-events-none",
        )}
      >
        <button
          type="button"
          className={cn(
            "absolute inset-0 bg-ink/40 transition",
            mobileOpen ? "opacity-100" : "opacity-0",
          )}
          onClick={() => setMobileOpen(false)}
          aria-label="Закрыть меню"
        />
        <div
          className={cn(
            "absolute left-0 top-0 flex h-full transition-transform",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <IconRail userName={userName} avatarUrl={avatarUrl} />
          {secondary}
          <Button
            variant="dark"
            size="icon"
            className="absolute right-3 top-3"
            onClick={() => setMobileOpen(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
