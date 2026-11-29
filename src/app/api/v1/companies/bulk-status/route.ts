import { z } from "zod";
import type { CompanyStatus } from "@prisma/client";
import {
  assertWriteAccess,
  authenticateRequest,
  checkIdempotency,
  jsonError,
  jsonOk,
  logAiAction,
  parseBody,
  saveIdempotency,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { emitWebhook } from "@/lib/webhooks";
import { getRequestId } from "@/lib/route-utils";

const bulkStatusSchema = z.object({
  ids: z.array(z.string().min(1)).min(1, "Укажите ids"),
  status: z.enum([
    "NEW_LEAD",
    "NOT_CONTACTED",
    "FIRST_EMAIL_SENT",
    "LINKEDIN_SENT",
    "AWAITING_REPLY",
    "REPLY_RECEIVED",
    "FOLLOWUP_1",
    "FOLLOWUP_2",
    "NEGOTIATION",
    "PROPOSAL_SENT",
    "AWAITING_DECISION",
    "WON",
    "LOST",
    "IRRELEVANT",
    "CUSTOM",
  ]),
});

export async function POST(req: Request) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);

    const cached = await checkIdempotency(req);
    if (cached) return jsonOk(cached);

    const body = await parseBody(req, bulkStatusSchema);
    const requestId = getRequestId(req);

    const result = await prisma.company.updateMany({
      where: { id: { in: body.ids } },
      data: { status: body.status as CompanyStatus },
    });

    const companies = await prisma.company.findMany({
      where: { id: { in: body.ids } },
      include: { country: true },
    });

    for (const company of companies) {
      await emitWebhook("company.updated", { company, bulk: true });
    }

    const payload = { updated: result.count, status: body.status, ids: body.ids };
    await logAiAction({
      ctx,
      action: "bulk_update_company_status",
      tool: "POST /api/v1/companies/bulk-status",
      requestId,
      payload: body,
      result: payload,
    });
    await saveIdempotency(req, payload);

    return jsonOk(payload);
  } catch (error) {
    return jsonError(error);
  }
}
