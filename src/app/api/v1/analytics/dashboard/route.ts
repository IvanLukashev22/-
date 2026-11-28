import {
  authenticateRequest,
  getSearchParams,
  jsonError,
  jsonOk,
} from "@/lib/api";
import { getActivitySeries, getDashboardStats } from "@/lib/analytics";
import { prisma } from "@/lib/prisma";
import { parsePeriod } from "@/lib/route-utils";

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const period = parsePeriod(getSearchParams(req));
    const [stats, series, recentActivities, upcomingTasks] = await Promise.all([
      getDashboardStats(period),
      getActivitySeries(period),
      prisma.activity.findMany({
        orderBy: { occurredAt: "desc" },
        take: 8,
        include: { company: { select: { id: true, name: true } } },
      }),
      prisma.task.findMany({
        where: { status: { in: ["NEW", "IN_PROGRESS", "OVERDUE"] } },
        orderBy: { dueAt: "asc" },
        take: 8,
        include: {
          company: {
            select: {
              name: true,
              country: { select: { name: true, flagEmoji: true } },
            },
          },
        },
      }),
    ]);

    return jsonOk({ stats, series, recentActivities, upcomingTasks });
  } catch (error) {
    return jsonError(error);
  }
}
