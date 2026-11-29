import { z } from "zod";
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
import { getRequestId } from "@/lib/route-utils";

const settingsSchema = z.object({
  key: z.string().min(1).optional(),
  value: z.unknown().optional(),
  settings: z.record(z.unknown()).optional(),
});

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const rows = await prisma.setting.findMany({ orderBy: { key: "asc" } });
    const settings = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    return jsonOk({ items: rows, settings });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(req: Request) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);
    const body = await parseBody(req, settingsSchema);
    const requestId = getRequestId(req);

    const updates: { key: string; value: unknown }[] = [];

    if (body.settings) {
      for (const [key, value] of Object.entries(body.settings)) {
        updates.push({ key, value });
      }
    } else if (body.key && body.value !== undefined) {
      updates.push({ key: body.key, value: body.value });
    } else {
      throw new ApiError(400, "Укажите key/value или settings");
    }

    const saved = [];
    for (const item of updates) {
      const row = await prisma.setting.upsert({
        where: { key: item.key },
        create: { key: item.key, value: item.value as object },
        update: { value: item.value as object },
      });
      saved.push(row);
    }

    await logAiAction({
      ctx,
      action: "update_settings",
      tool: "PUT /api/v1/settings",
      requestId,
      payload: body,
      result: { keys: saved.map((s) => s.key) },
    });

    return jsonOk(saved);
  } catch (error) {
    return jsonError(error);
  }
}
