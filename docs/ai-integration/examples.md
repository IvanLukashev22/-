# Примеры запросов Claude → Tolkapak CRM

## Создать компанию и Follow-up

```bash
# 1. Найти страну
curl -s "$HOST/api/v1/countries" -H "X-Api-Key: $KEY"

# 2. Создать компанию
curl -s -X POST "$HOST/api/v1/companies" \
  -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"name":"ABC GmbH","countryId":"<DE_ID>","priority":"HIGH","contactFirstName":"Hans","contactLastName":"Müller","contactTitle":"Procurement"}'

# 3. Записать LinkedIn
curl -s -X POST "$HOST/api/v1/activities" \
  -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"companyId":"<ID>","type":"LINKEDIN_SENT","channel":"LINKEDIN","subject":"Первое сообщение","description":"Короткое предложение сотрудничества","createFollowUp":true,"followUpDays":4}'
```

## Получен ответ

```bash
curl -s -X POST "$HOST/api/v1/activities" \
  -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"companyId":"<ID>","type":"EMAIL_RECEIVED","channel":"EMAIL","subject":"Re: proposal","description":"Просят презентацию","result":"positive"}'
```

Система предложит/отменит устаревшие Follow-up согласно настройкам.

## Расход Cursor

```bash
# Найти категорию через finance или expenses list, затем:
curl -s -X POST "$HOST/api/v1/expenses" \
  -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"title":"Cursor","categoryId":"<CAT>","amount":49,"currency":"EUR","paidAt":"2026-11-28T10:00:00.000Z","type":"RECURRING","vendor":"Cursor"}'
```

## MCP в чате

«Покажи Follow-up на сегодня» → `get_followup_queue`  
«Найди компании из Германии без ответа больше недели» → `search_companies` + анализ  
«Создай Follow-up для Burr & Co на послезавтра» → `create_followup`
