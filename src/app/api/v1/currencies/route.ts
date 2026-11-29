import { authenticateRequest, jsonError, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const currencies = await prisma.currency.findMany({
      where: { isActive: true },
      include: {
        rates: {
          orderBy: { effectiveAt: "desc" },
          take: 1,
        },
      },
      orderBy: { code: "asc" },
    });
    return jsonOk(currencies);
  } catch (error) {
    return jsonError(error);
  }
}
