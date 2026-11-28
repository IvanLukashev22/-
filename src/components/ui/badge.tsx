import { cn } from "@/lib/utils";

type BadgeProps = React.HTMLAttributes<HTMLSpanElement> & {
  tone?: "default" | "lime" | "danger" | "mid" | "cool" | "dark" | "muted";
};

const tones: Record<NonNullable<BadgeProps["tone"]>, string> = {
  default: "bg-black/5 text-ink",
  lime: "bg-lime text-ink",
  danger: "bg-danger text-white",
  mid: "bg-mid text-ink",
  cool: "bg-cool text-ink",
  dark: "bg-ink text-white",
  muted: "bg-white/10 text-white/80",
};

export function Badge({ className, tone = "default", ...props }: BadgeProps) {
  return <span className={cn("tk-badge", tones[tone], className)} {...props} />;
}
