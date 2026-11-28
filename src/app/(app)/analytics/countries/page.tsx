"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { PeriodFilter, type PeriodKey } from "@/components/shared/period-filter";
import { Spinner } from "@/components/ui/spinner";
import { Empty } from "@/components/ui/empty";
import { api } from "@/lib/client-api";
import { cn, formatMoney } from "@/lib/utils";

type CountryStats = {
  id: string;
  name: string;
  code: string;
  flagEmoji?: string;
  foundCompanies: number;
  contacted: number;
  emailsSent: number;
  linkedinSent: number;
  replies: number;
  awaiting: number;
  followUps: number;
  negotiations: number;
  wonDeals: number;
  lostDeals: number;
  potentialAmount: number;
  closedAmount: number;
  replyRate: number | null;
  email: { sent: number; replies: number; replyRate: number | null };
  linkedin: { sent: number; replies: number; replyRate: number | null };
};

type SortKey =
  | "name"
  | "foundCompanies"
  | "replyRate"
  | "emailsSent"
  | "linkedinSent"
  | "wonDeals"
  | "potentialAmount";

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

export default function AnalyticsCountriesPage() {
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const [rows, setRows] = useState<CountryStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<SortKey>("replyRate");
  const [dir, setDir] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    setLoading(true);
    const q = periodQuery(period);
    api<CountryStats[]>(`/api/v1/analytics/countries${q ? `?${q}` : ""}`)
      .then((d) => setRows(Array.isArray(d) ? d : []))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [period]);

  const sorted = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = a[sort] ?? -1;
      const bv = b[sort] ?? -1;
      if (typeof av === "string" && typeof bv === "string") {
        return dir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
      }
      return dir === "asc" ? Number(av) - Number(bv) : Number(bv) - Number(av);
    });
    return copy;
  }, [rows, sort, dir]);

  function toggleSort(key: SortKey) {
    if (sort === key) setDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSort(key);
      setDir(key === "name" ? "asc" : "desc");
    }
  }

  const headers: { key: SortKey; label: string }[] = [
    { key: "name", label: "Страна" },
    { key: "foundCompanies", label: "Компании" },
    { key: "emailsSent", label: "Email" },
    { key: "linkedinSent", label: "LinkedIn" },
    { key: "replyRate", label: "Reply %" },
    { key: "wonDeals", label: "Won" },
    { key: "potentialAmount", label: "Потенциал" },
  ];

  return (
    <div>
      <PageHeader
        title="Аналитика по странам"
        description="Сортируемая таблица эффективности с разбивкой по каналам."
        actions={<PeriodFilter value={period} onChange={setPeriod} />}
      />

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8" />
        </div>
      ) : rows.length === 0 ? (
        <Empty title="Нет данных" />
      ) : (
        <div className="overflow-hidden rounded-[28px] bg-white shadow-card">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="border-b border-black/5 bg-soft/50 text-xs uppercase tracking-wide text-ink/45">
                <tr>
                  {headers.map((h) => (
                    <th key={h.key} className="px-4 py-3 text-left">
                      <button
                        type="button"
                        className={cn("font-semibold hover:text-ink", sort === h.key && "text-ink")}
                        onClick={() => toggleSort(h.key)}
                      >
                        {h.label}
                        {sort === h.key ? (dir === "asc" ? " ↑" : " ↓") : ""}
                      </button>
                    </th>
                  ))}
                  <th className="px-4 py-3 text-left">Email reply</th>
                  <th className="px-4 py-3 text-left">LI reply</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((c) => (
                  <tr key={c.id} className="border-b border-black/5 last:border-0 hover:bg-soft/40">
                    <td className="px-4 py-3">
                      <Link href={`/countries/${c.id}`} className="font-semibold hover:underline">
                        {c.flagEmoji} {c.name}
                      </Link>
                      <p className="text-xs text-ink/40">{c.code}</p>
                    </td>
                    <td className="px-4 py-3">{c.foundCompanies}</td>
                    <td className="px-4 py-3">
                      <p>{c.emailsSent}</p>
                      <p className="text-xs text-ink/40">sent cos: {c.email.sent}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p>{c.linkedinSent}</p>
                      <p className="text-xs text-ink/40">sent cos: {c.linkedin.sent}</p>
                    </td>
                    <td className="px-4 py-3">
                      {c.replyRate == null ? "—" : `${c.replyRate.toFixed(1)}%`}
                      <p className="text-xs text-ink/40">{c.replies} ответов</p>
                    </td>
                    <td className="px-4 py-3">{c.wonDeals}</td>
                    <td className="px-4 py-3">{formatMoney(c.potentialAmount)}</td>
                    <td className="px-4 py-3">
                      {c.email.replyRate == null ? "—" : `${c.email.replyRate.toFixed(1)}%`}
                    </td>
                    <td className="px-4 py-3">
                      {c.linkedin.replyRate == null ? "—" : `${c.linkedin.replyRate.toFixed(1)}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
