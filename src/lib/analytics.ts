import { prisma } from "./prisma";
import { sumInBase } from "./finance";

export type PeriodFilter = { from?: Date; to?: Date };

function dateWhere(field: string, period?: PeriodFilter) {
  if (!period?.from && !period?.to) return {};
  return {
    [field]: {
      ...(period.from ? { gte: period.from } : {}),
      ...(period.to ? { lte: period.to } : {}),
    },
  };
}

export async function getDashboardStats(period?: PeriodFilter) {
  const companyWhere = dateWhere("createdAt", period);
  const activityWhere = dateWhere("occurredAt", period);

  const [
    companies,
    newLeads,
    emailsSent,
    linkedinSent,
    replies,
    followUps,
    negotiations,
    wonDeals,
  ] = await Promise.all([
    prisma.company.count({ where: companyWhere }),
    prisma.company.count({ where: { ...companyWhere, status: "NEW_LEAD" } }),
    prisma.activity.count({ where: { ...activityWhere, type: "EMAIL_SENT" } }),
    prisma.activity.count({ where: { ...activityWhere, type: "LINKEDIN_SENT" } }),
    prisma.activity.count({
      where: { ...activityWhere, type: { in: ["EMAIL_RECEIVED", "LINKEDIN_RECEIVED"] } },
    }),
    prisma.task.count({
      where: { isFollowUp: true, status: { in: ["NEW", "IN_PROGRESS", "OVERDUE"] } },
    }),
    prisma.company.count({ where: { status: "NEGOTIATION" } }),
    prisma.deal.count({ where: { stage: "WON", ...dateWhere("closedAt", period) } }),
  ]);

  return {
    companies,
    newLeads,
    emailsSent,
    linkedinSent,
    replies,
    followUps,
    negotiations,
    wonDeals,
  };
}

export async function getCountryEfficiency(period?: PeriodFilter) {
  const countries = await prisma.country.findMany({
    include: {
      companies: {
        include: {
          activities: period
            ? { where: dateWhere("occurredAt", period) }
            : true,
          deals: true,
          tasks: { where: { isFollowUp: true } },
        },
      },
    },
    orderBy: { name: "asc" },
  });

  return Promise.all(
    countries.map(async (country) => {
      const companies = country.companies;
      const contacted = companies.filter((c) =>
        c.activities.some((a) => a.type === "EMAIL_SENT" || a.type === "LINKEDIN_SENT"),
      );
      const emailSentCompanies = new Set(
        companies
          .filter((c) => c.activities.some((a) => a.type === "EMAIL_SENT"))
          .map((c) => c.id),
      );
      const linkedinSentCompanies = new Set(
        companies
          .filter((c) => c.activities.some((a) => a.type === "LINKEDIN_SENT"))
          .map((c) => c.id),
      );
      const emailReplyCompanies = new Set(
        companies
          .filter((c) => c.activities.some((a) => a.type === "EMAIL_RECEIVED"))
          .map((c) => c.id),
      );
      const linkedinReplyCompanies = new Set(
        companies
          .filter((c) => c.activities.some((a) => a.type === "LINKEDIN_RECEIVED"))
          .map((c) => c.id),
      );
      const replyCompanies = new Set([...emailReplyCompanies, ...linkedinReplyCompanies]);
      const positive = companies.filter((c) =>
        ["NEGOTIATION", "PROPOSAL_SENT", "AWAITING_DECISION", "WON", "REPLY_RECEIVED"].includes(c.status),
      ).length;
      const negative = companies.filter((c) => ["LOST", "IRRELEVANT"].includes(c.status)).length;
      const awaiting = companies.filter((c) => c.status === "AWAITING_REPLY").length;
      const followUps = companies.reduce((n, c) => n + c.tasks.length, 0);
      const negotiations = companies.filter((c) => c.status === "NEGOTIATION").length;
      const proposals = companies.filter((c) => c.status === "PROPOSAL_SENT").length;
      const won = companies.filter((c) => c.status === "WON" || c.deals.some((d) => d.stage === "WON"));
      const lostDeals = companies.flatMap((c) => c.deals.filter((d) => d.stage === "LOST"));
      const openDeals = companies.flatMap((c) => c.deals.filter((d) => !["WON", "LOST"].includes(d.stage)));
      const wonDeals = companies.flatMap((c) => c.deals.filter((d) => d.stage === "WON"));

      const potential = await sumInBase(
        openDeals.map((d) => ({ amount: d.amount, currency: d.currency })),
      );
      const closed = await sumInBase(
        wonDeals.map((d) => ({ amount: d.amount, currency: d.currency, date: d.closedAt || undefined })),
      );

      const emailed = emailSentCompanies.size;
      const linkedinSent = linkedinSentCompanies.size;
      const replyRate = contacted.length ? (replyCompanies.size / contacted.length) * 100 : null;
      const emailReplyRate = emailed ? (emailReplyCompanies.size / emailed) * 100 : null;
      const linkedinReplyRate = linkedinSent ? (linkedinReplyCompanies.size / linkedinSent) * 100 : null;

      return {
        id: country.id,
        name: country.name,
        code: country.code,
        flagEmoji: country.flagEmoji,
        foundCompanies: companies.length,
        addedCompanies: companies.length,
        contacted: contacted.length,
        emailsSent: companies.reduce(
          (n, c) => n + c.activities.filter((a) => a.type === "EMAIL_SENT").length,
          0,
        ),
        linkedinSent: companies.reduce(
          (n, c) => n + c.activities.filter((a) => a.type === "LINKEDIN_SENT").length,
          0,
        ),
        replies: replyCompanies.size,
        positiveReplies: positive,
        negativeReplies: negative,
        awaiting,
        followUps,
        negotiations,
        proposals,
        wonDeals: won.length,
        lostDeals: lostDeals.length,
        potentialAmount: potential.total,
        closedAmount: closed.total,
        replyRate,
        email: {
          sent: emailed,
          replies: emailReplyCompanies.size,
          replyRate: emailReplyRate,
        },
        linkedin: {
          sent: linkedinSent,
          replies: linkedinReplyCompanies.size,
          replyRate: linkedinReplyRate,
        },
        formula: {
          replyRate: "компании_с_ответом / компании_с_хотя_бы_одним_обращением",
          sampleSize: contacted.length,
        },
      };
    }),
  );
}

export async function getActivitySeries(period?: PeriodFilter) {
  const activities = await prisma.activity.findMany({
    where: dateWhere("occurredAt", period),
    select: { occurredAt: true, type: true },
    orderBy: { occurredAt: "asc" },
  });

  const map = new Map<string, { date: string; email: number; linkedin: number; replies: number; companies: number }>();
  for (const a of activities) {
    const key = a.occurredAt.toISOString().slice(0, 10);
    const row = map.get(key) || { date: key, email: 0, linkedin: 0, replies: 0, companies: 0 };
    if (a.type === "EMAIL_SENT") row.email += 1;
    if (a.type === "LINKEDIN_SENT") row.linkedin += 1;
    if (a.type === "EMAIL_RECEIVED" || a.type === "LINKEDIN_RECEIVED") row.replies += 1;
    map.set(key, row);
  }

  const companies = await prisma.company.findMany({
    where: dateWhere("createdAt", period),
    select: { createdAt: true },
  });
  for (const c of companies) {
    const key = c.createdAt.toISOString().slice(0, 10);
    const row = map.get(key) || { date: key, email: 0, linkedin: 0, replies: 0, companies: 0 };
    row.companies += 1;
    map.set(key, row);
  }

  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}
