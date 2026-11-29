#!/usr/bin/env node
/**
 * Tolkapak CRM MCP Server
 * Connects Claude / MCP clients to the CRM REST API.
 *
 * Env:
 *   TOLKAPAK_API_URL  — default http://localhost:3000
 *   TOLKAPAK_API_KEY  — API key with prefix tkp_
 */
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { randomUUID } from "crypto";

const BASE = process.env.TOLKAPAK_API_URL || "http://localhost:3000";
const API_KEY = process.env.TOLKAPAK_API_KEY || "";

async function api(path: string, init?: RequestInit) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Request-Id": randomUUID(),
    ...(init?.headers as Record<string, string>),
  };
  if (API_KEY) headers["X-Api-Key"] = API_KEY;
  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  const json = await res.json();
  if (!res.ok || json.success === false) {
    throw new Error(json.error || `HTTP ${res.status}`);
  }
  return json.data ?? json;
}

const tools = [
  {
    name: "search_companies",
    description: "Поиск компаний по названию, стране, статусу или email",
    inputSchema: {
      type: "object",
      properties: {
        q: { type: "string" },
        countryId: { type: "string" },
        status: { type: "string" },
        priority: { type: "string" },
      },
    },
  },
  {
    name: "get_company",
    description: "Получить компанию по ID со связанными данными",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  },
  {
    name: "get_company_history",
    description: "История коммуникаций компании (Timeline)",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  },
  {
    name: "search_contacts",
    description: "Поиск контактов",
    inputSchema: { type: "object", properties: { q: { type: "string" }, companyId: { type: "string" } } },
  },
  {
    name: "get_contact",
    description: "Получить контакт",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  },
  {
    name: "get_tasks",
    description: "Список задач / Follow-up",
    inputSchema: {
      type: "object",
      properties: {
        status: { type: "string" },
        companyId: { type: "string" },
        isFollowUp: { type: "boolean" },
      },
    },
  },
  {
    name: "get_deals",
    description: "Список сделок",
    inputSchema: { type: "object", properties: { stage: { type: "string" }, companyId: { type: "string" } } },
  },
  {
    name: "get_country_statistics",
    description: "Статистика по стране или всем странам",
    inputSchema: { type: "object", properties: { id: { type: "string" } } },
  },
  {
    name: "get_financial_statistics",
    description: "Финансовая статистика расходов и подписок",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "create_company",
    description: "Создать компанию (и опционально контакт)",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        countryId: { type: "string" },
        city: { type: "string" },
        website: { type: "string" },
        email: { type: "string" },
        status: { type: "string" },
        priority: { type: "string" },
        contactFirstName: { type: "string" },
        contactLastName: { type: "string" },
        contactTitle: { type: "string" },
        contactEmail: { type: "string" },
      },
      required: ["name", "countryId"],
    },
  },
  {
    name: "update_company",
    description: "Обновить компанию",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" }, data: { type: "object" } },
      required: ["id", "data"],
    },
  },
  {
    name: "create_contact",
    description: "Создать контакт",
    inputSchema: {
      type: "object",
      properties: {
        companyId: { type: "string" },
        firstName: { type: "string" },
        lastName: { type: "string" },
        title: { type: "string" },
        email: { type: "string" },
        linkedinUrl: { type: "string" },
        isPrimary: { type: "boolean" },
      },
      required: ["companyId", "firstName", "lastName"],
    },
  },
  {
    name: "create_activity",
    description: "Записать коммуникацию в Timeline; может создать Follow-up",
    inputSchema: {
      type: "object",
      properties: {
        companyId: { type: "string" },
        type: { type: "string" },
        channel: { type: "string" },
        subject: { type: "string" },
        description: { type: "string" },
        result: { type: "string" },
        createFollowUp: { type: "boolean" },
        followUpDays: { type: "number" },
        occurredAt: { type: "string" },
      },
      required: ["companyId", "type", "channel"],
    },
  },
  {
    name: "update_activity",
    description: "Обновить активность",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" }, data: { type: "object" } },
      required: ["id", "data"],
    },
  },
  {
    name: "create_task",
    description: "Создать задачу или Follow-up",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        companyId: { type: "string" },
        dueAt: { type: "string" },
        type: { type: "string" },
        priority: { type: "string" },
        isFollowUp: { type: "boolean" },
        description: { type: "string" },
      },
      required: ["title", "dueAt"],
    },
  },
  {
    name: "update_task",
    description: "Обновить задачу",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" }, data: { type: "object" } },
      required: ["id", "data"],
    },
  },
  {
    name: "create_deal",
    description: "Создать сделку",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        companyId: { type: "string" },
        amount: { type: "number" },
        currency: { type: "string" },
        stage: { type: "string" },
      },
      required: ["title", "companyId", "amount"],
    },
  },
  {
    name: "update_deal",
    description: "Обновить сделку",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" }, data: { type: "object" } },
      required: ["id", "data"],
    },
  },
  {
    name: "create_expense",
    description: "Создать расход",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        categoryId: { type: "string" },
        amount: { type: "number" },
        currency: { type: "string" },
        paidAt: { type: "string" },
        type: { type: "string" },
      },
      required: ["title", "categoryId", "amount", "paidAt"],
    },
  },
  {
    name: "create_subscription",
    description: "Создать подписку",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        amount: { type: "number" },
        currency: { type: "string" },
        period: { type: "string" },
        nextPaymentAt: { type: "string" },
        categoryId: { type: "string" },
      },
      required: ["name", "amount", "nextPaymentAt"],
    },
  },
  {
    name: "update_subscription",
    description: "Обновить подписку",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" }, data: { type: "object" } },
      required: ["id", "data"],
    },
  },
  {
    name: "analyze_company",
    description: "Краткий анализ компании на основе истории",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  },
  {
    name: "analyze_country",
    description: "Анализ эффективности страны",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  },
  {
    name: "analyze_communication_history",
    description: "Анализ коммуникаций компании",
    inputSchema: { type: "object", properties: { companyId: { type: "string" } }, required: ["companyId"] },
  },
  {
    name: "generate_followup_recommendations",
    description: "Рекомендации по Follow-up",
    inputSchema: { type: "object", properties: { companyId: { type: "string" } } },
  },
  {
    name: "generate_sales_report",
    description: "Отчёт по продажам / dashboard analytics",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "generate_expense_report",
    description: "Финансовый отчёт",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_followup_queue",
    description: "Очередь Smart Follow-up Control",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_overdue_followups",
    description: "Просроченные Follow-up",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "create_followup",
    description: "Создать Follow-up задачу",
    inputSchema: {
      type: "object",
      properties: {
        companyId: { type: "string" },
        dueAt: { type: "string" },
        title: { type: "string" },
        priority: { type: "string" },
      },
      required: ["companyId", "dueAt"],
    },
  },
  {
    name: "update_followup",
    description: "Обновить Follow-up",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" }, data: { type: "object" } },
      required: ["id", "data"],
    },
  },
  {
    name: "complete_followup",
    description: "Отметить Follow-up выполненным",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  },
  {
    name: "cancel_followup",
    description: "Отменить Follow-up",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  },
  {
    name: "analyze_followup_performance",
    description: "Аналитика эффективности Follow-up",
    inputSchema: { type: "object", properties: {} },
  },
] as const;

async function handleTool(name: string, args: Record<string, unknown>) {
  switch (name) {
    case "search_companies": {
      const q = new URLSearchParams();
      Object.entries(args).forEach(([k, v]) => v != null && q.set(k, String(v)));
      return api(`/api/v1/companies?${q}`);
    }
    case "get_company":
      return api(`/api/v1/companies/${args.id}`);
    case "get_company_history": {
      const data = await api(`/api/v1/activities?companyId=${args.id}`);
      return data;
    }
    case "search_contacts": {
      const q = new URLSearchParams();
      Object.entries(args).forEach(([k, v]) => v != null && q.set(k, String(v)));
      return api(`/api/v1/contacts?${q}`);
    }
    case "get_contact":
      return api(`/api/v1/contacts/${args.id}`);
    case "get_tasks": {
      const q = new URLSearchParams();
      Object.entries(args).forEach(([k, v]) => v != null && q.set(k, String(v)));
      return api(`/api/v1/tasks?${q}`);
    }
    case "get_deals": {
      const q = new URLSearchParams();
      Object.entries(args).forEach(([k, v]) => v != null && q.set(k, String(v)));
      return api(`/api/v1/deals?${q}`);
    }
    case "get_country_statistics":
      if (args.id) return api(`/api/v1/countries/${args.id}/statistics`);
      return api(`/api/v1/analytics/countries`);
    case "get_financial_statistics":
      return api(`/api/v1/finance/statistics`);
    case "create_company":
      return api(`/api/v1/companies`, { method: "POST", body: JSON.stringify(args) });
    case "update_company":
      return api(`/api/v1/companies/${args.id}`, { method: "PATCH", body: JSON.stringify(args.data) });
    case "create_contact":
      return api(`/api/v1/contacts`, { method: "POST", body: JSON.stringify(args) });
    case "create_activity":
      return api(`/api/v1/activities`, { method: "POST", body: JSON.stringify(args) });
    case "update_activity":
      return api(`/api/v1/activities/${args.id}`, { method: "PATCH", body: JSON.stringify(args.data) });
    case "create_task":
      return api(`/api/v1/tasks`, { method: "POST", body: JSON.stringify(args) });
    case "update_task":
      return api(`/api/v1/tasks/${args.id}`, { method: "PATCH", body: JSON.stringify(args.data) });
    case "create_deal":
      return api(`/api/v1/deals`, { method: "POST", body: JSON.stringify(args) });
    case "update_deal":
      return api(`/api/v1/deals/${args.id}`, { method: "PATCH", body: JSON.stringify(args.data) });
    case "create_expense":
      return api(`/api/v1/expenses`, { method: "POST", body: JSON.stringify(args) });
    case "create_subscription":
      return api(`/api/v1/subscriptions`, { method: "POST", body: JSON.stringify(args) });
    case "update_subscription":
      return api(`/api/v1/subscriptions/${args.id}`, { method: "PATCH", body: JSON.stringify(args.data) });
    case "analyze_company": {
      const company = await api(`/api/v1/companies/${args.id}`);
      const activities = await api(`/api/v1/activities?companyId=${args.id}`);
      return {
        company,
        activityCount: Array.isArray(activities) ? activities.length : activities?.items?.length,
        note: "Анализ основан на фактических данных CRM. Интерпретацию выполняет AI-клиент.",
      };
    }
    case "analyze_country":
      return api(`/api/v1/countries/${args.id}/statistics`);
    case "analyze_communication_history":
      return api(`/api/v1/activities?companyId=${args.companyId}`);
    case "generate_followup_recommendations": {
      const queue = await api(`/api/v1/followup/queue`);
      if (args.companyId) {
        return {
          queue,
          focusCompanyId: args.companyId,
          note: "Рекомендации формируются AI на основе очереди и истории.",
        };
      }
      return queue;
    }
    case "generate_sales_report":
      return api(`/api/v1/analytics/dashboard`);
    case "generate_expense_report":
      return api(`/api/v1/finance/statistics`);
    case "get_followup_queue":
      return api(`/api/v1/followup/queue`);
    case "get_overdue_followups": {
      const queue = await api(`/api/v1/followup/queue`);
      return queue.overdue ?? queue;
    }
    case "create_followup":
      return api(`/api/v1/tasks`, {
        method: "POST",
        body: JSON.stringify({
          title: args.title || "Follow-up",
          companyId: args.companyId,
          dueAt: args.dueAt,
          priority: args.priority || "MID",
          type: "FOLLOW_UP",
          isFollowUp: true,
        }),
      });
    case "update_followup":
      return api(`/api/v1/tasks/${args.id}`, { method: "PATCH", body: JSON.stringify(args.data) });
    case "complete_followup":
      return api(`/api/v1/tasks/${args.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "DONE" }),
      });
    case "cancel_followup":
      return api(`/api/v1/tasks/${args.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "CANCELLED" }),
      });
    case "analyze_followup_performance": {
      const queue = await api(`/api/v1/followup/queue`);
      return {
        today: queue.today?.length ?? 0,
        overdue: queue.overdue?.length ?? 0,
        upcoming: queue.upcoming?.length ?? 0,
        completed: queue.completed?.length ?? 0,
        cancelled: queue.cancelled?.length ?? 0,
        formulaNote: "Показатели рассчитаны по задачам isFollowUp=true",
      };
    }
    default:
      throw new Error(`Неизвестный инструмент: ${name}`);
  }
}

async function main() {
  const server = new Server({ name: "tolkapak-crm", version: "1.0.0" }, { capabilities: { tools: {} } });

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: tools.map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema,
    })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    try {
      const result = await handleTool(request.params.name, (request.params.arguments || {}) as Record<string, unknown>);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      return {
        isError: true,
        content: [{ type: "text", text: error instanceof Error ? error.message : "Ошибка" }],
      };
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
