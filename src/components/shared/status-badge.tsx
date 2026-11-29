import { Badge } from "@/components/ui/badge";
import { companyStatusLabels, dealStageLabels, taskStatusLabels } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { CompanyStatus, DealStage, TaskStatus } from "@prisma/client";

const warmStatuses = new Set(["NEGOTIATION", "PROPOSAL_SENT", "REPLY_RECEIVED", "AWAITING_DECISION"]);
const coolStatuses = new Set(["NEW_LEAD", "NOT_CONTACTED", "FIRST_EMAIL_SENT", "LINKEDIN_SENT"]);
const dangerStatuses = new Set(["LOST", "IRRELEVANT", "OVERDUE", "CANCELLED"]);

export function StatusBadge({
  status,
  kind = "company",
  className,
}: {
  status: string;
  kind?: "company" | "deal" | "task";
  className?: string;
}) {
  const label =
    kind === "deal"
      ? dealStageLabels[status as DealStage] || status
      : kind === "task"
        ? taskStatusLabels[status as TaskStatus] || status
        : companyStatusLabels[status as CompanyStatus] || status;

  const tone = dangerStatuses.has(status)
    ? "danger"
    : warmStatuses.has(status)
      ? "lime"
      : coolStatuses.has(status)
        ? "cool"
        : status === "WON" || status === "DONE"
          ? "lime"
          : "mid";

  return (
    <Badge tone={tone as "danger" | "lime" | "cool" | "mid"} className={cn(className)}>
      {label}
    </Badge>
  );
}
