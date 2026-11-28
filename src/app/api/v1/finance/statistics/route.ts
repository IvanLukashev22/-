import { startOfMonth, startOfWeek, startOfYear, subMonths } from "date-fns";
import { authenticateRequest, jsonError, jsonOk } from "@/lib/api";
import { sumInBase } from "@/lib/finance";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    await authenticateRequest(req);
    const now = new Date();
    const baseCurrency = process.env.REPORTING_CURRENCY || "EUR";

    const [expenses, subscriptions, salaryPayments, allCategories] = await Promise.all([
      prisma.expense.findMany({ include: { category: true } }),
      prisma.subscription.findMany({ where: { status: "ACTIVE" } }),
      prisma.salaryPayment.findMany(),
      prisma.expenseCategory.findMany({
        orderBy: { name: "asc" },
        select: { id: true, name: true, parentId: true },
      }),
    ]);

    const week = expenses.filter((e) => e.paidAt >= startOfWeek(now, { weekStartsOn: 1 }));
    const month = expenses.filter((e) => e.paidAt >= startOfMonth(now));
    const year = expenses.filter((e) => e.paidAt >= startOfYear(now));
    const prevMonthStart = startOfMonth(subMonths(now, 1));
    const prevMonth = expenses.filter((e) => e.paidAt >= prevMonthStart && e.paidAt < startOfMonth(now));
    const recurring = expenses.filter((e) => e.type === "RECURRING");
    const oneTime = expenses.filter((e) => e.type === "ONE_TIME");
    const salariesExp = expenses.filter(
      (e) => e.category.name.includes("Зарплат") || e.category.name === "Зарплаты",
    );

    const mapSum = async (items: typeof expenses) =>
      sumInBase(items.map((e) => ({ amount: e.amount, currency: e.currency, date: e.paidAt })));

    const byCategoryMap: Record<string, number> = {};
    for (const e of month) {
      const converted = await sumInBase([{ amount: e.amount, currency: e.currency, date: e.paidAt }]);
      byCategoryMap[e.category.name] = (byCategoryMap[e.category.name] || 0) + converted.total;
    }

    const monthlySeries = [];
    for (let i = 5; i >= 0; i--) {
      const start = startOfMonth(subMonths(now, i));
      const end = startOfMonth(subMonths(now, i - 1));
      const slice = expenses.filter((e) => e.paidAt >= start && e.paidAt < end);
      const s = await mapSum(slice);
      monthlySeries.push({
        month: start.toISOString().slice(0, 7),
        total: s.total,
        missingRates: s.missing,
      });
    }

    const [
      monthSum,
      yearSum,
      weekSum,
      recurringSum,
      oneTimeSum,
      salaryExpSum,
      prevSum,
      expenseSum,
      subMonthly,
      salaryPaySum,
    ] = await Promise.all([
      mapSum(month),
      mapSum(year),
      mapSum(week),
      mapSum(recurring),
      mapSum(oneTime),
      mapSum(salariesExp),
      mapSum(prevMonth),
      mapSum(expenses),
      sumInBase(
        subscriptions
          .filter((s) => s.period === "MONTHLY")
          .map((s) => ({ amount: s.amount, currency: s.currency })),
      ),
      sumInBase(
        salaryPayments.map((p) => ({
          amount: Number(p.amount) + Number(p.bonus),
          currency: p.currency,
          date: p.paidAt || undefined,
        })),
      ),
    ]);

    const byCategory = Object.entries(byCategoryMap)
      .map(([name, total]) => ({ name, total, count: month.filter((e) => e.category.name === name).length }))
      .sort((a, b) => b.total - a.total);

    return jsonOk({
      baseCurrency,
      base: baseCurrency,
      cards: {
        month: monthSum,
        year: yearSum,
        week: weekSum,
        recurring: recurringSum,
        oneTime: oneTimeSum,
        salaries: salaryExpSum,
        subscriptionsMonth: subMonthly,
      },
      comparison: {
        currentMonth: monthSum.total,
        previousMonth: prevSum.total,
        delta: monthSum.total - prevSum.total,
      },
      byCategory,
      monthlySeries,
      categories: allCategories,
      expenses: {
        total: expenseSum.total,
        missingRates: expenseSum.missing,
        count: expenses.length,
      },
      subscriptions: {
        activeMonthly: subMonthly.total,
        missingRates: subMonthly.missing,
        count: subscriptions.length,
      },
      salaries: {
        total: salaryPaySum.total,
        missingRates: salaryPaySum.missing,
        count: salaryPayments.length,
      },
      grandTotal: expenseSum.total + salaryPaySum.total,
    });
  } catch (error) {
    return jsonError(error);
  }
}
