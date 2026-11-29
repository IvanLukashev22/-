import { z } from "zod";

export const companyCreateSchema = z.object({
  name: z.string().min(1, "Укажите название"),
  countryId: z.string().min(1),
  city: z.string().optional().nullable(),
  website: z.string().optional().nullable(),
  industry: z.string().optional().nullable(),
  linkedinUrl: z.string().optional().nullable(),
  email: z.string().email().optional().nullable().or(z.literal("")),
  phone: z.string().optional().nullable(),
  source: z.string().optional().nullable(),
  managerId: z.string().optional().nullable(),
  status: z.string().optional(),
  priority: z.enum(["CRITICAL", "HIGH", "MID", "LOW"]).optional(),
  comment: z.string().optional().nullable(),
  employeeCount: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  contactFirstName: z.string().optional().nullable(),
  contactLastName: z.string().optional().nullable(),
  contactTitle: z.string().optional().nullable(),
  contactEmail: z.string().optional().nullable(),
  contactLinkedin: z.string().optional().nullable(),
});

export const companyUpdateSchema = companyCreateSchema.partial().extend({
  communicationPaused: z.boolean().optional(),
});

export const contactSchema = z.object({
  companyId: z.string().min(1),
  countryId: z.string().optional().nullable(),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  title: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  linkedinUrl: z.string().optional().nullable(),
  isPrimary: z.boolean().optional(),
});

export const activitySchema = z.object({
  companyId: z.string().min(1),
  contactId: z.string().optional().nullable(),
  type: z.enum([
    "EMAIL_SENT",
    "EMAIL_RECEIVED",
    "LINKEDIN_SENT",
    "LINKEDIN_RECEIVED",
    "PHONE_CALL",
    "VIDEO_MEETING",
    "FOLLOW_UP",
    "PROPOSAL",
    "INTERNAL_COMMENT",
    "STATUS_CHANGE",
    "OTHER",
  ]),
  channel: z.enum(["EMAIL", "LINKEDIN", "PHONE", "VIDEO", "INTERNAL", "OTHER"]),
  subject: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  result: z.string().optional().nullable(),
  statusAfter: z.string().optional().nullable(),
  occurredAt: z.string().datetime().optional().or(z.string().optional()),
  createFollowUp: z.boolean().optional(),
  followUpDays: z.number().int().min(1).max(60).optional(),
});

export const taskSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().nullable(),
  companyId: z.string().optional().nullable(),
  contactId: z.string().optional().nullable(),
  countryId: z.string().optional().nullable(),
  type: z
    .enum(["EMAIL", "LINKEDIN", "CALL", "FOLLOW_UP", "PRESENTATION", "PROPOSAL", "CHECK_REPLY", "MEETING", "OTHER"])
    .optional(),
  status: z.enum(["NEW", "IN_PROGRESS", "DONE", "OVERDUE", "CANCELLED"]).optional(),
  priority: z.enum(["CRITICAL", "HIGH", "MID", "LOW"]).optional(),
  dueAt: z.string().min(1),
  isFollowUp: z.boolean().optional(),
  followUpIndex: z.number().int().optional().nullable(),
  manualPriority: z.boolean().optional(),
});

export const dealSchema = z.object({
  title: z.string().min(1),
  companyId: z.string().min(1),
  countryId: z.string().optional().nullable(),
  amount: z.number().or(z.string()),
  currency: z.string().default("EUR"),
  probability: z.number().int().min(0).max(100).optional(),
  stage: z
    .enum([
      "NEW_INTEREST",
      "FIRST_CONTACT",
      "NEGOTIATION",
      "PROPOSAL_PREP",
      "PROPOSAL_SENT",
      "AWAITING_DECISION",
      "AGREEMENT",
      "WON",
      "LOST",
    ])
    .optional(),
  expectedClose: z.string().optional().nullable(),
  comment: z.string().optional().nullable(),
});

export const expenseSchema = z.object({
  title: z.string().min(1),
  categoryId: z.string().min(1),
  amount: z.number().or(z.string()),
  currency: z.string().default("EUR"),
  paidAt: z.string().min(1),
  periodStart: z.string().optional().nullable(),
  periodEnd: z.string().optional().nullable(),
  type: z.enum(["RECURRING", "ONE_TIME"]).optional(),
  vendor: z.string().optional().nullable(),
  paymentMethod: z.string().optional().nullable(),
  comment: z.string().optional().nullable(),
  companyId: z.string().optional().nullable(),
});

export const subscriptionSchema = z.object({
  name: z.string().min(1),
  amount: z.number().or(z.string()),
  currency: z.string().default("EUR"),
  period: z.enum(["MONTHLY", "QUARTERLY", "YEARLY", "OTHER"]).optional(),
  nextPaymentAt: z.string().min(1),
  status: z.enum(["ACTIVE", "PAUSED", "CANCELLED"]).optional(),
  categoryId: z.string().optional().nullable(),
  comment: z.string().optional().nullable(),
});

export const salarySchema = z.object({
  employeeId: z.string().min(1),
  amount: z.number().or(z.string()),
  currency: z.string().default("EUR"),
  bonus: z.number().or(z.string()).optional(),
  paidAt: z.string().optional().nullable(),
  period: z.string().min(1),
  status: z.enum(["PENDING", "PAID", "OVERDUE"]).optional(),
  comment: z.string().optional().nullable(),
});

export const apiKeySchema = z.object({
  name: z.string().min(1),
  mode: z.enum(["READ_ONLY", "READ_WRITE", "AUTONOMOUS"]),
  permissions: z.record(z.boolean()).optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
