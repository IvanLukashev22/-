"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type Column } from "@/components/shared/data-table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/client-api";

type Country = {
  id: string;
  name: string;
  code: string;
  flagEmoji?: string;
  _count?: { companies: number; contacts: number; tasks: number; deals: number };
};

export default function CountriesPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Country[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");

  async function load() {
    setLoading(true);
    try {
      const data = await api<Country[]>(`/api/v1/countries${q ? `?q=${encodeURIComponent(q)}` : ""}`);
      setRows(Array.isArray(data) ? data : []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const columns: Column<Country>[] = useMemo(
    () => [
      {
        key: "name",
        header: "Страна",
        render: (r) => (
          <span className="font-semibold">
            {r.flagEmoji} {r.name}
          </span>
        ),
      },
      { key: "code", header: "Код", render: (r) => r.code },
      {
        key: "companies",
        header: "Компании",
        render: (r) => r._count?.companies ?? 0,
      },
      {
        key: "contacts",
        header: "Контакты",
        render: (r) => r._count?.contacts ?? 0,
      },
      {
        key: "tasks",
        header: "Задачи",
        render: (r) => r._count?.tasks ?? 0,
      },
      {
        key: "deals",
        header: "Сделки",
        render: (r) => r._count?.deals ?? 0,
      },
    ],
    [],
  );

  return (
    <div>
      <PageHeader title="Страны" description="Рынки и объёмы воронки по странам." />
      <div className="mb-4 flex gap-3 rounded-[28px] bg-white p-4 shadow-card">
        <Input placeholder="Поиск…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" />
        <Button variant="dark" onClick={() => void load()}>
          Найти
        </Button>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        emptyTitle="Стран нет"
        onRowClick={(r) => router.push(`/countries/${r.id}`)}
      />
    </div>
  );
}
