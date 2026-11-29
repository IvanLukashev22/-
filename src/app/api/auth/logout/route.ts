import { destroySession } from "@/lib/auth";
import { jsonError, jsonOk } from "@/lib/api";

export async function POST() {
  try {
    await destroySession();
    return jsonOk({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
