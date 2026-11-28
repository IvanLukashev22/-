import type { CompanyStatus } from "@prisma/client";
import {
  ApiError,
  assertWriteAccess,
  authenticateRequest,
  getSearchParams,
  jsonError,
  jsonOk,
  logAiAction,
  parseBody,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { companyUpdateSchema } from "@/lib/validators";
import { emitWebhook } from "@/lib/webhooks";
import { getRequestId } from "@/lib/route-utils";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  try {
    await authenticateRequest(req);
    const { id } = await ctx.params;
    const company = await prisma.company.findUnique({
      where: { id },
      include: {
        country: true,
        manager: { select: { id: true, name: true, email: true, avatarUrl: true } },
        contacts: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
        activities: { orderBy: { occurredAt: "desc" }, include: { contact: true, user: true, attachments: true } },
        tasks: { orderBy: { dueAt: "asc" }, include: { contact: true } },
        deals: { orderBy: { updatedAt: "desc" } },
        attachments: true,
      },
    });
    if (!company) throw new ApiError(404, "Компания не найдена");
    return jsonOk(company);
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const auth = await authenticateRequest(req);
    assertWriteAccess(auth);
    const { id } = await ctx.params;
    const body = await parseBody(req, companyUpdateSchema);
    const existing = await prisma.company.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Компания не найдена");

    const {
      contactFirstName: _cf,
      contactLastName: _cl,
      contactTitle: _ct,
      contactEmail: _ce,
      contactLinkedin: _cli,
      email,
      status,
      ...rest
    } = body;
    void _cf;
    void _cl;
    void _ct;
    void _ce;
    void _cli;

    const company = await prisma.company.update({
      where: { id },
      data: {
        ...rest,
        ...(email !== undefined ? { email: email || null } : {}),
        ...(status ? { status: status as CompanyStatus } : {}),
      },
      include: { country: true, contacts: true, manager: true },
    });

    if (status && status !== existing.status) {
      await prisma.activity.create({
        data: {
          companyId: id,
          userId: auth.user?.id,
          type: "STATUS_CHANGE",
          channel: "INTERNAL",
          subject: "Изменение статуса",
          description: `${existing.status} → ${status}`,
          statusAfter: status,
        },
      });
    }

    await emitWebhook("company.updated", { company });
    await logAiAction({
      ctx: auth,
      action: "update_company",
      tool: "PATCH /api/v1/companies/:id",
      requestId: getRequestId(req),
      payload: body,
      result: { id },
    });
    return jsonOk(company);
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(req: Request, ctx: Ctx) {
  try {
    const auth = await authenticateRequest(req);
    assertWriteAccess(auth);
    const { id } = await ctx.params;
    const sp = getSearchParams(req);
    if (sp.get("confirm") !== "true" && sp.get("confirm") !== "1") {
      throw new ApiError(400, "Для удаления укажите confirm=true");
    }
    const existing = await prisma.company.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Компания не найдена");
    await prisma.company.delete({ where: { id } });
    await logAiAction({
      ctx: auth,
      action: "delete_company",
      tool: "DELETE /api/v1/companies/:id",
      requestId: getRequestId(req),
      payload: { id },
      result: { deleted: true },
    });
    return jsonOk({ deleted: true });
  } catch (error) {
    return jsonError(error);
  }
}
