"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type Column } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client-api";
import { activityTypeLabels, channelLabels } from "@/lib/labels";
import { formatDateTime } from "@/lib/utils";
import type { ActivityChannel, ActivityType } from "@prisma/client";

type Activity = {
  id: string;
  type: ActivityType;
  channel: ActivityChannel;
  subject?: string | null;
  description?: string | null;
  occurredAt: string;
  statusAfter?: string | null;
  company?: { id: string; name: string; country?: { flagEmoji?: string } };
  user?: { name?: string } | null;
};

type Company = { id: string; name: string };

export default function ActivitiesPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [channel, setChannel] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [form, setForm] = useState({
    companyId: "",
    type: "EMAIL_SENT" as ActivityType,
    channel: "EMAIL" as ActivityChannel,
    subject: "",
    description: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ limit: "100" });
    if (q) params.set("q", q);
    if (type) params.set("type", type);
    if (channel) params.set("channel", channel);
    try {
      const data = await api<{ items?: Activity[] }>(`/api/v1/activities?${params}`);
      setRows(data.items || []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [q, type, channel]);

  useEffect(() => {
    void load();
    api<{ items?: Company[] }>("/api/v1/companies?limit=100")
      .then((d) => setCompanies(d.items || []))
      .catch(() => setCompanies([]));
  }, [load]);

  const columns: Column<Activity>[] = useMemo(
    () => [
      {
        key: "when",
        header: "Когда",
        render: (r) => formatDateTime(r.occurredAt),
      },
      {
        key: "type",
        header: "Тип",
        render: (r) => activityTypeLabels[r.type] || r.type,
      },
      {
        key: "channel",
        header: "Канал",
        render: (r) => channelLabels[r.channel] || r.channel,
      },
      {
        key: "company",
        header: "Компания",
        render: (r) =>
          r.company ? (
            <Link href={`/companies/${r.company.id}`} className="hover:underline">
              {r.company.country?.flagEmoji} {r.company.name}
            </Link>
          ) : (
            "—"
          ),
      },
      {
        key: "subject",
        header: "Тема",
        render: (r) => (
          <div>
            <p className="font-medium">{r.subject || "—"}</p>
            <p className="text-xs text-ink/45 line-clamp-1">{r.description}</p>
          </div>
        ),
      },
      {
        key: "status",
        header: "Статус",
        render: (r) => (r.statusAfter ? <StatusBadge status={r.statusAfter} /> : "—"),
      },
    ],
    [],
  );

  async function createActivity() {
    try {
      await api("/api/v1/activities", {
        method: "POST",
        json: {
          companyId: form.companyId,
          type: form.type,
          channel: form.channel,
          subject: form.subject || activityTypeLabels[form.type],
          description: form.description || null,
        },
      });
      toast({ title: "Активность добавлена", tone: "success" });
      setCreateOpen(false);
      await load();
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
        title="Активность"
        description="Timeline коммуникаций по всем компаниям."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Добавить
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 rounded-[28px] bg-white p-4 shadow-card lg:flex-row lg:items-center">
        <Input placeholder="Поиск…" value={q} onChange={(e) => setQ(e.target.value)} className="lg:max-w-xs" />
        <Select value={type} onChange={(e) => setType(e.target.value)} className="lg:max-w-[220px]">
          <option value="">Все типы</option>
          {Object.entries(activityTypeLabels).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <Select value={channel} onChange={(e) => setChannel(e.target.value)} className="lg:max-w-[180px]">
          <option value="">Все каналы</option>
          {Object.entries(channelLabels).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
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
        emptyTitle="Активности нет"
        emptyDescription="Зафиксируйте первую коммуникацию."
      />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Новая активность">
        <div className="space-y-3">
          <Select value={form.companyId} onChange={(e) => setForm((f) => ({ ...f, companyId: e.target.value }))}>
            <option value="">Компания</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select
            value={form.type}
            onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as ActivityType }))}
          >
            {Object.entries(activityTypeLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
          <Select
            value={form.channel}
            onChange={(e) => setForm((f) => ({ ...f, channel: e.target.value as ActivityChannel }))}
          >
            {Object.entries(channelLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
          <Input
            placeholder="Тема"
            value={form.subject}
            onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
          />
          <Textarea
            placeholder="Описание"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Отмена
            </Button>
            <Button onClick={() => void createActivity()} disabled={!form.companyId}>
              Сохранить
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
