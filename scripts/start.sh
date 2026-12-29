#!/bin/bash
# Update, prepare and start Self Study on a Mac. Each server gets its own Terminal window.
# Running it again restarts everything.
set -euo pipefail

cd "$(dirname "$0")/.."
SITE=http://localhost:5173
API=http://127.0.0.1:8000/api/v1/health/

in_new_window() {
  # The folder is quoted for the shell in the new window, because its name may hold spaces.
  osascript - "cd $(printf %q "$PWD") && make $1" >/dev/null <<'APPLESCRIPT'
on run argv
  tell application "Terminal" to do script (item 1 of argv)
end run
APPLESCRIPT
}

answers() { curl --silent --fail --max-time 5 --output /dev/null "$1"; }

wait_for() {
  for _ in $(seq 60); do
    if answers "$1"; then return; fi
    sleep 1
  done
  echo "The $2 did not start. Look at the Terminal window that says \"make $2\" for the reason."
  exit 1
}

# In a function, so that an update to this file cannot change the part still to run.
main() {
  # Asked before anything is stopped, so that a refusal leaves a running site alone.
  if ! osascript -e 'tell application "Terminal" to count windows' >/dev/null 2>&1; then
    echo "macOS did not let this command open Terminal windows. Run it in the Terminal app itself."
    echo "If macOS asks whether it may control Terminal, choose Allow, then run it again."
    exit 1
  fi

  echo "1 of 4: getting the newest version"
  git pull --ff-only origin "$(git branch --show-current)" ||
    echo "Could not update. Starting the version already on this computer."

  echo "2 of 4: starting Docker"
  open -a Docker
  for _ in $(seq 90); do
    if docker info >/dev/null 2>&1; then break; fi
    sleep 2
  done
  if ! docker info >/dev/null 2>&1; then
    echo "Docker did not start. Open the Docker app, wait until it says it is running, then try again."
    exit 1
  fi

  echo "3 of 4: preparing. The first time takes a few minutes."
  make setup infra migrate

  echo "4 of 4: opening three windows"
  pkill -f "manage.py runserver 127.0.0.1:8000" || true
  pkill -f "node_modules/.bin/vite" || true
  pkill -f "celery -A config worker" || true
  sleep 2
  in_new_window backend
  in_new_window worker
  in_new_window frontend
  wait_for "$API" backend
  wait_for "$SITE" frontend
  open "$SITE"
  echo "Self Study is running at $SITE. Keep the three new windows open while you use it."
  echo "Older Terminal windows from last time can be closed."
}

main
exit
