import { rejectUnsafeRequest } from "@/server/request-guard";
import { effectiveEnv } from "@/server/secrets";
import { TtsError, synthesize, ttsStatus } from "@/server/tts";

export const dynamic = "force-dynamic";

/** Is a natural voice configured? (Never reveals the key.) */
export function GET(request: Request) {
  const refused = rejectUnsafeRequest(request);
  if (refused) return refused;
  return Response.json(ttsStatus(effectiveEnv()));
}

/** Turns text into speech with the configured neural voice. */
export async function POST(request: Request) {
  const refused = rejectUnsafeRequest(request, { json: true });
  if (refused) return refused;
  let text: unknown;
  try {
    ({ text } = (await request.json()) as { text?: unknown });
  } catch {
    return Response.json({ ok: false, error: "Request body must be JSON." }, { status: 400 });
  }
  if (typeof text !== "string" || !text.trim() || text.length > 1500) {
    return Response.json({ ok: false, error: "Send between 1 and 1,500 characters of text." }, { status: 400 });
  }
  try {
    const audio = await synthesize(text.trim());
    return new Response(audio as BodyInit, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  } catch (error) {
    const status = error instanceof TtsError ? error.status : 500;
    if (status !== 503) console.error("[alfred] text-to-speech failed", error);
    return Response.json({ ok: false, error: error instanceof Error ? error.message : "Speech failed." }, { status });
  }
}
