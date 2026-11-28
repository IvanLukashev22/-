import { ApiError, authenticateRequest, jsonError, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  try {
    await authenticateRequest(req);
    const { id } = await ctx.params;
    const country = await prisma.country.findUnique({
      where: { id },
      include: {
        companies: {
          include: {
            contacts: { where: { isPrimary: true }, take: 1 },
            _count: { select: { activities: true, tasks: true, deals: true } },
          },
          orderBy: { updatedAt: "desc" },
        },
        contacts: { take: 50, include: { company: true } },
        tasks: {
          where: { status: { in: ["NEW", "IN_PROGRESS", "OVERDUE"] } },
          include: { company: true },
          orderBy: { dueAt: "asc" },
        },
        deals: { include: { company: true }, orderBy: { updatedAt: "desc" } },
      },
    });
    if (!country) throw new ApiError(404, "Страна не найдена");

    const activities = await prisma.activity.findMany({
      where: { company: { countryId: id } },
      orderBy: { occurredAt: "desc" },
      take: 40,
      include: { company: true },
    });

    return jsonOk({ ...country, activities });
  } catch (error) {
    return jsonError(error);
  }
}
