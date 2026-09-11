#!/bin/sh
set -eu

if [ -z "${GZCTF_FLAG:-}" ]; then
    echo "error: GZCTF_FLAG is empty or was not injected" >&2
    exit 1
fi

if [ "${#GZCTF_FLAG}" -gt 127 ]; then
    echo "error: GZCTF_FLAG exceeds 127 characters" >&2
    exit 1
fi

RUNTIME_DIR="/tmp/presskit"
mkdir -p "$RUNTIME_DIR"
mkdir -p /run/secrets

FLAG_FILE="${FLAG_FILE:-/run/secrets/hacktoday_flag}"
umask 077
printf '%s' "$GZCTF_FLAG" > "$FLAG_FILE"
export FLAG_FILE
unset GZCTF_FLAG

export JWT_SECRET="$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
export INTERNAL_TOKEN="$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
export DB_PATH="$RUNTIME_DIR/data.sqlite"

cleanup() {
    echo "[entrypoint] shutting down..."
    kill "$RENDERER_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "[entrypoint] starting preview-renderer (internal, 127.0.0.1 only)"
node src/preview-renderer.js &
RENDERER_PID=$!

sleep 1

echo "[entrypoint] starting app (foreground)"
exec node src/app.js
