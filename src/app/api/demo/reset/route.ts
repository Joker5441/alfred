import { rejectUnsafeRequest } from "@/server/request-guard";
import { resetState } from "@/server/store";

export const dynamic = "force-dynamic";

/** Restores the original fictional scenario (dated relative to today). */
export async function POST(request: Request) {
  const refused = rejectUnsafeRequest(request);
  if (refused) return refused;
  const state = await resetState();
  return Response.json({ ok: true, state });
}
