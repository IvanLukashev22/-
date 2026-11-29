# Tolkapak CRM — REST API v1

Базовый URL: `https://<host>/api/v1`

## Аутентификация

1. **Сессия браузера** — cookie `tolkapak_session` после `POST /api/auth/login`.
2. **API-ключ** — заголовок `X-Api-Key: tkp_...` или `Authorization: Bearer tkp_...`.

Режимы ключа: `READ_ONLY`, `READ_WRITE`, `AUTONOMOUS`.

Идемпотентность: заголовок `Idempotency-Key` для POST/PATCH.

Трассировка AI: `X-Request-Id`.

## Основные ресурсы

| Метод | Путь | Описание |
|-------|------|----------|
| GET/POST | `/companies` | Список / создание |
| GET/PATCH/DELETE | `/companies/:id` | Карточка |
| GET/POST | `/contacts` | Контакты |
| GET/POST | `/activities` | Timeline |
| GET/POST | `/tasks` | Задачи и Follow-up |
| GET/POST | `/deals` | Сделки |
| GET | `/countries` | Страны |
| GET | `/countries/:id/statistics` | Статистика страны |
| GET/POST | `/expenses` | Расходы |
| GET/POST | `/subscriptions` | Подписки |
| GET | `/finance/statistics` | Финансовая аналитика |
| GET | `/analytics/dashboard` | Dashboard |
| GET | `/analytics/countries` | Эффективность стран |
| GET | `/followup/queue` | Smart Follow-up |
| GET/PUT | `/followup/settings` | Настройки Follow-up |
| GET | `/search?q=` | Глобальный поиск |
| GET/POST | `/api-keys` | API-ключи |
| GET | `/ai-logs` | Журнал AI |
| GET/POST | `/webhooks` | Webhooks |
| GET | `/openapi` | OpenAPI JSON |

## Пример

```bash
curl -X POST "$HOST/api/v1/companies" \
  -H "X-Api-Key: tkp_..." \
  -H "Content-Type: application/json" \
  -d '{"name":"ABC GmbH","countryId":"<id>","priority":"HIGH"}'
```

Ответ:

```json
{ "success": true, "data": { "id": "...", "name": "ABC GmbH" } }
```

Ошибки:

```json
{ "success": false, "error": "Описание", "details": {} }
```
