# Подключение MCP Server Tolkapak CRM

## Требования

- Node.js 20+
- Запущенная CRM (`npm run dev` или `npm start`)
- API-ключ с правами `READ_WRITE` или `AUTONOMOUS` (Настройки → Интеграции)

## Запуск

```bash
export TOLKAPAK_API_URL=http://localhost:3000
export TOLKAPAK_API_KEY=tkp_your_key
npm run mcp
```

Сервер работает по stdio (стандарт MCP).

## Claude Desktop

Добавьте в `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "tolkapak-crm": {
      "command": "npx",
      "args": ["tsx", "/absolute/path/to/tolkapak-crm/mcp/server.ts"],
      "env": {
        "TOLKAPAK_API_URL": "http://localhost:3000",
        "TOLKAPAK_API_KEY": "tkp_your_key"
      }
    }
  }
}
```

## Инструменты

Чтение: `search_companies`, `get_company`, `get_company_history`, `search_contacts`, `get_tasks`, `get_deals`, `get_country_statistics`, `get_financial_statistics`, `get_followup_queue`, `get_overdue_followups`.

Запись: `create_company`, `update_company`, `create_contact`, `create_activity`, `create_task`, `create_deal`, `create_expense`, `create_subscription`, `create_followup`, `complete_followup`, `cancel_followup`.

Аналитика: `analyze_company`, `analyze_country`, `generate_followup_recommendations`, `generate_sales_report`, `generate_expense_report`, `analyze_followup_performance`.

Все инструменты используют те же `/api/v1` сервисы, что и UI.
