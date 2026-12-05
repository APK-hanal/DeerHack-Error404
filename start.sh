#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
BACKEND_PID=""
FRONTEND_PID=""

cleanup() {
  trap - EXIT INT TERM
  for pid in "$BACKEND_PID" "$FRONTEND_PID"; do
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      kill -TERM "$pid" 2>/dev/null || true
    fi
  done
  for pid in "$BACKEND_PID" "$FRONTEND_PID"; do
    if [[ -n "$pid" ]]; then
      wait "$pid" 2>/dev/null || true
    fi
  done
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

source "$BACKEND_DIR/.venv/bin/activate"
(
  cd "$BACKEND_DIR"
  python seed.py
)

(
  cd "$BACKEND_DIR"
  exec uvicorn app.main:app --host 0.0.0.0 --port 8000
) &
BACKEND_PID=$!

(
  cd "$FRONTEND_DIR"
  exec ./node_modules/.bin/next dev --hostname 0.0.0.0 --port 3000
) &
FRONTEND_PID=$!

printf 'Surplus Matcher is starting:\n  Frontend: http://localhost:3000\n  Backend:  http://localhost:8000\nPress Ctrl+C to stop both services.\n'

wait -n "$BACKEND_PID" "$FRONTEND_PID"
