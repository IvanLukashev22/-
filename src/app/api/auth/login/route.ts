import { loginWithCredentials } from "@/lib/auth";
import { ApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { loginSchema } from "@/lib/validators";

export async function POST(req: Request) {
  try {
    const body = await parseBody(req, loginSchema);
    const user = await loginWithCredentials(body.email, body.password);
    if (!user) throw new ApiError(401, "Неверный email или пароль");
    return jsonOk(user);
  } catch (error) {
    return jsonError(error);
  }
}
