import { getSession } from "@/lib/auth";
import { ApiError, jsonError, jsonOk } from "@/lib/api";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) throw new ApiError(401, "Требуется авторизация");
    return jsonOk(session);
  } catch (error) {
    return jsonError(error);
  }
}
