import { CommandError, executeCommand, type CommandResult } from "@/core/commands";
import { rejectUnsafeRequest } from "@/server/request-guard";
import { mutateState } from "@/server/store";

export const dynamic = "force-dynamic";

/** Applies one command to the local data file and returns the updated state. */
export async function POST(request: Request) {
  const refused = rejectUnsafeRequest(request, { json: true });
  if (refused) return refused;
  let body: { command?: unknown; actor?: "shalin" | "alfred" };
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Request body must be JSON." }, { status: 400 });
  }
  try {
    const now = new Date();
    const out = await mutateState<CommandResult>((state) => executeCommand(state, body.command, { now, actor: body.actor === "alfred" ? "alfred" : "shalin" }), now);
    return Response.json({ ok: true, state: out.state, result: out.result });
  } catch (error) {
    if (error instanceof CommandError) return Response.json({ ok: false, error: error.message }, { status: 400 });
    console.error("[alfred] command failed", error);
    return Response.json({ ok: false, error: "Something went wrong while saving. Please try again." }, { status: 500 });
  }
}
