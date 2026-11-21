import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

type Env = Record<string, string | undefined>;
const requireCjs = createRequire(import.meta.url);
const { parseEnv, dataDirectory, loadSettings } = requireCjs("../scripts/windows/alfred-server.cjs") as {
  parseEnv: (text: string) => Record<string, string>;
  dataDirectory: (env: Env) => string;
  loadSettings: (file: string, env: Env) => number;
};

describe("Windows app settings (alfred.env)", () => {
  it("reads KEY=value lines like .env.local, ignoring comments, quotes and Notepad's byte-order mark", () => {
    const text = "\uFEFF# Natural voice\r\nELEVENLABS_API_KEY=abc123 # pasted key\r\nNEWS_SOURCE_NAME=\"BBC News\"\r\nexport SINGLE='x y'\r\nOPENAI_API_KEY=\r\nnot a setting\r\n";
    expect(parseEnv(text)).toEqual({ ELEVENLABS_API_KEY: "abc123", NEWS_SOURCE_NAME: "BBC News", SINGLE: "x y", OPENAI_API_KEY: "" });
  });

  it("keeps data in %APPDATA%\\Alfred unless ALFRED_DATA_DIR says otherwise", () => {
    const roaming = "C:\\Users\\Shalin\\AppData\\Roaming";
    expect(dataDirectory({ APPDATA: roaming })).toBe(path.join(roaming, "Alfred"));
    expect(dataDirectory({ APPDATA: roaming, ALFRED_DATA_DIR: "D:\\Alfred data" })).toBe("D:\\Alfred data");
  });

  it("applies keys but never lets the file change the port, address or data folder", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "alfred-env-"));
    try {
      const file = path.join(dir, "alfred.env");
      fs.writeFileSync(file, "ELEVENLABS_API_KEY=key-from-file\nPORT=80\nhostname=0.0.0.0\nALFRED_DATA_DIR=C:\\elsewhere\nOPENAI_API_KEY=\n");
      const env: Env = { PORT: "3210" };
      expect(loadSettings(file, env)).toBe(1);
      expect(env).toEqual({ PORT: "3210", ELEVENLABS_API_KEY: "key-from-file" });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("copes with a missing settings file", () => {
    expect(loadSettings(path.join(os.tmpdir(), "alfred-missing", "alfred.env"), {})).toBe(0);
  });
});
