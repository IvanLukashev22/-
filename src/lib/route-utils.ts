import { randomUUID } from "crypto";
import type { CompanyStatus, Prisma } from "@prisma/client";

export function getRequestId(req: Request) {
  return req.headers.get("x-request-id") || randomUUID();
}

export function parsePagination(sp: URLSearchParams) {
  const page = Math.max(1, Number(sp.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(sp.get("limit") || 50)));
  const skip = (page - 1) * limit;
  return { page, limit, skip, take: limit };
}

export function parsePeriod(sp: URLSearchParams) {
  const from = sp.get("from") ? new Date(sp.get("from")!) : undefined;
  const to = sp.get("to") ? new Date(sp.get("to")!) : undefined;
  return { from, to };
}

export const EARLY_OUTREACH_STATUSES: CompanyStatus[] = [
  "NEW_LEAD",
  "NOT_CONTACTED",
  "FIRST_EMAIL_SENT",
  "LINKEDIN_SENT",
];

export const PRE_REPLY_STATUSES: CompanyStatus[] = [
  "NEW_LEAD",
  "NOT_CONTACTED",
  "FIRST_EMAIL_SENT",
  "LINKEDIN_SENT",
  "AWAITING_REPLY",
  "FOLLOWUP_1",
  "FOLLOWUP_2",
];

export function nextStatusAfterOutreach(
  current: CompanyStatus,
  type: "EMAIL_SENT" | "LINKEDIN_SENT",
): CompanyStatus | null {
  if (!EARLY_OUTREACH_STATUSES.includes(current) && current !== "AWAITING_REPLY") {
    return null;
  }
  if (type === "EMAIL_SENT") {
    if (current === "NEW_LEAD" || current === "NOT_CONTACTED") return "FIRST_EMAIL_SENT";
    return "AWAITING_REPLY";
  }
  if (current === "NEW_LEAD" || current === "NOT_CONTACTED" || current === "FIRST_EMAIL_SENT") {
    return "LINKEDIN_SENT";
  }
  return "AWAITING_REPLY";
}

export function companyListOrder(sort?: string | null): Prisma.CompanyOrderByWithRelationInput[] {
  switch (sort) {
    case "name":
      return [{ name: "asc" }];
    case "name_desc":
      return [{ name: "desc" }];
    case "priority":
      return [{ priority: "asc" }, { updatedAt: "desc" }];
    case "status":
      return [{ status: "asc" }, { updatedAt: "desc" }];
    case "createdAt":
      return [{ createdAt: "asc" }];
    case "updatedAt":
    default:
      return [{ updatedAt: "desc" }];
  }
}
