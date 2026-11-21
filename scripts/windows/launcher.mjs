/**
 * Compiles Alfred.exe (scripts/windows/AlfredLauncher.cs) with the C# compiler
 * that is built into every Windows 10/11 PC (.NET Framework 4), so nothing extra
 * needs installing. Used by `npm run desktop-app` and `npm run package:windows`.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export function findCsc() {
  const windir = process.env.WINDIR || process.env.SystemRoot || "C:\\Windows";
  for (const framework of ["Framework64", "Framework"]) {
    const csc = path.join(windir, "Microsoft.NET", framework, "v4.0.30319", "csc.exe");
    if (fs.existsSync(csc)) return csc;
  }
  return null;
}

/** Builds Alfred.exe at `outFile`. Throws a friendly error if that fails. */
export function compileLauncher(outFile, version) {
  const csc = findCsc();
  if (!csc) throw new Error("The C# compiler that comes with Windows (.NET Framework 4) wasn't found.");
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "alfred-launcher-"));
  try {
    const numeric = /^\d+\.\d+\.\d+/.exec(version)?.[0] ?? "1.0.0";
    const versionFile = path.join(work, "Version.cs");
    fs.writeFileSync(
      versionFile,
      [
        "using System.Reflection;",
        `[assembly: AssemblyVersion("${numeric}.0")]`,
        `[assembly: AssemblyFileVersion("${numeric}.0")]`,
        `[assembly: AssemblyInformationalVersion("${version}")]`,
        "",
      ].join("\r\n"),
    );
    const built = path.join(work, "Alfred.exe");
    execFileSync(
      csc,
      [
        "/nologo",
        "/target:winexe",
        "/platform:x64",
        "/optimize+",
        `/out:${built}`,
        `/win32icon:${path.join(here, "alfred.ico")}`,
        "/r:System.Windows.Forms.dll",
        "/r:System.Drawing.dll",
        path.join(here, "AlfredLauncher.cs"),
        versionFile,
      ],
      { stdio: "inherit" },
    );
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    try {
      fs.copyFileSync(built, outFile);
    } catch (error) {
      if (["EBUSY", "EPERM", "EACCES"].includes(error.code)) throw new Error(`${outFile} is in use. Close Alfred, then try again.`);
      throw error;
    }
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}
