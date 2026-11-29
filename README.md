# Tolkapak CRM

Международная B2B CRM для компании Tolkapak: компании, контакты, Timeline коммуникаций, Follow-up, сделки, аналитика по странам и финансовый учёт.

UI на русском. Дизайн: чёрная навигация, лаймовые акценты `#D9F65A`, крупные скругления.

## Стек

- Next.js 15 + React + TypeScript
- Tailwind CSS
- PostgreSQL + Prisma
- Zod, Recharts, Lucide
- MCP Server для Claude / AI-агентов

## Локальный запуск (изучение проекта)

Нужны **Node.js 20+** и **PostgreSQL 14+**.

```bash
git clone https://github.com/IvanLukashev22/-.git tolkapak-crm
cd tolkapak-crm
git checkout cursor/tolkapak-crm-e0a7

# Создайте БД (пример для локального Postgres)
createdb tolkapak   # или через psql / Docker

cp .env.example .env
# Заполните DATABASE_URL, NEXTAUTH_SECRET, AUTH_DEMO_EMAIL, AUTH_DEMO_PASSWORD

npm install
npx prisma migrate dev
npm run db:seed
npm run dev
```

Откройте http://localhost:3000 и войдите с email/паролем, которые задали в `.env`.

### Docker Postgres (если нет локального)

```bash
docker run --name tolkapak-pg -e POSTGRES_USER=tolkapak -e POSTGRES_PASSWORD=tolkapak -e POSTGRES_DB=tolkapak -p 5432:5432 -d postgres:16
```

Затем в `.env`:

```
DATABASE_URL="postgresql://tolkapak:tolkapak@localhost:5432/tolkapak?schema=public"
```

## Скрипты

| Команда | Описание |
|---------|----------|
| `npm run dev` | Dev-сервер |
| `npm run build` | Production build (+ migrate) |
| `npm run db:seed` | Тестовые данные (нужны AUTH_DEMO_*) |
| `npm run mcp` | MCP Server (stdio) |
| `npm test` | Unit-тесты |

Повторный seed с очисткой: `SEED_FORCE=1 npm run db:seed`.

## AI / Claude

См. папку [`docs/ai-integration/`](docs/ai-integration/):

- REST API `/api/v1` + OpenAPI `/api/v1/openapi`
- API-ключи в **Настройки → Интеграции**
- MCP: `TOLKAPAK_API_URL` + `TOLKAPAK_API_KEY` → `npm run mcp`

Опционально: `ANTHROPIC_API_KEY` для встроенных AI-подсказок (без ключа CRM работает полностью).

## Модули

1. Dashboard и глобальный поиск  
2. Компании / карточка / Timeline  
3. Контакты, лиды, активность  
4. Задачи + Smart Follow-up Control  
5. Сделки (Kanban)  
6. Страны и аналитика эффективности  
7. Финансы: расходы, подписки, зарплаты, валюты  
8. Настройки, API-ключи, webhooks, журнал AI  

## Структура (куда смотреть)

| Путь | Что внутри |
|------|------------|
| `prisma/schema.prisma` | Модель данных |
| `prisma/seed.ts` | Демо-данные |
| `src/app/(app)/` | Страницы CRM |
| `src/app/api/v1/` | REST API |
| `src/components/` | UI shell и виджеты |
| `src/lib/` | Auth, finance, follow-up, analytics |
| `mcp/server.ts` | MCP для AI-агентов |
| `docs/ai-integration/` | Документация AI |

## Развёртывание

Совместимо с Vercel / Cursor Apps + managed PostgreSQL. Задайте `DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, а для первичного seed — `AUTH_DEMO_EMAIL` и `AUTH_DEMO_PASSWORD`.
