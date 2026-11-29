"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { PriorityBadge } from "@/components/shared/priority-badge";
import { Spinner } from "@/components/ui/spinner";
import { Empty } from "@/components/ui/empty";
import { api } from "@/lib/client-api";
import { formatDateTime, formatMoney, fullName } from "@/lib/utils";
import type { Priority } from "@prisma/client";

type CountryDetail = {
  id: string;
  name: string;
  code: string;
  flagEmoji?: string;
  companies: Array<{
    id: string;
    name: string;
    status: string;
    priority: Priority;
    contacts?: Array<{ firstName: string; lastName: string }>;
    _count?: { activities: number; tasks: number; deals: number };
  }>;
  tasks: Array<{ id: string; title: string; dueAt: string; status: string; company?: { name: string } }>;
  deals: Array<{
    id: string;
    title: string;
    amount: number | string;
    currency: string;
    stage: string;
    company?: { name: string };
  }>;
  activities: Array<{
    id: string;
    subject?: string | null;
    type: string;
    occurredAt: string;
    company?: { id: string; name: string };
  }>;
};

export default function CountryDetailPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<CountryDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api<CountryDetail>(`/api/v1/countries/${params.id}`)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [params.id]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  if (!data) {
    return <Empty title="Страна не найдена" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${data.flagEmoji || ""} ${data.name}`}
        description={`Код ${data.code} · компаний: ${data.companies.length}`}
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="tk-card p-5">
          <h2 className="mb-4 font-bold tracking-tight text-2xl">Компании</h2>
          <div className="space-y-2">
            {data.companies.length === 0 ? (
              <Empty title="Нет компаний" />
            ) : (
              data.companies.map((c) => {
                const contact = c.contacts?.[0];
                return (
                  <Link
                    key={c.id}
                    href={`/companies/${c.id}`}
                    className="flex items-center justify-between rounded-2xl bg-soft/60 px-3 py-3 transition hover:bg-soft"
                  >
                    <div>
                      <p className="font-medium">{c.name}</p>
                      <p className="text-xs text-ink/45">
                        {contact ? fullName(contact.firstName, contact.lastName) : "Без контакта"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <PriorityBadge priority={c.priority} />
                      <StatusBadge status={c.status} />
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </section>

        <section className="tk-card p-5">
          <h2 className="mb-4 font-bold tracking-tight text-2xl">Открытые задачи</h2>
          <div className="space-y-2">
            {data.tasks.length === 0 ? (
              <Empty title="Нет задач" />
            ) : (
              data.tasks.map((t) => (
                <div key={t.id} className="flex items-center justify-between rounded-2xl bg-soft/60 px-3 py-3">
                  <div>
                    <p className="text-sm font-medium">{t.title}</p>
                    <p className="text-xs text-ink/45">
                      {t.company?.name} · {formatDateTime(t.dueAt)}
                    </p>
                  </div>
                  <StatusBadge status={t.status} kind="task" />
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="tk-card p-5">
          <h2 className="mb-4 font-bold tracking-tight text-2xl">Сделки</h2>
          <div className="space-y-2">
            {data.deals.length === 0 ? (
              <Empty title="Нет сделок" />
            ) : (
              data.deals.map((d) => (
                <div key={d.id} className="flex items-center justify-between rounded-2xl bg-soft/60 px-3 py-3">
                  <div>
                    <p className="text-sm font-medium">{d.title}</p>
                    <p className="text-xs text-ink/45">{d.company?.name}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{formatMoney(Number(d.amount), d.currency)}</p>
                    <StatusBadge status={d.stage} kind="deal" />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="tk-card p-5">
          <h2 className="mb-4 font-bold tracking-tight text-2xl">Активность</h2>
          <div className="space-y-2">
            {data.activities.length === 0 ? (
              <Empty title="Нет событий" />
            ) : (
              data.activities.map((a) => (
                <div key={a.id} className="rounded-2xl bg-soft/60 px-3 py-3">
                  <p className="text-sm font-medium">{a.subject || a.type}</p>
                  <p className="text-xs text-ink/45">
                    {a.company ? (
                      <Link href={`/companies/${a.company.id}`} className="hover:underline">
                        {a.company.name}
                      </Link>
                    ) : null}{" "}
                    · {formatDateTime(a.occurredAt)}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
