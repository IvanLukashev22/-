"use client";

import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { api } from "@/lib/client-api";
import { cn } from "@/lib/utils";

type Notification = {
  id: string;
  title?: string;
  message?: string;
  read?: boolean;
};

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);

  useEffect(() => {
    let cancelled = false;
    api<{ items?: Notification[] } | Notification[]>("/api/v1/notifications")
      .then((data) => {
        if (cancelled) return;
        const list = Array.isArray(data) ? data : data.items || [];
        setItems(list);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const unread = items.filter((n) => !n.read).length;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative flex h-11 w-11 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
        aria-label="Уведомления"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 ? (
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-lime" />
        ) : null}
      </button>
      {open ? (
        <div className="absolute bottom-14 left-1/2 z-40 w-72 -translate-x-1/2 rounded-3xl bg-panel p-3 text-white shadow-soft sm:bottom-auto sm:left-14 sm:top-0 sm:translate-x-0">
          <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-white/50">
            Уведомления
          </p>
          <div className="max-h-72 space-y-1 overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-2 py-6 text-center text-sm text-white/45">Пока тихо</p>
            ) : (
              items.slice(0, 8).map((n) => (
                <div
                  key={n.id}
                  className={cn(
                    "rounded-2xl px-3 py-2 text-sm",
                    n.read ? "bg-white/5" : "bg-white/10",
                  )}
                >
                  <p className="font-medium">{n.title || "Событие"}</p>
                  {n.message ? <p className="text-xs text-white/60">{n.message}</p> : null}
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
