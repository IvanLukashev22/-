"use client";

import { cn } from "@/lib/utils";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "lime" | "dark" | "ghost" | "outline" | "danger" | "white";
  size?: "sm" | "md" | "lg" | "icon";
};

const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
  lime: "bg-lime text-ink hover:bg-lime-soft",
  dark: "bg-ink text-white hover:bg-black",
  ghost: "bg-transparent text-ink hover:bg-black/5",
  outline: "bg-transparent border border-black/10 text-ink hover:bg-black/5",
  danger: "bg-danger text-white hover:opacity-90",
  white: "bg-white text-ink shadow-card hover:bg-soft",
};

const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-base",
  icon: "h-10 w-10 p-0",
};

export function Button({
  className,
  variant = "lime",
  size = "md",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full font-medium transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}
