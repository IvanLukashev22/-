import {
  authenticateRequest,
  getSearchParams,
  jsonError,
  jsonOk,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const sp = getSearchParams(req);
    const q = sp.get("q")?.trim();

    const countries = await prisma.country.findMany({
      where: q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { code: { contains: q, mode: "insensitive" } },
            ],
          }
        : undefined,
      include: {
        _count: {
          select: { companies: true, contacts: true, tasks: true, deals: true },
        },
      },
      orderBy: { name: "asc" },
    });

    return jsonOk(countries);
  } catch (error) {
    return jsonError(error);
  }
}
