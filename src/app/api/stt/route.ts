import { rejectUnsafeRequest } from "@/server/request-guard";
import { effectiveEnv } from "@/server/secrets";
import { SttError, sttStatus, transcribe } from "@/server/stt";

export const dynamic = "force-dynamic";

/** Is speech-to-text configured? (Never reveals the key.) */
export function GET(request: Request) {
  const refused = rejectUnsafeRequest(request);
  if (refused) return refused;
  return Response.json(sttStatus(effectiveEnv()));
}

/** Transcribes an uploaded audio recording. The body is the raw audio; Content-Type is its format. */
export async function POST(request: Request) {
  const refused = rejectUnsafeRequest(request);
  if (refused) return refused;
  const mimeType = request.headers.get("content-type") || "audio/webm";
  const audio = new Uint8Array(await request.arrayBuffer());
  if (!audio.length) {
    return Response.json({ ok: false, error: "No audio was received." }, { status: 400 });
  }
  if (audio.length > 25 * 1024 * 1024) {
    return Response.json({ ok: false, error: "The recording is too large (max 25 MB)." }, { status: 413 });
  }
  try {
    const text = await transcribe(audio, mimeType);
    return Response.json({ text });
  } catch (error) {
    const status = error instanceof SttError ? error.status : 500;
    if (status !== 503) console.error("[alfred] speech-to-text failed", error);
    return Response.json({ ok: false, error: error instanceof Error ? error.message : "Transcription failed." }, { status });
  }
}
