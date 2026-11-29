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
import { activitySchema } from "@/lib/validators";
import { getRequestId } from "@/lib/route-utils";

type Ctx = { params: Promise<{ id: string }> };

const activityUpdateSchema = activitySchema.partial();

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);
    const { id } = await params;
    const body = await parseBody(req, activityUpdateSchema);
    const requestId = getRequestId(req);

    const existing = await prisma.activity.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Активность не найдена");

    const activity = await prisma.activity.update({
      where: { id },
      data: {
        ...(body.companyId !== undefined ? { companyId: body.companyId } : {}),
        ...(body.contactId !== undefined ? { contactId: body.contactId } : {}),
        ...(body.type !== undefined ? { type: body.type } : {}),
        ...(body.channel !== undefined ? { channel: body.channel } : {}),
        ...(body.subject !== undefined ? { subject: body.subject } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.result !== undefined ? { result: body.result } : {}),
        ...(body.statusAfter !== undefined ? { statusAfter: body.statusAfter } : {}),
        ...(body.occurredAt !== undefined ? { occurredAt: new Date(body.occurredAt) } : {}),
      },
      include: {
        company: { include: { country: true } },
        contact: true,
        user: { select: { id: true, name: true, email: true } },
      },
    });

    await logAiAction({
      ctx,
      action: "update_activity",
      tool: "PATCH /api/v1/activities/:id",
      requestId,
      payload: body,
      result: { id: activity.id },
    });

    return jsonOk(activity);
  } catch (error) {
    return jsonError(error);
  }
}
