"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { api } from "@/lib/client-api";
import { formatDateTime } from "@/lib/utils";

type Tab = "general" | "followup" | "api" | "ailogs" | "webhooks" | "demo";

export default function SettingsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>("general");
  const [followup, setFollowup] = useState<any>(null);
  const [keys, setKeys] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [webhooks, setWebhooks] = useState<any[]>([]);
  const [secret, setSecret] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmDemo, setConfirmDemo] = useState(false);
  const [keyForm, setKeyForm] = useState({ name: "Claude", mode: "READ_WRITE" });
  const [hookForm, setHookForm] = useState({ name: "", url: "", events: "company.created,activity.created" });

  async function load() {
    setLoading(true);
    try {
      const [f, k, l, w] = await Promise.all([
        api("/api/v1/followup/settings"),
        api<{ items: any[] }>("/api/v1/api-keys"),
        api<{ items: any[] }>("/api/v1/ai-logs?limit=30"),
        api<{ items: any[] }>("/api/v1/webhooks"),
      ]);
      setFollowup(f);
      setKeys(k.items || []);
      setLogs(l.items || []);
      setWebhooks(w.items || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function saveFollowup(e: FormEvent) {
    e.preventDefault();
    await api("/api/v1/followup/settings", { method: "PUT", json: followup });
    toast({ title: "Настройки Follow-up сохранены", tone: "success" });
  }

  async function createKey(e: FormEvent) {
    e.preventDefault();
    const created = await api<any>("/api/v1/api-keys", { method: "POST", json: keyForm });
    setSecret(created.apiKey || created.secret);
    toast({ title: "Ключ создан — сохраните секрет", tone: "success" });
    load();
  }

  async function revokeKey(id: string) {
    await api(`/api/v1/api-keys/${id}`, { method: "DELETE" });
    toast({ title: "Ключ отозван", tone: "success" });
    load();
  }

  async function createWebhook(e: FormEvent) {
    e.preventDefault();
    await api("/api/v1/webhooks", {
      method: "POST",
      json: {
        name: hookForm.name,
        url: hookForm.url,
        events: hookForm.events.split(",").map((s) => s.trim()).filter(Boolean),
      },
    });
    toast({ title: "Webhook создан", tone: "success" });
    load();
  }

  async function clearDemo() {
    await api("/api/v1/demo/clear", { method: "POST" });
    toast({ title: "Тестовые данные удалены", tone: "success" });
    setConfirmDemo(false);
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  return (
    <div className="animate-fadeUp space-y-4">
      <PageHeader title="Настройки" description="Follow-up, интеграции AI, webhooks и демо-данные." />

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["general", "Общие"],
            ["followup", "Follow-up"],
            ["api", "Интеграции и API"],
            ["ailogs", "Журнал AI"],
            ["webhooks", "Webhooks"],
            ["demo", "Демо-данные"],
          ] as const
        ).map(([k, label]) => (
          <Button key={k} size="sm" variant={tab === k ? "lime" : "outline"} onClick={() => setTab(k)}>
            {label}
          </Button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-8 w-8" />
        </div>
      ) : tab === "general" ? (
        <div className="tk-card space-y-4 p-6">
          <p className="text-sm text-ink/60">Валюта отчётности: {process.env.NEXT_PUBLIC_REPORTING_CURRENCY || "EUR"}</p>
          <p className="text-sm text-ink/60">Документация AI: /docs/ai-integration/</p>
          <Button variant="dark" onClick={logout}>
            Выйти
          </Button>
        </div>
      ) : tab === "followup" && followup ? (
        <form onSubmit={saveFollowup} className="tk-card grid gap-3 p-6 md:grid-cols-2">
          {(
            [
              ["firstIntervalDays", "Интервал 1-го Follow-up (дни)"],
              ["secondIntervalDays", "Интервал 2-го Follow-up"],
              ["maxFollowUps", "Макс. повторных обращений"],
              ["emailIntervalDays", "Интервал Email"],
              ["linkedinIntervalDays", "Интервал LinkedIn"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="text-sm">
              <span className="mb-1 block text-ink/50">{label}</span>
              <Input
                type="number"
                value={followup[key]}
                onChange={(e) => setFollowup({ ...followup, [key]: Number(e.target.value) })}
              />
            </label>
          ))}
          {(
            [
              ["autoCreate", "Автосоздание Follow-up"],
              ["skipWeekends", "Пропускать выходные"],
              ["autoCancelOnReply", "Отменять после ответа"],
              ["requireConfirmation", "Требовать подтверждение"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={!!followup[key]}
                onChange={(e) => setFollowup({ ...followup, [key]: e.target.checked })}
              />
              {label}
            </label>
          ))}
          <div className="md:col-span-2">
            <Button type="submit">Сохранить</Button>
          </div>
        </form>
      ) : tab === "api" ? (
        <div className="space-y-4">
          {secret ? (
            <div className="rounded-[24px] bg-ink p-5 text-white">
              <p className="text-sm text-white/60">Секретный ключ (показывается один раз)</p>
              <code className="mt-2 block break-all text-lime">{secret}</code>
            </div>
          ) : null}
          <form onSubmit={createKey} className="tk-card flex flex-wrap gap-3 p-5">
            <Input
              placeholder="Название интеграции"
              value={keyForm.name}
              onChange={(e) => setKeyForm({ ...keyForm, name: e.target.value })}
            />
            <Select value={keyForm.mode} onChange={(e) => setKeyForm({ ...keyForm, mode: e.target.value })}>
              <option value="READ_ONLY">Только чтение</option>
              <option value="READ_WRITE">Чтение и запись</option>
              <option value="AUTONOMOUS">Автономный</option>
            </Select>
            <Button type="submit">Создать ключ</Button>
          </form>
          <div className="tk-card divide-y divide-black/5">
            {keys.map((k) => (
              <div key={k.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <div>
                  <p className="font-medium">
                    {k.name} · {k.keyPrefix}…
                  </p>
                  <p className="text-xs text-ink/45">
                    {k.mode} · {k.revokedAt ? "отозван" : "активен"} · последний:{" "}
                    {k.lastUsedAt ? formatDateTime(k.lastUsedAt) : "—"}
                  </p>
                </div>
                {!k.revokedAt ? (
                  <Button size="sm" variant="danger" onClick={() => revokeKey(k.id)}>
                    Отозвать
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : tab === "ailogs" ? (
        <div className="tk-card divide-y divide-black/5">
          {logs.map((l) => (
            <div key={l.id} className="px-4 py-3 text-sm">
              <p className="font-medium">
                {l.agentName}: {l.action}
              </p>
              <p className="text-xs text-ink/45">
                {formatDateTime(l.createdAt)} · {l.tool || "—"} · {l.success ? "успех" : l.error}
              </p>
            </div>
          ))}
        </div>
      ) : tab === "webhooks" ? (
        <div className="space-y-4">
          <form onSubmit={createWebhook} className="tk-card grid gap-3 p-5 md:grid-cols-3">
            <Input placeholder="Название" value={hookForm.name} onChange={(e) => setHookForm({ ...hookForm, name: e.target.value })} />
            <Input placeholder="URL" value={hookForm.url} onChange={(e) => setHookForm({ ...hookForm, url: e.target.value })} />
            <Input
              placeholder="События через запятую"
              value={hookForm.events}
              onChange={(e) => setHookForm({ ...hookForm, events: e.target.value })}
            />
            <Button type="submit">Добавить</Button>
          </form>
          <div className="tk-card divide-y divide-black/5">
            {webhooks.map((w) => (
              <div key={w.id} className="px-4 py-3 text-sm">
                <p className="font-medium">{w.name}</p>
                <p className="text-xs text-ink/45">
                  {w.url} · {(w.events || []).join(", ")}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="tk-card space-y-4 p-6">
          <p className="text-sm text-ink/60">
            Удалит только записи с флагом isDemo=true. Реальные данные сохранятся.
          </p>
          <Button variant="danger" onClick={() => setConfirmDemo(true)}>
            Очистить тестовые данные
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={confirmDemo}
        onClose={() => setConfirmDemo(false)}
        onConfirm={clearDemo}
        title="Очистить демо-данные?"
        description="Будут удалены только тестовые записи."
        confirmLabel="Удалить"
      />
    </div>
  );
}
