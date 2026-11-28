# Tolkapak CRM

Международная B2B CRM для компании Tolkapak: компании, контакты, Timeline коммуникаций, Follow-up, сделки, аналитика по странам и финансовый учёт.

UI на русском. Дизайн: чёрная навигация, лаймовые акценты `#D9F65A`, крупные скругления.

## Стек

- Next.js 15 + React + TypeScript
- Tailwind CSS
- PostgreSQL + Prisma
- Zod, Recharts, Lucide
- MCP Server для Claude / AI-агентов

## Быстрый старт

```bash
cp .env.example .env
# Укажите DATABASE_URL PostgreSQL

npm install
npx prisma migrate dev
npm run db:seed
npm run dev
```

Откройте http://localhost:3000

Демо-вход (из seed / `.env`):

- Email: `admin@tolkapak.com`
- Пароль: `Tolkapak2026!`

## Скрипты

| Команда | Описание |
|---------|----------|
| `npm run dev` | Dev-сервер |
| `npm run build` | Production build |
| `npm run db:seed` | Тестовые данные |
| `npm run mcp` | MCP Server (stdio) |
| `npm test` | Unit-тесты |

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

## Развёртывание

Совместимо с Vercel + managed PostgreSQL. Задайте `DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`.
