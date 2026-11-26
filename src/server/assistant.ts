/**
 * Chooses which assistant "brain" answers. The mock provider is always
 * available; the optional Claude provider is used only when Settings asks for
 * it AND an ANTHROPIC_API_KEY is configured on the server (never in the browser).
 */
import { claudeProvider } from "@/core/assistant/claude";
import { mockProvider } from "@/core/assistant/mock";
import type { AssistantProvider } from "@/core/assistant/types";
import type { Settings } from "@/core/types";
import { effectiveEnv } from "@/server/secrets";

export function claudeConfigured(): boolean {
  return Boolean(effectiveEnv().ANTHROPIC_API_KEY);
}

export function pickProvider(settings: Settings): AssistantProvider {
  if (settings.assistantProvider === "claude" && claudeConfigured()) return claudeProvider;
  return mockProvider;
}
