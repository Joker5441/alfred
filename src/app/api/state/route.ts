import { loadState } from "@/server/store";

export const dynamic = "force-dynamic";

/** Returns the full local state (used to refresh the browser's copy). */
export async function GET() {
  const state = await loadState();
  return Response.json({ state, serverNow: new Date().toISOString() });
}
