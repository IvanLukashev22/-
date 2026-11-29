import { prisma } from "./prisma";
import { Decimal } from "@prisma/client/runtime/library";

export async function convertToBase(
  amount: number | Decimal | string,
  currency: string,
  base = process.env.REPORTING_CURRENCY || "EUR",
  at = new Date(),
) {
  const value = typeof amount === "object" ? Number(amount.toString()) : Number(amount);
  if (currency === base) return value;

  const rateRow = await prisma.exchangeRate.findFirst({
    where: {
      currency: { code: currency },
      baseCurrency: base,
      effectiveAt: { lte: at },
    },
    orderBy: { effectiveAt: "desc" },
  });

  if (!rateRow) return null;
  return value * Number(rateRow.rate);
}

export async function sumInBase(
  items: { amount: Decimal | number | string; currency: string; date?: Date }[],
  base = process.env.REPORTING_CURRENCY || "EUR",
) {
  let total = 0;
  let missing = 0;
  for (const item of items) {
    const converted = await convertToBase(item.amount, item.currency, base, item.date);
    if (converted === null) missing += 1;
    else total += converted;
  }
  return { total, missing, base };
}
