import { authenticateRequest, jsonError, jsonOk } from "@/lib/api";
import { getFollowUpQueue } from "@/lib/followup";

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const queue = await getFollowUpQueue();
    return jsonOk(queue);
  } catch (error) {
    return jsonError(error);
  }
}
