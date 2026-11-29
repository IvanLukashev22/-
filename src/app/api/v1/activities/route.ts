import type { ActivityType, ActivityChannel } from "@prisma/client";
import {
  ApiError,
  assertWriteAccess,
  authenticateRequest,
  checkIdempotency,
  getSearchParams,
  jsonError,
  jsonOk,
  logAiAction,
  parseBody,
  saveIdempotency,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { activitySchema } from "@/lib/validators";
import { emitWebhook } from "@/lib/webhooks";
import { handleReplyFollowUps, maybeCreateFollowUp } from "@/lib/followup";
import {
  getRequestId,
  nextStatusAfterOutreach,
  parsePagination,
  PRE_REPLY_STATUSES,
} from "@/lib/route-utils";

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const sp = getSearchParams(req);
    const { page, limit, skip, take } = parsePagination(sp);
    const companyId = sp.get("companyId") || undefined;
    const contactId = sp.get("contactId") || undefined;
    const type = sp.get("type") as ActivityType | null;
    const channel = sp.get("channel") as ActivityChannel | null;
    const q = sp.get("q")?.trim();

    const where = {
      ...(companyId ? { companyId } : {}),
      ...(contactId ? { contactId } : {}),
      ...(type ? { type } : {}),
      ...(channel ? { channel } : {}),
      ...(q
        ? {
            OR: [
              { subject: { contains: q, mode: "insensitive" as const } },
              { description: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.activity.findMany({
        where,
        include: {
          company: { include: { country: true } },
          contact: true,
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { occurredAt: "desc" },
        skip,
        take,
      }),
      prisma.activity.count({ where }),
    ]);

    return jsonOk({ items, total, page, limit });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);

    const cached = await checkIdempotency(req);
    if (cached) return jsonOk(cached);

    const body = await parseBody(req, activitySchema);
    const requestId = getRequestId(req);

    const company = await prisma.company.findUnique({ where: { id: body.companyId } });
    if (!company) throw new ApiError(404, "Компания не найдена");

    const occurredAt = body.occurredAt ? new Date(body.occurredAt) : new Date();

    const activity = await prisma.activity.create({
      data: {
        companyId: body.companyId,
        contactId: body.contactId || null,
        userId: ctx.user?.id,
        type: body.type,
        channel: body.channel,
        subject: body.subject || null,
        description: body.description || null,
        result: body.result || null,
        statusAfter: body.statusAfter || null,
        occurredAt,
      },
      include: {
        company: { include: { country: true } },
        contact: true,
        user: { select: { id: true, name: true, email: true } },
      },
    });

    let updatedCompany = company;
    let followUp = null;
    let cancelledFollowUps: unknown[] = [];

    if (body.type === "EMAIL_SENT" || body.type === "LINKEDIN_SENT") {
      const nextStatus = nextStatusAfterOutreach(company.status, body.type);
      updatedCompany = await prisma.company.update({
        where: { id: company.id },
        data: {
          outreachCount: { increment: 1 },
          lastContactAt: occurredAt,
          ...(nextStatus ? { status: nextStatus } : {}),
          ...(body.statusAfter ? { status: body.statusAfter as typeof company.status } : {}),
        },
      });

      if (body.createFollowUp !== false) {
        followUp = await maybeCreateFollowUp({
          companyId: company.id,
          channel: body.channel,
          userId: ctx.user?.id,
          contactId: body.contactId,
        });
      }

      await emitWebhook("company.updated", { company: updatedCompany });
      await emitWebhook("activity.created", { activity, followUp });
    } else if (body.type === "EMAIL_RECEIVED" || body.type === "LINKEDIN_RECEIVED") {
      const shouldSetReply = PRE_REPLY_STATUSES.includes(company.status);
      updatedCompany = await prisma.company.update({
        where: { id: company.id },
        data: {
          lastContactAt: occurredAt,
          ...(shouldSetReply ? { status: "REPLY_RECEIVED" } : {}),
          ...(body.statusAfter ? { status: body.statusAfter as typeof company.status } : {}),
        },
      });

      cancelledFollowUps = await handleReplyFollowUps(company.id);
      await emitWebhook("company.updated", { company: updatedCompany });
      await emitWebhook("activity.received", { activity });
      await emitWebhook("activity.created", { activity });
    } else {
      if (body.statusAfter) {
        updatedCompany = await prisma.company.update({
          where: { id: company.id },
          data: { status: body.statusAfter as typeof company.status },
        });
        await emitWebhook("company.updated", { company: updatedCompany });
      }
      await emitWebhook("activity.created", { activity });
    }

    const result = {
      activity,
      company: updatedCompany,
      followUp,
      cancelledFollowUps,
    };

    await logAiAction({
      ctx,
      action: "create_activity",
      tool: "POST /api/v1/activities",
      requestId,
      payload: body,
      result: { id: activity.id, companyId: company.id },
    });
    await saveIdempotency(req, result);

    return jsonOk(result, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
