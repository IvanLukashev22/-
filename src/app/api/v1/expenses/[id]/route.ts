import {
  ApiError,
  assertWriteAccess,
  authenticateRequest,
  jsonError,
  jsonOk,
  logAiAction,
  parseBody,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { expenseSchema } from "@/lib/validators";
import { getRequestId } from "@/lib/route-utils";

type Ctx = { params: Promise<{ id: string }> };

const expenseUpdateSchema = expenseSchema.partial();

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);
    const { id } = await params;
    const body = await parseBody(req, expenseUpdateSchema);
    const requestId = getRequestId(req);

    const existing = await prisma.expense.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Расход не найден");

    const expense = await prisma.expense.update({
      where: { id },
      data: {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.categoryId !== undefined ? { categoryId: body.categoryId } : {}),
        ...(body.amount !== undefined ? { amount: body.amount } : {}),
        ...(body.currency !== undefined ? { currency: body.currency } : {}),
        ...(body.paidAt !== undefined ? { paidAt: new Date(body.paidAt) } : {}),
        ...(body.periodStart !== undefined
          ? { periodStart: body.periodStart ? new Date(body.periodStart) : null }
          : {}),
        ...(body.periodEnd !== undefined
          ? { periodEnd: body.periodEnd ? new Date(body.periodEnd) : null }
          : {}),
        ...(body.type !== undefined ? { type: body.type } : {}),
        ...(body.vendor !== undefined ? { vendor: body.vendor } : {}),
        ...(body.paymentMethod !== undefined ? { paymentMethod: body.paymentMethod } : {}),
        ...(body.comment !== undefined ? { comment: body.comment } : {}),
        ...(body.companyId !== undefined ? { companyId: body.companyId } : {}),
      },
      include: { category: true, company: true },
    });

    await logAiAction({
      ctx,
      action: "update_expense",
      tool: "PATCH /api/v1/expenses/:id",
      requestId,
      payload: body,
      result: { id: expense.id },
    });

    return jsonOk(expense);
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);
    const { id } = await params;

    const existing = await prisma.expense.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Расход не найден");

    await prisma.expense.delete({ where: { id } });
    await logAiAction({
      ctx,
      action: "delete_expense",
      tool: "DELETE /api/v1/expenses/:id",
      requestId: getRequestId(req),
      payload: { id },
      result: { deleted: true },
    });

    return jsonOk({ deleted: true, id });
  } catch (error) {
    return jsonError(error);
  }
}
