import { subDays, startOfYear } from "date-fns";
import type { PeriodKey } from "@/components/shared/period-filter";

export function periodToQuery(period: PeriodKey): string {
  if (period === "all") return "";
  const to = new Date();
  let from: Date;
  switch (period) {
    case "7d":
      from = subDays(to, 7);
      break;
    case "30d":
      from = subDays(to, 30);
      break;
    case "90d":
      from = subDays(to, 90);
      break;
    case "ytd":
      from = startOfYear(to);
      break;
    default:
      return "";
  }
  return `from=${from.toISOString()}&to=${to.toISOString()}`;
}
