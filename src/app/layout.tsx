import type { Metadata } from "next";
import "./globals.css";
import { PrepProvider } from "@/context/PrepContext";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "Prep HQ — AI/ML · SDE · FDE Tracker",
  description: "Minimal personal interview prep OS with SM-2 spaced repetition, Google Calendar scheduling, and weekly job sync.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <PrepProvider>
          <AppShell>{children}</AppShell>
        </PrepProvider>
      </body>
    </html>
  );
}
