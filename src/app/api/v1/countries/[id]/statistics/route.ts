import { ApiError, authenticateRequest, getSearchParams, jsonError, jsonOk } from "@/lib/api";
import { getCountryEfficiency } from "@/lib/analytics";
import { parsePeriod } from "@/lib/route-utils";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  try {
    await authenticateRequest(req);
    const { id } = await ctx.params;
    const items = await getCountryEfficiency(parsePeriod(getSearchParams(req)));
    const item = items.find((c) => c.id === id);
    if (!item) throw new ApiError(404, "Статистика страны не найдена");
    return jsonOk(item);
  } catch (error) {
    return jsonError(error);
  }
}
