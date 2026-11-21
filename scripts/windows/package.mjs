/**
 * npm run package:windows
 * Builds the Windows installer, dist/Alfred-Setup-<version>.exe:
 *   1. builds Alfred as a self-contained server (Next.js "standalone" output);
 *   2. assembles dist/windows/app: the server, the docs, Node.js for Windows and Alfred.exe;
 *   3. compiles the installer with Inno Setup (scripts/windows/alfred.iss).
 *
 * Alfred.exe and the installer can only be made on Windows. GitHub Actions does
 * this automatically (.github/workflows/windows-installer.yml). On a Mac the
 * script still assembles the folder, which is handy for checking what goes in.
 *
 * Options: --skip-build (reuse the last standalone build)
 */
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compileLauncher } from "./launcher.mjs";

const root = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));
const here = path.join(root, "scripts", "windows");
const dist = path.join(root, "dist");
const app = path.join(dist, "windows", "app");
const { version } = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const isWindows = process.platform === "win32";

function step(message) {
  console.log(`\n▸ ${message}`);
}

function fail(message) {
  console.error(`\n✗ ${message}`);
  process.exit(1);
}

function walk(dir, visit) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, visit);
    else visit(full, entry.name);
  }
}

/** Local data and keys must never end up in the installer. */
function removePrivateFiles(dir) {
  for (const name of ["data", path.join(".next", "cache")]) fs.rmSync(path.join(dir, name), { recursive: true, force: true });
  walk(dir, (file, name) => {
    if (name.startsWith(".env")) fs.rmSync(file);
  });
}

/** Fails if any secret from this computer's .env files appears anywhere in the bundle. */
function checkForSecrets(dir) {
  const secrets = [];
  for (const envFile of [".env", ".env.local", ".env.production", ".env.production.local"]) {
    const file = path.join(root, envFile);
    if (!fs.existsSync(file)) continue;
    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = /^\s*([A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD)[A-Z0-9_]*)\s*=\s*["']?([^"'\s#]+)/i.exec(line);
      if (match && match[2].length >= 12) secrets.push({ name: match[1], value: Buffer.from(match[2]) });
    }
  }
  if (secrets.length === 0) return;
  walk(dir, (file) => {
    if (fs.statSync(file).size > 64 * 1024 * 1024) return;
    const content = fs.readFileSync(file);
    for (const secret of secrets) {
      if (content.includes(secret.value)) fail(`${secret.name} from your .env file ended up in ${path.relative(root, file)}. Nothing was packaged.`);
    }
  });
}

async function fetchOk(url) {
  const response = await fetch(url);
  if (!response.ok) fail(`Couldn't download ${url} (HTTP ${response.status}).`);
  return response;
}

/** Downloads node.exe for Windows (same version as this Node.js) and checks it against nodejs.org's checksums. */
async function windowsNode() {
  const nodeVersion = process.versions.node;
  const cache = path.join(dist, "cache");
  const exe = path.join(cache, `node-v${nodeVersion}-win-x64.exe`);
  const license = path.join(cache, `node-v${nodeVersion}-LICENSE`);
  if (!fs.existsSync(exe)) {
    const base = `https://nodejs.org/dist/v${nodeVersion}`;
    const sums = await (await fetchOk(`${base}/SHASUMS256.txt`)).text();
    const line = sums.split("\n").find((entry) => entry.trim().endsWith(" win-x64/node.exe"));
    if (!line) fail(`nodejs.org has no Windows node.exe listed for v${nodeVersion}.`);
    const data = Buffer.from(await (await fetchOk(`${base}/win-x64/node.exe`)).arrayBuffer());
    if (createHash("sha256").update(data).digest("hex") !== line.trim().split(/\s+/)[0]) fail("The downloaded node.exe didn't match its checksum. Please try again.");
    fs.mkdirSync(cache, { recursive: true });
    fs.writeFileSync(exe, data);
  }
  if (!fs.existsSync(license)) {
    const text = await (await fetchOk(`https://raw.githubusercontent.com/nodejs/node/v${nodeVersion}/LICENSE`)).text();
    fs.writeFileSync(license, text);
  }
  return { exe, license, nodeVersion };
}

function findInnoSetup() {
  if (process.env.ISCC && fs.existsSync(process.env.ISCC)) return process.env.ISCC;
  const bases = [process.env["ProgramFiles(x86)"], process.env.ProgramFiles, process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Programs")].filter(Boolean);
  for (const base of bases) {
    if (!fs.existsSync(base)) continue;
    const folders = fs.readdirSync(base).filter((name) => /^Inno Setup \d+$/.test(name)).sort().reverse();
    for (const folder of folders) {
      const iscc = path.join(base, folder, "ISCC.exe");
      if (fs.existsSync(iscc)) return iscc;
    }
  }
  return null;
}

function folderSize(dir) {
  let bytes = 0;
  walk(dir, (file) => (bytes += fs.statSync(file).size));
  return `${Math.round(bytes / 1024 / 1024)} MB`;
}

// 1. Build ---------------------------------------------------------------------------------------
if (!process.argv.includes("--skip-build")) {
  step("Building Alfred as a self-contained server…");
  const nextCli = path.join(root, "node_modules", "next", "dist", "bin", "next");
  const result = spawnSync(process.execPath, [nextCli, "build"], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, ALFRED_STANDALONE: "1", NEXT_TELEMETRY_DISABLED: "1" },
  });
  if (result.status !== 0) fail("The build failed (see the errors above).");
}
const standalone = path.join(root, ".next", "standalone");
if (!fs.existsSync(path.join(standalone, "server.js"))) fail("There's no standalone build yet. Run npm run package:windows without --skip-build.");

// 2. Assemble ------------------------------------------------------------------------------------
step("Assembling dist/windows/app…");
fs.rmSync(path.join(dist, "windows"), { recursive: true, force: true });
fs.cpSync(standalone, app, { recursive: true, dereference: true });
fs.cpSync(path.join(root, ".next", "static"), path.join(app, ".next", "static"), { recursive: true });
if (fs.existsSync(path.join(root, "public"))) fs.cpSync(path.join(root, "public"), path.join(app, "public"), { recursive: true });
// The in-app Handover guide reads these from the app folder.
for (const doc of ["README.md", "CLAUDE.md", "CHANGELOG.md", "docs"]) fs.cpSync(path.join(root, doc), path.join(app, doc), { recursive: true });
for (const file of ["alfred-server.cjs", "alfred-log.cjs", "alfred.env.example", "alfred.ico"]) fs.copyFileSync(path.join(here, file), path.join(app, file));
removePrivateFiles(app);
checkForSecrets(app);

// 3. Node.js for Windows -------------------------------------------------------------------------
const node = await windowsNode();
step(`Adding Node.js ${node.nodeVersion} for Windows…`);
fs.mkdirSync(path.join(app, "node"), { recursive: true });
fs.copyFileSync(node.exe, path.join(app, "node", "node.exe"));
fs.copyFileSync(node.license, path.join(app, "node", "LICENSE"));

// 4. Launcher and installer (Windows only) -------------------------------------------------------
if (!isWindows) {
  console.log(`\n✓ Assembled dist/windows/app (${folderSize(app)}).`);
  console.log("  Alfred.exe and the installer are made on Windows: push to GitHub and the");
  console.log('  "Windows installer" workflow builds and tests them (see docs/SHIPPING.md).');
  process.exit(0);
}
step("Compiling Alfred.exe…");
try {
  compileLauncher(path.join(app, "Alfred.exe"), version);
} catch (error) {
  fail(error.message);
}
const iscc = findInnoSetup();
if (!iscc) fail("Inno Setup isn't installed. Install it from https://jrsoftware.org/isinfo.php (or run: winget install JRSoftware.InnoSetup), then try again.");
step("Compiling the installer with Inno Setup…");
execFileSync(iscc, ["/Qp", `/DAppVersion=${version}`, `/DAppFiles=${app}`, `/DOutDir=${dist}`, path.join(here, "alfred.iss")], { stdio: "inherit" });
console.log(`\n✓ Installer ready: dist/Alfred-Setup-${version}.exe (app folder ${folderSize(app)})`);
