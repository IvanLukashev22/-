import { z } from "zod";
import {
  assertWriteAccess,
  authenticateRequest,
  jsonError,
  jsonOk,
  logAiAction,
  parseBody,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { defaultFollowUpSettings, getFollowUpSettings } from "@/lib/followup";
import { getRequestId } from "@/lib/route-utils";

const followUpSettingsSchema = z.object({
  autoCreate: z.boolean().optional(),
  firstIntervalDays: z.number().int().min(1).max(60).optional(),
  secondIntervalDays: z.number().int().min(1).max(60).optional(),
  maxFollowUps: z.number().int().min(1).max(10).optional(),
  emailIntervalDays: z.number().int().min(1).max(60).optional(),
  linkedinIntervalDays: z.number().int().min(1).max(60).optional(),
  skipWeekends: z.boolean().optional(),
  autoCancelOnReply: z.boolean().optional(),
  requireConfirmation: z.boolean().optional(),
});

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const settings = await getFollowUpSettings();
    return jsonOk(settings);
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(req: Request) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);
    const body = await parseBody(req, followUpSettingsSchema);
    const requestId = getRequestId(req);

    const current = await getFollowUpSettings();
    const next = { ...current, ...body };

    await prisma.setting.upsert({
      where: { key: "followup" },
      create: { key: "followup", value: next },
      update: { value: next },
    });

    await logAiAction({
      ctx,
      action: "update_followup_settings",
      tool: "PUT /api/v1/followup/settings",
      requestId,
      payload: body,
      result: next,
    });

    return jsonOk({ ...defaultFollowUpSettings, ...next });
  } catch (error) {
    return jsonError(error);
  }
}
