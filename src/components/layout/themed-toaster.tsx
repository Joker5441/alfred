"use client";

import { Toaster } from "sonner";
import { useAlfred } from "@/store/alfred-store";

/** Toast notifications that follow Alfred's light/dark setting. */
export function ThemedToaster() {
  const { state } = useAlfred();
  return (
    <Toaster
      position="bottom-left"
      theme={state.settings.theme}
      toastOptions={{ classNames: { toast: "!rounded-xl !border-line !bg-surface !text-fg !shadow-float", description: "!text-muted", actionButton: "!bg-fg !text-bg" } }}
    />
  );
}
