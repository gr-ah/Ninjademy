#!/usr/bin/env bash
# Orchestrates the offline e2e: Maestro can't toggle iOS network, so "offline"
# is simulated by killing the Next.js API on :3000 around the queued-answer step.
# Metro (:8081) stays up, so the debug build keeps running throughout.
#
#   1. ensure API up → inject test session
#   2. offline-1-online   (API up)   seed the MMKV batch cache
#   3. kill API
#   4. offline-2-queued   (API down) answer → assert queued, not graded
#   5. restart API
#   6. offline-3-sync     (API up)   relaunch → assert queue drains
#
# Run from anywhere; resolves the repo root itself.
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
cd "$ROOT"
MAESTRO="$HOME/.maestro/bin/maestro"
PORT=3000

# SUPABASE_SERVICE_ROLE_KEY lives in the mobile env, not apps/web/.env.local,
# so `next dev` won't auto-load it — we pass it to the server explicitly below.
set -a
[ -f apps/web/.env.local ] && . apps/web/.env.local
[ -f apps/mobile/.env.local ] && . apps/mobile/.env.local
set +a
[ -n "${SUPABASE_SERVICE_ROLE_KEY:-}" ] || { echo "MISSING SUPABASE_SERVICE_ROLE_KEY"; exit 1; }

api_up()   { curl -s -o /dev/null -m 2 "http://localhost:${PORT}"; }
kill_api() {
  for _ in $(seq 1 10); do
    local pids; pids=$(lsof -ti "tcp:${PORT}" -sTCP:LISTEN 2>/dev/null)
    [ -z "$pids" ] && return 0
    echo "$pids" | xargs -r kill -9 2>/dev/null
    sleep 1
  done
}
# createAdminClient (every authed route) needs the service-role key in the
# server's own env. Run `next dev` directly in apps/web rather than via Turbo:
# Turbo 2's strict env mode prunes undeclared vars from the task process.
start_api() {
  ( cd "$ROOT/apps/web" && \
    SUPABASE_SERVICE_ROLE_KEY="$SUPABASE_SERVICE_ROLE_KEY" \
    nohup npm run dev >/tmp/kol-web.log 2>&1 & disown )
}
wait_api() { for _ in $(seq 1 90); do api_up && return 0; sleep 1; done; return 1; }
# Next.js dev compiles routes on first hit; pre-compile so the app's first
# createSession isn't a multi-second cold start that outruns Maestro's wait.
warm_api() {
  curl -s -o /dev/null -m 20 "http://localhost:${PORT}/sign-in"
  curl -s -o /dev/null -m 20 -X POST "http://localhost:${PORT}/api/sessions" \
    -H 'content-type: application/json' -d '{}'
}

echo "==> start a clean web API (with service-role key)"
kill_api; start_api; wait_api || { echo "API_START_FAIL"; exit 1; }; warm_api

echo "==> inject test session"
node apps/mobile/e2e/helpers/setup-auth.js || { echo "SETUP_AUTH_FAIL"; exit 1; }

echo "==> [1/3] online seed"
"$MAESTRO" test apps/mobile/e2e/offline-1-online.yaml || { echo "FLOW1_FAIL"; exit 1; }

echo "==> kill web API (go offline)"
kill_api; sleep 2
api_up && { echo "API_STILL_UP"; exit 1; } || true

echo "==> [2/3] answer offline → expect queued"
"$MAESTRO" test apps/mobile/e2e/offline-2-queued.yaml; FLOW2=$?

echo "==> restart web API (go back online)"
start_api; wait_api || { echo "API_RESTART_FAIL"; exit 1; }; warm_api

echo "==> [3/3] relaunch → expect queue drains"
"$MAESTRO" test apps/mobile/e2e/offline-3-sync.yaml; FLOW3=$?

echo "RESULTS flow2=${FLOW2} flow3=${FLOW3}"
if [ "${FLOW2}" -eq 0 ] && [ "${FLOW3}" -eq 0 ]; then
  echo "OFFLINE_E2E_PASS"
else
  echo "OFFLINE_E2E_FAIL"; exit 1
fi
