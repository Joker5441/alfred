/**
 * Placeholder for a real Claude integration.
 *
 * Not implemented in the v1 demo. When built, it should implement the same
 * AssistantProvider interface as the mock provider, expose Alfred's queries and
 * commands as tools, keep the API key on the server only, and route anything
 * that touches the outside world through Approvals.
 * See docs/ROADMAP.md → "Enhanced AI agent capabilities".
 */
import { newId } from "../../commands";
import type { AssistantProvider } from "../types";

export const claudeProvider: AssistantProvider = {
  id: "claude",
  label: "Claude (not yet implemented)",
  async respond() {
    return {
      id: newId("r"),
      intent: "claude_unavailable",
      provider: "claude",
      text: "The real Claude connection isn't built yet in this demo. Switch back to the demo assistant in Settings → Alfred & voice.",
    };
  },
};
