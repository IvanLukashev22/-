import { NextResponse } from "next/server";
import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { prisma } from "./prisma";
import { getSession, type SessionUser } from "./auth";
import type { ApiKeyMode } from "@prisma/client";
import { ZodError, type ZodSchema } from "zod";

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function jsonOk<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ success: true, data }, init);
}

export function jsonError(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { success: false, error: error.message, details: error.details },
      { status: error.status },
    );
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { success: false, error: "Ошибка валидации", details: error.flatten() },
      { status: 400 },
    );
  }
  if (error instanceof Error && error.message === "UNAUTHORIZED") {
    return NextResponse.json({ success: false, error: "Требуется авторизация" }, { status: 401 });
  }
  console.error(error);
  return NextResponse.json({ success: false, error: "Внутренняя ошибка сервера" }, { status: 500 });
}

export function hashApiKey(raw: string) {
  return createHash("sha256").update(raw).digest("hex");
}

export function generateApiKey() {
  const raw = `tkp_${randomBytes(24).toString("hex")}`;
  return { raw, hash: hashApiKey(raw), prefix: raw.slice(0, 12) };
}

export type AuthContext = {
  user?: SessionUser;
  apiKeyId?: string;
  mode?: ApiKeyMode;
  agentName?: string;
};

export async function authenticateRequest(req: Request): Promise<AuthContext> {
  const apiKeyHeader = req.headers.get("x-api-key") || req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (apiKeyHeader?.startsWith("tkp_")) {
    const keyHash = hashApiKey(apiKeyHeader);
    const key = await prisma.apiKey.findFirst({
      where: { keyHash, revokedAt: null },
      include: { user: true },
    });
    if (!key) throw new ApiError(401, "Недействительный API-ключ");
    await prisma.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } });
    return {
      apiKeyId: key.id,
      mode: key.mode,
      agentName: key.name,
      user: {
        id: key.user.id,
        email: key.user.email,
        name: key.user.name,
        role: key.user.role,
      },
    };
  }

  const session = await getSession();
  if (!session) throw new ApiError(401, "Требуется авторизация");
  return { user: session, mode: "READ_WRITE" };
}

export function assertWriteAccess(ctx: AuthContext) {
  if (ctx.mode === "READ_ONLY") {
    throw new ApiError(403, "API-ключ имеет доступ только на чтение");
  }
}

export async function parseBody<T>(req: Request, schema: ZodSchema<T>): Promise<T> {
  const body = await req.json();
  return schema.parse(body);
}

export async function checkIdempotency(req: Request) {
  const key = req.headers.get("idempotency-key");
  if (!key) return null;
  const existing = await prisma.idempotencyKey.findUnique({ where: { key } });
  if (existing && existing.expiresAt > new Date()) {
    return existing.response;
  }
  return null;
}

export async function saveIdempotency(req: Request, response: unknown) {
  const key = req.headers.get("idempotency-key");
  if (!key) return;
  await prisma.idempotencyKey.upsert({
    where: { key },
    create: {
      key,
      response: response as object,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
    update: {
      response: response as object,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });
}

export async function logAiAction(params: {
  ctx: AuthContext;
  action: string;
  tool?: string;
  requestId: string;
  payload?: unknown;
  result?: unknown;
  success?: boolean;
  error?: string;
}) {
  if (!params.ctx.apiKeyId && !params.ctx.agentName) return;
  await prisma.aiActivityLog.create({
    data: {
      apiKeyId: params.ctx.apiKeyId,
      userId: params.ctx.user?.id,
      agentName: params.ctx.agentName || "User",
      action: params.action,
      tool: params.tool,
      requestId: params.requestId,
      payload: params.payload as object | undefined,
      result: params.result as object | undefined,
      success: params.success ?? true,
      error: params.error,
    },
  });
}

export function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

export function getSearchParams(req: Request) {
  return new URL(req.url).searchParams;
}
