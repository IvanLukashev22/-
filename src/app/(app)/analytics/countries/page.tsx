"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { PeriodFilter, type PeriodKey } from "@/components/shared/period-filter";
import { DataTable, type Column } from "@/components/shared/data-table";
import { SimpleBarChart } from "@/components/charts/simple-charts";
import { Spinner } from "@/components/ui/spinner";
import { Empty } from "@/components/ui/empty";
import { api } from "@/lib/client-api";
import { periodToQuery } from "@/lib/period";
import { formatMoney } from "@/lib/utils";

type CountryEff = {
  id: string;
  name: string;
  flagEmoji?: string;
  foundCompanies?: number;
  replies?: number;
  replyRate?: number | null;
  closedAmount?: number;
  potentialAmount?: number;
  contacted?: number;
};

export default function CountryEfficiencyPage() {
  const [period, setPeriod] = useState<PeriodKey>("90d");
  const [rows, setRows] = useState<CountryEff[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const q = periodToQuery(period);
    api<CountryEff[] | { items?: CountryEff[] }>(
      `/api/v1/analytics/countries${q ? `?${q}` : ""}`,
    )
      .then((d) => setRows(Array.isArray(d) ? d : d.items || []))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [period]);

  const columns: Column<CountryEff>[] = [
    {
      key: "name",
      header: "Страна",
      render: (r) => (
        <span className="font-semibold">
          {r.flagEmoji} {r.name}
        </span>
      ),
    },
    { key: "companies", header: "Компании", render: (r) => r.foundCompanies ?? "—" },
    { key: "contacted", header: "Контакт", render: (r) => r.contacted ?? "—" },
    { key: "replies", header: "Ответы", render: (r) => r.replies ?? "—" },
    {
      key: "conversion",
      header: "Reply rate",
      render: (r) => (r.replyRate != null ? `${r.replyRate.toFixed(1)}%` : "—"),
    },
    {
      key: "revenue",
      header: "Закрыто",
      render: (r) => (r.closedAmount != null ? formatMoney(r.closedAmount) : "—"),
    },
  ];

  const chartData = rows.map((r) => ({
    label: r.name,
    value: r.replyRate ?? r.foundCompanies ?? 0,
  }));

  return (
    <div>
      <PageHeader
        title="Эффективность по странам"
        description="Сравнение рынков: ответы, конверсия, выручка."
        actions={<PeriodFilter value={period} onChange={setPeriod} />}
      />

      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-7 w-7" />
        </div>
      ) : (
        <>
          <section className="tk-card mb-4 p-5">
            <h2 className="mb-4 font-display text-2xl">Сравнение</h2>
            {chartData.length ? (
              <SimpleBarChart data={chartData} yLabel="Эффективность" />
            ) : (
              <Empty title="Нет данных" />
            )}
          </section>
          <DataTable columns={columns} rows={rows} emptyTitle="Нет страновой аналитики" />
        </>
      )}
    </div>
  );
}
