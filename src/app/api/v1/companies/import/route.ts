import { z } from "zod";
import type { CompanyStatus, Priority } from "@prisma/client";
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

const importSchema = z.object({
  rows: z
    .array(
      z.object({
        name: z.string().min(1),
        countryId: z.string().min(1).optional(),
        countryCode: z.string().min(2).max(3).optional(),
        city: z.string().optional().nullable(),
        website: z.string().optional().nullable(),
        industry: z.string().optional().nullable(),
        email: z.string().optional().nullable(),
        phone: z.string().optional().nullable(),
        linkedinUrl: z.string().optional().nullable(),
        source: z.string().optional().nullable(),
        status: z.string().optional(),
        priority: z.enum(["CRITICAL", "HIGH", "MID", "LOW"]).optional(),
        comment: z.string().optional().nullable(),
        contactFirstName: z.string().optional().nullable(),
        contactLastName: z.string().optional().nullable(),
        contactEmail: z.string().optional().nullable(),
      }),
    )
    .min(1, "Укажите хотя бы одну строку"),
});

export async function POST(req: Request) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);

    const cached = await checkIdempotency(req);
    if (cached) return jsonOk(cached);

    const body = await parseBody(req, importSchema);
    const requestId = getRequestId(req);

    const created: string[] = [];
    const errors: { index: number; error: string }[] = [];

    for (let i = 0; i < body.rows.length; i++) {
      const row = body.rows[i];
      try {
        let countryId = row.countryId;
        if (!countryId && row.countryCode) {
          const country = await prisma.country.findUnique({
            where: { code: row.countryCode.toUpperCase() },
          });
          if (!country) throw new Error(`Страна с кодом ${row.countryCode} не найдена`);
          countryId = country.id;
        }
        if (!countryId) throw new Error("Укажите countryId или countryCode");

        const company = await prisma.company.create({
          data: {
            name: row.name,
            countryId,
            city: row.city || null,
            website: row.website || null,
            industry: row.industry || null,
            email: row.email || null,
            phone: row.phone || null,
            linkedinUrl: row.linkedinUrl || null,
            source: row.source || "import",
            status: (row.status as CompanyStatus) || "NEW_LEAD",
            priority: (row.priority as Priority) || "MID",
            comment: row.comment || null,
            managerId: ctx.user?.id,
            ...(row.contactFirstName
              ? {
                  contacts: {
                    create: {
                      firstName: row.contactFirstName,
                      lastName: row.contactLastName || "",
                      email: row.contactEmail || null,
                      countryId,
                      isPrimary: true,
                    },
                  },
                }
              : {}),
          },
        });
        created.push(company.id);
        await emitWebhook("company.created", { company });
      } catch (e) {
        errors.push({
          index: i,
          error: e instanceof Error ? e.message : "Ошибка импорта",
        });
      }
    }

    const result = {
      created: created.length,
      failed: errors.length,
      ids: created,
      errors,
    };

    await logAiAction({
      ctx,
      action: "import_companies",
      tool: "POST /api/v1/companies/import",
      requestId,
      payload: { rows: body.rows.length },
      result,
    });
    await saveIdempotency(req, result);

    return jsonOk(result, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
