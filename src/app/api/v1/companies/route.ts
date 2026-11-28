import type { CompanyStatus, Priority } from "@prisma/client";
import {
  ApiError,
  assertWriteAccess,
  authenticateRequest,
  checkIdempotency,
  getSearchParams,
  jsonError,
  jsonOk,
  logAiAction,
  parseBody,
  saveIdempotency,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { companyCreateSchema } from "@/lib/validators";
import { emitWebhook } from "@/lib/webhooks";
import { companyListOrder, getRequestId, parsePagination } from "@/lib/route-utils";

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const sp = getSearchParams(req);
    const { page, limit, skip, take } = parsePagination(sp);
    const q = sp.get("q")?.trim();
    const countryId = sp.get("countryId") || undefined;
    const status = sp.get("status") as CompanyStatus | null;
    const priority = sp.get("priority") as Priority | null;
    const sort = sp.get("sort");

    const where = {
      ...(countryId ? { countryId } : {}),
      ...(status ? { status } : {}),
      ...(priority ? { priority } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { website: { contains: q, mode: "insensitive" as const } },
              { email: { contains: q, mode: "insensitive" as const } },
              { city: { contains: q, mode: "insensitive" as const } },
              { industry: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.company.findMany({
        where,
        include: {
          country: true,
          manager: { select: { id: true, name: true, email: true } },
          contacts: { where: { isPrimary: true }, take: 1 },
          _count: { select: { activities: true, tasks: true, deals: true, contacts: true } },
        },
        orderBy: companyListOrder(sort),
        skip,
        take,
      }),
      prisma.company.count({ where }),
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

    const cached = await checkIdempotency(req);
    if (cached) return jsonOk(cached);

    const body = await parseBody(req, companyCreateSchema);
    const sp = getSearchParams(req);
    const strict = sp.get("strict") === "1" || sp.get("strict") === "true";
    const requestId = getRequestId(req);

    const duplicateWhere = {
      OR: [
        { name: { equals: body.name, mode: "insensitive" as const } },
        ...(body.website ? [{ website: { equals: body.website, mode: "insensitive" as const } }] : []),
        ...(body.email ? [{ email: { equals: body.email, mode: "insensitive" as const } }] : []),
      ],
    };

    const duplicates = await prisma.company.findMany({
      where: duplicateWhere,
      select: { id: true, name: true, website: true, email: true },
      take: 5,
    });

    if (strict && duplicates.length) {
      throw new ApiError(409, "Найдены дубликаты компании", { duplicates });
    }

    const {
      contactFirstName,
      contactLastName,
      contactTitle,
      contactEmail,
      contactLinkedin,
      email,
      status,
      ...rest
    } = body;

    const company = await prisma.company.create({
      data: {
        ...rest,
        email: email || null,
        status: (status as CompanyStatus) || "NEW_LEAD",
        managerId: rest.managerId || ctx.user?.id || null,
        ...(contactFirstName
          ? {
              contacts: {
                create: {
                  firstName: contactFirstName,
                  lastName: contactLastName || "",
                  title: contactTitle || null,
                  email: contactEmail || null,
                  linkedinUrl: contactLinkedin || null,
                  countryId: rest.countryId,
                  isPrimary: true,
                },
              },
            }
          : {}),
      },
      include: {
        country: true,
        contacts: true,
        manager: { select: { id: true, name: true, email: true } },
      },
    });

    await emitWebhook("company.created", { company });

    const result = {
      ...company,
      warning: duplicates.length
        ? "Найдены возможные дубликаты компании"
        : undefined,
      duplicates: duplicates.length ? duplicates : undefined,
    };

    await logAiAction({
      ctx,
      action: "create_company",
      tool: "POST /api/v1/companies",
      requestId,
      payload: body,
      result: { id: company.id },
    });
    await saveIdempotency(req, result);

    return jsonOk(result, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
