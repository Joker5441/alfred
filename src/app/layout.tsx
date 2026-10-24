import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata } from "next";
import { connection } from "next/server";
import { AppShell } from "@/components/layout/app-shell";
import { ThemedToaster } from "@/components/layout/themed-toaster";
import { TooltipProvider } from "@/components/ui/overlays";
import { appConfig } from "@/config/app";
import { loadState } from "@/server/store";
import { AlfredProvider } from "@/store/alfred-store";
import { ChatProvider } from "@/store/chat-store";
import { UiProvider } from "@/store/ui-store";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: `${appConfig.name} · Personal OS`, template: `%s · ${appConfig.name}` },
  description: "Alfred: a demo AI personal operating system built for Shalin. All data is fictional.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection(); // always render with the latest local data
  const state = await loadState();
  const dark = state.settings.theme === "dark";
  return (
    <html lang="en-GB" className={`${GeistSans.variable} ${GeistMono.variable} ${dark ? "dark" : ""}`} style={{ colorScheme: dark ? "dark" : "light" }} suppressHydrationWarning>
      <body className="min-h-dvh antialiased">
        <AlfredProvider initialState={state} serverNow={new Date().toISOString()}>
          <UiProvider>
            <ChatProvider>
              <TooltipProvider>
                <AppShell>{children}</AppShell>
              </TooltipProvider>
            </ChatProvider>
          </UiProvider>
          <ThemedToaster />
        </AlfredProvider>
      </body>
    </html>
  );
}
