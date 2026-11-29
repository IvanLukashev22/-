"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, LogOut, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable, type Column } from "@/components/shared/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/spinner";
import { Empty } from "@/components/ui/empty";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client-api";
import { cn, formatDateTime } from "@/lib/utils";
import type { FollowUpSettings } from "@/lib/followup";

type Tab = "followup" | "apikeys" | "ailogs" | "webhooks" | "demo";

type ApiKey = {
  id: string;
  name: string;
  keyPrefix: string;
  mode: string;
  createdAt: string;
  revokedAt?: string | null;
  lastUsedAt?: string | null;
};

type AiLog = {
  id: string;
  action: string;
  tool?: string | null;
  success: boolean;
  createdAt: string;
  user?: { name?: string } | null;
  apiKey?: { name?: string; keyPrefix?: string } | null;
};

type Webhook = {
  id: string;
  name: string;
  url: string;
  events: string[];
  active: boolean;
  createdAt: string;
  _count?: { deliveries: number };
};

const WEBHOOK_EVENTS = [
  "company.created",
  "company.updated",
  "activity.created",
  "activity.received",
  "task.created",
  "task.completed",
  "deal.created",
  "deal.closed",
  "expense.created",
  "subscription.created",
];

export default function SettingsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>("followup");
  const [loading, setLoading] = useState(true);

  const [followup, setFollowup] = useState<FollowUpSettings | null>(null);
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [logs, setLogs] = useState<AiLog[]>([]);
  const [webhooks, setWebhooks] = useState<Webhook[]>([]);

  const [keyModal, setKeyModal] = useState(false);
  const [keyName, setKeyName] = useState("");
  const [keyMode, setKeyMode] = useState("READ_WRITE");
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);

  const [whModal, setWhModal] = useState(false);
  const [whForm, setWhForm] = useState({
    name: "",
    url: "",
    events: ["company.created"] as string[],
  });
  const [whSecret, setWhSecret] = useState<string | null>(null);

  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [revokeId, setRevokeId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === "followup") {
        const s = await api<FollowUpSettings>("/api/v1/followup/settings");
        setFollowup(s);
      } else if (tab === "apikeys") {
        const k = await api<ApiKey[]>("/api/v1/api-keys");
        setKeys(Array.isArray(k) ? k : []);
      } else if (tab === "ailogs") {
        const l = await api<{ items?: AiLog[] }>("/api/v1/ai-logs?limit=50");
        setLogs(l.items || []);
      } else if (tab === "webhooks") {
        const w = await api<Webhook[]>("/api/v1/webhooks");
        setWebhooks(Array.isArray(w) ? w : []);
      }
    } catch {
      /* empty */
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveFollowup() {
    if (!followup) return;
    try {
      const saved = await api<FollowUpSettings>("/api/v1/followup/settings", {
        method: "PUT",
        json: followup,
      });
      setFollowup(saved);
      toast({ title: "Настройки сохранены", tone: "success" });
    } catch (e) {
      toast({
        title: "Ошибка",
        description: e instanceof Error ? e.message : undefined,
        tone: "error",
      });
    }
  }

  async function createKey() {
    try {
      const res = await api<ApiKey & { apiKey: string }>("/api/v1/api-keys", {
        method: "POST",
        json: { name: keyName, mode: keyMode },
      });
      setCreatedSecret(res.apiKey);
      setKeyName("");
      await load();
      toast({ title: "Ключ создан — скопируйте секрет", tone: "success" });
    } catch (e) {
      toast({
        title: "Ошибка",
        description: e instanceof Error ? e.message : undefined,
        tone: "error",
      });
    }
  }

  async function revokeKey() {
    if (!revokeId) return;
    try {
      await api(`/api/v1/api-keys/${revokeId}`, { method: "DELETE" });
      setRevokeId(null);
      toast({ title: "Ключ отозван", tone: "success" });
      await load();
    } catch (e) {
      toast({
        title: "Ошибка",
        description: e instanceof Error ? e.message : undefined,
        tone: "error",
      });
    }
  }

  async function createWebhook() {
    try {
      const res = await api<Webhook & { secret: string }>("/api/v1/webhooks", {
        method: "POST",
        json: whForm,
      });
      setWhSecret(res.secret);
      setWhForm({ name: "", url: "", events: ["company.created"] });
      toast({ title: "Webhook создан", tone: "success" });
      await load();
    } catch (e) {
      toast({
        title: "Ошибка",
        description: e instanceof Error ? e.message : undefined,
        tone: "error",
      });
    }
  }

  async function clearDemo() {
    setClearing(true);
    try {
      const res = await api<{ deleted: Record<string, number> }>("/api/v1/demo/clear", {
        method: "POST",
      });
      const total = Object.values(res.deleted || {}).reduce((a, b) => a + b, 0);
      toast({
        title: "Демо-данные очищены",
        description: `Удалено записей: ${total}`,
        tone: "success",
      });
      setClearOpen(false);
    } catch (e) {
      toast({
        title: "Ошибка",
        description: e instanceof Error ? e.message : undefined,
        tone: "error",
      });
    } finally {
      setClearing(false);
    }
  }

  async function logout() {
    try {
      await api("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch (e) {
      toast({
        title: "Ошибка выхода",
        description: e instanceof Error ? e.message : undefined,
        tone: "error",
      });
    }
  }

  const keyCols: Column<ApiKey>[] = [
    { key: "name", header: "Имя", render: (r) => r.name },
    { key: "prefix", header: "Префикс", render: (r) => r.keyPrefix },
    { key: "mode", header: "Режим", render: (r) => r.mode },
    {
      key: "status",
      header: "Статус",
      render: (r) => (r.revokedAt ? "Отозван" : "Активен"),
    },
    { key: "created", header: "Создан", render: (r) => formatDateTime(r.createdAt) },
    {
      key: "actions",
      header: "",
      render: (r) =>
        r.revokedAt ? null : (
          <Button variant="ghost" size="icon" onClick={() => setRevokeId(r.id)}>
            <Trash2 className="h-4 w-4 text-danger" />
          </Button>
        ),
    },
  ];

  const logCols: Column<AiLog>[] = [
    { key: "when", header: "Когда", render: (r) => formatDateTime(r.createdAt) },
    { key: "action", header: "Действие", render: (r) => r.action },
    { key: "tool", header: "Инструмент", render: (r) => r.tool || "—" },
    {
      key: "ok",
      header: "Результат",
      render: (r) => (r.success ? "OK" : "Ошибка"),
    },
    {
      key: "who",
      header: "Кто",
      render: (r) => r.user?.name || r.apiKey?.name || "—",
    },
  ];

  const tabs: { id: Tab; label: string }[] = [
    { id: "followup", label: "Follow-up" },
    { id: "apikeys", label: "API-ключи" },
    { id: "ailogs", label: "Журнал AI" },
    { id: "webhooks", label: "Webhooks" },
    { id: "demo", label: "Демо / выход" },
  ];

  return (
    <div>
      <PageHeader title="Настройки" description="Follow-up, интеграции, webhooks и демо-данные." />

      <div className="mb-6 inline-flex flex-wrap gap-1 rounded-full bg-white p-1 shadow-card">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-medium transition",
              tab === t.id ? "bg-lime text-ink" : "text-ink/55 hover:bg-soft",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8" />
        </div>
      ) : null}

      {!loading && tab === "followup" && followup ? (
        <div className="tk-card max-w-2xl space-y-4 p-5">
          <h2 className="font-bold tracking-tight text-2xl">Параметры Follow-up</h2>
          {(
            [
              ["autoCreate", "Автосоздание"],
              ["skipWeekends", "Пропускать выходные"],
              ["autoCancelOnReply", "Отменять при ответе"],
              ["requireConfirmation", "Требовать подтверждение"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between gap-3 text-sm">
              <span>{label}</span>
              <input
                type="checkbox"
                checked={Boolean(followup[key])}
                onChange={(e) => setFollowup({ ...followup, [key]: e.target.checked })}
              />
            </label>
          ))}
          {(
            [
              ["firstIntervalDays", "Интервал 1-го Follow-up (дни)"],
              ["secondIntervalDays", "Интервал 2-го Follow-up (дни)"],
              ["maxFollowUps", "Макс. Follow-up"],
              ["emailIntervalDays", "Интервал Email"],
              ["linkedinIntervalDays", "Интервал LinkedIn"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="block text-sm">
              <span className="text-ink/50">{label}</span>
              <Input
                type="number"
                className="mt-1"
                value={followup[key]}
                onChange={(e) =>
                  setFollowup({ ...followup, [key]: Number(e.target.value) })
                }
              />
            </label>
          ))}
          <Button onClick={() => void saveFollowup()}>Сохранить</Button>
        </div>
      ) : null}

      {!loading && tab === "apikeys" ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              onClick={() => {
                setCreatedSecret(null);
                setKeyModal(true);
              }}
            >
              <Plus className="h-4 w-4" /> Создать ключ
            </Button>
          </div>
          <DataTable columns={keyCols} rows={keys} emptyTitle="Ключей нет" />
        </div>
      ) : null}

      {!loading && tab === "ailogs" ? (
        <DataTable columns={logCols} rows={logs} emptyTitle="Журнал пуст" />
      ) : null}

      {!loading && tab === "webhooks" ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              onClick={() => {
                setWhSecret(null);
                setWhModal(true);
              }}
            >
              <Plus className="h-4 w-4" /> Добавить webhook
            </Button>
          </div>
          {webhooks.length === 0 ? (
            <Empty title="Webhooks нет" />
          ) : (
            <div className="space-y-2">
              {webhooks.map((w) => (
                <div key={w.id} className="rounded-[24px] bg-white p-4 shadow-card">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{w.name}</p>
                      <p className="text-xs text-ink/45 break-all">{w.url}</p>
                      <p className="mt-2 text-xs text-ink/40">
                        {w.active ? "Активен" : "Выключен"} · доставок: {w._count?.deliveries ?? 0}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {w.events.map((e) => (
                          <span key={e} className="rounded-full bg-soft px-2 py-0.5 text-[10px]">
                            {e}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {!loading && tab === "demo" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="tk-card space-y-3 p-5">
            <h2 className="font-bold tracking-tight text-2xl">Очистить демо</h2>
            <p className="text-sm text-ink/55">
              Удалит все записи с флагом isDemo (компании, контакты, задачи, сделки, финансы).
            </p>
            <Button variant="danger" onClick={() => setClearOpen(true)}>
              Очистить демо-данные
            </Button>
          </div>
          <div className="tk-card space-y-3 p-5">
            <h2 className="font-bold tracking-tight text-2xl">Сессия</h2>
            <p className="text-sm text-ink/55">Выйти из аккаунта Tolkapak CRM.</p>
            <Button variant="dark" onClick={() => void logout()}>
              <LogOut className="h-4 w-4" /> Выйти
            </Button>
          </div>
        </div>
      ) : null}

      <Modal
        open={keyModal}
        onClose={() => {
          setKeyModal(false);
          setCreatedSecret(null);
        }}
        title="Новый API-ключ"
      >
        {createdSecret ? (
          <div className="space-y-3">
            <p className="text-sm text-ink/60">
              Секрет показывается один раз. Сохраните его сейчас.
            </p>
            <div className="flex items-center gap-2 rounded-2xl bg-soft px-3 py-2">
              <code className="flex-1 break-all text-xs">{createdSecret}</code>
              <Button
                size="icon"
                variant="outline"
                onClick={() => {
                  void navigator.clipboard.writeText(createdSecret);
                  toast({ title: "Скопировано", tone: "success" });
                }}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <Button
              onClick={() => {
                setKeyModal(false);
                setCreatedSecret(null);
              }}
            >
              Готово
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <Input placeholder="Название" value={keyName} onChange={(e) => setKeyName(e.target.value)} />
            <Select value={keyMode} onChange={(e) => setKeyMode(e.target.value)}>
              <option value="READ_ONLY">READ_ONLY</option>
              <option value="READ_WRITE">READ_WRITE</option>
              <option value="AUTONOMOUS">AUTONOMOUS</option>
            </Select>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setKeyModal(false)}>
                Отмена
              </Button>
              <Button onClick={() => void createKey()} disabled={!keyName.trim()}>
                Создать
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={whModal}
        onClose={() => {
          setWhModal(false);
          setWhSecret(null);
        }}
        title="Новый webhook"
      >
        {whSecret ? (
          <div className="space-y-3">
            <p className="text-sm text-ink/60">Секрет webhook (один раз):</p>
            <code className="block break-all rounded-2xl bg-soft px-3 py-2 text-xs">{whSecret}</code>
            <Button
              onClick={() => {
                setWhModal(false);
                setWhSecret(null);
              }}
            >
              Готово
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <Input
              placeholder="Название"
              value={whForm.name}
              onChange={(e) => setWhForm((f) => ({ ...f, name: e.target.value }))}
            />
            <Input
              placeholder="URL"
              value={whForm.url}
              onChange={(e) => setWhForm((f) => ({ ...f, url: e.target.value }))}
            />
            <div className="max-h-40 space-y-1 overflow-y-auto rounded-2xl bg-soft/50 p-3">
              {WEBHOOK_EVENTS.map((ev) => (
                <label key={ev} className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={whForm.events.includes(ev)}
                    onChange={(e) =>
                      setWhForm((f) => ({
                        ...f,
                        events: e.target.checked
                          ? [...f.events, ev]
                          : f.events.filter((x) => x !== ev),
                      }))
                    }
                  />
                  {ev}
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setWhModal(false)}>
                Отмена
              </Button>
              <Button
                onClick={() => void createWebhook()}
                disabled={!whForm.name || !whForm.url || !whForm.events.length}
              >
                Создать
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        onConfirm={() => void clearDemo()}
        title="Очистить демо-данные?"
        description="Все isDemo-записи будут удалены без возможности восстановления."
        confirmLabel="Очистить"
        danger
        loading={clearing}
      />

      <ConfirmDialog
        open={!!revokeId}
        onClose={() => setRevokeId(null)}
        onConfirm={() => void revokeKey()}
        title="Отозвать API-ключ?"
        description="Ключ перестанет работать сразу."
        confirmLabel="Отозвать"
        danger
      />
    </div>
  );
}
