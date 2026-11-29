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
import { taskSchema } from "@/lib/validators";
import { emitWebhook } from "@/lib/webhooks";
import { getRequestId } from "@/lib/route-utils";

type Ctx = { params: Promise<{ id: string }> };

const taskUpdateSchema = taskSchema.partial();

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);
    const { id } = await params;
    const body = await parseBody(req, taskUpdateSchema);
    const requestId = getRequestId(req);

    const existing = await prisma.task.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Задача не найдена");

    const completed =
      body.status === "DONE" || body.status === "CANCELLED"
        ? { completedAt: new Date() }
        : body.status
          ? { completedAt: null }
          : {};

    const task = await prisma.task.update({
      where: { id },
      data: {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.companyId !== undefined ? { companyId: body.companyId } : {}),
        ...(body.contactId !== undefined ? { contactId: body.contactId } : {}),
        ...(body.countryId !== undefined ? { countryId: body.countryId } : {}),
        ...(body.type !== undefined ? { type: body.type } : {}),
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.priority !== undefined ? { priority: body.priority } : {}),
        ...(body.dueAt !== undefined ? { dueAt: new Date(body.dueAt) } : {}),
        ...(body.isFollowUp !== undefined ? { isFollowUp: body.isFollowUp } : {}),
        ...(body.followUpIndex !== undefined ? { followUpIndex: body.followUpIndex } : {}),
        ...(body.manualPriority !== undefined ? { manualPriority: body.manualPriority } : {}),
        ...completed,
      },
      include: {
        company: { include: { country: true } },
        contact: true,
        country: true,
        assignee: { select: { id: true, name: true, email: true } },
      },
    });

    if (body.status === "DONE") {
      await emitWebhook("task.completed", { task });
    }

    await logAiAction({
      ctx,
      action: "update_task",
      tool: "PATCH /api/v1/tasks/:id",
      requestId,
      payload: body,
      result: { id: task.id },
    });

    return jsonOk(task);
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);
    const { id } = await params;

    const existing = await prisma.task.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Задача не найдена");

    await prisma.task.delete({ where: { id } });
    await logAiAction({
      ctx,
      action: "delete_task",
      tool: "DELETE /api/v1/tasks/:id",
      requestId: getRequestId(req),
      payload: { id },
      result: { deleted: true },
    });

    return jsonOk({ deleted: true, id });
  } catch (error) {
    return jsonError(error);
  }
}
