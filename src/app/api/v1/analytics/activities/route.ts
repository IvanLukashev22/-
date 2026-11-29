import {
  authenticateRequest,
  getSearchParams,
  jsonError,
  jsonOk,
} from "@/lib/api";
import { getActivitySeries } from "@/lib/analytics";
import { parsePeriod } from "@/lib/route-utils";

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const period = parsePeriod(getSearchParams(req));
    const series = await getActivitySeries(period);
    return jsonOk(series);
  } catch (error) {
    return jsonError(error);
  }
}
