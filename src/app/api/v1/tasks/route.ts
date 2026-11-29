import type { Priority, TaskStatus, TaskType } from "@prisma/client";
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
import { taskSchema } from "@/lib/validators";
import { emitWebhook } from "@/lib/webhooks";
import { markOverdueTasks } from "@/lib/followup";
import { getRequestId, parsePagination } from "@/lib/route-utils";

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    await markOverdueTasks();

    const sp = getSearchParams(req);
    const { page, limit, skip, take } = parsePagination(sp);
    const companyId = sp.get("companyId") || undefined;
    const countryId = sp.get("countryId") || undefined;
    const status = sp.get("status") as TaskStatus | null;
    const type = sp.get("type") as TaskType | null;
    const priority = sp.get("priority") as Priority | null;
    const isFollowUp = sp.get("isFollowUp");
    const q = sp.get("q")?.trim();

    const where = {
      ...(companyId ? { companyId } : {}),
      ...(countryId ? { countryId } : {}),
      ...(status ? { status } : {}),
      ...(type ? { type } : {}),
      ...(priority ? { priority } : {}),
      ...(isFollowUp === "true" || isFollowUp === "1"
        ? { isFollowUp: true }
        : isFollowUp === "false" || isFollowUp === "0"
          ? { isFollowUp: false }
          : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" as const } },
              { description: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.task.findMany({
        where,
        include: {
          company: { include: { country: true } },
          contact: true,
          country: true,
          assignee: { select: { id: true, name: true, email: true } },
        },
        orderBy: [{ dueAt: "asc" }, { priority: "asc" }],
        skip,
        take,
      }),
      prisma.task.count({ where }),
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

    const body = await parseBody(req, taskSchema);
    const requestId = getRequestId(req);

    let countryId = body.countryId || null;
    if (!countryId && body.companyId) {
      const company = await prisma.company.findUnique({
        where: { id: body.companyId },
        select: { countryId: true },
      });
      countryId = company?.countryId || null;
    }

    const task = await prisma.task.create({
      data: {
        title: body.title,
        description: body.description || null,
        companyId: body.companyId || null,
        contactId: body.contactId || null,
        countryId,
        assigneeId: ctx.user?.id,
        type: body.type || "FOLLOW_UP",
        status: body.status || "NEW",
        priority: body.priority || "MID",
        dueAt: new Date(body.dueAt),
        isFollowUp: body.isFollowUp ?? false,
        followUpIndex: body.followUpIndex ?? null,
        manualPriority: body.manualPriority ?? false,
      },
      include: {
        company: { include: { country: true } },
        contact: true,
        country: true,
        assignee: { select: { id: true, name: true, email: true } },
      },
    });

    await emitWebhook("task.created", { task });
    await logAiAction({
      ctx,
      action: "create_task",
      tool: "POST /api/v1/tasks",
      requestId,
      payload: body,
      result: { id: task.id },
    });
    await saveIdempotency(req, task);

    return jsonOk(task, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
