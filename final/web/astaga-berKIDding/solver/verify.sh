#!/usr/bin/env bash
# End-to-end verification for "astaga berKIDding".
#   ./solver/verify.sh
# Builds the image, boots the stack, runs the reference solver and the
# self-testing exploit, then asserts the flag matches the configured value.
set -euo pipefail

cd "$(dirname "$0")/.."

EXPECTED_FLAG="${GZCTF_FLAG:-HackToday26{k1d_p4th_tr4v3rs4l_2_kn0wn_f1l3_k3y_f0rg3ry}}"
PORT="${KEYRING_PORT:-5000}"
URL="http://localhost:${PORT}"

cleanup() { docker compose down -v >/dev/null 2>&1 || true; }
trap cleanup EXIT

echo "=== 1. build + up ==="
GZCTF_FLAG="$EXPECTED_FLAG" KEYRING_PORT="$PORT" docker compose up -d --build

echo "=== 2. wait for healthy ==="
for _ in $(seq 1 60); do
  cid="$(docker compose ps -q)"
  state="$(docker inspect -f '{{.State.Health.Status}}' "$cid" 2>/dev/null || echo starting)"
  [ "$state" = "healthy" ] && break
  sleep 2
done
[ "$state" = "healthy" ] || { echo "container never became healthy"; docker compose logs; exit 1; }
echo "container healthy"

echo "=== 3. reference solver ==="
SOLVE_OUT="$(python3 solver/solve.py --url "$URL")"
echo "$SOLVE_OUT"
grep -q "FLAG: $EXPECTED_FLAG" <<<"$SOLVE_OUT" \
  || { echo "FAIL: solve.py did not return the expected flag"; exit 1; }

echo "=== 3b. debug panel tester ==="
set +e
python3 solver/tester.py --url "$URL"
tester_rc=$?
set -e
[ "$tester_rc" -eq 0 ] || { echo "FAIL: tester.py exited $tester_rc (no payload accepted)"; exit 1; }

echo "=== 3c. token generator ==="
TOK="$(python3 solver/tokens.py --url "$URL" --only ostype --raw)"
[ -n "$TOK" ] || { echo "FAIL: tokens.py produced no pass"; exit 1; }
code="$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $TOK" "$URL/admin")"
[ "$code" = "200" ] || { echo "FAIL: the generated ostype pass returned $code (want 200)"; exit 1; }
echo "the ready-made ostype pass is accepted (HTTP 200)"

echo "=== 4. exploit + hardening checks ==="
OUT="$(python3 solver/exploit.py --url "$URL" || true)"
echo "$OUT"

echo "=== 5. assertions ==="
grep -q "FLAG: $EXPECTED_FLAG" <<<"$OUT" || { echo "FAIL: exploit did not return the expected flag"; exit 1; }
[ "$(grep -c '\[FAIL\]' <<<"$OUT" || true)" = "0" ] || { echo "FAIL: exploit reported failing checks"; exit 1; }

echo "=== 6. the Editor's Desk is closed to callers without a pass ==="
code="$(curl -s -o /dev/null -w '%{http_code}' "$URL/admin")"
[ "$code" = "401" ] || { echo "FAIL: unauthenticated /admin returned $code (want 401)"; exit 1; }

echo "=== 7. the image refuses to start without GZCTF_FLAG ==="
set +e
timeout 20 docker run --rm -e GZCTF_FLAG= hacktoday26/keyring:latest >/dev/null 2>&1
rc=$?
set -e
if [ "$rc" -eq 0 ] || [ "$rc" -eq 124 ]; then
  echo "FAIL: container started (or hung) with an empty GZCTF_FLAG"
  exit 1
fi
echo "refused, as intended (exit $rc)"

echo
echo "OK: all checks passed (flag = $EXPECTED_FLAG)"
