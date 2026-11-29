import {
  authenticateRequest,
  getSearchParams,
  jsonError,
  jsonOk,
} from "@/lib/api";
import { getCountryEfficiency } from "@/lib/analytics";
import { parsePeriod } from "@/lib/route-utils";

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const period = parsePeriod(getSearchParams(req));
    const stats = await getCountryEfficiency(period);
    return jsonOk(stats);
  } catch (error) {
    return jsonError(error);
  }
}
