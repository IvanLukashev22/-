"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import {
  Calendar,
  Check,
  CheckSquare,
  Filter,
  Image as ImageIcon,
  Link2,
  Mail,
  MessageCircle,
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
  { id: "summary", label: "Сводка" },
  { id: "analytics", label: "Аналитика" },
  { id: "details", label: "Детали" },
  { id: "files", label: "Файлы" },
  { id: "history", label: "История" },
] as const;

type ComposerMode = "call" | "chat" | "email" | "calendar" | "add" | "linkedin" | "activity" | "task" | "status" | "comment";

const composerMeta: Record<
  string,
  { type: ActivityType; channel: "PHONE" | "EMAIL" | "LINKEDIN" | "INTERNAL"; subject: string }
> = {
  call: { type: "PHONE_CALL", channel: "PHONE", subject: "Телефонный звонок" },
  chat: { type: "INTERNAL_COMMENT", channel: "INTERNAL", subject: "Сообщение" },
  email: { type: "EMAIL_SENT", channel: "EMAIL", subject: "Email отправлен" },
  calendar: { type: "VIDEO_MEETING", channel: "INTERNAL", subject: "Встреча" },
  add: { type: "OTHER", channel: "INTERNAL", subject: "Активность" },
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
  const [compareSide, setCompareSide] = useState<"us" | "them">("us");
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

  async function sendActivity(
    override?: Partial<{ type: ActivityType; channel: string; subject: string; description: string; statusAfter?: string }>,
  ) {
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
      await api(`/api/v1/companies/${company.id}`, { method: "PATCH", json: { status } });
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
      await api(`/api/v1/tasks/${task.id}`, { method: "PATCH", json: { status: "DONE" } });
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
    if (id === "task" || id === "add") {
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
    if (id === "calendar") {
      void sendActivity({
        type: "VIDEO_MEETING",
        channel: "INTERNAL",
        subject: "Встреча запланирована",
        description: "Встреча добавлена в календарь",
      });
      return;
    }
    if (id === "chat") {
      setActiveAction("comment");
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
  const initials = displayName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const actions: { id: ComposerMode; icon: typeof Phone; label: string }[] = [
    { id: "call", icon: Phone, label: "Звонок" },
    { id: "chat", icon: MessageCircle, label: "Чат" },
    { id: "email", icon: Mail, label: "Email" },
    { id: "calendar", icon: Calendar, label: "Календарь" },
    { id: "add", icon: Plus, label: "Добавить" },
  ];

  const chatMessages = (company.activities || [])
    .filter((a) => a.type === "INTERNAL_COMMENT" || a.channel === "INTERNAL" || a.type === "EMAIL_RECEIVED")
    .slice(0, 8)
    .reverse();

  const timeline = (company.activities || []).slice(0, 8);

  return (
    <div className="grid h-full min-h-0 gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="flex min-h-0 min-w-0 flex-col gap-3">
        {/* Header card — matches reference profile block */}
        <section className="tk-card relative overflow-hidden px-5 py-5 md:px-6 md:py-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
            <div className="flex h-[112px] w-[112px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-lime via-soft to-mid text-[28px] font-extrabold text-ink/50 shadow-card">
              {initials}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h1 className="text-[32px] font-extrabold leading-none tracking-tight text-ink md:text-[36px]">
                    {displayName}
                  </h1>
                  <div className="mt-4 grid max-w-2xl gap-x-10 gap-y-1.5 text-[13px] text-ink/65 sm:grid-cols-2">
                    <Meta
                      label="Должность"
                      value={
                        contact?.title
                          ? `${contact.title} — ${company.name}${company.employeeCount ? ` (${company.employeeCount})` : ""}`
                          : company.name
                      }
                    />
                    <Meta label="Телефон" value={contact?.phone || company.phone || "—"} />
                    <Meta
                      label="Адрес"
                      value={[company.address, company.city, company.country?.name].filter(Boolean).join(", ") || "—"}
                    />
                    <Meta label="Email" value={contact?.email || company.email || "—"} />
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-wide text-ink/35">Менеджер</span>
                    <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-soft text-[11px] font-bold">
                      {(company.manager?.name || "TK")
                        .split(" ")
                        .map((p) => p[0])
                        .join("")
                        .slice(0, 2)}
                    </div>
                    <span className="text-sm font-semibold">{company.manager?.name || "Без менеджера"}</span>
                    <button type="button" className="rounded-full p-2 hover:bg-soft" aria-label="Ещё">
                      <MoreHorizontal className="h-4 w-4 text-ink/35" />
                    </button>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    <PriorityBadge priority={company.priority} />
                    <span className="tk-badge bg-lime text-ink">{companyStatusLabels[company.status]}</span>
                  </div>
                </div>
              </div>

              {/* Circular lime quick actions — reference style */}
              <div className="mt-5 flex flex-wrap gap-2.5">
                {actions.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    title={a.label}
                    onClick={() => handleQuickAction(a.id)}
                    className="flex h-12 w-12 items-center justify-center rounded-full bg-lime text-ink shadow-card transition hover:bg-lime-soft active:scale-95"
                  >
                    <a.icon className="h-[18px] w-[18px]" strokeWidth={2} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-1 px-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "px-3.5 py-2.5 text-[14px] font-semibold transition",
                tab === t.id ? "text-ink" : "text-ink/35 hover:text-ink/65",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Timeline + composer */}
        <section className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="flex justify-center">
            <div className="inline-flex items-center gap-0.5 rounded-full bg-white p-1 shadow-card">
              <button type="button" className="rounded-full p-2.5 hover:bg-soft" title="Фильтр">
                <Filter className="h-4 w-4 text-ink/40" />
              </button>
              <button type="button" className="rounded-full p-2.5 hover:bg-soft" title="Календарь">
                <Calendar className="h-4 w-4 text-ink/40" />
              </button>
              <button type="button" className="rounded-full p-2.5 hover:bg-soft" title="Поиск">
                <Search className="h-4 w-4 text-ink/40" />
              </button>
            </div>
          </div>

          {(tab === "summary" || tab === "history") && (
            <div className="relative space-y-0 px-2">
              {timeline.length === 0 ? (
                <Empty title="Нет активности" description="Добавьте звонок, письмо или комментарий." />
              ) : (
                timeline.map((a, idx) => (
                  <div key={a.id} className="relative flex gap-4 pb-4">
                    {idx < timeline.length - 1 ? (
                      <span className="absolute left-[71px] top-10 bottom-0 w-px bg-black/10" />
                    ) : null}
                    <div className="w-14 shrink-0 pt-3 text-right text-[11px] font-medium text-ink/40">
                      {formatDate(a.occurredAt, "d MMM")}
                    </div>
                    <div className="relative z-[1] flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white shadow-card">
                      {a.channel === "PHONE" || a.type === "PHONE_CALL" ? (
                        <Phone className="h-3.5 w-3.5" />
                      ) : a.channel === "LINKEDIN" || a.type.startsWith("LINKEDIN") ? (
                        <Link2 className="h-3.5 w-3.5" />
                      ) : (
                        <Mail className="h-3.5 w-3.5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 rounded-[22px] bg-white px-4 py-3 shadow-card">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">
                            {a.subject || activityTypeLabels[a.type] || "Событие"}
                          </p>
                          {a.description ? (
                            <p className="mt-0.5 truncate text-[12px] text-ink/45">{a.description}</p>
                          ) : null}
                          {a.user?.name ? (
                            <p className="mt-1 text-[11px] text-ink/35">{a.user.name}</p>
                          ) : null}
                        </div>
                        {a.statusAfter ? <StatusBadge status={a.statusAfter} /> : null}
                      </div>
                    </div>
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

          {tab === "files" &&
            ((company.attachments || []).length === 0 ? (
              <Empty title="Файлов пока нет" description="Вложения появятся после загрузки через API." />
            ) : (
              <div className="space-y-2">
                {(company.attachments || []).map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between rounded-[22px] bg-white px-4 py-3 shadow-card"
                  >
                    <span className="text-sm font-medium">{f.name || f.filename || "Файл"}</span>
                    <Download className="h-4 w-4 text-ink/40" />
                  </div>
                ))}
              </div>
            ))}

          {/* Chat composer — reference bottom panel */}
          <div className="mt-auto tk-card p-3.5">
            <div className="mb-3 flex flex-wrap gap-1.5">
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
                    "flex h-8 w-8 items-center justify-center rounded-full transition",
                    activeAction === id ? "bg-lime text-ink" : "bg-soft text-ink/45 hover:bg-white",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>

            <div className="mb-3 max-h-44 space-y-2 overflow-y-auto px-1">
              {chatMessages.map((a, i) => {
                const ours = a.type !== "EMAIL_RECEIVED" && a.channel !== "LINKEDIN";
                return (
                  <div
                    key={a.id}
                    className={cn(
                      "max-w-[82%] rounded-[18px] px-3.5 py-2.5 text-[13px] font-medium leading-snug",
                      ours ? "ml-auto bg-ink text-lime" : "bg-soft text-ink",
                    )}
                  >
                    {a.description || a.subject}
                    {i === 0 ? null : null}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 rounded-full bg-soft px-1.5 py-1">
              <button type="button" className="rounded-full p-2 text-ink/35 hover:bg-white" aria-label="Вложение">
                <Paperclip className="h-4 w-4" />
              </button>
              <button type="button" className="rounded-full p-2 text-ink/35 hover:bg-white" aria-label="Изображение">
                <ImageIcon className="h-4 w-4" />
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
                className="h-10 w-10 shrink-0"
                onClick={() => void sendActivity()}
                disabled={sending || !message.trim()}
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </section>
      </div>

      {/* Right column — deal (purple) + task (lime) */}
      <aside className="flex flex-col gap-3">
        <div className="rounded-[28px] bg-mid p-5 text-ink shadow-soft">
          <h3 className="text-[20px] font-bold leading-tight tracking-tight">
            {deal?.title || `Интерес: ${company.industry || company.name}`}
          </h3>
          <div className="mt-4 space-y-2.5 text-[13px] font-medium">
            {(["NEGOTIATION", "WON"] as const).map((stage) => (
              <label key={stage} className="flex cursor-pointer items-center gap-2.5">
                <span
                  className={cn(
                    "flex h-4 w-4 items-center justify-center rounded-full border-2",
                    deal?.stage === stage ? "border-ink bg-ink" : "border-ink/30",
                  )}
                >
                  {deal?.stage === stage ? <span className="h-1.5 w-1.5 rounded-full bg-lime" /> : null}
                </span>
                <input
                  type="radio"
                  name="deal-stage"
                  className="sr-only"
                  checked={deal?.stage === stage}
                  disabled={!deal}
                  onChange={() => void updateDealStage(stage)}
                />
                {stage === "NEGOTIATION" ? "Negotiation" : "Close"}
                <span className="text-ink/40">· {dealStageLabels[stage]}</span>
              </label>
            ))}
          </div>
          <p className="mt-5 text-[11px] font-semibold uppercase tracking-wide text-ink/45">Potential profit</p>
          <p className="mt-1 text-[34px] font-extrabold tracking-tight">
            {deal ? formatMoney(Number(deal.amount), deal.currency || "EUR") : "—"}
          </p>
          <ul className="mt-4 space-y-2.5 text-[13px] font-medium">
            <CheckItem ok={!!company.email || !!contact?.email}>Client&apos;s portrait</CheckItem>
            <CheckItem ok={!!contact}>Контакт назначен</CheckItem>
            <CheckItem ok={company.priority === "HIGH" || company.priority === "CRITICAL"}>High priority</CheckItem>
            <CheckItem ok={false}>Low budget</CheckItem>
          </ul>
        </div>

        <div className="rounded-[28px] bg-lime p-5 text-ink shadow-soft">
          <h3 className="text-[20px] font-bold leading-tight tracking-tight">
            Task: {task?.title || "Send our proposal"}
          </h3>
          <div className="mt-3 flex items-center justify-between rounded-2xl bg-white px-3.5 py-3 shadow-card">
            <span className="text-sm font-semibold">{task?.title || "Proposal"}</span>
            <Download className="h-4 w-4 text-ink/40" />
          </div>
          {task?.dueAt ? (
            <p className="mt-2 text-[11px] font-medium text-ink/55">Срок: {formatDateTime(task.dueAt)}</p>
          ) : null}

          <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-ink/50">Клиент выбирает между</p>
          <div className="mt-2 inline-flex rounded-full bg-black/10 p-1">
            <button
              type="button"
              onClick={() => setCompareSide("us")}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-[12px] font-bold transition",
                compareSide === "us" ? "bg-white text-ink shadow-card" : "text-ink/55",
              )}
            >
              Us
            </button>
            <button
              type="button"
              onClick={() => setCompareSide("them")}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-[12px] font-bold transition",
                compareSide === "them" ? "bg-white text-ink shadow-card" : "text-ink/55",
              )}
            >
              Alberto&apos;s
            </button>
          </div>

          <ul className="mt-4 space-y-2.5 text-[13px] font-medium">
            {compareSide === "us" ? (
              <>
                <CheckItem ok>Задача создана</CheckItem>
                <CheckItem ok={!!deal}>Сделка создана</CheckItem>
                <CheckItem ok={task?.status === "DONE"}>Выполнено</CheckItem>
              </>
            ) : (
              <>
                <CheckItem ok={false}>Дороже</CheckItem>
                <CheckItem ok={false}>Дольше срок</CheckItem>
                <CheckItem ok>Есть локальный склад</CheckItem>
              </>
            )}
          </ul>

          <div className="mt-5 flex gap-2.5">
            <Button
              variant="dark"
              size="icon"
              className="h-11 w-11"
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
            <Button
              variant="white"
              size="icon"
              className="h-11 w-11"
              title="Отметить выполненной"
              onClick={() => void completeTask()}
              disabled={!task}
            >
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
    <p className="leading-snug">
      <span className="font-medium text-ink/35">{label}: </span>
      <span className="font-medium text-ink/70">{value}</span>
    </p>
  );
}

function CheckItem({ ok, children }: { ok?: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2.5">
      <span
        className={cn(
          "flex h-5 w-5 items-center justify-center rounded-full",
          ok ? "bg-ink text-lime" : "bg-black/10 text-ink/45",
        )}
      >
        {ok ? <Check className="h-3 w-3" strokeWidth={3} /> : <X className="h-3 w-3" strokeWidth={3} />}
      </span>
      {children}
    </li>
  );
}

function StatMini({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-soft p-4">
      <p className="text-xs font-medium text-ink/45">{label}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight">{value}</p>
    </div>
  );
}
