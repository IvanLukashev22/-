import { cn } from "@/lib/utils";
import { Inbox } from "lucide-react";

export function Empty({
  title = "Пока пусто",
  description = "Данные появятся, когда API ответит или вы создадите первую запись.",
  className,
  action,
}: {
  title?: string;
  description?: string;
  className?: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-[28px] bg-white/70 px-6 py-14 text-center shadow-card animate-fadeUp",
        className,
      )}
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-soft">
        <Inbox className="h-6 w-6 text-ink/50" />
      </div>
      <div>
        <h3 className="font-bold tracking-tight text-xl text-ink">{title}</h3>
        <p className="mt-1 max-w-sm text-sm text-ink/55">{description}</p>
      </div>
      {action}
    </div>
  );
}
