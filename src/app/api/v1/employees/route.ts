import { z } from "zod";
import {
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
import { getRequestId, parsePagination } from "@/lib/route-utils";

const employeeSchema = z.object({
  name: z.string().min(1, "Укажите имя"),
  title: z.string().optional().nullable(),
  salary: z.number().or(z.string()),
  currency: z.string().default("EUR"),
});

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const sp = getSearchParams(req);
    const { page, limit, skip, take } = parsePagination(sp);
    const q = sp.get("q")?.trim();

    const where = q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { title: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {};

    const [items, total] = await Promise.all([
      prisma.employee.findMany({
        where,
        include: {
          payments: { orderBy: { createdAt: "desc" }, take: 5 },
        },
        orderBy: { name: "asc" },
        skip,
        take,
      }),
      prisma.employee.count({ where }),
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

    const body = await parseBody(req, employeeSchema);
    const requestId = getRequestId(req);

    const employee = await prisma.employee.create({
      data: {
        name: body.name,
        title: body.title || null,
        salary: body.salary,
        currency: body.currency || "EUR",
      },
    });

    await logAiAction({
      ctx,
      action: "create_employee",
      tool: "POST /api/v1/employees",
      requestId,
      payload: body,
      result: { id: employee.id },
    });
    await saveIdempotency(req, employee);

    return jsonOk(employee, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
