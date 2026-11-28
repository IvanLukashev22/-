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
import { dealSchema } from "@/lib/validators";
import { emitWebhook } from "@/lib/webhooks";
import { getRequestId } from "@/lib/route-utils";

type Ctx = { params: Promise<{ id: string }> };

const dealUpdateSchema = dealSchema.partial();

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);
    const { id } = await params;
    const body = await parseBody(req, dealUpdateSchema);
    const requestId = getRequestId(req);

    const existing = await prisma.deal.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Сделка не найдена");

    const closing =
      body.stage === "WON" || body.stage === "LOST"
        ? { closedAt: new Date() }
        : body.stage
          ? { closedAt: null }
          : {};

    const deal = await prisma.deal.update({
      where: { id },
      data: {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.companyId !== undefined ? { companyId: body.companyId } : {}),
        ...(body.countryId !== undefined ? { countryId: body.countryId } : {}),
        ...(body.amount !== undefined ? { amount: body.amount } : {}),
        ...(body.currency !== undefined ? { currency: body.currency } : {}),
        ...(body.probability !== undefined ? { probability: body.probability } : {}),
        ...(body.stage !== undefined ? { stage: body.stage } : {}),
        ...(body.expectedClose !== undefined
          ? { expectedClose: body.expectedClose ? new Date(body.expectedClose) : null }
          : {}),
        ...(body.comment !== undefined ? { comment: body.comment } : {}),
        ...closing,
      },
      include: {
        company: { include: { country: true } },
        country: true,
        manager: { select: { id: true, name: true, email: true } },
      },
    });

    if (body.stage === "WON" || body.stage === "LOST") {
      await emitWebhook("deal.closed", { deal });
    }

    await logAiAction({
      ctx,
      action: "update_deal",
      tool: "PATCH /api/v1/deals/:id",
      requestId,
      payload: body,
      result: { id: deal.id },
    });

    return jsonOk(deal);
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);
    const { id } = await params;

    const existing = await prisma.deal.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Сделка не найдена");

    await prisma.deal.delete({ where: { id } });
    await logAiAction({
      ctx,
      action: "delete_deal",
      tool: "DELETE /api/v1/deals/:id",
      requestId: getRequestId(req),
      payload: { id },
      result: { deleted: true },
    });

    return jsonOk({ deleted: true, id });
  } catch (error) {
    return jsonError(error);
  }
}
