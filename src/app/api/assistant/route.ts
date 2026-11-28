import type { AssistantReply, AssistantRequest } from "@/core/assistant/types";
import { CommandError, executeCommand } from "@/core/commands";
import { scopeState } from "@/core/privacy";
import type { AlfredState } from "@/core/types";
import { pickProvider } from "@/server/assistant";
import { fetchHeadlines } from "@/server/news";
import { rejectUnsafeRequest } from "@/server/request-guard";
import { mutateState } from "@/server/store";

export const dynamic = "force-dynamic";

/**
 * Sends a message to Alfred. The provider may carry out safe local actions
 * (e.g. create a task); anything riskier comes back as a proposal for the user
 * to confirm in the chat.
 */
export async function POST(request: Request) {
  const refused = rejectUnsafeRequest(request, { json: true });
  if (refused) return refused;
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Request body must be JSON." }, { status: 400 });
  }
  if (typeof parsed !== "object" || parsed === null) {
    return Response.json({ ok: false, error: "Request body must be a JSON object." }, { status: 400 });
  }
  const body = parsed as AssistantRequest;
  if (typeof body.message !== "string" || body.message.length > 2000) {
    return Response.json({ ok: false, error: "Please send a message under 2,000 characters." }, { status: 400 });
  }
  const now = new Date();
  try {
    const out = await mutateState<{ reply: AssistantReply; changed: boolean }>(async (initial) => {
      let working: AlfredState = initial;
      let changed = false;
      const provider = pickProvider(initial.settings);
      const reply = await provider.respond(
        { message: body.message, history: Array.isArray(body.history) ? body.history.slice(-12) : [], pending: body.pending },
        {
          fullState: initial,
          scoped: scopeState(initial),
          now,
          news: fetchHeadlines,
          run: (command) => {
            const result = executeCommand(working, command, { now, actor: "alfred" });
            working = result.state;
            changed = true;
            return result.result;
          },
        },
      );
      return { state: working, result: { reply, changed } };
    }, now);
    return Response.json({ ok: true, reply: out.result.reply, state: out.result.changed ? out.state : undefined });
  } catch (error) {
    if (error instanceof CommandError) return Response.json({ ok: false, error: error.message }, { status: 400 });
    console.error("[alfred] assistant failed", error);
    return Response.json({ ok: false, error: "Alfred hit a problem answering that. Please try again." }, { status: 500 });
  }
}
