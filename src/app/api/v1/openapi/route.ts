import { jsonOk } from "@/lib/api";

const openApi = {
  openapi: "3.0.3",
  info: {
    title: "Tolkapak CRM API",
    version: "1.0.0",
    description: "REST API для CRM Tolkapak. Авторизация через cookie-сессию или заголовок X-API-Key.",
  },
  servers: [{ url: "/api" }],
  components: {
    securitySchemes: {
      ApiKeyAuth: { type: "apiKey", in: "header", name: "X-API-Key" },
      CookieAuth: { type: "apiKey", in: "cookie", name: "tolkapak_session" },
    },
  },
  security: [{ ApiKeyAuth: [] }, { CookieAuth: [] }],
  paths: {
    "/auth/login": {
      post: {
        summary: "Вход",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "password"],
                properties: {
                  email: { type: "string", format: "email" },
                  password: { type: "string" },
                },
              },
            },
          },
        },
        responses: { "200": { description: "Успешный вход" } },
      },
    },
    "/auth/logout": {
      post: { summary: "Выход", security: [], responses: { "200": { description: "OK" } } },
    },
    "/auth/me": {
      get: { summary: "Текущий пользователь", responses: { "200": { description: "Сессия" } } },
    },
    "/v1/companies": {
      get: {
        summary: "Список компаний",
        parameters: [
          { name: "q", in: "query", schema: { type: "string" } },
          { name: "countryId", in: "query", schema: { type: "string" } },
          { name: "status", in: "query", schema: { type: "string" } },
          { name: "priority", in: "query", schema: { type: "string" } },
          { name: "sort", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer" } },
          { name: "limit", in: "query", schema: { type: "integer" } },
        ],
        responses: { "200": { description: "Список" } },
      },
      post: { summary: "Создать компанию", responses: { "201": { description: "Создано" } } },
    },
    "/v1/companies/{id}": {
      get: { summary: "Компания", responses: { "200": { description: "OK" } } },
      patch: { summary: "Обновить компанию", responses: { "200": { description: "OK" } } },
      delete: {
        summary: "Удалить компанию",
        parameters: [
          { name: "confirm", in: "query", required: true, schema: { type: "string", enum: ["1", "true"] } },
        ],
        responses: { "200": { description: "Удалено" } },
      },
    },
    "/v1/companies/{id}/export": {
      get: { summary: "Экспорт компании", responses: { "200": { description: "JSON экспорт" } } },
    },
    "/v1/companies/import": {
      post: { summary: "Импорт компаний", responses: { "201": { description: "Импортировано" } } },
    },
    "/v1/companies/bulk-status": {
      post: { summary: "Массовое изменение статусов", responses: { "200": { description: "OK" } } },
    },
    "/v1/contacts": {
      get: { summary: "Список контактов", responses: { "200": { description: "OK" } } },
      post: { summary: "Создать контакт", responses: { "201": { description: "OK" } } },
    },
    "/v1/contacts/{id}": {
      patch: { summary: "Обновить контакт", responses: { "200": { description: "OK" } } },
      delete: { summary: "Удалить контакт", responses: { "200": { description: "OK" } } },
    },
    "/v1/activities": {
      get: { summary: "Список активностей", responses: { "200": { description: "OK" } } },
      post: {
        summary: "Создать активность",
        description:
          "EMAIL_SENT/LINKEDIN_SENT обновляют статус, outreachCount, lastContactAt и создают Follow-up. EMAIL_RECEIVED/LINKEDIN_RECEIVED ставят REPLY_RECEIVED и закрывают Follow-up.",
        responses: { "201": { description: "OK" } },
      },
    },
    "/v1/activities/{id}": {
      patch: { summary: "Обновить активность", responses: { "200": { description: "OK" } } },
    },
    "/v1/tasks": {
      get: { summary: "Список задач", responses: { "200": { description: "OK" } } },
      post: { summary: "Создать задачу", responses: { "201": { description: "OK" } } },
    },
    "/v1/tasks/{id}": {
      patch: { summary: "Обновить задачу", responses: { "200": { description: "OK" } } },
      delete: { summary: "Удалить задачу", responses: { "200": { description: "OK" } } },
    },
    "/v1/deals": {
      get: { summary: "Список сделок", responses: { "200": { description: "OK" } } },
      post: { summary: "Создать сделку", responses: { "201": { description: "OK" } } },
    },
    "/v1/deals/{id}": {
      patch: { summary: "Обновить сделку", responses: { "200": { description: "OK" } } },
      delete: { summary: "Удалить сделку", responses: { "200": { description: "OK" } } },
    },
    "/v1/countries": {
      get: { summary: "Список стран", responses: { "200": { description: "OK" } } },
    },
    "/v1/countries/{id}": {
      get: {
        summary: "Страна с компаниями/контактами/задачами/сделками",
        responses: { "200": { description: "OK" } },
      },
    },
    "/v1/countries/{id}/statistics": {
      get: { summary: "Статистика по стране", responses: { "200": { description: "OK" } } },
    },
    "/v1/expenses": {
      get: { summary: "Список расходов", responses: { "200": { description: "OK" } } },
      post: { summary: "Создать расход", responses: { "201": { description: "OK" } } },
    },
    "/v1/expenses/{id}": {
      patch: { summary: "Обновить расход", responses: { "200": { description: "OK" } } },
      delete: { summary: "Удалить расход", responses: { "200": { description: "OK" } } },
    },
    "/v1/subscriptions": {
      get: { summary: "Список подписок", responses: { "200": { description: "OK" } } },
      post: { summary: "Создать подписку", responses: { "201": { description: "OK" } } },
    },
    "/v1/subscriptions/{id}": {
      patch: { summary: "Обновить подписку", responses: { "200": { description: "OK" } } },
      delete: { summary: "Удалить подписку", responses: { "200": { description: "OK" } } },
    },
    "/v1/employees": {
      get: { summary: "Список сотрудников", responses: { "200": { description: "OK" } } },
      post: { summary: "Создать сотрудника", responses: { "201": { description: "OK" } } },
    },
    "/v1/salaries": {
      get: { summary: "Список выплат", responses: { "200": { description: "OK" } } },
      post: { summary: "Создать выплату", responses: { "201": { description: "OK" } } },
      patch: { summary: "Обновить выплату (id в теле)", responses: { "200": { description: "OK" } } },
    },
    "/v1/finance/statistics": {
      get: { summary: "Финансовая статистика (конвертация через sumInBase)", responses: { "200": { description: "OK" } } },
    },
    "/v1/analytics/dashboard": {
      get: { summary: "Дашборд аналитики", responses: { "200": { description: "OK" } } },
    },
    "/v1/analytics/countries": {
      get: { summary: "Эффективность по странам", responses: { "200": { description: "OK" } } },
    },
    "/v1/analytics/activities": {
      get: { summary: "Серия активностей", responses: { "200": { description: "OK" } } },
    },
    "/v1/followup/queue": {
      get: { summary: "Очередь Follow-up", responses: { "200": { description: "OK" } } },
    },
    "/v1/followup/settings": {
      get: { summary: "Настройки Follow-up", responses: { "200": { description: "OK" } } },
      put: { summary: "Обновить настройки Follow-up", responses: { "200": { description: "OK" } } },
    },
    "/v1/search": {
      get: {
        summary: "Глобальный поиск",
        parameters: [{ name: "q", in: "query", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "OK" } },
      },
    },
    "/v1/notifications": {
      get: { summary: "Уведомления", responses: { "200": { description: "OK" } } },
      patch: { summary: "Отметить прочитанными", responses: { "200": { description: "OK" } } },
    },
    "/v1/api-keys": {
      get: { summary: "Список API-ключей", responses: { "200": { description: "OK" } } },
      post: { summary: "Создать API-ключ", responses: { "201": { description: "Ключ (сырой только один раз)" } } },
    },
    "/v1/api-keys/{id}": {
      delete: { summary: "Отозвать API-ключ", responses: { "200": { description: "OK" } } },
    },
    "/v1/ai-logs": {
      get: { summary: "Журнал AI-действий", responses: { "200": { description: "OK" } } },
    },
    "/v1/webhooks": {
      get: { summary: "Список webhooks", responses: { "200": { description: "OK" } } },
      post: { summary: "Создать webhook", responses: { "201": { description: "OK" } } },
    },
    "/v1/settings": {
      get: { summary: "Настройки", responses: { "200": { description: "OK" } } },
      put: { summary: "Обновить настройки", responses: { "200": { description: "OK" } } },
    },
    "/v1/demo/clear": {
      post: { summary: "Удалить demo-данные (isDemo=true)", responses: { "200": { description: "OK" } } },
    },
    "/v1/currencies": {
      get: { summary: "Список валют", responses: { "200": { description: "OK" } } },
    },
    "/v1/exchange-rates": {
      get: { summary: "Курсы валют", responses: { "200": { description: "OK" } } },
      post: { summary: "Добавить курс", responses: { "201": { description: "OK" } } },
    },
    "/v1/openapi": {
      get: { summary: "Эта OpenAPI-схема", security: [], responses: { "200": { description: "OpenAPI JSON" } } },
    },
  },
};

export async function GET() {
  return jsonOk(openApi);
}
