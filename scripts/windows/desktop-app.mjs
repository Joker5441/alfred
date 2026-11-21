/**
 * The Windows part of `npm run desktop-app`.
 * Builds Alfred.exe (the launcher) and adds "Alfred" shortcuts to the Desktop and
 * Start menu. They run this project folder, rebuilding it after code changes, so
 * Alfred always shows the latest version (like Alfred.app on a Mac).
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compileLauncher } from "./launcher.mjs";

const projectDir = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));
const stateDir = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "Alfred", "Project");
const exe = path.join(stateDir, "Alfred.exe");
const { version } = JSON.parse(fs.readFileSync(path.join(projectDir, "package.json"), "utf8"));

try {
  console.log("Building Alfred.exe…");
  compileLauncher(exe, version);
} catch (error) {
  console.error(`\nCouldn't build Alfred.exe: ${error.message}`);
  process.exit(1);
}

console.log("Adding the Alfred shortcuts…");
const result = spawnSync(exe, ["--install", "--project", projectDir], { encoding: "utf8" });
if (result.status !== 0) {
  console.error(`\nCouldn't create the shortcuts. ${(result.stderr || result.error?.message || "").trim()}`);
  console.error(`More details: ${path.join(stateDir, "Logs", "launcher.log")}`);
  process.exit(1);
}
for (const line of (result.stdout || "").split(/\r?\n/).filter(Boolean)) console.log(`  ${line}`);

console.log(`
Done. Double-click "Alfred" on your Desktop (or find it in the Start menu) to start Alfred in its own window.
- The first start after a code change takes a minute or two while Alfred rebuilds itself.
- Close Alfred's window to stop it.
- If you move this project folder, run npm run desktop-app again.
- Logs: ${path.join(stateDir, "Logs")}`);
