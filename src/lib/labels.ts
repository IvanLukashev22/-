import type {
  ActivityChannel,
  ActivityType,
  CompanyStatus,
  DealStage,
  Priority,
  TaskStatus,
  TaskType,
} from "@prisma/client";

export const companyStatusLabels: Record<CompanyStatus, string> = {
  NEW_LEAD: "Новый лид",
  NOT_CONTACTED: "Не связывались",
  FIRST_EMAIL_SENT: "Первое письмо отправлено",
  LINKEDIN_SENT: "LinkedIn отправлен",
  AWAITING_REPLY: "Ожидаем ответа",
  REPLY_RECEIVED: "Получен ответ",
  FOLLOWUP_1: "Follow-up 1",
  FOLLOWUP_2: "Follow-up 2",
  NEGOTIATION: "Переговоры",
  PROPOSAL_SENT: "Отправлено предложение",
  AWAITING_DECISION: "Ожидаем решения",
  WON: "Успешная сделка",
  LOST: "Отказ",
  IRRELEVANT: "Неактуально",
  CUSTOM: "Свой статус",
};

export const priorityLabels: Record<Priority, string> = {
  CRITICAL: "Критический",
  HIGH: "Высокий",
  MID: "Средний",
  LOW: "Низкий",
};

export const priorityColors: Record<Priority, string> = {
  CRITICAL: "bg-[#FF3B5C] text-white",
  HIGH: "bg-[#FF5A7A] text-white",
  MID: "bg-[#B8A4FF] text-[#1a1a1a]",
  LOW: "bg-[#7EC8FF] text-[#1a1a1a]",
};

export const activityTypeLabels: Record<ActivityType, string> = {
  EMAIL_SENT: "Email отправлен",
  EMAIL_RECEIVED: "Email получен",
  LINKEDIN_SENT: "LinkedIn отправлен",
  LINKEDIN_RECEIVED: "LinkedIn получен",
  PHONE_CALL: "Телефонный звонок",
  VIDEO_MEETING: "Видеовстреча",
  FOLLOW_UP: "Follow-up",
  PROPOSAL: "Коммерческое предложение",
  INTERNAL_COMMENT: "Внутренний комментарий",
  STATUS_CHANGE: "Изменение статуса",
  OTHER: "Другое",
};

export const channelLabels: Record<ActivityChannel, string> = {
  EMAIL: "Email",
  LINKEDIN: "LinkedIn",
  PHONE: "Телефон",
  VIDEO: "Видео",
  INTERNAL: "Внутренний",
  OTHER: "Другое",
};

export const taskStatusLabels: Record<TaskStatus, string> = {
  NEW: "Новая",
  IN_PROGRESS: "В работе",
  DONE: "Выполнена",
  OVERDUE: "Просрочена",
  CANCELLED: "Отменена",
};

export const taskTypeLabels: Record<TaskType, string> = {
  EMAIL: "Написать Email",
  LINKEDIN: "Написать в LinkedIn",
  CALL: "Позвонить",
  FOLLOW_UP: "Сделать Follow-up",
  PRESENTATION: "Отправить презентацию",
  PROPOSAL: "Подготовить КП",
  CHECK_REPLY: "Проверить ответ",
  MEETING: "Провести встречу",
  OTHER: "Другое",
};

export const dealStageLabels: Record<DealStage, string> = {
  NEW_INTEREST: "Новый интерес",
  FIRST_CONTACT: "Первичный контакт",
  NEGOTIATION: "Переговоры",
  PROPOSAL_PREP: "Подготовка предложения",
  PROPOSAL_SENT: "Предложение отправлено",
  AWAITING_DECISION: "Ожидание решения",
  AGREEMENT: "Согласование",
  WON: "Успешно",
  LOST: "Проиграно",
};

export const navItems = [
  { href: "/", label: "Главная", icon: "LayoutDashboard" },
  { href: "/companies", label: "Компании", icon: "Building2" },
  { href: "/leads", label: "Лиды", icon: "UserPlus" },
  { href: "/contacts", label: "Контакты", icon: "Users" },
  { href: "/activities", label: "Активность", icon: "History" },
  { href: "/tasks", label: "Задачи", icon: "CheckSquare" },
  { href: "/follow-up", label: "Follow-up", icon: "RefreshCw" },
  { href: "/deals", label: "Сделки", icon: "Briefcase" },
  { href: "/countries", label: "Страны", icon: "Globe" },
  { href: "/analytics", label: "Аналитика", icon: "BarChart3" },
  { href: "/finance", label: "Финансы", icon: "Wallet" },
  { href: "/settings", label: "Настройки", icon: "Settings" },
] as const;
