"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { ru } from "date-fns/locale";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type Column } from "@/components/shared/data-table";
import { PriorityBadge } from "@/components/shared/priority-badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/spinner";
import { Empty } from "@/components/ui/empty";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client-api";
import { priorityLabels, taskStatusLabels, taskTypeLabels } from "@/lib/labels";
import { cn, formatDateTime } from "@/lib/utils";
import type { Priority, TaskStatus, TaskType } from "@prisma/client";

type Task = {
  id: string;
  title: string;
  description?: string | null;
  status: TaskStatus;
  type: TaskType;
  priority: Priority;
  dueAt: string;
  company?: { id: string; name: string } | null;
};

type Company = { id: string; name: string };

const KANBAN_COLUMNS: TaskStatus[] = ["NEW", "IN_PROGRESS", "OVERDUE", "DONE", "CANCELLED"];

export default function TasksPage() {
  const { toast } = useToast();
  const [view, setView] = useState<"list" | "kanban" | "calendar">("list");
  const [rows, setRows] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [month, setMonth] = useState(new Date());
  const [dragging, setDragging] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    companyId: "",
    type: "FOLLOW_UP" as TaskType,
    priority: "MID" as Priority,
    dueAt: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
    description: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ limit: "100" });
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    try {
      const data = await api<{ items?: Task[] }>(`/api/v1/tasks?${params}`);
      setRows(data.items || []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [q, status]);

  useEffect(() => {
    void load();
    api<{ items?: Company[] }>("/api/v1/companies?limit=100")
      .then((d) => setCompanies(d.items || []))
      .catch(() => setCompanies([]));
  }, [load]);

  const columns: Column<Task>[] = useMemo(
    () => [
      {
        key: "title",
        header: "Задача",
        render: (r) => (
          <div>
            <p className="font-semibold">{r.title}</p>
            <p className="text-xs text-ink/45">{taskTypeLabels[r.type]}</p>
          </div>
        ),
      },
      {
        key: "company",
        header: "Компания",
        render: (r) =>
          r.company ? (
            <Link href={`/companies/${r.company.id}`} className="hover:underline">
              {r.company.name}
            </Link>
          ) : (
            "—"
          ),
      },
      {
        key: "status",
        header: "Статус",
        render: (r) => <StatusBadge status={r.status} kind="task" />,
      },
      {
        key: "priority",
        header: "Приоритет",
        render: (r) => <PriorityBadge priority={r.priority} />,
      },
      {
        key: "dueAt",
        header: "Срок",
        render: (r) => formatDateTime(r.dueAt),
      },
    ],
    [],
  );

  async function createTask() {
    try {
      await api("/api/v1/tasks", {
        method: "POST",
        json: {
          title: form.title,
          companyId: form.companyId || null,
          type: form.type,
          priority: form.priority,
          dueAt: new Date(form.dueAt).toISOString(),
          description: form.description || null,
        },
      });
      toast({ title: "Задача создана", tone: "success" });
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

  async function patchStatus(id: string, next: TaskStatus) {
    try {
      await api(`/api/v1/tasks/${id}`, { method: "PATCH", json: { status: next } });
      setRows((prev) => prev.map((t) => (t.id === id ? { ...t, status: next } : t)));
      toast({ title: "Статус обновлён", tone: "success" });
    } catch (e) {
      toast({
        title: "Ошибка",
        description: e instanceof Error ? e.message : undefined,
        tone: "error",
      });
      await load();
    }
  }

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [month]);

  return (
    <div>
      <PageHeader
        title="Задачи"
        description="Список, канбан и календарь. Перетаскивайте карточки для смены статуса."
        actions={
          <>
            <div className="inline-flex rounded-full bg-white p-1 shadow-card">
              {(
                [
                  ["list", "Список"],
                  ["kanban", "Канбан"],
                  ["calendar", "Календарь"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setView(k)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-medium transition",
                    view === k ? "bg-lime text-ink" : "text-ink/55 hover:bg-soft",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> Создать
            </Button>
          </>
        }
      />

      {view === "list" ? (
        <>
          <div className="mb-4 flex flex-col gap-3 rounded-[28px] bg-white p-4 shadow-card sm:flex-row sm:items-center">
            <Input placeholder="Поиск…" value={q} onChange={(e) => setQ(e.target.value)} className="sm:max-w-xs" />
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:max-w-[200px]">
              <option value="">Все статусы</option>
              {Object.entries(taskStatusLabels).map(([k, v]) => (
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
            emptyTitle="Задач нет"
            emptyDescription="Создайте задачу или дождитесь авто-Follow-up."
          />
        </>
      ) : null}

      {view === "kanban" ? (
        loading ? (
          <div className="flex justify-center py-16">
            <Spinner className="h-8 w-8" />
          </div>
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-4">
            {KANBAN_COLUMNS.map((col) => {
              const items = rows.filter((t) => t.status === col);
              return (
                <div
                  key={col}
                  className="w-72 shrink-0 rounded-[28px] bg-white p-3 shadow-card"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragging) void patchStatus(dragging, col);
                    setDragging(null);
                  }}
                >
                  <div className="mb-3 flex items-center justify-between px-1">
                    <h3 className="text-sm font-semibold">{taskStatusLabels[col]}</h3>
                    <span className="rounded-full bg-soft px-2 py-0.5 text-xs">{items.length}</span>
                  </div>
                  <div className="space-y-2">
                    {items.length === 0 ? (
                      <p className="px-2 py-6 text-center text-xs text-ink/35">Пусто</p>
                    ) : (
                      items.map((t) => (
                        <div
                          key={t.id}
                          draggable
                          onDragStart={() => setDragging(t.id)}
                          className="cursor-grab rounded-2xl bg-soft/70 p-3 active:cursor-grabbing"
                        >
                          <p className="text-sm font-medium">{t.title}</p>
                          <p className="mt-1 text-xs text-ink/45">{t.company?.name || "Без компании"}</p>
                          <div className="mt-2 flex items-center justify-between">
                            <PriorityBadge priority={t.priority} />
                            <span className="text-[10px] text-ink/40">{formatDateTime(t.dueAt)}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : null}

      {view === "calendar" ? (
        <div className="tk-card p-4">
          <div className="mb-4 flex items-center justify-between">
            <Button variant="outline" onClick={() => setMonth((m) => addDays(startOfMonth(m), -1))}>
              ←
            </Button>
            <h3 className="font-bold tracking-tight text-xl capitalize">
              {format(month, "LLLL yyyy", { locale: ru })}
            </h3>
            <Button variant="outline" onClick={() => setMonth((m) => addDays(endOfMonth(m), 1))}>
              →
            </Button>
          </div>
          {loading ? (
            <div className="flex justify-center py-16">
              <Spinner className="h-8 w-8" />
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-2">
              {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => (
                <div key={d} className="px-1 text-center text-xs font-semibold text-ink/40">
                  {d}
                </div>
              ))}
              {calendarDays.map((day) => {
                const dayTasks = rows.filter((t) => isSameDay(new Date(t.dueAt), day));
                return (
                  <div
                    key={day.toISOString()}
                    className={cn(
                      "min-h-24 rounded-2xl border border-black/5 p-2",
                      !isSameMonth(day, month) && "opacity-40",
                      isSameDay(day, new Date()) && "bg-lime/30",
                    )}
                  >
                    <p className="text-xs font-semibold">{format(day, "d")}</p>
                    <div className="mt-1 space-y-1">
                      {dayTasks.slice(0, 3).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => void patchStatus(t.id, t.status === "DONE" ? "NEW" : "DONE")}
                          className="block w-full truncate rounded-lg bg-white px-1.5 py-1 text-left text-[10px] shadow-sm"
                          title="Клик: переключить выполнено"
                        >
                          {t.title}
                        </button>
                      ))}
                      {dayTasks.length > 3 ? (
                        <p className="text-[10px] text-ink/40">+{dayTasks.length - 3}</p>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {!loading && rows.length === 0 ? <Empty title="Нет задач" className="mt-4" /> : null}
        </div>
      ) : null}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Новая задача">
        <div className="space-y-3">
          <Input
            placeholder="Название"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
          />
          <Select value={form.companyId} onChange={(e) => setForm((f) => ({ ...f, companyId: e.target.value }))}>
            <option value="">Без компании</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select
            value={form.type}
            onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as TaskType }))}
          >
            {Object.entries(taskTypeLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
          <Select
            value={form.priority}
            onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value as Priority }))}
          >
            {Object.entries(priorityLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
          <Input
            type="datetime-local"
            value={form.dueAt}
            onChange={(e) => setForm((f) => ({ ...f, dueAt: e.target.value }))}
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
            <Button onClick={() => void createTask()} disabled={!form.title.trim()}>
              Создать
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
