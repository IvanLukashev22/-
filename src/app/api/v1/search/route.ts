import {
  ApiError,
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
    if (!q || q.length < 2) {
      throw new ApiError(400, "Укажите параметр q (минимум 2 символа)");
    }

    const [companies, contacts, tasks, deals, countries] = await Promise.all([
      prisma.company.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { website: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        },
        include: { country: true },
        take: 10,
      }),
      prisma.contact.findMany({
        where: {
          OR: [
            { firstName: { contains: q, mode: "insensitive" } },
            { lastName: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        },
        include: { company: true },
        take: 10,
      }),
      prisma.task.findMany({
        where: {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
          ],
        },
        include: { company: true },
        take: 10,
      }),
      prisma.deal.findMany({
        where: {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { comment: { contains: q, mode: "insensitive" } },
          ],
        },
        include: { company: true },
        take: 10,
      }),
      prisma.country.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { code: { contains: q, mode: "insensitive" } },
          ],
        },
        take: 10,
      }),
    ]);

    return jsonOk({ q, companies, contacts, tasks, deals, countries });
  } catch (error) {
    return jsonError(error);
  }
}
