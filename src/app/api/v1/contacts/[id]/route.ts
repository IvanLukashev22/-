import {
  ApiError,
  assertWriteAccess,
  authenticateRequest,
  jsonError,
  jsonOk,
  parseBody,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { contactSchema } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };
const patchSchema = contactSchema.partial().omit({ companyId: true }).extend({
  companyId: contactSchema.shape.companyId.optional(),
});

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const auth = await authenticateRequest(req);
    assertWriteAccess(auth);
    const { id } = await ctx.params;
    const body = await parseBody(req, patchSchema);
    const existing = await prisma.contact.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Контакт не найден");
    if (body.isPrimary) {
      await prisma.contact.updateMany({
        where: { companyId: existing.companyId, isPrimary: true },
        data: { isPrimary: false },
      });
    }
    const contact = await prisma.contact.update({ where: { id }, data: body });
    return jsonOk(contact);
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(req: Request, ctx: Ctx) {
  try {
    const auth = await authenticateRequest(req);
    assertWriteAccess(auth);
    const { id } = await ctx.params;
    await prisma.contact.delete({ where: { id } });
    return jsonOk({ deleted: true });
  } catch (error) {
    return jsonError(error);
  }
}

export async function GET(req: Request, ctx: Ctx) {
  try {
    await authenticateRequest(req);
    const { id } = await ctx.params;
    const contact = await prisma.contact.findUnique({
      where: { id },
      include: { company: { include: { country: true } }, country: true },
    });
    if (!contact) throw new ApiError(404, "Контакт не найден");
    return jsonOk(contact);
  } catch (error) {
    return jsonError(error);
  }
}
