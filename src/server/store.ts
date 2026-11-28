/**
 * Local persistence: one JSON file (data/alfred-db.json).
 *
 * - Created automatically from the fictional seed on first run.
 * - Written atomically (temp file + rename) so a crash can't corrupt it.
 * - "Rolling dates": when the stored scenario's day is in the past, every date
 *   is moved forward so the demo always feels like today (Settings → Demo data).
 *
 * To swap in a real database later (SQLite, Postgres…), keep these function
 * signatures and change their insides. Nothing else in the app reads the file.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { appConfig } from "@/config/app";
import { dayDiff, shiftDatesDeep, toISODate } from "@/core/dates";
import type { AlfredState } from "@/core/types";
import { DEFAULT_SETTINGS, buildSeedState } from "@/mock-data";

/** ALFRED_DATA_DIR lets an installed copy (e.g. the Windows app) keep its data in the user's profile. */
const DATA_FILE = process.env.ALFRED_DATA_DIR
  ? path.join(/* turbopackIgnore: true */ process.env.ALFRED_DATA_DIR, "alfred-db.json")
  : path.join(/* turbopackIgnore: true */ process.cwd(), appConfig.dataFile);

let queue: Promise<unknown> = Promise.resolve();

/** Runs store operations one at a time so concurrent requests can't overwrite each other. */
function serialise<T>(fn: () => Promise<T>): Promise<T> {
  const next = queue.then(fn, fn);
  queue = next.catch(() => undefined);
  return next;
}

async function readFile(): Promise<AlfredState | undefined> {
  let raw: string;
  for (let attempt = 1; ; attempt++) {
    try {
      raw = await fs.readFile(DATA_FILE, "utf8");
      break;
    } catch (error) {
      // No data file yet → first run, so the caller seeds it.
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      // A transient read error (antivirus, file locking) must NOT cause a re-seed that overwrites good data.
      if (attempt >= 5) throw error;
      await new Promise((resolve) => setTimeout(resolve, 50 * attempt));
    }
  }
  try {
    return JSON.parse(raw) as AlfredState;
  } catch {
    const backup = DATA_FILE.replace(/\.json$/, `.corrupt-${Date.now()}.json`);
    await fs.rename(DATA_FILE, backup).catch(() => undefined);
    console.warn(`[alfred] Data file was unreadable; moved it to ${backup} and re-created the demo data.`);
    return undefined;
  }
}

async function writeFile(state: AlfredState): Promise<void> {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  const tmp = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(state, null, 1), "utf8");
  await replaceFile(tmp, DATA_FILE);
}

/** Windows can briefly lock a file (antivirus, search indexing), so the final rename is retried for up to ~2 seconds. */
async function replaceFile(from: string, to: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await fs.rename(from, to);
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (attempt >= 10 || (code !== "EPERM" && code !== "EACCES" && code !== "EBUSY")) throw error;
      await new Promise((resolve) => setTimeout(resolve, 50 * attempt));
    }
  }
}

/** Adds settings introduced after this data file was created, keeping the user's own values. */
export function withDefaultSettings(state: AlfredState): AlfredState {
  const settings = { ...DEFAULT_SETTINGS, ...state.settings, voice: { ...DEFAULT_SETTINGS.voice, ...state.settings.voice } };
  return JSON.stringify(settings) === JSON.stringify(state.settings) ? state : { ...state, settings };
}

/** Moves every date in the scenario forward by `days` (meta and settings untouched). */
export function rollForward(state: AlfredState, days: number, today: string): AlfredState {
  const { meta, settings, ...collections } = state;
  const shifted = shiftDatesDeep(collections, days);
  return { meta: { ...meta, anchorDate: today }, settings, ...shifted };
}

async function loadUnlocked(now: Date): Promise<AlfredState> {
  let state = await readFile();
  if (!state || state.meta?.schemaVersion !== appConfig.schemaVersion) {
    state = buildSeedState(now);
    await writeFile(state);
    return state;
  }
  const upgraded = withDefaultSettings(state);
  if (upgraded !== state) {
    state = upgraded;
    await writeFile(state);
  }
  const today = toISODate(now);
  if (state.settings.rollingDates) {
    const behind = dayDiff(state.meta.anchorDate, today);
    if (behind > 0) {
      state = rollForward(state, behind, today);
      await writeFile(state);
    }
  }
  return state;
}

export function loadState(now = new Date()): Promise<AlfredState> {
  return serialise(() => loadUnlocked(now));
}

/** Load → change → save, as one uninterrupted step. */
export function mutateState<R>(fn: (state: AlfredState) => Promise<{ state: AlfredState; result: R }> | { state: AlfredState; result: R }, now = new Date()) {
  return serialise(async () => {
    const current = await loadUnlocked(now);
    const out = await fn(current);
    if (out.state !== current) await writeFile(out.state);
    return out;
  });
}

export function resetState(now = new Date()): Promise<AlfredState> {
  return serialise(async () => {
    const fresh = buildSeedState(now);
    await writeFile(fresh);
    return fresh;
  });
}

export const dataFilePath = DATA_FILE;
