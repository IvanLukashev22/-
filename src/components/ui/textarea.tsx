import { cn } from "@/lib/utils";

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn("tk-input min-h-[96px] resize-y", className)}
      {...props}
    />
  );
}
