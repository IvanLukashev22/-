"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckSquare,
  Mail,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { PeriodFilter, type PeriodKey } from "@/components/shared/period-filter";
import { StatusBadge } from "@/components/shared/status-badge";
import { SimpleBarChart, SimpleLineChart, SimplePieChart } from "@/components/charts/simple-charts";
import { Empty } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/lib/client-api";
import { periodToQuery } from "@/lib/period";
import { formatDateTime } from "@/lib/utils";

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
  recentActivities?: Array<{
    id: string;
    description?: string;
    subject?: string;
    occurredAt?: string;
    statusAfter?: string;
    company?: { id?: string; name: string };
  }>;
  upcomingTasks?: Array<{ id: string; title: string; dueAt?: string; status?: string }>;
};

export default function DashboardPage() {
  const router = useRouter();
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
  const lineData = useMemo(
    () =>
      (data?.series || []).map((s) => ({
        label: s.date.slice(5),
        value: s.email + s.linkedin + s.replies,
      })),
    [data?.series],
  );

  const pieData = useMemo(
    () =>
      [
        { label: "Email", value: stats.emailsSent || 0 },
        { label: "LinkedIn", value: stats.linkedinSent || 0 },
        { label: "Ответы", value: stats.replies || 0 },
        { label: "Follow-up", value: stats.followUps || 0 },
      ].filter((x) => x.value > 0),
    [stats],
  );

  return (
    <div>
      <PageHeader
        title="Главная"
        description="Обзор воронки, активности и ближайших задач."
        actions={<PeriodFilter value={period} onChange={setPeriod} />}
      />

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8" />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Компании"
              value={stats.companies ?? "—"}
              hint="В базе"
              accent="white"
              onClick={() => router.push("/companies")}
              icon={<Building2 className="h-4 w-4 opacity-40" />}
            />
            <StatCard
              label="Новые лиды"
              value={stats.newLeads ?? "—"}
              hint="NEW_LEAD"
              accent="lime"
              onClick={() => router.push("/leads")}
              icon={<Users className="h-4 w-4 opacity-50" />}
            />
            <StatCard
              label="Follow-up"
              value={stats.followUps ?? "—"}
              hint="Активные задачи"
              accent="cool"
              onClick={() => router.push("/follow-up")}
              icon={<CheckSquare className="h-4 w-4 opacity-50" />}
            />
            <StatCard
              label="Исходящие"
              value={(stats.emailsSent || 0) + (stats.linkedinSent || 0) || "—"}
              hint="Email + LinkedIn"
              accent="mid"
              onClick={() => router.push("/activities")}
              icon={<Mail className="h-4 w-4 opacity-50" />}
            />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Ответы"
              value={stats.replies ?? "—"}
              accent="white"
              onClick={() => router.push("/activities")}
            />
            <StatCard
              label="Переговоры"
              value={stats.negotiations ?? "—"}
              accent="lime"
              onClick={() => router.push("/companies?status=NEGOTIATION")}
            />
            <StatCard
              label="Успешные сделки"
              value={stats.wonDeals ?? "—"}
              accent="cool"
              onClick={() => router.push("/deals")}
            />
            <StatCard
              label="Email отправлено"
              value={stats.emailsSent ?? "—"}
              accent="mid"
              onClick={() => router.push("/activities")}
            />
          </div>

          <div className="mt-6 grid gap-4 xl:grid-cols-[1.4fr_1fr]">
            <section className="tk-card p-5">
              <h2 className="mb-4 font-display text-2xl">Активность</h2>
              {lineData.length ? (
                <SimpleLineChart data={lineData} yLabel="События" />
              ) : (
                <Empty title="Нет серии" description="Данные появятся после активности." />
              )}
            </section>
            <section className="tk-card p-5">
              <h2 className="mb-4 font-display text-2xl">Каналы</h2>
              {pieData.length ? (
                <SimplePieChart data={pieData} />
              ) : (
                <Empty title="Нет разреза" description="Статистика появится после загрузки аналитики." />
              )}
            </section>
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <section className="tk-card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-2xl">Лента</h2>
                <Link href="/activities" className="text-sm text-ink/50 hover:text-ink">
                  Все →
                </Link>
              </div>
              <div className="space-y-2">
                {(data?.recentActivities || []).length === 0 ? (
                  <Empty title="Нет событий" description="Активность появится по мере работы с CRM." />
                ) : (
                  (data?.recentActivities || []).slice(0, 6).map((a) => (
                    <Link
                      key={a.id}
                      href={a.company?.id ? `/companies/${a.company.id}` : "/activities"}
                      className="flex items-start justify-between gap-3 rounded-2xl bg-soft/60 px-3 py-3 transition hover:bg-soft"
                    >
                      <div>
                        <p className="text-sm font-medium">{a.subject || a.description || "Событие"}</p>
                        <p className="text-xs text-ink/45">
                          {a.company?.name ? `${a.company.name} · ` : ""}
                          {formatDateTime(a.occurredAt)}
                        </p>
                      </div>
                      {a.statusAfter ? <StatusBadge status={a.statusAfter} /> : null}
                    </Link>
                  ))
                )}
              </div>
            </section>

            <section className="tk-card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-2xl">Ближайшие задачи</h2>
                <Link href="/tasks" className="text-sm text-ink/50 hover:text-ink">
                  Все →
                </Link>
              </div>
              <div className="space-y-2">
                {(data?.upcomingTasks || []).length === 0 ? (
                  <Empty title="Задач нет" description="Создайте задачу или дождитесь follow-up." />
                ) : (
                  (data?.upcomingTasks || []).slice(0, 6).map((t) => (
                    <div key={t.id} className="flex items-center justify-between rounded-2xl bg-soft/60 px-3 py-3">
                      <div>
                        <p className="text-sm font-medium">{t.title}</p>
                        <p className="text-xs text-ink/45">{formatDateTime(t.dueAt)}</p>
                      </div>
                      {t.status ? <StatusBadge status={t.status} kind="task" /> : null}
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          <section className="tk-card mt-4 p-5">
            <h2 className="mb-4 font-display text-2xl">Ключевые метрики</h2>
            <SimpleBarChart
              data={[
                { label: "Лиды", value: stats.newLeads || 0 },
                { label: "Ответы", value: stats.replies || 0 },
                { label: "Переговоры", value: stats.negotiations || 0 },
                { label: "Won", value: stats.wonDeals || 0 },
              ]}
              yLabel="Количество"
            />
          </section>
        </>
      )}
    </div>
  );
}
