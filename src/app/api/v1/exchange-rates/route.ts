import { z } from "zod";
import {
  ApiError,
  assertWriteAccess,
  authenticateRequest,
  getSearchParams,
  jsonError,
  jsonOk,
  logAiAction,
  parseBody,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { getRequestId, parsePagination } from "@/lib/route-utils";

const exchangeRateSchema = z.object({
  currencyId: z.string().optional(),
  currencyCode: z.string().optional(),
  baseCurrency: z.string().default("EUR"),
  rate: z.number().positive("Курс должен быть положительным").or(z.string()),
  effectiveAt: z.string().optional(),
});

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const sp = getSearchParams(req);
    const { page, limit, skip, take } = parsePagination(sp);
    const currencyId = sp.get("currencyId") || undefined;
    const currencyCode = sp.get("currencyCode") || undefined;
    const baseCurrency = sp.get("baseCurrency") || undefined;

    const where = {
      ...(currencyId ? { currencyId } : {}),
      ...(currencyCode ? { currency: { code: currencyCode.toUpperCase() } } : {}),
      ...(baseCurrency ? { baseCurrency } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.exchangeRate.findMany({
        where,
        include: { currency: true },
        orderBy: { effectiveAt: "desc" },
        skip,
        take,
      }),
      prisma.exchangeRate.count({ where }),
    ]);

    return jsonOk({ items, total, page, limit });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);
    const body = await parseBody(req, exchangeRateSchema);
    const requestId = getRequestId(req);

    let currencyId = body.currencyId;
    if (!currencyId && body.currencyCode) {
      const currency = await prisma.currency.findUnique({
        where: { code: body.currencyCode.toUpperCase() },
      });
      if (!currency) throw new ApiError(404, "Валюта не найдена");
      currencyId = currency.id;
    }
    if (!currencyId) throw new ApiError(400, "Укажите currencyId или currencyCode");

    const rate = await prisma.exchangeRate.create({
      data: {
        currencyId,
        baseCurrency: body.baseCurrency || "EUR",
        rate: body.rate,
        effectiveAt: body.effectiveAt ? new Date(body.effectiveAt) : new Date(),
      },
      include: { currency: true },
    });

    await logAiAction({
      ctx,
      action: "create_exchange_rate",
      tool: "POST /api/v1/exchange-rates",
      requestId,
      payload: body,
      result: { id: rate.id },
    });

    return jsonOk(rate, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
