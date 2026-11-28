import { z } from "zod";
import { randomBytes } from "crypto";
import {
  assertWriteAccess,
  authenticateRequest,
  jsonError,
  jsonOk,
  logAiAction,
  parseBody,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { getRequestId } from "@/lib/route-utils";

const webhookSchema = z.object({
  name: z.string().min(1),
  url: z.string().url("Укажите корректный URL"),
  events: z.array(z.string().min(1)).min(1, "Укажите хотя бы одно событие"),
  secret: z.string().optional(),
  active: z.boolean().optional(),
});

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const webhooks = await prisma.webhook.findMany({
      include: {
        _count: { select: { deliveries: true } },
        deliveries: { orderBy: { createdAt: "desc" }, take: 5 },
      },
      orderBy: { createdAt: "desc" },
    });
    return jsonOk(webhooks);
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);
    const body = await parseBody(req, webhookSchema);
    const requestId = getRequestId(req);
    const secret = body.secret || randomBytes(24).toString("hex");

    const webhook = await prisma.webhook.create({
      data: {
        name: body.name,
        url: body.url,
        secret,
        events: body.events,
        active: body.active ?? true,
      },
    });

    await logAiAction({
      ctx,
      action: "create_webhook",
      tool: "POST /api/v1/webhooks",
      requestId,
      payload: { name: body.name, url: body.url, events: body.events },
      result: { id: webhook.id },
    });

    return jsonOk({ ...webhook, secret }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
