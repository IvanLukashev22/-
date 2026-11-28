"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { PeriodFilter, type PeriodKey } from "@/components/shared/period-filter";
import { StatCard } from "@/components/shared/stat-card";
import { SimpleBarChart, SimpleLineChart, SimplePieChart } from "@/components/charts/simple-charts";
import { Spinner } from "@/components/ui/spinner";
import { Empty } from "@/components/ui/empty";
import { api } from "@/lib/client-api";
import { periodToQuery } from "@/lib/period";

type DashboardData = {
  stats?: {
    companies?: number;
    newLeads?: number;
    emailsSent?: number;
    linkedinSent?: number;
    replies?: number;
    followUps?: number;
    negotiations?: number;
    wonDeals?: number;
  };
  series?: Array<{ date: string; email: number; linkedin: number; replies: number; companies: number }>;
};

export default function AnalyticsPage() {
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const q = periodToQuery(period);
    api<DashboardData>(`/api/v1/analytics/dashboard${q ? `?${q}` : ""}`)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [period]);

  const stats = data?.stats || {};
  const trend = useMemo(
    () =>
      (data?.series || []).map((s) => ({
        label: s.date.slice(5),
        value: s.email + s.linkedin + s.replies,
      })),
    [data?.series],
  );
  const channels = useMemo(
    () =>
      [
        { label: "Email", value: stats.emailsSent || 0 },
        { label: "LinkedIn", value: stats.linkedinSent || 0 },
        { label: "Ответы", value: stats.replies || 0 },
      ].filter((x) => x.value > 0),
    [stats],
  );
  const funnel = [
    { label: "Лиды", value: stats.newLeads || 0 },
    { label: "Ответы", value: stats.replies || 0 },
    { label: "Переговоры", value: stats.negotiations || 0 },
    { label: "Won", value: stats.wonDeals || 0 },
  ];

  return (
    <div>
      <PageHeader
        title="Аналитика"
        description="Конверсия, каналы и динамика воронки."
        actions={
          <>
            <PeriodFilter value={period} onChange={setPeriod} />
            <Link
              href="/analytics/countries"
              className="inline-flex h-10 items-center rounded-full border border-black/10 px-4 text-sm font-medium hover:bg-black/5"
            >
              Эффективность по странам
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
            <StatCard label="Компании" value={stats.companies ?? "—"} />
            <StatCard label="Ответы" value={stats.replies ?? "—"} accent="cool" />
            <StatCard label="Выиграно" value={stats.wonDeals ?? "—"} accent="lime" />
            <StatCard label="Follow-up" value={stats.followUps ?? "—"} accent="mid" />
          </div>

          <div className="mt-6 grid gap-4 xl:grid-cols-2">
            <section className="tk-card p-5">
              <h2 className="mb-4 font-display text-2xl">Тренд</h2>
              {trend.length ? (
                <SimpleLineChart data={trend} yLabel="События" />
              ) : (
                <Empty title="Нет тренда" />
              )}
            </section>
            <section className="tk-card p-5">
              <h2 className="mb-4 font-display text-2xl">Каналы</h2>
              {channels.length ? (
                <SimplePieChart data={channels} />
              ) : (
                <Empty title="Нет данных по каналам" />
              )}
            </section>
          </div>

          <section className="tk-card mt-4 p-5">
            <h2 className="mb-4 font-display text-2xl">Воронка</h2>
            <SimpleBarChart data={funnel} yLabel="Количество" />
          </section>
        </>
      )}
    </div>
  );
}
