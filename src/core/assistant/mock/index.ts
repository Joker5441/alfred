/**
 * MockProvider: Alfred's built-in, rule-based assistant.
 * It needs no API key and makes no network calls. It understands a defined
 * set of requests (see intents.ts) and answers from Alfred's own data.
 */
import type { AssistantProvider } from "../types";
import { routeMessage } from "./intents";

export const mockProvider: AssistantProvider = {
  id: "mock",
  label: "Demo assistant (rule-based, no AI service)",
  async respond(request, deps) {
    return routeMessage(request, deps);
  },
};
