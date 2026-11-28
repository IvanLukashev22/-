import { cn } from "@/lib/utils";

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn("tk-input appearance-none pr-8", className)} {...props}>
      {children}
    </select>
  );
}
