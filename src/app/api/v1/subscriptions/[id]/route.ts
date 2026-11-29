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
import { subscriptionSchema } from "@/lib/validators";
import { getRequestId } from "@/lib/route-utils";

type Ctx = { params: Promise<{ id: string }> };

const subscriptionUpdateSchema = subscriptionSchema.partial();

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);
    const { id } = await params;
    const body = await parseBody(req, subscriptionUpdateSchema);
    const requestId = getRequestId(req);

    const existing = await prisma.subscription.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Подписка не найдена");

    const subscription = await prisma.subscription.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.amount !== undefined ? { amount: body.amount } : {}),
        ...(body.currency !== undefined ? { currency: body.currency } : {}),
        ...(body.period !== undefined ? { period: body.period } : {}),
        ...(body.nextPaymentAt !== undefined
          ? { nextPaymentAt: new Date(body.nextPaymentAt) }
          : {}),
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.categoryId !== undefined ? { categoryId: body.categoryId } : {}),
        ...(body.comment !== undefined ? { comment: body.comment } : {}),
      },
      include: { category: true },
    });

    await logAiAction({
      ctx,
      action: "update_subscription",
      tool: "PATCH /api/v1/subscriptions/:id",
      requestId,
      payload: body,
      result: { id: subscription.id },
    });

    return jsonOk(subscription);
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);
    const { id } = await params;

    const existing = await prisma.subscription.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Подписка не найдена");

    await prisma.subscription.delete({ where: { id } });
    await logAiAction({
      ctx,
      action: "delete_subscription",
      tool: "DELETE /api/v1/subscriptions/:id",
      requestId: getRequestId(req),
      payload: { id },
      result: { deleted: true },
    });

    return jsonOk({ deleted: true, id });
  } catch (error) {
    return jsonError(error);
  }
}
