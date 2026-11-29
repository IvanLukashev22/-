"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { api } from "@/lib/client-api";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type SearchResult = {
  companies?: Array<{ id: string; name: string }>;
  contacts?: Array<{ id: string; firstName?: string; lastName?: string; companyId?: string }>;
  deals?: Array<{ id: string; title: string }>;
};

export function GlobalSearch({ className }: { className?: string }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResult>({});
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => {
    if (q.trim().length < 2) {
      setResults({});
      return;
    }
    const t = window.setTimeout(() => {
      setLoading(true);
      api<SearchResult>(`/api/v1/search?q=${encodeURIComponent(q.trim())}`)
        .then((data) => setResults(data || {}))
        .catch(() => setResults({}))
        .finally(() => setLoading(false));
    }, 250);
    return () => window.clearTimeout(t);
  }, [q]);

  const companies = results.companies || [];
  const contacts = results.contacts || [];
  const deals = results.deals || [];
  const hasAny = companies.length + contacts.length + deals.length > 0;

  return (
    <div ref={wrapRef} className={cn("relative w-full max-w-md", className)}>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/35" />
        <Input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Поиск компаний, контактов, сделок…"
          className="pl-10"
        />
      </div>
      {open && q.trim().length >= 2 ? (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-30 max-h-80 overflow-y-auto rounded-3xl bg-white p-3 shadow-soft animate-fadeUp">
          {loading ? <p className="px-2 py-4 text-sm text-ink/50">Ищем…</p> : null}
          {!loading && !hasAny ? (
            <p className="px-2 py-4 text-sm text-ink/50">Ничего не найдено</p>
          ) : null}
          {companies.length > 0 ? (
            <Section title="Компании">
              {companies.map((c) => (
                <Link
                  key={c.id}
                  href={`/companies/${c.id}`}
                  className="block rounded-2xl px-3 py-2 text-sm hover:bg-soft"
                  onClick={() => setOpen(false)}
                >
                  {c.name}
                </Link>
              ))}
            </Section>
          ) : null}
          {contacts.length > 0 ? (
            <Section title="Контакты">
              {contacts.map((c) => (
                <Link
                  key={c.id}
                  href={c.companyId ? `/companies/${c.companyId}` : "/contacts"}
                  className="block rounded-2xl px-3 py-2 text-sm hover:bg-soft"
                  onClick={() => setOpen(false)}
                >
                  {[c.firstName, c.lastName].filter(Boolean).join(" ") || "Контакт"}
                </Link>
              ))}
            </Section>
          ) : null}
          {deals.length > 0 ? (
            <Section title="Сделки">
              {deals.map((d) => (
                <Link
                  key={d.id}
                  href="/deals"
                  className="block rounded-2xl px-3 py-2 text-sm hover:bg-soft"
                  onClick={() => setOpen(false)}
                >
                  {d.title}
                </Link>
              ))}
            </Section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-2">
      <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-ink/40">
        {title}
      </p>
      {children}
    </div>
  );
}
