import {
  authenticateRequest,
  getSearchParams,
  jsonError,
  jsonOk,
} from "@/lib/api";
import { getDashboardStats } from "@/lib/analytics";
import { parsePeriod } from "@/lib/route-utils";

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const period = parsePeriod(getSearchParams(req));
    const stats = await getDashboardStats(period);
    return jsonOk(stats);
  } catch (error) {
    return jsonError(error);
  }
}
