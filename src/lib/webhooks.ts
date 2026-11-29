import { createHmac, randomUUID } from "crypto";
import { prisma } from "./prisma";
import { assertSafeWebhookUrl } from "./webhook-url";

export async function emitWebhook(event: string, payload: Record<string, unknown>) {
  const hooks = await prisma.webhook.findMany({
    where: { active: true, events: { has: event } },
  });

  for (const hook of hooks) {
    const body = JSON.stringify({
      id: randomUUID(),
      event,
      createdAt: new Date().toISOString(),
      data: payload,
    });
    const signature = createHmac("sha256", hook.secret).update(body).digest("hex");

    const delivery = await prisma.webhookDelivery.create({
      data: {
        webhookId: hook.id,
        event,
        payload: JSON.parse(body),
        status: "PENDING",
        attempts: 1,
      },
    });

    try {
      assertSafeWebhookUrl(hook.url);
      const res = await fetch(hook.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Tolkapak-Signature": signature,
          "X-Tolkapak-Event": event,
        },
        body,
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
      });
      // Never persist response bodies — they can leak SSRF reads.
      await prisma.webhookDelivery.update({
        where: { id: delivery.id },
        data: {
          status: res.ok ? "SUCCESS" : "FAILED",
          response: `HTTP ${res.status}`,
        },
      });
    } catch (error) {
      await prisma.webhookDelivery.update({
        where: { id: delivery.id },
        data: {
          status: "FAILED",
          response: error instanceof Error ? error.message.slice(0, 200) : "Ошибка доставки",
        },
      });
    }
  }
}
