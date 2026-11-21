/**
 * Sends a Node.js process's output to a log file instead of a console window.
 *
 * On Windows, Alfred's server runs without a window, so Alfred.exe starts it with
 *   node -r alfred-log.cjs …      and ALFRED_LOG_FILE set to the log's path.
 * Does nothing when ALFRED_LOG_FILE isn't set.
 */
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const MAX_BYTES = 2 * 1024 * 1024;

function redirectOutput(logFile) {
  fs.mkdirSync(path.dirname(logFile), { recursive: true });
  try {
    // Keep one older log and start afresh once the current one gets big.
    if (fs.statSync(logFile).size > MAX_BYTES) fs.renameSync(logFile, `${logFile}.old`);
  } catch {
    // No log yet.
  }
  const fd = fs.openSync(logFile, "a");
  const write = (chunk, encoding, callback) => {
    const done = typeof encoding === "function" ? encoding : callback;
    try {
      fs.writeSync(fd, typeof chunk === "string" ? chunk : Buffer.from(chunk));
    } catch {
      // Never let logging stop Alfred.
    }
    if (typeof done === "function") done();
    return true;
  };
  process.stdout.write = write;
  process.stderr.write = write;
  // Fatal errors are printed without going through process.stderr, so record them too.
  process.on("uncaughtExceptionMonitor", (error) => write(`[alfred] Fatal error: ${(error && error.stack) || error}\n`));
}

if (process.env.ALFRED_LOG_FILE) redirectOutput(process.env.ALFRED_LOG_FILE);

module.exports = { redirectOutput };
