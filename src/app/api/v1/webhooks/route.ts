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
import { assertSafeWebhookUrl } from "@/lib/webhook-url";

const webhookSchema = z.object({
  name: z.string().min(1),
  url: z.string().url("Укажите корректный URL"),
  events: z.array(z.string().min(1)).min(1, "Укажите хотя бы одно событие"),
  secret: z.string().optional(),
  active: z.boolean().optional(),
});

function publicWebhook<T extends { secret: string }>(webhook: T) {
  const { secret: _secret, ...rest } = webhook;
  return rest;
}

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const webhooks = await prisma.webhook.findMany({
      select: {
        id: true,
        name: true,
        url: true,
        events: true,
        active: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { deliveries: true } },
        deliveries: {
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            id: true,
            event: true,
            status: true,
            attempts: true,
            createdAt: true,
          },
        },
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
    assertSafeWebhookUrl(body.url);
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

    // Secret is returned only once at creation time.
    return jsonOk({ ...publicWebhook(webhook), secret }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
