import { authenticateRequest, jsonError, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const items = await prisma.expenseCategory.findMany({
      include: { children: true, parent: true },
      orderBy: { name: "asc" },
    });
    return jsonOk({ items });
  } catch (error) {
    return jsonError(error);
  }
}
