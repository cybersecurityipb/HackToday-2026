set -eu

if [ -z "${GZCTF_FLAG:-}" ]; then
    echo "error: GZCTF_FLAG is empty or was not injected" >&2
    exit 1
fi

if [ "${#GZCTF_FLAG}" -gt 127 ]; then
    echo "error: GZCTF_FLAG exceeds 127 characters" >&2
    exit 1
fi

RUNTIME_DIR="/tmp/tugaskita"
mkdir -p "$RUNTIME_DIR"

FLAG_FILE="${FLAG_FILE:-$RUNTIME_DIR/.tugaskita-flag}"
umask 077
printf '%s' "$GZCTF_FLAG" > "$FLAG_FILE"
export FLAG_FILE
unset GZCTF_FLAG

export JWT_SECRET="$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
export REVIEWER_BOT_PASSWORD="$(head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n')"

export TLS_KEY_PATH="$RUNTIME_DIR/server-key.pem"
export TLS_CERT_PATH="$RUNTIME_DIR/server-cert.pem"
export DB_PATH="$RUNTIME_DIR/data.sqlite"

openssl req -x509 -nodes -newkey rsa:2048 \
    -keyout "$TLS_KEY_PATH" -out "$TLS_CERT_PATH" \
    -days 30 -subj "/CN=tugaskita.local" \
    -addext "subjectAltName=DNS:tugaskita.local,DNS:localhost,IP:127.0.0.1" \
    >/dev/null 2>&1

cleanup() {
    echo "[entrypoint] shutting down..."
    kill "$BACKEND_PID" "$BOT_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "[entrypoint] starting backend"
node src/backend.js &
BACKEND_PID=$!

sleep 1

echo "[entrypoint] starting reviewer bot"
node src/bot.js &
BOT_PID=$!

echo "[entrypoint] starting gateway (foreground)"
exec node src/gateway.js
