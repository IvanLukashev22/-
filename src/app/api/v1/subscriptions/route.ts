import type { SubscriptionStatus } from "@prisma/client";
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
import { subscriptionSchema } from "@/lib/validators";
import { emitWebhook } from "@/lib/webhooks";
import { getRequestId, parsePagination } from "@/lib/route-utils";

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const sp = getSearchParams(req);
    const { page, limit, skip, take } = parsePagination(sp);
    const status = sp.get("status") as SubscriptionStatus | null;
    const categoryId = sp.get("categoryId") || undefined;
    const q = sp.get("q")?.trim();

    const where = {
      ...(status ? { status } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(q ? { name: { contains: q, mode: "insensitive" as const } } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.subscription.findMany({
        where,
        include: { category: true },
        orderBy: { nextPaymentAt: "asc" },
        skip,
        take,
      }),
      prisma.subscription.count({ where }),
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

    const body = await parseBody(req, subscriptionSchema);
    const requestId = getRequestId(req);

    const subscription = await prisma.subscription.create({
      data: {
        name: body.name,
        amount: body.amount,
        currency: body.currency || "EUR",
        period: body.period || "MONTHLY",
        nextPaymentAt: new Date(body.nextPaymentAt),
        status: body.status || "ACTIVE",
        categoryId: body.categoryId || null,
        comment: body.comment || null,
      },
      include: { category: true },
    });

    await emitWebhook("subscription.created", { subscription });
    await logAiAction({
      ctx,
      action: "create_subscription",
      tool: "POST /api/v1/subscriptions",
      requestId,
      payload: body,
      result: { id: subscription.id },
    });
    await saveIdempotency(req, subscription);

    return jsonOk(subscription, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
