import {
  assertWriteAccess,
  authenticateRequest,
  getSearchParams,
  jsonError,
  jsonOk,
  logAiAction,
  parseBody,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { contactSchema } from "@/lib/validators";
import { getRequestId, parsePagination } from "@/lib/route-utils";

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const sp = getSearchParams(req);
    const { page, limit, skip, take } = parsePagination(sp);
    const q = sp.get("q")?.trim();
    const companyId = sp.get("companyId") || undefined;

    const where = {
      ...(companyId ? { companyId } : {}),
      ...(q
        ? {
            OR: [
              { firstName: { contains: q, mode: "insensitive" as const } },
              { lastName: { contains: q, mode: "insensitive" as const } },
              { email: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.contact.findMany({
        where,
        include: { company: { include: { country: true } }, country: true },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        skip,
        take,
      }),
      prisma.contact.count({ where }),
    ]);

    return jsonOk({ items, total, page, limit });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);
    const body = await parseBody(req, contactSchema);
    if (body.isPrimary) {
      await prisma.contact.updateMany({
        where: { companyId: body.companyId, isPrimary: true },
        data: { isPrimary: false },
      });
    }
    const contact = await prisma.contact.create({
      data: {
        companyId: body.companyId,
        countryId: body.countryId || null,
        firstName: body.firstName,
        lastName: body.lastName,
        title: body.title || null,
        email: body.email || null,
        phone: body.phone || null,
        linkedinUrl: body.linkedinUrl || null,
        isPrimary: body.isPrimary || false,
      },
      include: { company: true },
    });
    await logAiAction({
      ctx,
      action: "create_contact",
      requestId: getRequestId(req),
      payload: body,
      result: { id: contact.id },
    });
    return jsonOk(contact, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
