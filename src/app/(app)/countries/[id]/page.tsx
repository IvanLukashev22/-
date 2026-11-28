"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/lib/client-api";
import { formatMoney } from "@/lib/utils";

type CountryDetail = {
  id: string;
  name: string;
  flagEmoji: string;
  companies: Array<{ id: string; name: string; status: string; priority: string }>;
  deals: Array<{ id: string; title: string; amount: string | number; currency: string; stage: string }>;
  tasks: Array<{ id: string; title: string; dueAt: string; status: string }>;
  activities: Array<{ id: string; subject?: string | null; type: string; company?: { name: string } }>;
};

type Stats = {
  replyRate: number | null;
  emailsSent: number;
  linkedinSent: number;
  replies: number;
  wonDeals: number;
  potentialAmount: number;
  closedAmount: number;
  formula?: { replyRate: string; sampleSize: number };
};

export default function CountryDetailPage() {
  const params = useParams<{ id: string }>();
  const [country, setCountry] = useState<CountryDetail | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api<CountryDetail>(`/api/v1/countries/${params.id}`),
      api<Stats>(`/api/v1/countries/${params.id}/statistics`),
    ])
      .then(([c, s]) => {
        setCountry(c);
        setStats(s);
      })
      .finally(() => setLoading(false));
  }, [params.id]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  if (!country) return <p>Страна не найдена</p>;

  return (
    <div className="animate-fadeUp space-y-4">
      <PageHeader
        title={`${country.flagEmoji} ${country.name}`}
        description="Компании, коммуникации, задачи и конверсия по стране."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="tk-card p-4">
          <p className="text-xs text-ink/45">% ответов</p>
          <p className="font-display text-3xl">{stats?.replyRate == null ? "—" : `${stats.replyRate.toFixed(1)}%`}</p>
          <p className="mt-1 text-[10px] text-ink/40">n={stats?.formula?.sampleSize ?? 0}</p>
        </div>
        <div className="tk-card p-4">
          <p className="text-xs text-ink/45">Email / LinkedIn</p>
          <p className="font-display text-3xl">
            {stats?.emailsSent ?? 0} / {stats?.linkedinSent ?? 0}
          </p>
        </div>
        <div className="tk-lime-card p-4">
          <p className="text-xs opacity-60">Потенциал</p>
          <p className="font-display text-2xl">{formatMoney(stats?.potentialAmount || 0)}</p>
        </div>
        <div className="tk-card p-4">
          <p className="text-xs text-ink/45">Закрыто</p>
          <p className="font-display text-2xl">{formatMoney(stats?.closedAmount || 0)}</p>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="tk-card p-5">
          <h3 className="mb-3 font-display text-xl">Компании</h3>
          <div className="space-y-2">
            {country.companies.map((c) => (
              <Link key={c.id} href={`/companies/${c.id}`} className="flex items-center justify-between rounded-2xl bg-soft px-3 py-2">
                <span>{c.name}</span>
                <StatusBadge status={c.status} />
              </Link>
            ))}
          </div>
        </section>
        <section className="tk-card p-5">
          <h3 className="mb-3 font-display text-xl">Сделки</h3>
          <div className="space-y-2">
            {country.deals.map((d) => (
              <div key={d.id} className="flex items-center justify-between rounded-2xl bg-soft px-3 py-2 text-sm">
                <span>{d.title}</span>
                <span>{formatMoney(Number(d.amount), d.currency)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
