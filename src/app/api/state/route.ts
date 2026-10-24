import { rejectUnsafeRequest } from "@/server/request-guard";
import { loadState } from "@/server/store";

export const dynamic = "force-dynamic";

/** Returns the full local state (used to refresh the browser's copy). */
export async function GET(request: Request) {
  const refused = rejectUnsafeRequest(request);
  if (refused) return refused;
  const state = await loadState();
  return Response.json({ state, serverNow: new Date().toISOString() });
}
