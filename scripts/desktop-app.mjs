/**
 * npm run desktop-app
 * Puts an Alfred icon on the Desktop that starts Alfred in its own window.
 *   macOS:   creates Alfred.app          (scripts/desktop/make-desktop-app.sh)
 *   Windows: creates Alfred shortcuts    (scripts/windows/desktop-app.mjs)
 * Either way the icon runs this project folder and rebuilds it after code changes.
 */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

if (process.platform === "darwin") {
  const script = fileURLToPath(new URL("./desktop/make-desktop-app.sh", import.meta.url));
  const result = spawnSync("bash", [script, ...process.argv.slice(2)], { stdio: "inherit" });
  process.exit(result.status ?? 1);
} else if (process.platform === "win32") {
  await import("./windows/desktop-app.mjs");
} else {
  console.log("The desktop app is available on macOS and Windows. Here, run `npm run demo` and open http://localhost:3000 instead.");
}
