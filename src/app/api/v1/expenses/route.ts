import type { ExpenseType } from "@prisma/client";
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
import { expenseSchema } from "@/lib/validators";
import { emitWebhook } from "@/lib/webhooks";
import { getRequestId, parsePagination, parsePeriod } from "@/lib/route-utils";

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const sp = getSearchParams(req);
    const { page, limit, skip, take } = parsePagination(sp);
    const categoryId = sp.get("categoryId") || undefined;
    const companyId = sp.get("companyId") || undefined;
    const type = sp.get("type") as ExpenseType | null;
    const currency = sp.get("currency") || undefined;
    const period = parsePeriod(sp);
    const q = sp.get("q")?.trim();

    const where = {
      ...(categoryId ? { categoryId } : {}),
      ...(companyId ? { companyId } : {}),
      ...(type ? { type } : {}),
      ...(currency ? { currency } : {}),
      ...(period.from || period.to
        ? {
            paidAt: {
              ...(period.from ? { gte: period.from } : {}),
              ...(period.to ? { lte: period.to } : {}),
            },
          }
        : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" as const } },
              { vendor: { contains: q, mode: "insensitive" as const } },
              { comment: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.expense.findMany({
        where,
        include: {
          category: true,
          company: true,
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { paidAt: "desc" },
        skip,
        take,
      }),
      prisma.expense.count({ where }),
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

    const body = await parseBody(req, expenseSchema);
    const requestId = getRequestId(req);

    const expense = await prisma.expense.create({
      data: {
        title: body.title,
        categoryId: body.categoryId,
        amount: body.amount,
        currency: body.currency || "EUR",
        paidAt: new Date(body.paidAt),
        periodStart: body.periodStart ? new Date(body.periodStart) : null,
        periodEnd: body.periodEnd ? new Date(body.periodEnd) : null,
        type: body.type || "ONE_TIME",
        vendor: body.vendor || null,
        paymentMethod: body.paymentMethod || null,
        comment: body.comment || null,
        companyId: body.companyId || null,
        userId: ctx.user?.id,
      },
      include: { category: true, company: true },
    });

    await emitWebhook("expense.created", { expense });
    await logAiAction({
      ctx,
      action: "create_expense",
      tool: "POST /api/v1/expenses",
      requestId,
      payload: body,
      result: { id: expense.id },
    });
    await saveIdempotency(req, expense);

    return jsonOk(expense, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
