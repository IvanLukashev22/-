import { z } from "zod";
import {
  ApiError,
  assertWriteAccess,
  authenticateRequest,
  getSearchParams,
  jsonError,
  jsonOk,
  parseBody,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { parsePagination } from "@/lib/route-utils";

const markReadSchema = z.object({
  ids: z.array(z.string().min(1)).optional(),
  all: z.boolean().optional(),
});

export async function GET(req: Request) {
  try {
    const ctx = await authenticateRequest(req);
    if (!ctx.user?.id) throw new ApiError(401, "Требуется авторизация");

    const sp = getSearchParams(req);
    const { page, limit, skip, take } = parsePagination(sp);
    const unreadOnly = sp.get("unread") === "1" || sp.get("unread") === "true";

    const where = {
      userId: ctx.user.id,
      ...(unreadOnly ? { read: false } : {}),
    };

    const [items, total, unread] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId: ctx.user.id, read: false } }),
    ]);

    return jsonOk({ items, total, page, limit, unread });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);
    if (!ctx.user?.id) throw new ApiError(401, "Требуется авторизация");

    const body = await parseBody(req, markReadSchema);

    if (body.all) {
      const result = await prisma.notification.updateMany({
        where: { userId: ctx.user.id, read: false },
        data: { read: true },
      });
      return jsonOk({ updated: result.count });
    }

    if (!body.ids?.length) {
      throw new ApiError(400, "Укажите ids или all=true");
    }

    const result = await prisma.notification.updateMany({
      where: { userId: ctx.user.id, id: { in: body.ids } },
      data: { read: true },
    });

    return jsonOk({ updated: result.count });
  } catch (error) {
    return jsonError(error);
  }
}
