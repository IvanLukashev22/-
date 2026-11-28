import {
  assertWriteAccess,
  authenticateRequest,
  jsonError,
  jsonOk,
  logAiAction,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { getRequestId } from "@/lib/route-utils";

export async function POST(req: Request) {
  try {
    const ctx = await authenticateRequest(req);
    assertWriteAccess(ctx);
    const requestId = getRequestId(req);

    const [
      activities,
      tasks,
      deals,
      expenses,
      subscriptions,
      salaryPayments,
      employees,
      contacts,
      companies,
    ] = await prisma.$transaction([
      prisma.activity.deleteMany({ where: { isDemo: true } }),
      prisma.task.deleteMany({ where: { isDemo: true } }),
      prisma.deal.deleteMany({ where: { isDemo: true } }),
      prisma.expense.deleteMany({ where: { isDemo: true } }),
      prisma.subscription.deleteMany({ where: { isDemo: true } }),
      prisma.salaryPayment.deleteMany({ where: { isDemo: true } }),
      prisma.employee.deleteMany({ where: { isDemo: true } }),
      prisma.contact.deleteMany({ where: { isDemo: true } }),
      prisma.company.deleteMany({ where: { isDemo: true } }),
    ]);

    const result = {
      deleted: {
        activities: activities.count,
        tasks: tasks.count,
        deals: deals.count,
        expenses: expenses.count,
        subscriptions: subscriptions.count,
        salaryPayments: salaryPayments.count,
        employees: employees.count,
        contacts: contacts.count,
        companies: companies.count,
      },
    };

    await logAiAction({
      ctx,
      action: "clear_demo_data",
      tool: "POST /api/v1/demo/clear",
      requestId,
      result,
    });

    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}
