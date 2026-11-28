import { describe, expect, it } from "vitest";
import { parseRss } from "@/server/news";
import { BUILTIN_DEFAULTS } from "@/server/secrets";
import { buildSttRequest, sttConfig, sttStatus } from "@/server/stt";
import { buildTtsRequest, ttsConfig, ttsStatus } from "@/server/tts";

describe("natural voice service (no paid calls)", () => {
  it("is off until an API key is configured", () => {
    expect(ttsConfig({})).toBeNull();
    expect(ttsStatus({})).toEqual({ available: false });
  });

  it("prefers ElevenLabs and builds its request with a British voice", () => {
    const config = ttsConfig({ ELEVENLABS_API_KEY: "test-key", OPENAI_API_KEY: "other" })!;
    expect(config.provider).toBe("elevenlabs");
    const { url, init } = buildTtsRequest(config, "Good morning, Sir.");
    expect(url).toBe("https://api.elevenlabs.io/v1/text-to-speech/JBFqnCBsd6RMkjVDRZzb?output_format=mp3_44100_128");
    expect((init.headers as Record<string, string>)["xi-api-key"]).toBe("test-key");
    expect(JSON.parse(String(init.body))).toMatchObject({ text: "Good morning, Sir.", model_id: "eleven_multilingual_v2" });
    expect(ttsStatus({ ELEVENLABS_API_KEY: "test-key" })).toMatchObject({ available: true, provider: "ElevenLabs" });
  });

  it("supports OpenAI with butler-style instructions", () => {
    const { url, init } = buildTtsRequest(ttsConfig({ OPENAI_API_KEY: "sk-test" })!, "Hello");
    expect(url).toBe("https://api.openai.com/v1/audio/speech");
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({ model: "gpt-4o-mini-tts", voice: "fable", input: "Hello" });
    expect(body.instructions).toMatch(/British butler/);
  });
});

describe("news feed", () => {
  it("reads headlines from RSS", () => {
    const xml = `<rss><channel><title>Feed</title>
      <item><title><![CDATA[Bridge reopens]]></title><description><![CDATA[Traffic flows &amp; trains run.]]></description><link>https://example.com/a?x=1&amp;y=2</link></item>
      <item><title>Second story</title><description></description><link>https://example.com/b</link></item>
    </channel></rss>`;
    expect(parseRss(xml)).toEqual([
      { title: "Bridge reopens", summary: "Traffic flows & trains run.", link: "https://example.com/a?x=1&y=2" },
      { title: "Second story", summary: "", link: "https://example.com/b" },
    ]);
  });
});

describe("speech-to-text (no paid calls)", () => {
  it("is off until an ElevenLabs key is configured", () => {
    expect(sttConfig({})).toBeNull();
    expect(sttStatus({})).toEqual({ available: false });
  });

  it("builds the ElevenLabs Scribe request", () => {
    const config = sttConfig({ ELEVENLABS_API_KEY: "test-key" })!;
    expect(config.provider).toBe("elevenlabs");
    const { url, init } = buildSttRequest(config, new Uint8Array([1, 2, 3]), "audio/webm");
    expect(url).toBe("https://api.elevenlabs.io/v1/speech-to-text");
    expect((init.headers as Record<string, string>)["xi-api-key"]).toBe("test-key");
    const form = init.body as FormData;
    expect(form.get("model_id")).toBe("scribe_v1");
    expect(form.get("file")).toBeInstanceOf(Blob);
    expect(sttStatus({ ELEVENLABS_API_KEY: "x" })).toMatchObject({ available: true, provider: "ElevenLabs" });
  });
});

describe("voice provider selection (finding 10)", () => {
  it("a user's OpenAI key beats the built-in ElevenLabs default", () => {
    expect(ttsConfig({ ELEVENLABS_API_KEY: BUILTIN_DEFAULTS.ELEVENLABS_API_KEY, OPENAI_API_KEY: "sk-user" })?.provider).toBe("openai");
  });

  it("a user's own ElevenLabs key still wins over OpenAI", () => {
    expect(ttsConfig({ ELEVENLABS_API_KEY: "user-eleven", OPENAI_API_KEY: "sk-user" })?.provider).toBe("elevenlabs");
  });

  it("falls back to the built-in ElevenLabs default when nothing else is set", () => {
    expect(ttsConfig({ ELEVENLABS_API_KEY: BUILTIN_DEFAULTS.ELEVENLABS_API_KEY })?.provider).toBe("elevenlabs");
  });
});
