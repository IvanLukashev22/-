"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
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
import { formatDate, fullName } from "@/lib/utils";
import type { CompanyStatus, Priority } from "@prisma/client";

const LEAD_STATUSES: CompanyStatus[] = [
  "NEW_LEAD",
  "NOT_CONTACTED",
  "FIRST_EMAIL_SENT",
  "LINKEDIN_SENT",
  "AWAITING_REPLY",
];

type Company = {
  id: string;
  name: string;
  status: CompanyStatus;
  priority: Priority;
  createdAt?: string;
  industry?: string | null;
  country?: { name: string; flagEmoji?: string };
  contacts?: Array<{ firstName: string; lastName: string; title?: string | null; isPrimary?: boolean }>;
  manager?: { name: string } | null;
};

type Country = { id: string; name: string; flagEmoji?: string };

export default function LeadsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [rows, setRows] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [countries, setCountries] = useState<Country[]>([]);
  const [form, setForm] = useState({
    name: "",
    countryId: "",
    contactFirstName: "",
    contactLastName: "",
    priority: "MID",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const statuses = status ? [status as CompanyStatus] : LEAD_STATUSES;
      const results = await Promise.all(
        statuses.map((s) =>
          api<{ items?: Company[] }>(
            `/api/v1/companies?status=${s}&limit=100${q ? `&q=${encodeURIComponent(q)}` : ""}`,
          ),
        ),
      );
      const merged = results.flatMap((r) => r.items || []);
      setRows(Array.from(new Map(merged.map((c) => [c.id, c])).values()));
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [q, status]);

  useEffect(() => {
    void load();
    api<Country[]>("/api/v1/countries")
      .then((d) => setCountries(Array.isArray(d) ? d : []))
      .catch(() => setCountries([]));
  }, [load]);

  const columns: Column<Company>[] = useMemo(
    () => [
      {
        key: "contact",
        header: "Контакт",
        render: (r) => {
          const c = r.contacts?.find((x) => x.isPrimary) || r.contacts?.[0];
          return (
            <div>
              <p className="font-semibold">{c ? fullName(c.firstName, c.lastName) : r.name}</p>
              <p className="text-xs text-ink/45">{c?.title || r.industry || "—"}</p>
            </div>
          );
        },
      },
      { key: "company", header: "Компания", render: (r) => r.name },
      {
        key: "country",
        header: "Страна",
        render: (r) => (
          <span>
            {r.country?.flagEmoji} {r.country?.name || "—"}
          </span>
        ),
      },
      { key: "status", header: "Статус", render: (r) => <StatusBadge status={r.status} /> },
      { key: "priority", header: "Приоритет", render: (r) => <PriorityBadge priority={r.priority} /> },
      { key: "createdAt", header: "Создан", render: (r) => formatDate(r.createdAt) },
    ],
    [],
  );

  async function createLead() {
    try {
      const created = await api<Company>("/api/v1/companies", {
        method: "POST",
        json: {
          ...form,
          status: "NEW_LEAD",
          contactFirstName: form.contactFirstName || null,
          contactLastName: form.contactLastName || null,
        },
      });
      toast({ title: "Лид создан", tone: "success" });
      setCreateOpen(false);
      router.push(`/companies/${created.id}`);
    } catch (e) {
      toast({
        title: "Ошибка",
        description: e instanceof Error ? e.message : undefined,
        tone: "error",
      });
    }
  }

  return (
    <div>
      <PageHeader
        title="Лиды"
        description="Компании на ранних стадиях воронки."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Новый лид
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 rounded-[28px] bg-white p-4 shadow-card sm:flex-row sm:items-center">
        <Input placeholder="Поиск…" value={q} onChange={(e) => setQ(e.target.value)} className="sm:max-w-xs" />
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:max-w-[240px]">
          <option value="">Все статусы лидов</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {companyStatusLabels[s]}
            </option>
          ))}
        </Select>
        <Button variant="dark" onClick={() => void load()}>
          Применить
        </Button>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        emptyTitle="Лидов нет"
        emptyDescription="Создайте первый лид или измените фильтр."
        onRowClick={(r) => router.push(`/companies/${r.id}`)}
      />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Новый лид">
        <div className="space-y-3">
          <Input placeholder="Компания" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          <Select value={form.countryId} onChange={(e) => setForm((f) => ({ ...f, countryId: e.target.value }))}>
            <option value="">Страна</option>
            {countries.map((c) => (
              <option key={c.id} value={c.id}>
                {c.flagEmoji} {c.name}
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-2">
            <Input placeholder="Имя" value={form.contactFirstName} onChange={(e) => setForm((f) => ({ ...f, contactFirstName: e.target.value }))} />
            <Input placeholder="Фамилия" value={form.contactLastName} onChange={(e) => setForm((f) => ({ ...f, contactLastName: e.target.value }))} />
          </div>
          <Select value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}>
            {Object.entries(priorityLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Отмена
            </Button>
            <Button onClick={() => void createLead()} disabled={!form.name || !form.countryId}>
              Создать
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
