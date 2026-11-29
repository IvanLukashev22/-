import {
  ApiError,
  authenticateRequest,
  jsonError,
  jsonOk,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  try {
    await authenticateRequest(req);
    const { id } = await params;
    const company = await prisma.company.findUnique({
      where: { id },
      include: {
        country: true,
        manager: { select: { id: true, name: true, email: true } },
        contacts: true,
        activities: { orderBy: { occurredAt: "desc" } },
        tasks: { orderBy: { dueAt: "asc" } },
        deals: true,
        expenses: true,
      },
    });
    if (!company) throw new ApiError(404, "Компания не найдена");
    return jsonOk({ exportedAt: new Date().toISOString(), company });
  } catch (error) {
    return jsonError(error);
  }
}
