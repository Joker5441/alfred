import { mockProvider } from "@/core/assistant/mock";
import type { AssistantDeps, PendingFollowUp } from "@/core/assistant/types";
import { executeCommand } from "@/core/commands";
import type { Command } from "@/core/commands/schema";
import { scopeState } from "@/core/privacy";
import type { AlfredState } from "@/core/types";
import { buildSeedState } from "@/mock-data";

/** A Monday morning and a Saturday morning, so weekday/weekend scenarios are both covered. */
export const MONDAY = new Date(2026, 9, 26, 8, 30);
export const SATURDAY = new Date(2026, 9, 24, 8, 30);
export const SUNDAY = new Date(2026, 9, 25, 9, 0);

export function harness(now = MONDAY) {
  let state: AlfredState = buildSeedState(now);
  return {
    get state() {
      return state;
    },
    set state(next: AlfredState) {
      state = next;
    },
    exec(command: Command) {
      const out = executeCommand(state, command, { now, actor: "shalin" });
      state = out.state;
      return out.result;
    },
    async ask(message: string, pending?: PendingFollowUp, extra: Pick<AssistantDeps, "news"> = {}) {
      return mockProvider.respond(
        { message, history: [], pending },
        {
          fullState: state,
          scoped: scopeState(state),
          now,
          ...extra,
          run: (command) => {
            const out = executeCommand(state, command, { now, actor: "alfred" });
            state = out.state;
            return out.result;
          },
        },
      );
    },
  };
}
