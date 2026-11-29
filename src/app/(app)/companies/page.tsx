"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Spinner } from "@/components/ui/spinner";
import { Download, Plus, Upload } from "lucide-react";
import Papa from "papaparse";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type Column } from "@/components/shared/data-table";
import { PriorityBadge } from "@/components/shared/priority-badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client-api";
import { companyStatusLabels, priorityLabels } from "@/lib/labels";
import { formatDate } from "@/lib/utils";
import type { CompanyStatus, Priority } from "@prisma/client";

type Company = {
  id: string;
  name: string;
  city?: string | null;
  industry?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  status: CompanyStatus;
  priority: Priority;
  createdAt?: string;
  country?: { id: string; name: string; flagEmoji?: string; code?: string };
  countryId?: string;
  manager?: { name: string } | null;
};

type Country = { id: string; name: string; flagEmoji?: string; code?: string };

function downloadCsv(rows: Company[]) {
  const data = rows.map((r) => ({
    name: r.name,
    country: r.country?.name || "",
    countryCode: r.country?.code || "",
    city: r.city || "",
    industry: r.industry || "",
    email: r.email || "",
    phone: r.phone || "",
    website: r.website || "",
    status: r.status,
    priority: r.priority,
    manager: r.manager?.name || "",
    createdAt: r.createdAt || "",
  }));
  const csv = Papa.unparse(data);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `companies-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function CompaniesPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [rows, setRows] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(searchParams.get("status") || "");
  const [priority, setPriority] = useState(searchParams.get("priority") || "");
  const [countryId, setCountryId] = useState(searchParams.get("countryId") || "");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [createOpen, setCreateOpen] = useState(false);
  const [countries, setCountries] = useState<Country[]>([]);
  const [form, setForm] = useState({
    name: "",
    countryId: "",
    city: "",
    email: "",
    industry: "",
    priority: "MID",
    contactFirstName: "",
    contactLastName: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("limit", "100");
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    if (priority) params.set("priority", priority);
    if (countryId) params.set("countryId", countryId);
    try {
      const data = await api<{ items?: Company[] } | Company[]>(`/api/v1/companies?${params}`);
      setRows(Array.isArray(data) ? data : data.items || []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [q, status, priority, countryId]);

  useEffect(() => {
    void load();
    api<{ items?: Country[] } | Country[]>("/api/v1/countries")
      .then((d) => setCountries(Array.isArray(d) ? d : d.items || []))
      .catch(() => setCountries([]));
  }, [load]);

  const columns: Column<Company>[] = useMemo(
    () => [
      {
        key: "name",
        header: "Компания",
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
        render: (r) => (
          <span>
            {r.country?.flagEmoji} {r.country?.name || "—"}
            {r.city ? `, ${r.city}` : ""}
          </span>
        ),
      },
      {
        key: "status",
        header: "Статус",
        render: (r) => <StatusBadge status={r.status} />,
      },
      {
        key: "priority",
        header: "Приоритет",
        render: (r) => <PriorityBadge priority={r.priority} />,
      },
      {
        key: "manager",
        header: "Менеджер",
        render: (r) => r.manager?.name || "—",
      },
      {
        key: "createdAt",
        header: "Создана",
        render: (r) => formatDate(r.createdAt),
      },
    ],
    [],
  );

  async function createCompany() {
    try {
      const created = await api<Company>("/api/v1/companies", {
        method: "POST",
        json: {
          name: form.name,
          countryId: form.countryId,
          city: form.city || null,
          email: form.email || null,
          industry: form.industry || null,
          priority: form.priority,
          contactFirstName: form.contactFirstName || null,
          contactLastName: form.contactLastName || null,
        },
      });
      toast({ title: "Компания создана", tone: "success" });
      setCreateOpen(false);
      router.push(`/companies/${created.id}`);
    } catch (e) {
      toast({
        title: "Ошибка",
        description: e instanceof Error ? e.message : "Не удалось создать",
        tone: "error",
      });
    }
  }

  async function bulkStatus(next: string) {
    if (!selected.size || !next) return;
    try {
      await api("/api/v1/companies/bulk-status", {
        method: "POST",
        json: { ids: Array.from(selected), status: next },
      });
      toast({ title: "Статусы обновлены", tone: "success" });
      setSelected(new Set());
      await load();
    } catch (e) {
      toast({
        title: "Ошибка",
        description: e instanceof Error ? e.message : "Не удалось обновить",
        tone: "error",
      });
    }
  }

  async function importCsv(file: File) {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (result) => {
        try {
          const rowsPayload = result.data
            .map((row) => ({
              name: row.name || row.Name || row.company || "",
              countryId: row.countryId || undefined,
              countryCode: row.countryCode || row.country || row.code || undefined,
              city: row.city || null,
              website: row.website || null,
              industry: row.industry || null,
              email: row.email || null,
              phone: row.phone || null,
              linkedinUrl: row.linkedinUrl || null,
              status: row.status || undefined,
              priority: (row.priority as Priority) || undefined,
              contactFirstName: row.contactFirstName || null,
              contactLastName: row.contactLastName || null,
              contactEmail: row.contactEmail || null,
            }))
            .filter((r) => r.name);

          if (!rowsPayload.length) {
            toast({ title: "CSV пуст или без колонки name", tone: "error" });
            return;
          }

          const res = await api<{ created: number; failed: number }>("/api/v1/companies/import", {
            method: "POST",
            json: { rows: rowsPayload },
          });
          toast({
            title: "Импорт завершён",
            description: `Создано: ${res.created}, ошибок: ${res.failed}`,
            tone: "success",
          });
          await load();
        } catch (e) {
          toast({
            title: "Импорт не удался",
            description: e instanceof Error ? e.message : undefined,
            tone: "error",
          });
        }
      },
      error: () => toast({ title: "Не удалось прочитать CSV", tone: "error" }),
    });
  }

  return (
    <div>
      <PageHeader
        title="Компании"
        description="Поиск, фильтры, импорт и массовые действия."
        actions={
          <>
            <Button variant="outline" onClick={() => downloadCsv(rows)} disabled={!rows.length}>
              <Download className="h-4 w-4" /> CSV
            </Button>
            <Button variant="outline" onClick={() => document.getElementById("csv-import")?.click()}>
              <Upload className="h-4 w-4" /> Импорт
            </Button>
            <input
              id="csv-import"
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void importCsv(file);
                e.target.value = "";
              }}
            />
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> Создать
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-3 rounded-[28px] bg-white p-4 shadow-card lg:flex-row lg:items-center">
        <Input
          placeholder="Поиск…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="lg:max-w-xs"
        />
        <Select value={countryId} onChange={(e) => setCountryId(e.target.value)} className="lg:max-w-[200px]">
          <option value="">Все страны</option>
          {countries.map((c) => (
            <option key={c.id} value={c.id}>
              {c.flagEmoji} {c.name}
            </option>
          ))}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="lg:max-w-[220px]">
          <option value="">Все статусы</option>
          {Object.entries(companyStatusLabels).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <Select value={priority} onChange={(e) => setPriority(e.target.value)} className="lg:max-w-[180px]">
          <option value="">Все приоритеты</option>
          {Object.entries(priorityLabels).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <Button variant="dark" onClick={() => void load()}>
          Применить
        </Button>
        {selected.size > 0 ? (
          <div className="flex flex-1 items-center gap-2 lg:justify-end">
            <Select defaultValue="" onChange={(e) => void bulkStatus(e.target.value)} className="lg:max-w-[220px]">
              <option value="">Массовый статус…</option>
              {Object.entries(companyStatusLabels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
            <span className="text-xs text-ink/45">Выбрано: {selected.size}</span>
          </div>
        ) : null}
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        emptyTitle="Компаний пока нет"
        emptyDescription="Создайте первую компанию или импортируйте CSV."
        onRowClick={(r) => router.push(`/companies/${r.id}`)}
        selectedIds={selected}
        onToggle={(id) =>
          setSelected((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
          })
        }
      />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Новая компания">
        <div className="space-y-3">
          <Input
            placeholder="Название"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />
          <Select
            value={form.countryId}
            onChange={(e) => setForm((f) => ({ ...f, countryId: e.target.value }))}
          >
            <option value="">Страна</option>
            {countries.map((c) => (
              <option key={c.id} value={c.id}>
                {c.flagEmoji} {c.name}
              </option>
            ))}
          </Select>
          <Input
            placeholder="Город"
            value={form.city}
            onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
          />
          <Input
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
          />
          <Input
            placeholder="Отрасль"
            value={form.industry}
            onChange={(e) => setForm((f) => ({ ...f, industry: e.target.value }))}
          />
          <div className="grid grid-cols-2 gap-2">
            <Input
              placeholder="Имя контакта"
              value={form.contactFirstName}
              onChange={(e) => setForm((f) => ({ ...f, contactFirstName: e.target.value }))}
            />
            <Input
              placeholder="Фамилия"
              value={form.contactLastName}
              onChange={(e) => setForm((f) => ({ ...f, contactLastName: e.target.value }))}
            />
          </div>
          <Select
            value={form.priority}
            onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
          >
            {Object.entries(priorityLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Отмена
            </Button>
            <Button onClick={() => void createCompany()} disabled={!form.name || !form.countryId}>
              Создать
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default function CompaniesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8" />
        </div>
      }
    >
      <CompaniesPageInner />
    </Suspense>
  );
}
