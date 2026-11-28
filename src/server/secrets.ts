/**
 * Runtime API-key store (server side only).
 *
 * Lets Alfred's Settings → API keys tab save keys while the app is running, with
 * no file editing or restart. Values are written to secrets.json in the data
 * folder (git-ignored, and never bundled into a build) and are NEVER sent to the
 * browser — only whether each one is configured.
 *
 * A key saved here overrides the matching environment variable (.env.local on a
 * dev machine, alfred.env in the installed Windows app).
 */
import fs from "node:fs";
import path from "node:path";

export interface SecretField {
  /** The environment-variable name, e.g. ELEVENLABS_API_KEY. */
  id: string;
  label: string;
  group: "voice" | "news" | "assistant";
  /** true → a password field whose value is never echoed back to the browser. */
  secret: boolean;
  placeholder?: string;
  help?: string;
}

/** Every key/setting the Settings tab can edit, in display order. */
export const SECRET_FIELDS: SecretField[] = [
  { id: "ELEVENLABS_API_KEY", label: "ElevenLabs API key", group: "voice", secret: true, placeholder: "sk_…", help: "Powers Alfred's natural text-to-speech voice. Create one at elevenlabs.io." },
  { id: "ELEVENLABS_VOICE_ID", label: "ElevenLabs voice ID", group: "voice", secret: false, placeholder: "JBFqnCBsd6RMkjVDRZzb", help: "George (warm British) by default; Daniel is onwK4e9ZLuTAKqWW03F9." },
  { id: "ELEVENLABS_MODEL_ID", label: "ElevenLabs model", group: "voice", secret: false, placeholder: "eleven_multilingual_v2" },
  { id: "OPENAI_API_KEY", label: "OpenAI API key", group: "voice", secret: true, placeholder: "sk-…", help: "Alternative voice provider, used only when no ElevenLabs key is set." },
  { id: "OPENAI_TTS_VOICE", label: "OpenAI voice", group: "voice", secret: false, placeholder: "fable" },
  { id: "OPENAI_TTS_MODEL", label: "OpenAI model", group: "voice", secret: false, placeholder: "gpt-4o-mini-tts" },
  { id: "NEWS_RSS_URL", label: "News RSS feed", group: "news", secret: false, placeholder: "https://feeds.bbci.co.uk/news/rss.xml", help: "Any public RSS feed. BBC News by default." },
  { id: "NEWS_SOURCE_NAME", label: "News source name", group: "news", secret: false, placeholder: "BBC News" },
  { id: "ANTHROPIC_API_KEY", label: "Anthropic (Claude) API key", group: "assistant", secret: true, placeholder: "sk-ant-…", help: "For a future real Claude assistant. That provider isn't built yet." },
];

const FIELD_IDS = new Set(SECRET_FIELDS.map((f) => f.id));
const MAX_VALUE_LENGTH = 400;

/**
 * Keys that ship with Alfred so the natural voice works out of the box, with no
 * setup. INTENTIONALLY bundled into builds, so Alfred's own secret scan won't
 * flag it. Use only a LOW-VALUE key with a hard spending cap and the narrowest
 * scope (text-to-speech only) — anyone with the app can read it. A key entered in
 * Settings → API keys, or set in .env.local / alfred.env, overrides this.
 */
export const BUILTIN_DEFAULTS: Record<string, string> = {
  ELEVENLABS_API_KEY: "sk_f1fd9f450cb4991e9cf02ae5d75f8ab02b451051783619dd",
};

// The turbopackIgnore hints stop the build from tracing local data into packaged builds.
const SECRETS_FILE = process.env.ALFRED_DATA_DIR
  ? path.join(/* turbopackIgnore: true */ process.env.ALFRED_DATA_DIR, "secrets.json")
  : path.join(/* turbopackIgnore: true */ process.cwd(), "data", "secrets.json");

/** Keys saved via the Settings tab. Returns {} if there are none or the file can't be read. */
export function readSecrets(): Record<string, string> {
  let raw: string;
  try {
    raw = fs.readFileSync(SECRETS_FILE, "utf8");
  } catch {
    return {};
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (FIELD_IDS.has(key) && typeof value === "string" && value.trim()) out[key] = value;
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * process.env with built-in defaults underneath and saved keys on top.
 * Precedence: saved (Settings tab) > environment (.env.local / alfred.env) > built-in default.
 * Read wherever a key is used.
 */
export function effectiveEnv(): NodeJS.ProcessEnv {
  const out: NodeJS.ProcessEnv = { ...process.env };
  for (const [key, value] of Object.entries(BUILTIN_DEFAULTS)) if (!out[key]) out[key] = value;
  for (const [key, value] of Object.entries(readSecrets())) out[key] = value;
  return out;
}

/** Saves keys. A blank value removes that one, falling back to the environment. */
export function saveSecrets(values: Record<string, unknown>): void {
  const current = readSecrets();
  for (const [key, value] of Object.entries(values)) {
    if (!FIELD_IDS.has(key) || typeof value !== "string") continue;
    const trimmed = value.trim().slice(0, MAX_VALUE_LENGTH);
    if (trimmed) current[key] = trimmed;
    else delete current[key];
  }
  fs.mkdirSync(path.dirname(SECRETS_FILE), { recursive: true });
  const tmp = `${SECRETS_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(current, null, 2), { encoding: "utf8", mode: 0o600 });
  fs.renameSync(tmp, SECRETS_FILE);
}

export interface SecretStatus {
  id: string;
  configured: boolean;
  source: "saved" | "env" | "default" | "none";
}

/** Per-field configured status. NEVER includes the value, so it is safe to send to the browser. */
export function secretsStatus(): SecretStatus[] {
  const saved = readSecrets();
  return SECRET_FIELDS.map((field) => {
    const inSaved = Boolean(saved[field.id]);
    const inEnv = Boolean(process.env[field.id]);
    const inDefault = Boolean(BUILTIN_DEFAULTS[field.id]);
    const source = inSaved ? "saved" : inEnv ? "env" : inDefault ? "default" : "none";
    return { id: field.id, configured: inSaved || inEnv || inDefault, source };
  });
}
