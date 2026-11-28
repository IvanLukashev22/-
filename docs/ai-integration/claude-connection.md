# Подключение Claude к Tolkapak CRM

## Вариант A — MCP (рекомендуется)

1. Создайте API-ключ в CRM: **Настройки → Интеграции и API**.
2. Выберите режим `READ_WRITE` или `AUTONOMOUS`.
3. Сохраните секрет (показывается один раз).
4. Настройте Claude Desktop / совместимый MCP-клиент по инструкции `mcp-setup.md`.
5. Проверьте: «Покажи все Follow-up на сегодня».

## Вариант B — Прямой REST

Claude (или другой агент) вызывает HTTP API с заголовком `X-Api-Key`.

Пример сценария:

> «Сегодня написал компании ABC из Германии через LinkedIn. Сделай Follow-up на 3 декабря.»

Агент должен:

1. `GET /api/v1/companies?q=ABC`
2. При отсутствии — `POST /api/v1/companies`
3. `POST /api/v1/activities` с `type=LINKEDIN_SENT`
4. `POST /api/v1/tasks` с `isFollowUp=true` и датой

## Важно

- CRM полностью работает без Claude.
- Anthropic API-ключ нужен только если вы хотите встроенные AI-подсказки в UI (опционально, `ANTHROPIC_API_KEY` в `.env`). Без ключа рекомендации строятся правилами на данных CRM.
- Не храните секреты в фронтенде.
