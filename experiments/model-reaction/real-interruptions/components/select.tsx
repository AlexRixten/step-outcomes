import type { ComponentProps } from "react";

export function Select({ className = "", ...props }: ComponentProps<"select">) {
  return <select className={`min-h-8 rounded-md border border-line bg-card px-2 py-1 text-ink ${className}`} {...props} />;
}
