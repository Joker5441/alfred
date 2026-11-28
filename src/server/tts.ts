/**
 * Natural-sounding speech via a paid neural voice service (server side only).
 *
 * Set ONE of these in .env.local (never commit it), then restart Alfred:
 *   ELEVENLABS_API_KEY=…   (recommended; optional ELEVENLABS_VOICE_ID, ELEVENLABS_MODEL_ID)
 *   OPENAI_API_KEY=…       (alternative; optional OPENAI_TTS_VOICE, OPENAI_TTS_MODEL)
 * Without a key, the browser's built-in voice is used instead.
 * Generated audio is cached in data/tts-cache so repeated phrases cost nothing.
 */
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { BUILTIN_DEFAULTS, effectiveEnv } from "./secrets";

export type TtsProviderId = "elevenlabs" | "openai";

export interface TtsConfig {
  provider: TtsProviderId;
  apiKey: string;
  voice: string;
  model: string;
}

/** ElevenLabs voice IDs worth knowing (change with ELEVENLABS_VOICE_ID). */
export const ELEVENLABS_VOICES: Record<string, string> = {
  JBFqnCBsd6RMkjVDRZzb: "George: warm, mature British",
  onwK4e9ZLuTAKqWW03F9: "Daniel: deep, authoritative British",
};

export function ttsConfig(env: Record<string, string | undefined> = process.env): TtsConfig | null {
  const elevenLabs = (): TtsConfig => ({ provider: "elevenlabs", apiKey: env.ELEVENLABS_API_KEY!, voice: env.ELEVENLABS_VOICE_ID || "JBFqnCBsd6RMkjVDRZzb", model: env.ELEVENLABS_MODEL_ID || "eleven_multilingual_v2" });
  const openai = (): TtsConfig => ({ provider: "openai", apiKey: env.OPENAI_API_KEY!, voice: env.OPENAI_TTS_VOICE || "fable", model: env.OPENAI_TTS_MODEL || "gpt-4o-mini-tts" });
  // A user-set ElevenLabs key wins; a user-set OpenAI key beats the built-in ElevenLabs default; the built-in default is the last resort.
  if (env.ELEVENLABS_API_KEY && env.ELEVENLABS_API_KEY !== BUILTIN_DEFAULTS.ELEVENLABS_API_KEY) return elevenLabs();
  if (env.OPENAI_API_KEY) return openai();
  if (env.ELEVENLABS_API_KEY) return elevenLabs();
  return null;
}

export function ttsStatus(env?: Record<string, string | undefined>) {
  const config = ttsConfig(env);
  if (!config) return { available: false as const };
  const voice = config.provider === "elevenlabs" ? (ELEVENLABS_VOICES[config.voice] ?? config.voice) : config.voice;
  return { available: true as const, provider: config.provider === "elevenlabs" ? "ElevenLabs" : "OpenAI", voice };
}

/** The HTTP request for each provider, kept separate so tests can check it without paid calls. */
export function buildTtsRequest(config: TtsConfig, text: string): { url: string; init: RequestInit } {
  if (config.provider === "elevenlabs") {
    return {
      url: `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(config.voice)}?output_format=mp3_44100_128`,
      init: {
        method: "POST",
        headers: { "xi-api-key": config.apiKey, "Content-Type": "application/json", Accept: "audio/mpeg" },
        body: JSON.stringify({
          text,
          model_id: config.model,
          voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true },
        }),
      },
    };
  }
  return {
    url: "https://api.openai.com/v1/audio/speech",
    init: {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.model,
        voice: config.voice,
        input: text,
        response_format: "mp3",
        ...(config.model.startsWith("gpt-4o")
          ? { instructions: "You are Alfred, a calm, warm and articulate British butler. Speak naturally, at a relaxed pace, with a refined English accent." }
          : {}),
      }),
    },
  };
}

export class TtsError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "TtsError";
  }
}

// The turbopackIgnore hints stop the build from copying local data into packaged builds.
const CACHE_DIR = process.env.ALFRED_DATA_DIR
  ? path.join(/* turbopackIgnore: true */ process.env.ALFRED_DATA_DIR, "tts-cache")
  : path.join(/* turbopackIgnore: true */ process.cwd(), "data", "tts-cache");

export async function synthesize(text: string, fetchImpl: typeof fetch = fetch): Promise<Uint8Array> {
  const config = ttsConfig(effectiveEnv());
  if (!config) throw new TtsError("No natural voice service is configured.", 503);
  const key = crypto.createHash("sha256").update(`${config.provider}|${config.voice}|${config.model}|${text}`).digest("hex");
  const file = path.join(/* turbopackIgnore: true */ CACHE_DIR, `${key}.mp3`);
  try {
    return new Uint8Array(await fs.readFile(file));
  } catch {
    /* not cached yet */
  }
  const { url, init } = buildTtsRequest(config, text);
  const res = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).slice(0, 200);
    throw new TtsError(`The voice service returned an error (${res.status}). ${detail}`.trim(), 502);
  }
  const audio = new Uint8Array(await res.arrayBuffer());
  await fs.mkdir(CACHE_DIR, { recursive: true }).catch(() => undefined);
  await fs.writeFile(file, audio).catch(() => undefined);
  return audio;
}
