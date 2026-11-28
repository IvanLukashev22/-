import type { SalaryStatus } from "@prisma/client";
import { z } from "zod";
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
import { salarySchema } from "@/lib/validators";
import { getRequestId, parsePagination } from "@/lib/route-utils";

const salaryUpdateSchema = salarySchema.partial().extend({
  id: z.string().min(1),
});

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const sp = getSearchParams(req);
    const { page, limit, skip, take } = parsePagination(sp);
    const employeeId = sp.get("employeeId") || undefined;
    const status = sp.get("status") as SalaryStatus | null;
    const period = sp.get("period") || undefined;

    const where = {
      ...(employeeId ? { employeeId } : {}),
      ...(status ? { status } : {}),
      ...(period ? { period } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.salaryPayment.findMany({
        where,
        include: { employee: true },
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.salaryPayment.count({ where }),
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

    const body = await parseBody(req, salarySchema);
    const requestId = getRequestId(req);

    const employee = await prisma.employee.findUnique({ where: { id: body.employeeId } });
    if (!employee) throw new ApiError(404, "Сотрудник не найден");

    const payment = await prisma.salaryPayment.create({
      data: {
        employeeId: body.employeeId,
        amount: body.amount,
        currency: body.currency || "EUR",
        bonus: body.bonus ?? 0,
        paidAt: body.paidAt ? new Date(body.paidAt) : null,
        period: body.period,
        status: body.status || (body.paidAt ? "PAID" : "PENDING"),
        comment: body.comment || null,
      },
      include: { employee: true },
    });

    await logAiAction({
      ctx,
      action: "create_salary_payment",
      tool: "POST /api/v1/salaries",
      requestId,
      payload: body,
      result: { id: payment.id },
    });
    await saveIdempotency(req, payment);

    return jsonOk(payment, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);

    const body = await parseBody(req, salaryUpdateSchema);
    const requestId = getRequestId(req);

    const existing = await prisma.salaryPayment.findUnique({ where: { id: body.id } });
    if (!existing) throw new ApiError(404, "Выплата не найдена");

    const { id, ...data } = body;
    const payment = await prisma.salaryPayment.update({
      where: { id },
      data: {
        ...(data.employeeId !== undefined ? { employeeId: data.employeeId } : {}),
        ...(data.amount !== undefined ? { amount: data.amount } : {}),
        ...(data.currency !== undefined ? { currency: data.currency } : {}),
        ...(data.bonus !== undefined ? { bonus: data.bonus } : {}),
        ...(data.paidAt !== undefined
          ? { paidAt: data.paidAt ? new Date(data.paidAt) : null }
          : {}),
        ...(data.period !== undefined ? { period: data.period } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.comment !== undefined ? { comment: data.comment } : {}),
      },
      include: { employee: true },
    });

    await logAiAction({
      ctx,
      action: "update_salary_payment",
      tool: "PATCH /api/v1/salaries",
      requestId,
      payload: body,
      result: { id: payment.id },
    });

    return jsonOk(payment);
  } catch (error) {
    return jsonError(error);
  }
}
