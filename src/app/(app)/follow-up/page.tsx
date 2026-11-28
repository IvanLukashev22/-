"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Clock, X } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { PriorityBadge } from "@/components/shared/priority-badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/spinner";
import { Empty } from "@/components/ui/empty";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client-api";
import { formatDateTime } from "@/lib/utils";
import type { Priority } from "@prisma/client";

type FollowTask = {
  id: string;
  title: string;
  dueAt: string;
  status: string;
  priority: Priority;
  company?: {
    id: string;
    name: string;
    country?: { flagEmoji?: string; name?: string };
  } | null;
};

type FollowCompany = {
  id: string;
  name: string;
  status: string;
  country?: { flagEmoji?: string; name?: string };
};

type Queue = {
  today: FollowTask[];
  upcoming: FollowTask[];
  overdue: FollowTask[];
  awaiting: FollowCompany[];
  replied: FollowCompany[];
  cancelled: FollowTask[];
  completed: FollowTask[];
};

const GROUP_META: { key: keyof Queue; label: string; tone: string }[] = [
  { key: "today", label: "Сегодня", tone: "bg-lime" },
  { key: "overdue", label: "Просрочено", tone: "bg-danger text-white" },
  { key: "upcoming", label: "Предстоящие", tone: "bg-cool" },
  { key: "awaiting", label: "Ожидают ответа", tone: "bg-mid" },
  { key: "replied", label: "Получен ответ", tone: "bg-white" },
  { key: "completed", label: "Выполнено", tone: "bg-soft" },
  { key: "cancelled", label: "Отменено", tone: "bg-soft" },
];

export default function FollowUpPage() {
  const { toast } = useToast();
  const [queue, setQueue] = useState<Queue | null>(null);
  const [loading, setLoading] = useState(true);
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [dueAt, setDueAt] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<Queue>("/api/v1/followup/queue");
      setQueue(data);
    } catch {
      setQueue(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function complete(id: string) {
    try {
      await api(`/api/v1/tasks/${id}`, { method: "PATCH", json: { status: "DONE" } });
      toast({ title: "Follow-up выполнен", tone: "success" });
      await load();
    } catch (e) {
      toast({
        title: "Ошибка",
        description: e instanceof Error ? e.message : undefined,
        tone: "error",
      });
    }
  }

  async function cancel(id: string) {
    try {
      await api(`/api/v1/tasks/${id}`, { method: "PATCH", json: { status: "CANCELLED" } });
      toast({ title: "Follow-up отменён", tone: "success" });
      await load();
    } catch (e) {
      toast({
        title: "Ошибка",
        description: e instanceof Error ? e.message : undefined,
        tone: "error",
      });
    }
  }

  async function reschedule() {
    if (!rescheduleId || !dueAt) return;
    try {
      await api(`/api/v1/tasks/${rescheduleId}`, {
        method: "PATCH",
        json: { dueAt: new Date(dueAt).toISOString(), status: "NEW" },
      });
      toast({ title: "Перенесено", tone: "success" });
      setRescheduleId(null);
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
        title="Follow-up"
        description="Очередь касаний: сегодня, просроченные, ожидающие и завершённые."
        actions={
          <Button variant="outline" onClick={() => void load()}>
            Обновить
          </Button>
        }
      />

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8" />
        </div>
      ) : !queue ? (
        <Empty title="Не удалось загрузить очередь" />
      ) : (
        <div className="space-y-6">
          {GROUP_META.map((g) => {
            const items = queue[g.key] || [];
            return (
              <section key={g.key}>
                <div className="mb-3 flex items-center gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${g.tone}`}>{g.label}</span>
                  <span className="text-xs text-ink/40">{items.length}</span>
                </div>
                {items.length === 0 ? (
                  <p className="rounded-[24px] bg-white/70 px-4 py-6 text-sm text-ink/40 shadow-card">Пусто</p>
                ) : g.key === "awaiting" || g.key === "replied" ? (
                  <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                    {(items as FollowCompany[]).map((c) => (
                      <Link
                        key={c.id}
                        href={`/companies/${c.id}`}
                        className="rounded-[24px] bg-white p-4 shadow-card transition hover:-translate-y-0.5"
                      >
                        <p className="font-semibold">
                          {c.country?.flagEmoji} {c.name}
                        </p>
                        <div className="mt-2">
                          <StatusBadge status={c.status} />
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {(items as FollowTask[]).map((t) => (
                      <div
                        key={t.id}
                        className="flex flex-col gap-3 rounded-[24px] bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="font-semibold">{t.title}</p>
                          <p className="text-xs text-ink/45">
                            {t.company ? (
                              <Link href={`/companies/${t.company.id}`} className="hover:underline">
                                {t.company.country?.flagEmoji} {t.company.name}
                              </Link>
                            ) : (
                              "Без компании"
                            )}{" "}
                            · {formatDateTime(t.dueAt)}
                          </p>
                          <div className="mt-2 flex gap-2">
                            <PriorityBadge priority={t.priority} />
                            <StatusBadge status={t.status} kind="task" />
                          </div>
                        </div>
                        {g.key !== "completed" && g.key !== "cancelled" ? (
                          <div className="flex gap-2">
                            <Button size="sm" variant="lime" onClick={() => void complete(t.id)} title="Выполнить">
                              <Check className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setRescheduleId(t.id);
                                setDueAt(new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 16));
                              }}
                              title="Перенести"
                            >
                              <Clock className="h-4 w-4" />
                            </Button>
                            <Button size="sm" variant="danger" onClick={() => void cancel(t.id)} title="Отменить">
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      <Modal open={!!rescheduleId} onClose={() => setRescheduleId(null)} title="Перенести Follow-up">
        <div className="space-y-3">
          <Input type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRescheduleId(null)}>
              Отмена
            </Button>
            <Button onClick={() => void reschedule()} disabled={!dueAt}>
              Сохранить
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
