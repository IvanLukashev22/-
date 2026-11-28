"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type Column } from "@/components/shared/data-table";
import { PriorityBadge } from "@/components/shared/priority-badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/client-api";
import { formatDate } from "@/lib/utils";
import type { CompanyStatus, Priority } from "@prisma/client";

const EARLY = new Set([
  "NEW_LEAD",
  "NOT_CONTACTED",
  "FIRST_EMAIL_SENT",
  "LINKEDIN_SENT",
  "AWAITING_REPLY",
  "FOLLOWUP_1",
  "FOLLOWUP_2",
]);

type Lead = {
  id: string;
  name: string;
  status: CompanyStatus;
  priority: Priority;
  createdAt?: string;
  country?: { name: string; flagEmoji?: string };
  industry?: string | null;
};

export default function LeadsPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ limit: "100", sort: "priority" });
    if (q) params.set("q", q);
    api<{ items?: Lead[] } | Lead[]>(`/api/v1/companies?${params}`)
      .then((d) => {
        const all = Array.isArray(d) ? d : d.items || [];
        setRows(all.filter((c) => EARLY.has(c.status)));
      })
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [q]);

  const columns: Column<Lead>[] = [
    {
      key: "name",
      header: "Лид",
      render: (r) => (
        <div>
          <p className="font-semibold">{r.name}</p>
          <p className="text-xs text-ink/45">{r.industry || "—"}</p>
        </div>
      ),
    },
    {
      key: "country",
      header: "Страна",
      render: (r) => `${r.country?.flagEmoji || ""} ${r.country?.name || "—"}`,
    },
    { key: "status", header: "Статус", render: (r) => <StatusBadge status={r.status} /> },
    { key: "priority", header: "Приоритет", render: (r) => <PriorityBadge priority={r.priority} /> },
    { key: "createdAt", header: "Создан", render: (r) => formatDate(r.createdAt) },
  ];

  return (
    <div>
      <PageHeader
        title="Лиды"
        description="Компании на ранних стадиях воронки."
        actions={
          <Input
            placeholder="Поиск лидов…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-56"
          />
        }
      />
      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        emptyTitle="Лидов нет"
        emptyDescription="Новые компании появятся здесь автоматически."
        onRowClick={(r) => router.push(`/companies/${r.id}`)}
      />
    </div>
  );
}
