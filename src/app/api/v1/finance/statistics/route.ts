import {
  authenticateRequest,
  getSearchParams,
  jsonError,
  jsonOk,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { sumInBase } from "@/lib/finance";
import { parsePeriod } from "@/lib/route-utils";

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const sp = getSearchParams(req);
    const period = parsePeriod(sp);

    const paidAtWhere =
      period.from || period.to
        ? {
            paidAt: {
              ...(period.from ? { gte: period.from } : {}),
              ...(period.to ? { lte: period.to } : {}),
            },
          }
        : {};

    const [expenses, subscriptions, salaryPayments, categories] = await Promise.all([
      prisma.expense.findMany({ where: paidAtWhere }),
      prisma.subscription.findMany({ where: { status: "ACTIVE" } }),
      prisma.salaryPayment.findMany({
        where: {
          ...(period.from || period.to
            ? {
                OR: [
                  paidAtWhere,
                  {
                    createdAt: {
                      ...(period.from ? { gte: period.from } : {}),
                      ...(period.to ? { lte: period.to } : {}),
                    },
                  },
                ],
              }
            : {}),
        },
      }),
      prisma.expenseCategory.findMany({
        include: {
          expenses: { where: paidAtWhere },
        },
      }),
    ]);

    const expenseSum = await sumInBase(
      expenses.map((e) => ({ amount: e.amount, currency: e.currency, date: e.paidAt })),
    );
    const subscriptionMonthly = await sumInBase(
      subscriptions.map((s) => ({ amount: s.amount, currency: s.currency })),
    );
    const salarySum = await sumInBase(
      salaryPayments.map((p) => ({
        amount: Number(p.amount) + Number(p.bonus),
        currency: p.currency,
        date: p.paidAt || undefined,
      })),
    );

    const byCategory = await Promise.all(
      categories.map(async (cat) => {
        const sum = await sumInBase(
          cat.expenses.map((e) => ({
            amount: e.amount,
            currency: e.currency,
            date: e.paidAt,
          })),
        );
        return {
          id: cat.id,
          name: cat.name,
          total: sum.total,
          missing: sum.missing,
          count: cat.expenses.length,
        };
      }),
    );

    return jsonOk({
      base: expenseSum.base,
      expenses: {
        total: expenseSum.total,
        missingRates: expenseSum.missing,
        count: expenses.length,
      },
      subscriptions: {
        activeMonthly: subscriptionMonthly.total,
        missingRates: subscriptionMonthly.missing,
        count: subscriptions.length,
      },
      salaries: {
        total: salarySum.total,
        missingRates: salarySum.missing,
        count: salaryPayments.length,
      },
      byCategory: byCategory.filter((c) => c.count > 0).sort((a, b) => b.total - a.total),
      grandTotal: expenseSum.total + salarySum.total,
    });
  } catch (error) {
    return jsonError(error);
  }
}
