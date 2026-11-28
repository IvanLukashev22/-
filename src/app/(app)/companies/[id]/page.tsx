"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import {
  Briefcase,
  Calendar,
  Check,
  CheckSquare,
  Filter,
  Link2,
  Mail,
  MoreHorizontal,
  Phone,
  Plus,
  Search,
  Send,
  Download,
  Paperclip,
  X,
  Activity,
} from "lucide-react";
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
import {
  activityTypeLabels,
  companyStatusLabels,
  dealStageLabels,
  priorityLabels,
  taskTypeLabels,
} from "@/lib/labels";
import { cn, formatDate, formatDateTime, formatMoney, fullName } from "@/lib/utils";
import type { ActivityType, CompanyStatus, DealStage, Priority, TaskType } from "@prisma/client";

type CompanyDetail = {
  id: string;
  name: string;
  city?: string | null;
  address?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  linkedinUrl?: string | null;
  industry?: string | null;
  employeeCount?: string | null;
  status: CompanyStatus;
  priority: Priority;
  manager?: { name: string; avatarUrl?: string | null } | null;
  country?: { name: string; flagEmoji?: string };
  contacts?: Array<{
    id: string;
    firstName: string;
    lastName: string;
    title?: string | null;
    email?: string | null;
    phone?: string | null;
    linkedinUrl?: string | null;
    isPrimary?: boolean;
  }>;
  activities?: Array<{
    id: string;
    type: ActivityType;
    subject?: string | null;
    description?: string | null;
    occurredAt?: string;
    statusAfter?: string | null;
    channel?: string;
    user?: { name?: string } | null;
  }>;
  deals?: Array<{
    id: string;
    title: string;
    amount: number | string;
    currency?: string;
    stage: DealStage;
    comment?: string | null;
  }>;
  tasks?: Array<{
    id: string;
    title: string;
    description?: string | null;
    status?: string;
    type?: string;
    dueAt?: string;
  }>;
  attachments?: Array<{ id: string; name?: string; filename?: string }>;
};

const tabs = [
  { id: "deal", label: "Сделка", icon: Briefcase },
  { id: "summary", label: "Сводка" },
  { id: "analytics", label: "Аналитика" },
  { id: "details", label: "Детали" },
  { id: "files", label: "Файлы" },
  { id: "history", label: "История" },
] as const;

type ComposerMode = "call" | "email" | "linkedin" | "activity" | "task" | "status" | "comment";

const composerMeta: Record<
  ComposerMode,
  { type: ActivityType; channel: "PHONE" | "EMAIL" | "LINKEDIN" | "INTERNAL"; subject: string }
> = {
  call: { type: "PHONE_CALL", channel: "PHONE", subject: "Телефонный звонок" },
  email: { type: "EMAIL_SENT", channel: "EMAIL", subject: "Email отправлен" },
  linkedin: { type: "LINKEDIN_SENT", channel: "LINKEDIN", subject: "LinkedIn сообщение" },
  activity: { type: "OTHER", channel: "INTERNAL", subject: "Активность" },
  task: { type: "INTERNAL_COMMENT", channel: "INTERNAL", subject: "Задача" },
  status: { type: "STATUS_CHANGE", channel: "INTERNAL", subject: "Статус" },
  comment: { type: "INTERNAL_COMMENT", channel: "INTERNAL", subject: "Комментарий" },
};

export default function CompanyCardPage() {
  const params = useParams<{ id: string }>();
  const { toast } = useToast();
  const [company, setCompany] = useState<CompanyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<(typeof tabs)[number]["id"]>("summary");
  const [activeAction, setActiveAction] = useState<ComposerMode>("comment");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [nextStatus, setNextStatus] = useState<string>("");
  const [taskForm, setTaskForm] = useState({
    title: "",
    type: "FOLLOW_UP" as TaskType,
    priority: "MID" as Priority,
    dueAt: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
  });

  async function load() {
    setLoading(true);
    try {
      const data = await api<CompanyDetail>(`/api/v1/companies/${params.id}`);
      setCompany(data);
      setNextStatus(data.status);
    } catch {
      setCompany(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const contact = useMemo(() => {
    const primary = company?.contacts?.find((c) => c.isPrimary) || company?.contacts?.[0];
    return primary;
  }, [company]);

  const deal = company?.deals?.[0];
  const openTasks = (company?.tasks || []).filter((t) => t.status !== "DONE" && t.status !== "CANCELLED");
  const task = openTasks[0] || company?.tasks?.[0];

  async function sendActivity(override?: Partial<{ type: ActivityType; channel: string; subject: string; description: string; statusAfter?: string }>) {
    if (!company) return;
    const meta = composerMeta[activeAction] || composerMeta.comment;
    const description = override?.description ?? message;
    if (!description.trim() && activeAction !== "status") return;
    setSending(true);
    try {
      await api("/api/v1/activities", {
        method: "POST",
        json: {
          companyId: company.id,
          contactId: contact?.id,
          type: override?.type || meta.type,
          channel: override?.channel || meta.channel,
          subject: override?.subject || meta.subject,
          description: description || meta.subject,
          statusAfter: override?.statusAfter,
        },
      });
      setMessage("");
      toast({ title: "Сохранено", tone: "success" });
      await load();
    } catch (e) {
      toast({
        title: "Не удалось сохранить",
        description: e instanceof Error ? e.message : undefined,
        tone: "error",
      });
    } finally {
      setSending(false);
    }
  }

  async function updateStatus(status: string) {
    if (!company) return;
    try {
      await api(`/api/v1/companies/${company.id}`, {
        method: "PATCH",
        json: { status },
      });
      toast({ title: "Статус обновлён", tone: "success" });
      setStatusOpen(false);
      await load();
    } catch (e) {
      toast({
        title: "Ошибка",
        description: e instanceof Error ? e.message : undefined,
        tone: "error",
      });
    }
  }

  async function createTask() {
    if (!company || !taskForm.title.trim()) return;
    try {
      await api("/api/v1/tasks", {
        method: "POST",
        json: {
          title: taskForm.title,
          companyId: company.id,
          contactId: contact?.id,
          type: taskForm.type,
          priority: taskForm.priority,
          dueAt: new Date(taskForm.dueAt).toISOString(),
        },
      });
      toast({ title: "Задача создана", tone: "success" });
      setTaskOpen(false);
      setTaskForm((f) => ({ ...f, title: "" }));
      await load();
    } catch (e) {
      toast({
        title: "Ошибка",
        description: e instanceof Error ? e.message : undefined,
        tone: "error",
      });
    }
  }

  async function completeTask() {
    if (!task) return;
    try {
      await api(`/api/v1/tasks/${task.id}`, {
        method: "PATCH",
        json: { status: "DONE" },
      });
      toast({ title: "Задача выполнена", tone: "success" });
      await load();
    } catch (e) {
      toast({
        title: "Ошибка",
        description: e instanceof Error ? e.message : undefined,
        tone: "error",
      });
    }
  }

  async function updateDealStage(stage: DealStage) {
    if (!deal) return;
    try {
      await api(`/api/v1/deals/${deal.id}`, { method: "PATCH", json: { stage } });
      toast({ title: "Стадия сделки обновлена", tone: "success" });
      await load();
    } catch (e) {
      toast({
        title: "Ошибка",
        description: e instanceof Error ? e.message : undefined,
        tone: "error",
      });
    }
  }

  function handleQuickAction(id: ComposerMode) {
    setActiveAction(id);
    if (id === "status") {
      setStatusOpen(true);
      return;
    }
    if (id === "task") {
      setTaskOpen(true);
      return;
    }
    if (id === "call") {
      void sendActivity({
        type: "PHONE_CALL",
        channel: "PHONE",
        subject: "Телефонный звонок",
        description: `Звонок контакту ${contact ? fullName(contact.firstName, contact.lastName) : company?.name}`,
      });
      return;
    }
    if (id === "email") {
      void sendActivity({
        type: "EMAIL_SENT",
        channel: "EMAIL",
        subject: "Email отправлен",
        description: `Письмо на ${contact?.email || company?.email || "адрес компании"}`,
      });
      return;
    }
    if (id === "linkedin") {
      void sendActivity({
        type: "LINKEDIN_SENT",
        channel: "LINKEDIN",
        subject: "LinkedIn сообщение",
        description: "Сообщение отправлено в LinkedIn",
      });
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  if (!company) {
    return <Empty title="Компания не найдена" description="Проверьте ссылку или вернитесь к списку." />;
  }

  const displayName = contact ? fullName(contact.firstName, contact.lastName) : company.name;

  const actions: { id: ComposerMode; icon: typeof Phone; label: string }[] = [
    { id: "call", icon: Phone, label: "Звонок" },
    { id: "email", icon: Mail, label: "Email" },
    { id: "linkedin", icon: Link2, label: "LinkedIn" },
    { id: "activity", icon: Activity, label: "Активность" },
    { id: "task", icon: CheckSquare, label: "Задача" },
    { id: "status", icon: Check, label: "Статус" },
  ];

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-4">
        <section className="tk-card relative overflow-hidden p-5 md:p-6 animate-fadeUp">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
            <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-full bg-soft text-2xl font-bold text-ink/40">
              {displayName
                .split(" ")
                .map((p) => p[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="font-display text-3xl text-ink md:text-4xl">{displayName}</h1>
                  <div className="mt-3 grid gap-x-8 gap-y-1 text-sm text-ink/65 sm:grid-cols-2">
                    <Meta
                      label="Должность"
                      value={
                        contact?.title
                          ? `${contact.title}${company.employeeCount ? ` — ${company.name} (${company.employeeCount})` : ` — ${company.name}`}`
                          : company.name
                      }
                    />
                    <Meta label="Телефон" value={contact?.phone || company.phone || "—"} />
                    <Meta
                      label="Адрес"
                      value={
                        [company.address, company.city, company.country?.name].filter(Boolean).join(", ") || "—"
                      }
                    />
                    <Meta label="Email" value={contact?.email || company.email || "—"} />
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-ink/40">Менеджер</span>
                    <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-soft text-xs font-semibold">
                      {(company.manager?.name || "TK")
                        .split(" ")
                        .map((p) => p[0])
                        .join("")
                        .slice(0, 2)}
                    </div>
                    <span className="text-sm font-medium">{company.manager?.name || "Без менеджера"}</span>
                    <button type="button" className="rounded-full p-2 hover:bg-soft" aria-label="Ещё">
                      <MoreHorizontal className="h-4 w-4 text-ink/40" />
                    </button>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    <PriorityBadge priority={company.priority} />
                    <StatusBadge status={company.status} />
                  </div>
                </div>
              </div>

              <div className="mt-5 inline-flex flex-wrap gap-2 rounded-full bg-soft/80 p-2 backdrop-blur">
                {actions.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    title={a.label}
                    onClick={() => handleQuickAction(a.id)}
                    className={cn(
                      "flex h-11 w-11 items-center justify-center rounded-full transition",
                      activeAction === a.id ? "bg-lime text-ink shadow-card" : "bg-white/70 text-ink/55 hover:bg-white",
                    )}
                  >
                    <a.icon className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-1 border-b border-black/5 px-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex items-center gap-2 px-3 py-3 text-sm font-medium transition",
                tab === t.id ? "border-b-2 border-ink text-ink" : "text-ink/40 hover:text-ink/70",
              )}
            >
              {"icon" in t && t.icon ? <t.icon className="h-4 w-4" /> : null}
              {t.label}
              {t.id === "deal" && deal ? <span className="text-ink/35">#{deal.id.slice(-8)}</span> : null}
            </button>
          ))}
        </div>

        <section className="space-y-3">
          <div className="flex justify-center">
            <div className="inline-flex items-center gap-1 rounded-full bg-white p-1 shadow-card">
              <button type="button" className="rounded-full p-2 hover:bg-soft" title="Фильтр">
                <Filter className="h-4 w-4 text-ink/45" />
              </button>
              <button type="button" className="rounded-full p-2 hover:bg-soft" title="Календарь">
                <Calendar className="h-4 w-4 text-ink/45" />
              </button>
              <button type="button" className="rounded-full p-2 hover:bg-soft" title="Поиск">
                <Search className="h-4 w-4 text-ink/45" />
              </button>
            </div>
          </div>

          {(tab === "deal" || tab === "history" || tab === "summary") && (
            <div className="space-y-2">
              {(company.activities || []).length === 0 ? (
                <Empty title="Нет активности" description="Добавьте звонок, письмо или комментарий." />
              ) : (
                (company.activities || []).map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center gap-4 rounded-[24px] bg-white px-4 py-3 shadow-card animate-fadeUp"
                  >
                    <div className="w-28 shrink-0 text-xs text-ink/40">{formatDate(a.occurredAt, "d MMM")}</div>
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-soft">
                      {a.channel === "PHONE" || a.type === "PHONE_CALL" ? (
                        <Phone className="h-4 w-4" />
                      ) : a.channel === "LINKEDIN" || a.type.startsWith("LINKEDIN") ? (
                        <Link2 className="h-4 w-4" />
                      ) : (
                        <Mail className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {a.subject || activityTypeLabels[a.type] || "Событие"}
                      </p>
                      {a.description ? <p className="truncate text-xs text-ink/45">{a.description}</p> : null}
                      {a.user?.name ? <p className="text-xs text-ink/35">{a.user.name}</p> : null}
                    </div>
                    {a.statusAfter ? <StatusBadge status={a.statusAfter} /> : null}
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "details" && (
            <div className="tk-card space-y-3 p-5">
              <p className="text-sm">
                <span className="text-ink/40">Отрасль:</span> {company.industry || "—"}
              </p>
              <p className="text-sm">
                <span className="text-ink/40">Сайт:</span> {company.website || "—"}
              </p>
              <p className="text-sm">
                <span className="text-ink/40">LinkedIn:</span> {company.linkedinUrl || "—"}
              </p>
              <p className="text-sm">
                <span className="text-ink/40">Сотрудников:</span> {company.employeeCount || "—"}
              </p>
              <label className="block text-sm">
                <span className="text-ink/40">Сменить статус</span>
                <Select className="mt-1" value={company.status} onChange={(e) => void updateStatus(e.target.value)}>
                  {Object.entries(companyStatusLabels).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
              </label>
            </div>
          )}

          {tab === "analytics" && (
            <div className="tk-card grid gap-3 p-5 sm:grid-cols-3">
              <StatMini label="Активности" value={(company.activities || []).length} />
              <StatMini label="Задачи" value={(company.tasks || []).length} />
              <StatMini label="Сделки" value={(company.deals || []).length} />
            </div>
          )}

          {tab === "files" && (
            (company.attachments || []).length === 0 ? (
              <Empty title="Файлов пока нет" description="Вложения появятся после загрузки через API." />
            ) : (
              <div className="space-y-2">
                {(company.attachments || []).map((f) => (
                  <div key={f.id} className="flex items-center justify-between rounded-[24px] bg-white px-4 py-3 shadow-card">
                    <span className="text-sm font-medium">{f.name || f.filename || "Файл"}</span>
                    <Download className="h-4 w-4 text-ink/40" />
                  </div>
                ))}
              </div>
            )
          )}

          <div className="tk-card p-4 animate-fadeUp">
            <div className="mb-3 flex flex-wrap gap-2">
              {(
                [
                  ["call", Phone],
                  ["email", Mail],
                  ["linkedin", Link2],
                  ["activity", Activity],
                  ["task", CheckSquare],
                  ["comment", Plus],
                ] as const
              ).map(([id, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveAction(id)}
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-full transition",
                    activeAction === id ? "bg-lime text-ink" : "bg-soft text-ink/50 hover:bg-white",
                  )}
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>
            <div className="mb-3 max-h-48 space-y-2 overflow-y-auto">
              {(company.activities || [])
                .filter((a) => a.type === "INTERNAL_COMMENT" || a.channel === "INTERNAL")
                .slice(0, 6)
                .reverse()
                .map((a, i) => (
                  <div
                    key={a.id}
                    className={cn(
                      "max-w-[85%] rounded-2xl px-3 py-2 text-sm",
                      i % 2 === 0 ? "ml-auto bg-ink text-white" : "bg-soft text-ink",
                    )}
                  >
                    {a.description || a.subject}
                  </div>
                ))}
            </div>
            <div className="flex items-center gap-2 rounded-full bg-soft/70 px-2 py-1.5">
              <button type="button" className="rounded-full p-2 text-ink/40 hover:bg-white" aria-label="Вложение">
                <Paperclip className="h-4 w-4" />
              </button>
              <Input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Введите сообщение"
                className="border-0 bg-transparent shadow-none focus:ring-0"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void sendActivity();
                  }
                }}
              />
              <Button
                size="icon"
                className="shrink-0"
                onClick={() => void sendActivity()}
                disabled={sending || !message.trim()}
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </section>
      </div>

      <aside className="space-y-4">
        <div className="rounded-[28px] bg-mid p-5 text-ink shadow-soft animate-fadeUp">
          <h3 className="font-display text-xl">
            {deal?.title || `Интерес: ${company.industry || company.name}`}
          </h3>
          <div className="mt-4 space-y-2 text-sm">
            {(["NEGOTIATION", "WON"] as const).map((stage) => (
              <label key={stage} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="deal-stage"
                  checked={deal?.stage === stage}
                  disabled={!deal}
                  onChange={() => void updateDealStage(stage)}
                />
                {dealStageLabels[stage]}
              </label>
            ))}
          </div>
          <p className="mt-5 text-xs uppercase tracking-wide opacity-55">Потенциальная прибыль</p>
          <p className="font-display text-3xl">
            {deal ? formatMoney(Number(deal.amount), deal.currency || "EUR") : "—"}
          </p>
          <ul className="mt-4 space-y-2 text-sm">
            <CheckItem ok={!!company.email || !!contact?.email}>Email найден</CheckItem>
            <CheckItem ok={!!contact}>Контакт назначен</CheckItem>
            <CheckItem ok={company.priority === "HIGH" || company.priority === "CRITICAL"}>
              Высокий приоритет
            </CheckItem>
            <CheckItem ok={false}>Низкий бюджет</CheckItem>
          </ul>
        </div>

        <div className="rounded-[28px] bg-lime p-5 text-ink shadow-soft animate-fadeUp">
          <h3 className="font-display text-xl">Задача — {task?.title || "Отправить предложение"}</h3>
          <div className="mt-3 flex items-center justify-between rounded-2xl bg-white px-3 py-2.5">
            <span className="text-sm font-medium">{task?.title || "Proposal"}</span>
            <Download className="h-4 w-4 text-ink/40" />
          </div>
          {task?.dueAt ? (
            <p className="mt-2 text-xs opacity-60">Срок: {formatDateTime(task.dueAt)}</p>
          ) : null}
          <p className="mt-4 text-xs opacity-60">Клиент выбирает между</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {["Tolkapak", "Конкурент"].map((x) => (
              <span key={x} className="rounded-full bg-black/10 px-3 py-1 text-xs font-semibold">
                {x}
              </span>
            ))}
          </div>
          <ul className="mt-4 space-y-2 text-sm">
            <CheckItem ok={!!task}>Задача создана</CheckItem>
            <CheckItem ok={!!deal}>Сделка создана</CheckItem>
            <CheckItem ok={task?.status === "DONE"}>Выполнено</CheckItem>
          </ul>
          <div className="mt-5 flex gap-2">
            <Button
              variant="dark"
              size="icon"
              title="Отправить follow-up"
              onClick={() =>
                void sendActivity({
                  type: "FOLLOW_UP",
                  channel: "EMAIL",
                  subject: task?.title || "Follow-up",
                  description: `Отправлено по задаче: ${task?.title || "предложение"}`,
                })
              }
            >
              <Send className="h-4 w-4" />
            </Button>
            <Button variant="white" size="icon" title="Отметить выполненной" onClick={() => void completeTask()} disabled={!task}>
              <Check className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </aside>

      <Modal open={statusOpen} onClose={() => setStatusOpen(false)} title="Сменить статус">
        <div className="space-y-3">
          <Select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
            {Object.entries(companyStatusLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setStatusOpen(false)}>
              Отмена
            </Button>
            <Button onClick={() => void updateStatus(nextStatus)}>Сохранить</Button>
          </div>
        </div>
      </Modal>

      <Modal open={taskOpen} onClose={() => setTaskOpen(false)} title="Новая задача">
        <div className="space-y-3">
          <Input
            placeholder="Название"
            value={taskForm.title}
            onChange={(e) => setTaskForm((f) => ({ ...f, title: e.target.value }))}
          />
          <Select
            value={taskForm.type}
            onChange={(e) => setTaskForm((f) => ({ ...f, type: e.target.value as TaskType }))}
          >
            {Object.entries(taskTypeLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
          <Select
            value={taskForm.priority}
            onChange={(e) => setTaskForm((f) => ({ ...f, priority: e.target.value as Priority }))}
          >
            {Object.entries(priorityLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
          <Input
            type="datetime-local"
            value={taskForm.dueAt}
            onChange={(e) => setTaskForm((f) => ({ ...f, dueAt: e.target.value }))}
          />
          <Textarea
            placeholder="Описание (опционально)"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setTaskOpen(false)}>
              Отмена
            </Button>
            <Button onClick={() => void createTask()} disabled={!taskForm.title.trim()}>
              Создать
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <p>
      <span className="text-ink/35">{label}: </span>
      {value}
    </p>
  );
}

function CheckItem({ ok, children }: { ok?: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <span
        className={cn(
          "flex h-5 w-5 items-center justify-center rounded-full",
          ok ? "bg-ink text-lime" : "bg-black/10 text-ink/50",
        )}
      >
        {ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
      </span>
      {children}
    </li>
  );
}

function StatMini({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-soft/70 p-4">
      <p className="text-xs text-ink/45">{label}</p>
      <p className="font-display text-2xl">{value}</p>
    </div>
  );
}
