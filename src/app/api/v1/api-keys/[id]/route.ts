import {
  ApiError,
  assertWriteAccess,
  authenticateRequest,
  jsonError,
  jsonOk,
  logAiAction,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { getRequestId } from "@/lib/route-utils";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);
    if (!ctx.user?.id) throw new ApiError(401, "Требуется авторизация");

    const { id } = await params;
    const existing = await prisma.apiKey.findFirst({
      where: { id, userId: ctx.user.id },
    });
    if (!existing) throw new ApiError(404, "API-ключ не найден");
    if (existing.revokedAt) throw new ApiError(400, "API-ключ уже отозван");

    const key = await prisma.apiKey.update({
      where: { id },
      data: { revokedAt: new Date() },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        revokedAt: true,
      },
    });

    await logAiAction({
      ctx,
      action: "revoke_api_key",
      tool: "DELETE /api/v1/api-keys/:id",
      requestId: getRequestId(req),
      payload: { id },
      result: key,
    });

    return jsonOk({ revoked: true, ...key });
  } catch (error) {
    return jsonError(error);
  }
}
