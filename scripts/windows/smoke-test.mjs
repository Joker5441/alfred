/**
 * Automated check of the Windows build. GitHub Actions runs it on a Windows machine
 * after `npm run package:windows` (.github/workflows/windows-installer.yml):
 *   1. installs Alfred silently and checks its files and shortcuts;
 *   2. starts it with Alfred.exe and checks the pages, the assistant and the API safety guard;
 *   3. stops and uninstalls it, checking that the user's data is kept;
 *   4. tests the project-folder mode that `npm run desktop-app` sets up, including a rebuild.
 * Exits with an error (failing the workflow) if anything is wrong.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

if (process.platform !== "win32") {
  console.error("This test runs on Windows (GitHub Actions does it automatically).");
  process.exit(1);
}

const root = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));
const { version } = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const installer = path.join(root, "dist", `Alfred-Setup-${version}.exe`);
const local = process.env.LOCALAPPDATA;
const roaming = process.env.APPDATA;
const appDir = path.join(local, "Programs", "Alfred");
const appExe = path.join(appDir, "Alfred.exe");
const dataDir = path.join(roaming, "Alfred");
const projectExe = path.join(local, "Alfred", "Project", "Alfred.exe");
const startMenu = path.join(roaming, "Microsoft", "Windows", "Start Menu", "Programs");
const desktop = path.join(os.homedir(), "Desktop");

let failures = 0;
const check = (ok, message) => {
  if (ok) console.log(`  ✓ ${message}`);
  else {
    failures++;
    console.error(`  ✗ ${message}`);
  }
};
const section = (title) => console.log(`\n${title}`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs a program and waits for it. No output pipes, so a server it starts can't hold this script up. */
function run(exe, args, timeoutSeconds = 120) {
  const result = spawnSync(exe, args, { stdio: "ignore", timeout: timeoutSeconds * 1000, windowsHide: true });
  if (result.error) console.error(`    ${path.basename(exe)}: ${result.error.message}`);
  return result.status;
}

function request(method, pathname, { headers = {}, body } = {}) {
  return new Promise((resolve) => {
    const req = http.request({ host: "127.0.0.1", port: 3210, path: pathname, method, headers, timeout: 60_000 }, (res) => {
      let text = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => (text += chunk));
      res.on("end", () => resolve({ status: res.statusCode, text }));
    });
    req.on("timeout", () => req.destroy(new Error("timed out")));
    req.on("error", (error) => resolve({ status: 0, text: error.message }));
    if (body) req.write(body);
    req.end();
  });
}

const isUp = async () => {
  const health = await request("GET", "/api/health");
  return health.status === 200 && health.text.includes('"alfred"');
};

async function waitFor(condition, seconds) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    if (await condition()) return true;
    await sleep(500);
  }
  return false;
}

/** Checks a running Alfred: pages, docs, the assistant, the safety guard and where data is saved. */
async function checkAlfred({ dataFile, settingsShows, serverLog, logShows }) {
  check(await isUp(), "the health check answers");
  const home = await request("GET", "/");
  check(home.status === 200 && home.text.includes("Alfred"), "the home page loads");
  const handover = await request("GET", "/handover");
  check(handover.status === 200 && handover.text.includes("Handover guide") && !handover.text.includes(">Not found<"), "the Handover guide finds the docs");
  const settings = await request("GET", "/settings");
  check(settings.status === 200 && settings.text.includes(settingsShows), `Settings shows the data file (${settingsShows})`);
  const answer = await request("POST", "/api/assistant", {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Good morning, Alfred" }),
  });
  let reply = "";
  try {
    reply = JSON.parse(answer.text).reply?.text ?? "";
  } catch {
    reply = answer.text.slice(0, 200);
  }
  check(answer.status === 200 && /good (morning|afternoon|evening)/i.test(reply), `the assistant replies: "${reply.slice(0, 70)}…"`);
  const crossSite = await request("POST", "/api/commands", {
    headers: { "Content-Type": "application/json", Origin: "https://example.com", "Sec-Fetch-Site": "cross-site" },
    body: "{}",
  });
  check(crossSite.status === 403, "requests from other websites are refused");
  check(fs.existsSync(dataFile), `data is saved in ${dataFile}`);
  const log = fs.existsSync(serverLog) ? fs.readFileSync(serverLog, "utf8") : "";
  check(log.includes(logShows), `the server log is written (${serverLog})`);
}

function printLogs(folder) {
  if (!fs.existsSync(folder)) return;
  for (const name of fs.readdirSync(folder).filter((file) => file.endsWith(".log"))) {
    const lines = fs.readFileSync(path.join(folder, name), "utf8").trim().split(/\r?\n/);
    console.log(`\n--- ${path.join(folder, name)} (last 40 lines)\n${lines.slice(-40).join("\n")}`);
  }
}

function shortcutTarget(file) {
  const script = `$s = (New-Object -ComObject WScript.Shell).CreateShortcut('${file.replace(/'/g, "''")}'); $s.TargetPath + ' ' + $s.Arguments`;
  const result = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], { encoding: "utf8" });
  return (result.stdout || "").trim();
}

async function main() {
  section("1. Installing");
  check(fs.existsSync(installer), `the installer exists (${path.relative(root, installer)})`);
  check(run(installer, ["/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART", "/SP-", `/LOG=${path.join(root, "dist", "install.log")}`], 300) === 0, "the installer finishes without errors");
  for (const file of ["Alfred.exe", "alfred-server.cjs", "alfred-log.cjs", "server.js", path.join("node", "node.exe"), path.join("node", "LICENSE"), path.join("docs", "HANDOVER.md"), path.join(".next", "static")]) {
    check(fs.existsSync(path.join(appDir, file)), `installed ${file}`);
  }
  check(!fs.existsSync(path.join(appDir, "data")), "no local data was packaged");
  check(!fs.readdirSync(appDir).some((name) => name.startsWith(".env")), "no .env files were packaged");
  check(fs.existsSync(path.join(startMenu, "Alfred.lnk")), "Start menu shortcut");
  check(fs.existsSync(path.join(desktop, "Alfred.lnk")), "Desktop shortcut");
  check(fs.existsSync(path.join(dataDir, "alfred.env")), "settings file (alfred.env) in the data folder");

  section("2. Running the installed app");
  check(run(appExe, ["--server"], 180) === 0, "Alfred.exe starts the server");
  await checkAlfred({
    dataFile: path.join(dataDir, "alfred-db.json"),
    settingsShows: "AppData",
    serverLog: path.join(local, "Alfred", "App", "Logs", "server.log"),
    logShows: "[alfred]",
  });
  check(run(appExe, ["--stop"]) === 0, "Alfred.exe --stop stops it");
  check(await waitFor(async () => !(await isUp()), 20), "the server has stopped");

  section("3. Uninstalling");
  run(path.join(appDir, "unins000.exe"), ["/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART"], 120);
  check(await waitFor(async () => !fs.existsSync(appExe), 120), "the program files were removed");
  check(!fs.existsSync(path.join(startMenu, "Alfred.lnk")), "the Start menu shortcut was removed");
  check(fs.existsSync(path.join(dataDir, "alfred-db.json")) && fs.existsSync(path.join(dataDir, "alfred.env")), "your data and settings were kept");

  section("4. Project folder mode (npm run desktop-app)");
  const setup = spawnSync(process.execPath, [path.join(root, "scripts", "desktop-app.mjs")], { cwd: root, stdio: "inherit", timeout: 180_000 });
  check(setup.status === 0, "npm run desktop-app finishes");
  check(fs.existsSync(projectExe), "Alfred.exe was built for the project");
  for (const link of [path.join(desktop, "Alfred.lnk"), path.join(startMenu, "Alfred.lnk")]) {
    const target = shortcutTarget(link);
    check(target.toLowerCase().includes(projectExe.toLowerCase()) && target.includes("--project"), `${link} opens the project (${target})`);
  }
  fs.rmSync(path.join(root, ".next", "BUILD_ID"), { force: true }); // so the launcher has to rebuild
  check(run(projectExe, ["--project", root, "--server"], 900) === 0, "Alfred.exe rebuilds the project and starts it");
  check(fs.existsSync(path.join(root, ".next", "BUILD_ID")), "the project was rebuilt");
  await checkAlfred({
    dataFile: path.join(root, "data", "alfred-db.json"),
    settingsShows: "data/alfred-db.json",
    serverLog: path.join(local, "Alfred", "Project", "Logs", "server.log"),
    logShows: "Next.js",
  });
  check(run(projectExe, ["--project", root, "--stop"]) === 0, "Alfred.exe --stop stops it");
  check(await waitFor(async () => !(await isUp()), 20), "the server has stopped");
  for (const link of [path.join(desktop, "Alfred.lnk"), path.join(startMenu, "Alfred.lnk")]) fs.rmSync(link, { force: true });
}

try {
  await main();
} catch (error) {
  failures++;
  console.error(`\n✗ The test itself failed: ${error.stack || error}`);
}
if (failures > 0) {
  printLogs(path.join(local, "Alfred", "App", "Logs"));
  printLogs(path.join(local, "Alfred", "Project", "Logs"));
  console.error(`\n${failures} check(s) failed.`);
  process.exit(1);
}
console.log("\nAll Windows checks passed.");
