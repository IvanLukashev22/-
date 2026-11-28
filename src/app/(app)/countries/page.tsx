"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/lib/client-api";

type Country = {
  id: string;
  name: string;
  code: string;
  flagEmoji: string;
  _count?: { companies: number; deals: number; tasks: number };
};

export default function CountriesPage() {
  const [items, setItems] = useState<Country[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<{ items: Country[] }>("/api/v1/countries")
      .then((d) => setItems(d.items || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="animate-fadeUp space-y-4">
      <PageHeader title="Страны" description="Географическое распределение работы Tolkapak." />
      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-8 w-8" />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((c) => (
            <Link key={c.id} href={`/countries/${c.id}`} className="tk-card p-5 transition hover:-translate-y-0.5 hover:shadow-soft">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{c.flagEmoji}</span>
                <div>
                  <p className="font-display text-xl">{c.name}</p>
                  <p className="text-xs text-ink/45">{c.code}</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
                <div className="rounded-2xl bg-soft p-2">
                  <p className="font-semibold">{c._count?.companies ?? 0}</p>
                  <p className="text-[10px] text-ink/45">Компании</p>
                </div>
                <div className="rounded-2xl bg-soft p-2">
                  <p className="font-semibold">{c._count?.deals ?? 0}</p>
                  <p className="text-[10px] text-ink/45">Сделки</p>
                </div>
                <div className="rounded-2xl bg-soft p-2">
                  <p className="font-semibold">{c._count?.tasks ?? 0}</p>
                  <p className="text-[10px] text-ink/45">Задачи</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
