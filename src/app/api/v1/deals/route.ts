import type { DealStage } from "@prisma/client";
import {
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
import { dealSchema } from "@/lib/validators";
import { emitWebhook } from "@/lib/webhooks";
import { getRequestId, parsePagination } from "@/lib/route-utils";

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const sp = getSearchParams(req);
    const { page, limit, skip, take } = parsePagination(sp);
    const companyId = sp.get("companyId") || undefined;
    const countryId = sp.get("countryId") || undefined;
    const stage = sp.get("stage") as DealStage | null;
    const q = sp.get("q")?.trim();

    const where = {
      ...(companyId ? { companyId } : {}),
      ...(countryId ? { countryId } : {}),
      ...(stage ? { stage } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" as const } },
              { comment: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.deal.findMany({
        where,
        include: {
          company: { include: { country: true } },
          country: true,
          manager: { select: { id: true, name: true, email: true } },
        },
        orderBy: { updatedAt: "desc" },
        skip,
        take,
      }),
      prisma.deal.count({ where }),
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

    const body = await parseBody(req, dealSchema);
    const requestId = getRequestId(req);

    let countryId = body.countryId || null;
    if (!countryId) {
      const company = await prisma.company.findUnique({
        where: { id: body.companyId },
        select: { countryId: true },
      });
      countryId = company?.countryId || null;
    }

    const deal = await prisma.deal.create({
      data: {
        title: body.title,
        companyId: body.companyId,
        countryId,
        amount: body.amount,
        currency: body.currency || "EUR",
        probability: body.probability ?? 50,
        stage: body.stage || "NEW_INTEREST",
        expectedClose: body.expectedClose ? new Date(body.expectedClose) : null,
        comment: body.comment || null,
        managerId: ctx.user?.id,
      },
      include: {
        company: { include: { country: true } },
        country: true,
        manager: { select: { id: true, name: true, email: true } },
      },
    });

    await emitWebhook("deal.created", { deal });
    await logAiAction({
      ctx,
      action: "create_deal",
      tool: "POST /api/v1/deals",
      requestId,
      payload: body,
      result: { id: deal.id },
    });
    await saveIdempotency(req, deal);

    return jsonOk(deal, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
