import {
  assertWriteAccess,
  authenticateRequest,
  generateApiKey,
  jsonError,
  jsonOk,
  logAiAction,
  parseBody,
  ApiError,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { apiKeySchema } from "@/lib/validators";
import { getRequestId } from "@/lib/route-utils";

export async function GET(req: Request) {
  try {
    const ctx = await authenticateRequest(req);
    if (!ctx.user?.id) throw new ApiError(401, "Требуется авторизация");

    const keys = await prisma.apiKey.findMany({
      where: { userId: ctx.user.id },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        mode: true,
        permissions: true,
        lastUsedAt: true,
        revokedAt: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return jsonOk(keys);
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);
    if (!ctx.user?.id) throw new ApiError(401, "Требуется авторизация");

    const body = await parseBody(req, apiKeySchema);
    const requestId = getRequestId(req);
    const generated = generateApiKey();

    const key = await prisma.apiKey.create({
      data: {
        name: body.name,
        keyHash: generated.hash,
        keyPrefix: generated.prefix,
        mode: body.mode,
        permissions: body.permissions || {},
        userId: ctx.user.id,
      },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        mode: true,
        permissions: true,
        createdAt: true,
      },
    });

    const result = { ...key, apiKey: generated.raw };

    await logAiAction({
      ctx,
      action: "create_api_key",
      tool: "POST /api/v1/api-keys",
      requestId,
      payload: { name: body.name, mode: body.mode },
      result: { id: key.id, prefix: key.keyPrefix },
    });

    return jsonOk(result, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
