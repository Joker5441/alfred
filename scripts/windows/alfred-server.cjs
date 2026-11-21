/**
 * Starts Alfred inside the installed Windows app. Alfred.exe runs:
 *   node\node.exe alfred-server.cjs
 *
 * - Your data lives in %APPDATA%\Alfred (ALFRED_DATA_DIR), outside the program
 *   folder, so updating or reinstalling Alfred keeps it.
 * - Optional keys (e.g. ELEVENLABS_API_KEY for the natural voice) are read from
 *   %APPDATA%\Alfred\alfred.env. The installer itself never contains any keys.
 * - The server listens on 127.0.0.1 only, so other computers can't reach it.
 *
 * Not used when running from the project folder (npm run dev / npm run desktop-app).
 */
"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

/** Names in alfred.env that would break how the app is wired up, so they are ignored. */
const RESERVED = new Set(["ALFRED_DATA_DIR", "ALFRED_LOG_FILE", "HOSTNAME", "NODE_ENV", "NODE_OPTIONS", "PORT"]);

/** Reads KEY=value lines, the same format as .env.local. */
function parseEnv(text) {
  const values = {};
  for (const raw of text.replace(/^﻿/, "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    let value = match[2].trim();
    const quote = value[0];
    if ((quote === '"' || quote === "'") && value.length >= 2 && value.endsWith(quote)) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, "");
    values[match[1]] = value;
  }
  return values;
}

/** Where Alfred keeps its data on Windows (ALFRED_DATA_DIR wins when set). */
function dataDirectory(env = process.env) {
  if (env.ALFRED_DATA_DIR) return env.ALFRED_DATA_DIR;
  return path.join(env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"), "Alfred");
}

/** Copies the settings from alfred.env into `env` and returns how many were used. */
function loadSettings(file, env = process.env) {
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    return 0;
  }
  let used = 0;
  for (const [key, value] of Object.entries(parseEnv(text))) {
    if (value === "" || RESERVED.has(key.toUpperCase())) continue;
    env[key] = value;
    used++;
  }
  return used;
}

function start() {
  require("./alfred-log.cjs");
  const dataDir = dataDirectory();
  fs.mkdirSync(dataDir, { recursive: true });
  const settingsFile = path.join(dataDir, "alfred.env");
  const example = path.join(__dirname, "alfred.env.example");
  if (!fs.existsSync(settingsFile) && fs.existsSync(example)) fs.copyFileSync(example, settingsFile);
  const used = loadSettings(settingsFile);

  process.env.ALFRED_DATA_DIR = dataDir;
  process.env.HOSTNAME = "127.0.0.1";
  process.env.PORT = process.env.PORT || "3210";
  process.env.NEXT_TELEMETRY_DISABLED = "1";
  console.log(`[alfred] ${new Date().toISOString()} starting on http://127.0.0.1:${process.env.PORT}, data in ${dataDir}${used ? `, ${used} setting(s) from alfred.env` : ""}`);
  require("./server.js");
}

module.exports = { parseEnv, dataDirectory, loadSettings, RESERVED };

if (require.main === module) start();
