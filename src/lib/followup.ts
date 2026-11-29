import { addDays, isWeekend, startOfDay, endOfDay } from "date-fns";
import { prisma } from "./prisma";
import type { ActivityChannel, Priority } from "@prisma/client";

export type FollowUpSettings = {
  autoCreate: boolean;
  firstIntervalDays: number;
  secondIntervalDays: number;
  maxFollowUps: number;
  emailIntervalDays: number;
  linkedinIntervalDays: number;
  skipWeekends: boolean;
  autoCancelOnReply: boolean;
  requireConfirmation: boolean;
};

export const defaultFollowUpSettings: FollowUpSettings = {
  autoCreate: true,
  firstIntervalDays: 4,
  secondIntervalDays: 6,
  maxFollowUps: 3,
  emailIntervalDays: 4,
  linkedinIntervalDays: 5,
  skipWeekends: true,
  autoCancelOnReply: true,
  requireConfirmation: false,
};

export async function getFollowUpSettings(): Promise<FollowUpSettings> {
  const row = await prisma.setting.findUnique({ where: { key: "followup" } });
  if (!row) return defaultFollowUpSettings;
  return { ...defaultFollowUpSettings, ...(row.value as object) };
}

export function shiftBusinessDays(from: Date, days: number, skipWeekends: boolean) {
  let result = from;
  let added = 0;
  while (added < days) {
    result = addDays(result, 1);
    if (skipWeekends && isWeekend(result)) continue;
    added += 1;
  }
  return result;
}

export async function maybeCreateFollowUp(params: {
  companyId: string;
  channel: ActivityChannel;
  userId?: string;
  contactId?: string | null;
}) {
  const settings = await getFollowUpSettings();
  if (!settings.autoCreate) return null;

  const company = await prisma.company.findUnique({ where: { id: params.companyId } });
  if (!company) return null;
  if (company.communicationPaused || company.status === "LOST" || company.status === "IRRELEVANT" || company.status === "WON") {
    return null;
  }

  const active = await prisma.task.findFirst({
    where: {
      companyId: params.companyId,
      isFollowUp: true,
      status: { in: ["NEW", "IN_PROGRESS", "OVERDUE"] },
    },
  });
  if (active) return null;

  const followUpCount = await prisma.task.count({
    where: { companyId: params.companyId, isFollowUp: true },
  });
  if (followUpCount >= settings.maxFollowUps) return null;

  const interval =
    params.channel === "LINKEDIN"
      ? settings.linkedinIntervalDays
      : followUpCount === 0
        ? settings.firstIntervalDays
        : settings.secondIntervalDays;

  const dueAt = shiftBusinessDays(new Date(), interval, settings.skipWeekends);

  return prisma.task.create({
    data: {
      title: `Follow-up: ${company.name}`,
      description: `Автоматический Follow-up после обращения через ${params.channel}`,
      companyId: company.id,
      contactId: params.contactId || undefined,
      countryId: company.countryId,
      assigneeId: params.userId || company.managerId || undefined,
      type: "FOLLOW_UP",
      status: "NEW",
      priority: company.priority,
      dueAt,
      isFollowUp: true,
      followUpIndex: followUpCount + 1,
      autoCreated: true,
    },
  });
}

export async function handleReplyFollowUps(companyId: string, autoCancel?: boolean) {
  const settings = await getFollowUpSettings();
  const shouldCancel = autoCancel ?? settings.autoCancelOnReply;
  const related = await prisma.task.findMany({
    where: {
      companyId,
      isFollowUp: true,
      status: { in: ["NEW", "IN_PROGRESS", "OVERDUE"] },
      type: { in: ["FOLLOW_UP", "CHECK_REPLY", "EMAIL", "LINKEDIN"] },
    },
  });

  if (shouldCancel && related.length) {
    await prisma.task.updateMany({
      where: { id: { in: related.map((t) => t.id) } },
      data: { status: "CANCELLED", completedAt: new Date() },
    });
  }

  return related;
}

export async function markOverdueTasks() {
  const now = new Date();
  await prisma.task.updateMany({
    where: {
      status: { in: ["NEW", "IN_PROGRESS"] },
      dueAt: { lt: now },
    },
    data: { status: "OVERDUE" },
  });
}

export async function getFollowUpQueue() {
  await markOverdueTasks();
  const todayStart = startOfDay(new Date());
  const todayEnd = endOfDay(new Date());

  const [today, upcoming, overdue, awaiting, replied, cancelled, completed] = await Promise.all([
    prisma.task.findMany({
      where: {
        isFollowUp: true,
        status: { in: ["NEW", "IN_PROGRESS"] },
        dueAt: { gte: todayStart, lte: todayEnd },
      },
      include: { company: { include: { country: true, contacts: { where: { isPrimary: true }, take: 1 } } } },
      orderBy: [{ priority: "asc" }, { dueAt: "asc" }],
    }),
    prisma.task.findMany({
      where: {
        isFollowUp: true,
        status: { in: ["NEW", "IN_PROGRESS"] },
        dueAt: { gt: todayEnd },
      },
      include: { company: { include: { country: true } } },
      orderBy: { dueAt: "asc" },
      take: 50,
    }),
    prisma.task.findMany({
      where: { isFollowUp: true, status: "OVERDUE" },
      include: { company: { include: { country: true } } },
      orderBy: { dueAt: "asc" },
    }),
    prisma.company.findMany({
      where: { status: "AWAITING_REPLY" },
      include: { country: true, tasks: { where: { isFollowUp: true, status: { in: ["NEW", "IN_PROGRESS", "OVERDUE"] } }, take: 1 } },
      take: 50,
    }),
    prisma.company.findMany({
      where: { status: "REPLY_RECEIVED" },
      include: { country: true },
      orderBy: { updatedAt: "desc" },
      take: 20,
    }),
    prisma.task.findMany({
      where: { isFollowUp: true, status: "CANCELLED" },
      include: { company: true },
      orderBy: { updatedAt: "desc" },
      take: 20,
    }),
    prisma.task.findMany({
      where: { isFollowUp: true, status: "DONE" },
      include: { company: true },
      orderBy: { completedAt: "desc" },
      take: 20,
    }),
  ]);

  return { today, upcoming, overdue, awaiting, replied, cancelled, completed };
}

export function recommendFollowUpPriority(input: {
  overdue: boolean;
  companyPriority: Priority;
  dealValue?: number;
  daysSinceContact: number;
  hasPositiveReply: boolean;
}): Priority {
  if (input.overdue || input.hasPositiveReply || (input.dealValue && input.dealValue > 20000)) return "CRITICAL";
  if (input.companyPriority === "HIGH" || input.daysSinceContact > 7) return "HIGH";
  if (input.companyPriority === "LOW" && input.daysSinceContact < 3) return "LOW";
  return "MID";
}
