#!/bin/bash
# Starts or stops Alfred for the desktop app (Alfred.app).
#   alfred-launch.sh start   build if the code changed, start the server, open one Alfred window
#   alfred-launch.sh stop    close the Alfred window and stop the server
# Logs: ~/Library/Logs/Alfred/server.log
set -u
DIR="$(cd "$(dirname "$0")/../.." && pwd)"
PORT="${ALFRED_PORT:-3210}"
URL="http://127.0.0.1:$PORT"
LOGDIR="$HOME/Library/Logs/Alfred"; mkdir -p "$LOGDIR"; LOG="$LOGDIR/server.log"
PROFILE="$HOME/Library/Application Support/Alfred/Chrome"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

# Apps opened from Finder get a minimal PATH, so look for Node in the usual places.
for d in /usr/local/bin /opt/homebrew/bin "$HOME/.volta/bin" "$HOME/.local/bin"; do PATH="$d:$PATH"; done
NVM_NODE=$(ls -d "$HOME"/.nvm/versions/node/*/bin 2>/dev/null | tail -1); [ -n "$NVM_NODE" ] && PATH="$NVM_NODE:$PATH"
export PATH

# Keep the log from growing forever (5 MB cap).
[ -f "$LOG" ] && [ "$(stat -f%z "$LOG")" -gt 5000000 ] && : > "$LOG"

up() { curl -fs -o /dev/null --max-time 3 "$URL/api/health"; }

needs_build() {
  [ ! -f .next/BUILD_ID ] && return 0
  [ -n "$(find src public package.json package-lock.json next.config.ts tsconfig.json -newer .next/BUILD_ID -print -quit 2>/dev/null)" ]
}

stop_server() {
  [ -f "$LOGDIR/server.pid" ] && kill "$(cat "$LOGDIR/server.pid")" 2>/dev/null
  pkill -f "next start -p $PORT" 2>/dev/null
  rm -f "$LOGDIR/server.pid"
  for _ in 1 2 3 4 5 6 7 8 9 10; do up || return 0; sleep 0.5; done
}

close_window() {
  pkill -TERM -f "user-data-dir=$PROFILE" 2>/dev/null || return 0
  for _ in 1 2 3 4 5 6 7 8 9 10; do pgrep -f "user-data-dir=$PROFILE" >/dev/null || return 0; sleep 0.3; done
}

open_window() {
  if [ -x "$CHROME" ]; then
    close_window # exactly one Alfred window, even if the Dock icon is clicked again
    nohup "$CHROME" --user-data-dir="$PROFILE" --app="$URL" --no-first-run --no-default-browser-check --hide-crash-restore-bubble --window-size=1440,900 >/dev/null 2>&1 &
  else
    open "$URL"
  fi
}

case "${1:-start}" in
start)
  command -v node >/dev/null || { echo "Alfred needs Node.js. Install the LTS version from nodejs.org, then open Alfred again."; exit 1; }
  cd "$DIR" || exit 1
  [ -d node_modules ] || npm install >>"$LOG" 2>&1 || { echo "Installing Alfred's libraries failed. Details: $LOG"; exit 1; }
  if needs_build; then
    stop_server # never keep serving an older build
    npm run build >>"$LOG" 2>&1 || { echo "Preparing Alfred failed. Details: $LOG"; exit 1; }
  fi
  if ! up; then
    stop_server
    nohup node node_modules/next/dist/bin/next start -p "$PORT" -H 127.0.0.1 >>"$LOG" 2>&1 &
    echo $! > "$LOGDIR/server.pid"
    for _ in $(seq 1 60); do up && break; sleep 1; done
    up || { echo "Alfred didn't start. Details: $LOG"; exit 1; }
  fi
  open_window
  ;;
stop)
  close_window
  stop_server
  ;;
esac
exit 0
