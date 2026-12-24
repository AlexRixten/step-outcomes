import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: "Interrupted calls",
  description: "What each chat library tells the model after a tool call loses its result.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-page font-sans text-sm text-ink">{children}</body>
    </html>
  );
}
