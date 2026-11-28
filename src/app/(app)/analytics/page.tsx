"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { PeriodFilter, type PeriodKey } from "@/components/shared/period-filter";
import { StatCard } from "@/components/shared/stat-card";
import { SimpleBarChart, SimpleLineChart } from "@/components/charts/simple-charts";
import { Spinner } from "@/components/ui/spinner";
import { Empty } from "@/components/ui/empty";
import { api } from "@/lib/client-api";

type DashboardData = {
  stats: {
    companies: number;
    newLeads: number;
    emailsSent: number;
    linkedinSent: number;
    replies: number;
    followUps: number;
    negotiations: number;
    wonDeals: number;
  };
  series: Array<{ date: string; email: number; linkedin: number; replies: number; companies: number }>;
};

type CountryRow = {
  id: string;
  name: string;
  flagEmoji?: string;
  foundCompanies: number;
  replyRate: number | null;
  wonDeals: number;
  potentialAmount: number;
};

function periodQuery(period: PeriodKey) {
  if (period === "all") return "";
  const to = new Date();
  const from = new Date();
  if (period === "7d") from.setDate(from.getDate() - 7);
  else if (period === "30d") from.setDate(from.getDate() - 30);
  else if (period === "90d") from.setDate(from.getDate() - 90);
  else if (period === "ytd") from.setMonth(0, 1);
  return `from=${from.toISOString()}&to=${to.toISOString()}`;
}

export default function AnalyticsPage() {
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const [dash, setDash] = useState<DashboardData | null>(null);
  const [countries, setCountries] = useState<CountryRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const q = periodQuery(period);
    Promise.all([
      api<DashboardData>(`/api/v1/analytics/dashboard${q ? `?${q}` : ""}`),
      api<CountryRow[]>(`/api/v1/analytics/countries${q ? `?${q}` : ""}`),
    ])
      .then(([d, c]) => {
        setDash(d);
        setCountries(Array.isArray(c) ? c : []);
      })
      .catch(() => {
        setDash(null);
        setCountries([]);
      })
      .finally(() => setLoading(false));
  }, [period]);

  const lineData = useMemo(
    () =>
      (dash?.series || []).map((s) => ({
        label: s.date.slice(5),
        value: s.email + s.linkedin + s.replies,
      })),
    [dash?.series],
  );

  const countryBars = useMemo(
    () =>
      countries
        .slice()
        .sort((a, b) => b.foundCompanies - a.foundCompanies)
        .slice(0, 8)
        .map((c) => ({ label: c.name, value: c.foundCompanies })),
    [countries],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Аналитика"
        description="Сводка по воронке и эффективности рынков."
        actions={
          <>
            <PeriodFilter value={period} onChange={setPeriod} />
            <Link
              href="/analytics/countries"
              className="inline-flex h-10 items-center rounded-full border border-black/10 px-4 text-sm font-medium hover:bg-black/5"
            >
              По странам →
            </Link>
          </>
        }
      />

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8" />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Компании" value={dash?.stats.companies ?? "—"} accent="white" />
            <StatCard label="Новые лиды" value={dash?.stats.newLeads ?? "—"} accent="lime" />
            <StatCard label="Ответы" value={dash?.stats.replies ?? "—"} accent="cool" />
            <StatCard label="Выиграно" value={dash?.stats.wonDeals ?? "—"} accent="mid" />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <section className="tk-card p-5">
              <h2 className="mb-4 font-display text-2xl">Динамика</h2>
              {lineData.length ? <SimpleLineChart data={lineData} /> : <Empty title="Нет данных" />}
            </section>
            <section className="tk-card p-5">
              <h2 className="mb-4 font-display text-2xl">Компании по странам</h2>
              {countryBars.length ? <SimpleBarChart data={countryBars} /> : <Empty title="Нет данных" />}
            </section>
          </div>

          <section className="tk-card overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-black/5 px-5 py-4">
              <h2 className="font-display text-2xl">Топ стран</h2>
              <Link href="/analytics/countries" className="text-sm text-ink/50 hover:text-ink">
                Полная таблица →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-soft/50 text-xs uppercase text-ink/45">
                  <tr>
                    <th className="px-4 py-3 text-left">Страна</th>
                    <th className="px-4 py-3 text-left">Компании</th>
                    <th className="px-4 py-3 text-left">Reply rate</th>
                    <th className="px-4 py-3 text-left">Won</th>
                  </tr>
                </thead>
                <tbody>
                  {countries
                    .slice()
                    .sort((a, b) => (b.replyRate || 0) - (a.replyRate || 0))
                    .slice(0, 10)
                    .map((c) => (
                      <tr key={c.id} className="border-t border-black/5">
                        <td className="px-4 py-3">
                          <Link href={`/countries/${c.id}`} className="font-medium hover:underline">
                            {c.flagEmoji} {c.name}
                          </Link>
                        </td>
                        <td className="px-4 py-3">{c.foundCompanies}</td>
                        <td className="px-4 py-3">
                          {c.replyRate == null ? "—" : `${c.replyRate.toFixed(1)}%`}
                        </td>
                        <td className="px-4 py-3">{c.wonDeals}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
