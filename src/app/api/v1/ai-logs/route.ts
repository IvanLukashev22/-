import {
  authenticateRequest,
  getSearchParams,
  jsonError,
  jsonOk,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { parsePagination } from "@/lib/route-utils";

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const sp = getSearchParams(req);
    const { page, limit, skip, take } = parsePagination(sp);
    const apiKeyId = sp.get("apiKeyId") || undefined;
    const action = sp.get("action") || undefined;
    const success = sp.get("success");

    const where = {
      ...(apiKeyId ? { apiKeyId } : {}),
      ...(action ? { action: { contains: action, mode: "insensitive" as const } } : {}),
      ...(success === "true" || success === "1"
        ? { success: true }
        : success === "false" || success === "0"
          ? { success: false }
          : {}),
    };

    const [items, total] = await Promise.all([
      prisma.aiActivityLog.findMany({
        where,
        include: {
          apiKey: { select: { id: true, name: true, keyPrefix: true } },
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.aiActivityLog.count({ where }),
    ]);

    return jsonOk({ items, total, page, limit });
  } catch (error) {
    return jsonError(error);
  }
}
