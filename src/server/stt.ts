/**
 * Speech-to-text via ElevenLabs Scribe (server side only, so the key never
 * reaches the browser). Used by /api/stt. When no ElevenLabs key is configured,
 * the client falls back to the browser's built-in speech recognition.
 *
 * The key must have speech-to-text permission (not only text-to-speech).
 */
import { effectiveEnv } from "./secrets";

export type SttProviderId = "elevenlabs";

export interface SttConfig {
  provider: SttProviderId;
  apiKey: string;
  model: string;
}

export function sttConfig(env: Record<string, string | undefined> = process.env): SttConfig | null {
  if (env.ELEVENLABS_API_KEY) {
    return { provider: "elevenlabs", apiKey: env.ELEVENLABS_API_KEY, model: env.ELEVENLABS_STT_MODEL || "scribe_v1" };
  }
  return null;
}

export function sttStatus(env?: Record<string, string | undefined>) {
  const config = sttConfig(env);
  if (!config) return { available: false as const };
  return { available: true as const, provider: "ElevenLabs" };
}

function fileName(mimeType: string): string {
  if (mimeType.includes("mp4") || mimeType.includes("mpeg") || mimeType.includes("mp3")) return "audio.mp4";
  if (mimeType.includes("ogg")) return "audio.ogg";
  if (mimeType.includes("wav")) return "audio.wav";
  return "audio.webm";
}

/** The HTTP request for ElevenLabs Scribe, kept separate so tests can check it without a paid call. */
export function buildSttRequest(config: SttConfig, audio: Uint8Array, mimeType: string): { url: string; init: RequestInit } {
  const form = new FormData();
  form.append("model_id", config.model);
  form.append("file", new Blob([audio as BlobPart], { type: mimeType || "audio/webm" }), fileName(mimeType));
  return {
    url: "https://api.elevenlabs.io/v1/speech-to-text",
    init: { method: "POST", headers: { "xi-api-key": config.apiKey }, body: form },
  };
}

export class SttError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "SttError";
  }
}

export async function transcribe(audio: Uint8Array, mimeType: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  const config = sttConfig(effectiveEnv());
  if (!config) throw new SttError("No speech-to-text service is configured.", 503);
  const { url, init } = buildSttRequest(config, audio, mimeType);
  const res = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).slice(0, 200);
    throw new SttError(`The speech-to-text service returned an error (${res.status}). ${detail}`.trim(), 502);
  }
  const data = (await res.json()) as { text?: string };
  return (data.text ?? "").trim();
}
