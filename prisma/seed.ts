import {
  PrismaClient,
  CompanyStatus,
  Priority,
  ActivityType,
  ActivityChannel,
  DealStage,
  TaskStatus,
  TaskType,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import { addDays, subDays } from "date-fns";

const prisma = new PrismaClient();

async function main() {
  const demoPassword = process.env.AUTH_DEMO_PASSWORD?.trim();
  const demoEmail = process.env.AUTH_DEMO_EMAIL?.trim();
  if (!demoPassword || !demoEmail) {
    throw new Error(
      "Set AUTH_DEMO_EMAIL and AUTH_DEMO_PASSWORD in the environment before seeding. No default credentials are shipped.",
    );
  }
  if (demoPassword.length < 12) {
    throw new Error("AUTH_DEMO_PASSWORD must be at least 12 characters.");
  }

  const existingUsers = await prisma.user.count();
  if (existingUsers > 0 && process.env.SEED_FORCE !== "1") {
    console.log("seed: skipped (database already has users; set SEED_FORCE=1 to reset)");
    return;
  }

  await prisma.idempotencyKey.deleteMany();
  await prisma.webhookDelivery.deleteMany();
  await prisma.webhook.deleteMany();
  await prisma.aiActivityLog.deleteMany();
  await prisma.apiKey.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.attachment.deleteMany();
  await prisma.salaryPayment.deleteMany();
  await prisma.employee.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.expenseCategory.deleteMany();
  await prisma.exchangeRate.deleteMany();
  await prisma.currency.deleteMany();
  await prisma.deal.deleteMany();
  await prisma.task.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.contact.deleteMany();
  await prisma.company.deleteMany();
  await prisma.customStatus.deleteMany();
  await prisma.country.deleteMany();
  await prisma.setting.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash(demoPassword, 10);
  const admin = await prisma.user.create({
    data: {
      email: demoEmail,
      name: "Marty C.",
      passwordHash,
      role: "ADMIN",
    },
  });

  const countries = await Promise.all(
    [
      ["Германия", "DE", "🇩🇪"],
      ["Франция", "FR", "🇫🇷"],
      ["Нидерланды", "NL", "🇳🇱"],
      ["Польша", "PL", "🇵🇱"],
      ["Италия", "IT", "🇮🇹"],
      ["Испания", "ES", "🇪🇸"],
      ["Швеция", "SE", "🇸🇪"],
      ["Чехия", "CZ", "🇨🇿"],
      ["ОАЭ", "AE", "🇦🇪"],
      ["США", "US", "🇺🇸"],
    ].map(([name, code, flagEmoji]) =>
      prisma.country.create({ data: { name, code, flagEmoji } }),
    ),
  );

  const byCode = Object.fromEntries(countries.map((c) => [c.code, c]));

  const currencies = await Promise.all(
    [
      ["EUR", "Евро", "€"],
      ["USD", "Доллар США", "$"],
      ["GBP", "Фунт стерлингов", "£"],
      ["RUB", "Российский рубль", "₽"],
    ].map(([code, name, symbol]) => prisma.currency.create({ data: { code, name, symbol } })),
  );

  const rates: Record<string, number> = { EUR: 1, USD: 0.92, GBP: 1.17, RUB: 0.01 };
  for (const c of currencies) {
    await prisma.exchangeRate.create({
      data: {
        currencyId: c.id,
        baseCurrency: "EUR",
        rate: rates[c.code],
        effectiveAt: new Date(),
      },
    });
  }

  const categories = [
    { name: "Зарплаты", children: ["Зарплаты сотрудников", "Бонусы", "Премии", "Выплаты подрядчикам"] },
    { name: "Подписки", children: ["CRM", "AI-инструменты", "ChatGPT", "Cursor", "LinkedIn", "Email-сервисы", "Другие SaaS"] },
    { name: "Маркетинг", children: ["Реклама", "Продвижение", "Лидогенерация", "Маркетинговые инструменты"] },
    { name: "Операционные расходы", children: ["Аренда", "Связь", "Интернет", "Оборудование", "Прочие расходы"] },
    { name: "Юридические и административные", children: ["Бухгалтерия", "Юридические услуги", "Регистрация", "Банковские комиссии"] },
    { name: "Прочее", children: [] },
  ];

  const categoryMap: Record<string, string> = {};
  for (const cat of categories) {
    const parent = await prisma.expenseCategory.create({ data: { name: cat.name } });
    categoryMap[cat.name] = parent.id;
    for (const child of cat.children) {
      const row = await prisma.expenseCategory.create({ data: { name: child, parentId: parent.id } });
      categoryMap[child] = row.id;
    }
  }

  await prisma.setting.create({
    data: {
      key: "followup",
      value: {
        autoCreate: true,
        firstIntervalDays: 4,
        secondIntervalDays: 6,
        maxFollowUps: 3,
        emailIntervalDays: 4,
        linkedinIntervalDays: 5,
        skipWeekends: true,
        autoCancelOnReply: true,
        requireConfirmation: false,
      },
    },
  });
  await prisma.setting.create({
    data: { key: "reportingCurrency", value: { code: "EUR" } },
  });

  const companyDefs: {
    name: string;
    code: string;
    city: string;
    industry: string;
    status: CompanyStatus;
    priority: Priority;
    email: string;
    website: string;
    contact: [string, string, string];
  }[] = [
    ["Burr & Co GmbH", "DE", "Берлин", "Кофейное оборудование", "PROPOSAL_SENT", "HIGH", "hello@burrco.de", "https://burrco.de", ["Jessie", "Caballero", "Product Manager"]],
    ["Nordic Roast AB", "SE", "Стокгольм", "Обжарка кофе", "AWAITING_REPLY", "HIGH", "partners@nordicroast.se", "https://nordicroast.se", ["Erik", "Lindqvist", "CEO"]],
    ["CaféTech SAS", "FR", "Лион", "HoReCa tech", "NEGOTIATION", "MID", "contact@cafetech.fr", "https://cafetech.fr", ["Camille", "Dupont", "Head of Procurement"]],
    ["Amsterdam Grind BV", "NL", "Амстердам", "Ритейл", "FOLLOWUP_1", "MID", "info@amgrind.nl", "https://amgrind.nl", ["Jane", "Doe", "Buyer"]],
    ["Polska Kawa Sp.", "PL", "Варшава", "Дистрибуция", "FIRST_EMAIL_SENT", "LOW", "biuro@polskakawa.pl", "https://polskakawa.pl", ["Anna", "Kowalska", "Sales Director"]],
    ["Milano Espresso SRL", "IT", "Милан", "Оборудование", "REPLY_RECEIVED", "HIGH", "acq@milanoespresso.it", "https://milanoespresso.it", ["Marco", "Rossi", "COO"]],
    ["Iberia Beans SL", "ES", "Барселона", "Импорт", "LINKEDIN_SENT", "MID", "hola@iberiabeans.es", "https://iberiabeans.es", ["Lucia", "Garcia", "Founder"]],
    ["Praha Roast s.r.o.", "CZ", "Прага", "Обжарка", "NEW_LEAD", "LOW", "info@praharoast.cz", "https://praharoast.cz", ["Jakub", "Novak", "Owner"]],
    ["Gulf Hospitality LLC", "AE", "Дубай", "HoReCa", "NEGOTIATION", "CRITICAL", "partnerships@gulfhosp.ae", "https://gulfhosp.ae", ["Omar", "Al Farsi", "Procurement Lead"]],
    ["Pacific Brew Inc", "US", "Сиэтл", "Specialty coffee", "AWAITING_DECISION", "HIGH", "bd@pacificbrew.com", "https://pacificbrew.com", ["Jack", "Donovan", "VP Partnerships"]],
    ["Berlin Barista KG", "DE", "Берлин", "Обучение", "FOLLOWUP_2", "MID", "team@berlinbarista.de", "https://berlinbarista.de", ["Lara", "Schmidt", "Managing Director"]],
    ["Lyon Machines", "FR", "Лион", "Производство", "WON", "HIGH", "sales@lyonmachines.fr", "https://lyonmachines.fr", ["Paul", "Martin", "Export Manager"]],
    ["Rotterdam Trade", "NL", "Роттердам", "Логистика", "LOST", "LOW", "desk@rdamtrade.nl", "https://rdamtrade.nl", ["Barry", "White", "Account Manager"]],
    ["Warsaw Tools", "PL", "Краков", "Инструменты", "NOT_CONTACTED", "MID", "office@warsawtools.pl", "https://warsawtools.pl", ["Piotr", "Nowak", "CEO"]],
    ["Valencia Roast", "ES", "Валенсия", "Обжарка", "EMAIL_SENT" as CompanyStatus, "MID", "hola@valenciaroast.es", "https://valenciaroast.es", ["Sofia", "Ruiz", "Marketing"]],
    ["Stockholm Cup", "SE", "Гётеборг", "Ритейл", "PROPOSAL_SENT", "HIGH", "hello@stockholmcup.se", "https://stockholmcup.se", ["Ingrid", "Berg", "Buyer"]],
    ["Roma Caffè", "IT", "Рим", "Кафе-сеть", "AWAITING_REPLY", "MID", "buy@romacaffe.it", "https://romacaffe.it", ["Giulia", "Bianchi", "Purchasing"]],
    ["Dubai Grind", "AE", "Абу-Даби", "Дистрибуция", "FIRST_EMAIL_SENT", "HIGH", "info@dubaigrind.ae", "https://dubaigrind.ae", ["Fatima", "Hassan", "Director"]],
  ].map((row) => ({
    name: row[0] as string,
    code: row[1] as string,
    city: row[2] as string,
    industry: row[3] as string,
    status: (row[4] === "EMAIL_SENT" ? "FIRST_EMAIL_SENT" : row[4]) as CompanyStatus,
    priority: row[5] as Priority,
    email: row[6] as string,
    website: row[7] as string,
    contact: row[8] as [string, string, string],
  }));

  const companies = [];
  for (const def of companyDefs) {
    const company = await prisma.company.create({
      data: {
        name: def.name,
        countryId: byCode[def.code].id,
        city: def.city,
        website: def.website,
        industry: def.industry,
        email: def.email,
        linkedinUrl: `https://linkedin.com/company/${def.name.toLowerCase().replace(/\s+/g, "-")}`,
        phone: "+49 30 123456",
        source: "Тестовые данные",
        managerId: admin.id,
        status: def.status,
        priority: def.priority,
        comment: "Демо-запись Tolkapak CRM",
        employeeCount: "50-200",
        address: `${def.city}, ${byCode[def.code].name}`,
        isDemo: true,
        outreachCount: ["NEW_LEAD", "NOT_CONTACTED"].includes(def.status) ? 0 : 1,
        lastContactAt: subDays(new Date(), 3),
      },
    });
    companies.push(company);
    await prisma.contact.create({
      data: {
        companyId: company.id,
        countryId: company.countryId,
        firstName: def.contact[0],
        lastName: def.contact[1],
        title: def.contact[2],
        email: def.email.replace(/^[^@]+/, def.contact[0].toLowerCase()),
        linkedinUrl: `https://linkedin.com/in/${def.contact[0].toLowerCase()}-${def.contact[1].toLowerCase()}`,
        isPrimary: true,
        isDemo: true,
      },
    });
  }

  // Extra contacts
  for (const company of companies.slice(0, 10)) {
    await prisma.contact.create({
      data: {
        companyId: company.id,
        countryId: company.countryId,
        firstName: "Alex",
        lastName: `Manager-${company.name.slice(0, 4)}`,
        title: "Business Development",
        email: `bd@${company.website?.replace("https://", "")}`,
        isPrimary: false,
        isDemo: true,
      },
    });
  }

  const jessie = companies[0];
  const jessieContact = await prisma.contact.findFirst({ where: { companyId: jessie.id, isPrimary: true } });

  const activitySeeds: { daysAgo: number; type: ActivityType; channel: ActivityChannel; subject: string; description: string; result?: string }[] = [
    { daysAgo: 17, type: "EMAIL_SENT", channel: "EMAIL", subject: "Partnership proposal", description: "Отправлено первое письмо о сотрудничестве.", result: "Ожидаем ответа" },
    { daysAgo: 14, type: "LINKEDIN_SENT", channel: "LINKEDIN", subject: "Короткое сообщение директору", description: "Написал product manager в LinkedIn.", result: "Прочитано" },
    { daysAgo: 12, type: "EMAIL_RECEIVED", channel: "EMAIL", subject: "Re: Partnership proposal", description: "Заинтересованы, попросили дополнительную информацию.", result: "Положительный интерес" },
    { daysAgo: 10, type: "FOLLOW_UP", channel: "EMAIL", subject: "Дополнительная информация", description: "Направил презентацию компании.", result: "Отправлено" },
    { daysAgo: 5, type: "PHONE_CALL", channel: "PHONE", subject: "Information Provided to Customer", description: "Уточнили требования к Burr Grinder и объёмы.", result: "Discovery" },
    { daysAgo: 2, type: "PROPOSAL", channel: "EMAIL", subject: "Gathering additional information", description: "Сбор данных для коммерческого предложения.", result: "Negotiation" },
  ];

  for (const a of activitySeeds) {
    await prisma.activity.create({
      data: {
        companyId: jessie.id,
        contactId: jessieContact?.id,
        userId: admin.id,
        type: a.type,
        channel: a.channel,
        subject: a.subject,
        description: a.description,
        result: a.result,
        occurredAt: subDays(new Date(), a.daysAgo),
        isDemo: true,
      },
    });
  }

  for (const company of companies.slice(1, 12)) {
    await prisma.activity.create({
      data: {
        companyId: company.id,
        userId: admin.id,
        type: "EMAIL_SENT",
        channel: "EMAIL",
        subject: "Первое обращение",
        description: "Тестовое письмо о партнёрстве Tolkapak.",
        occurredAt: subDays(new Date(), Math.floor(Math.random() * 20) + 1),
        isDemo: true,
      },
    });
    if (["REPLY_RECEIVED", "NEGOTIATION", "PROPOSAL_SENT", "AWAITING_DECISION", "WON"].includes(company.status)) {
      await prisma.activity.create({
        data: {
          companyId: company.id,
          userId: admin.id,
          type: "EMAIL_RECEIVED",
          channel: "EMAIL",
          subject: "Ответ клиента",
          description: "Получен ответ на обращение.",
          result: "Интерес",
          occurredAt: subDays(new Date(), Math.floor(Math.random() * 8) + 1),
          isDemo: true,
        },
      });
    }
  }

  await prisma.task.createMany({
    data: [
      {
        title: "Отправить коммерческое предложение",
        companyId: jessie.id,
        countryId: jessie.countryId,
        contactId: jessieContact?.id,
        assigneeId: admin.id,
        type: "PROPOSAL" as TaskType,
        status: "IN_PROGRESS" as TaskStatus,
        priority: "HIGH" as Priority,
        dueAt: addDays(new Date(), 0),
        isFollowUp: false,
        isDemo: true,
      },
      {
        title: "Follow-up: Nordic Roast AB",
        companyId: companies[1].id,
        countryId: companies[1].countryId,
        assigneeId: admin.id,
        type: "FOLLOW_UP",
        status: "OVERDUE",
        priority: "HIGH",
        dueAt: subDays(new Date(), 1),
        isFollowUp: true,
        followUpIndex: 1,
        autoCreated: true,
        isDemo: true,
      },
      {
        title: "Follow-up: Amsterdam Grind BV",
        companyId: companies[3].id,
        countryId: companies[3].countryId,
        assigneeId: admin.id,
        type: "FOLLOW_UP",
        status: "NEW",
        priority: "MID",
        dueAt: addDays(new Date(), 1),
        isFollowUp: true,
        followUpIndex: 1,
        autoCreated: true,
        isDemo: true,
      },
      {
        title: "Позвонить CaféTech SAS",
        companyId: companies[2].id,
        countryId: companies[2].countryId,
        assigneeId: admin.id,
        type: "CALL",
        status: "NEW",
        priority: "HIGH",
        dueAt: addDays(new Date(), 2),
        isDemo: true,
      },
      {
        title: "Проверить ответ Milano Espresso",
        companyId: companies[5].id,
        countryId: companies[5].countryId,
        assigneeId: admin.id,
        type: "CHECK_REPLY",
        status: "NEW",
        priority: "MID",
        dueAt: addDays(new Date(), 3),
        isDemo: true,
      },
    ],
  });

  await prisma.deal.createMany({
    data: [
      {
        title: "Interested in Burr Grinder",
        companyId: jessie.id,
        countryId: jessie.countryId,
        amount: 25000,
        currency: "EUR",
        probability: 70,
        stage: "NEGOTIATION" as DealStage,
        managerId: admin.id,
        expectedClose: addDays(new Date(), 20),
        comment: "Потенциальная прибыль $25,000",
        isDemo: true,
      },
      {
        title: "Поставка оборудования Lyon",
        companyId: companies[11].id,
        countryId: companies[11].countryId,
        amount: 42000,
        currency: "EUR",
        probability: 100,
        stage: "WON",
        managerId: admin.id,
        closedAt: subDays(new Date(), 10),
        isDemo: true,
      },
      {
        title: "Партнёрство Gulf Hospitality",
        companyId: companies[8].id,
        countryId: companies[8].countryId,
        amount: 80000,
        currency: "USD",
        probability: 55,
        stage: "NEGOTIATION",
        managerId: admin.id,
        expectedClose: addDays(new Date(), 45),
        isDemo: true,
      },
      {
        title: "Дистрибуция Pacific Brew",
        companyId: companies[9].id,
        countryId: companies[9].countryId,
        amount: 35000,
        currency: "USD",
        probability: 60,
        stage: "AWAITING_DECISION",
        managerId: admin.id,
        expectedClose: addDays(new Date(), 15),
        isDemo: true,
      },
      {
        title: "Логистика Rotterdam",
        companyId: companies[12].id,
        countryId: companies[12].countryId,
        amount: 12000,
        currency: "EUR",
        probability: 0,
        stage: "LOST",
        managerId: admin.id,
        closedAt: subDays(new Date(), 5),
        isDemo: true,
      },
    ],
  });

  await prisma.expense.createMany({
    data: [
      {
        title: "Cursor Pro",
        categoryId: categoryMap["Cursor"],
        amount: 49,
        currency: "EUR",
        paidAt: new Date(),
        type: "RECURRING",
        vendor: "Cursor",
        paymentMethod: "Карта",
        userId: admin.id,
        isDemo: true,
      },
      {
        title: "ChatGPT Team",
        categoryId: categoryMap["ChatGPT"],
        amount: 30,
        currency: "USD",
        paidAt: subDays(new Date(), 2),
        type: "RECURRING",
        vendor: "OpenAI",
        userId: admin.id,
        isDemo: true,
      },
      {
        title: "LinkedIn Premium",
        categoryId: categoryMap["LinkedIn"],
        amount: 59.99,
        currency: "EUR",
        paidAt: subDays(new Date(), 5),
        type: "RECURRING",
        vendor: "LinkedIn",
        userId: admin.id,
        isDemo: true,
      },
      {
        title: "Аренда офиса",
        categoryId: categoryMap["Аренда"],
        amount: 1800,
        currency: "EUR",
        paidAt: subDays(new Date(), 10),
        type: "RECURRING",
        vendor: "OfficePark",
        userId: admin.id,
        isDemo: true,
      },
      {
        title: "Реклама LinkedIn Ads",
        categoryId: categoryMap["Реклама"],
        amount: 450,
        currency: "EUR",
        paidAt: subDays(new Date(), 7),
        type: "ONE_TIME",
        vendor: "LinkedIn",
        userId: admin.id,
        isDemo: true,
      },
    ],
  });

  await prisma.subscription.createMany({
    data: [
      {
        name: "Cursor",
        amount: 49,
        currency: "EUR",
        period: "MONTHLY",
        nextPaymentAt: addDays(new Date(), 25),
        status: "ACTIVE",
        categoryId: categoryMap["Cursor"],
        isDemo: true,
      },
      {
        name: "ChatGPT",
        amount: 30,
        currency: "USD",
        period: "MONTHLY",
        nextPaymentAt: addDays(new Date(), 18),
        status: "ACTIVE",
        categoryId: categoryMap["ChatGPT"],
        isDemo: true,
      },
      {
        name: "LinkedIn Premium",
        amount: 59.99,
        currency: "EUR",
        period: "MONTHLY",
        nextPaymentAt: addDays(new Date(), 12),
        status: "ACTIVE",
        categoryId: categoryMap["LinkedIn"],
        isDemo: true,
      },
    ],
  });

  const emp1 = await prisma.employee.create({
    data: { name: "Иван Петров", title: "BD Manager", salary: 3200, currency: "EUR", isDemo: true },
  });
  const emp2 = await prisma.employee.create({
    data: { name: "Мария Смирнова", title: "Analyst", salary: 2800, currency: "EUR", isDemo: true },
  });

  await prisma.salaryPayment.createMany({
    data: [
      {
        employeeId: emp1.id,
        amount: 3200,
        currency: "EUR",
        bonus: 200,
        paidAt: subDays(new Date(), 3),
        period: "Ноябрь 2026",
        status: "PAID",
        isDemo: true,
      },
      {
        employeeId: emp2.id,
        amount: 2800,
        currency: "EUR",
        bonus: 0,
        period: "Ноябрь 2026",
        status: "PENDING",
        isDemo: true,
      },
    ],
  });

  await prisma.notification.createMany({
    data: [
      {
        userId: admin.id,
        title: "Follow-up просрочен",
        body: "Nordic Roast AB — повторное обращение просрочено на 1 день.",
        type: "followup_overdue",
        link: "/follow-up",
      },
      {
        userId: admin.id,
        title: "Задача на сегодня",
        body: "Отправить коммерческое предложение Burr & Co GmbH.",
        type: "task_today",
        link: "/tasks",
      },
      {
        userId: admin.id,
        title: "Платёж подписки",
        body: "LinkedIn Premium — следующий платёж через 12 дней.",
        type: "subscription",
        link: "/finance",
      },
    ],
  });

  console.log("Seed completed. Login:", admin.email);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
