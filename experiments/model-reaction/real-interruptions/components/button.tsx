import type { ComponentProps } from "react";

export function Button({ className = "", ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={`min-h-8 rounded-md border border-line bg-card px-3 py-1 aria-pressed:border-accent aria-pressed:bg-tint aria-pressed:font-semibold ${className}`}
      {...props}
    />
  );
}
