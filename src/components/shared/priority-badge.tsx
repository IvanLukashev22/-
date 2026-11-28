import { Badge } from "@/components/ui/badge";
import { priorityColors, priorityLabels } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { Priority } from "@prisma/client";

export function PriorityBadge({
  priority,
  className,
}: {
  priority: Priority;
  className?: string;
}) {
  return (
    <Badge className={cn(priorityColors[priority], className)}>
      {priorityLabels[priority]}
    </Badge>
  );
}
