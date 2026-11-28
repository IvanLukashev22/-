# Права AI-агентов

## Роли пользователей CRM

- `ADMIN` — полный доступ, управление ключами и финансами
- `MANAGER` — работа с лидами, задачами, сделками
- `VIEWER` — только чтение

## Права API-ключа

Поле `permissions` (JSON) может ограничивать отдельные действия, например:

```json
{
  "companies.write": true,
  "activities.write": true,
  "tasks.write": true,
  "finance.write": false,
  "companies.delete": false
}
```

## Follow-up

Массовое создание/отмена Follow-up через AI требует плана действий и подтверждения, если не включён `AUTONOMOUS` с соответствующим permission.
