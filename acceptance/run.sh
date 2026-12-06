#!/usr/bin/env bash
# Cross-repo acceptance run. Owns every process and container it starts.
set -euo pipefail
umask 077

ACCEPTANCE_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
cd "$ACCEPTANCE_DIR"
API_REPO="${ACCEPTANCE_API_REPO:-$ACCEPTANCE_DIR/../../olb-api}"
WEB_REPO="${ACCEPTANCE_WEB_REPO:-$ACCEPTANCE_DIR/../../olb-web}"
RESULTS="$ACCEPTANCE_DIR/results"
LOGS="$RESULTS/logs"
CONTAINER=olb-acceptance
PG_PORT=55440
API_PORT=3311
WEB_PORT=3310
API_PID=""
WEB_PID=""
CONTAINER_STARTED=0

mkdir -p "$RESULTS"
find "$RESULTS" -mindepth 1 -maxdepth 1 ! -name .gitignore -exec rm -rf {} +
mkdir -p "$RESULTS/screenshots" "$RESULTS/evidence" "$RESULTS/downloads" "$LOGS"
: >"$LOGS/stack.log"

log() { printf '%s %s\n' "$(date -u +%H:%M:%S)" "$*" | tee -a "$LOGS/stack.log"; }

random_secret() { openssl rand -hex 18; }

cleanup() {
  local code=$?
  set +e
  log "teardown: stopping acceptance processes and container"
  for pid in "$WEB_PID" "$API_PID"; do
    if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null
      for _ in 1 2 3 4 5; do
        kill -0 "$pid" 2>/dev/null || break
        sleep 1
      done
      kill -9 "$pid" 2>/dev/null
      wait "$pid" 2>/dev/null
    fi
  done
  if [ "$CONTAINER_STARTED" = 1 ]; then
    docker rm -f "$CONTAINER" >>"$LOGS/stack.log" 2>&1
  fi
  {
    echo "--- docker ps (olb-acceptance) ---"
    docker ps -a --filter "name=$CONTAINER" --format '{{.Names}} {{.Status}}'
    echo "--- listening ports 3310 3311 55440 ---"
    ss -ltn '( sport = :3310 or sport = :3311 or sport = :55440 )' || true
  } >"$LOGS/teardown.log" 2>&1
  log "teardown done (exit $code); see results/logs/teardown.log"
  exit "$code"
}

trap cleanup EXIT INT TERM

if [ ! -d node_modules/@playwright/test ]; then
  log "installing acceptance dependencies"
  npm install --no-audit --no-fund >>"$LOGS/stack.log" 2>&1 || {
    log "npm install failed (check npm allow-remote); see results/logs/stack.log"
    exit 1
  }
fi

PG_PASSWORD=$(random_secret)
DB_URL="postgres://postgres:${PG_PASSWORD}@127.0.0.1:${PG_PORT}/olb"
export ACCEPTANCE_ADMIN_PASSWORD="Aa1-$(random_secret)"
export ACCEPTANCE_NORTE_PASSWORD="Aa1-$(random_secret)"
export ACCEPTANCE_TIBURONES_PASSWORD="Aa1-$(random_secret)"
export ACCEPTANCE_VERIFIER_PASSWORD="Aa1-$(random_secret)"
export ACCEPTANCE_API_URL="http://127.0.0.1:${API_PORT}"
export ACCEPTANCE_WEB_URL="http://127.0.0.1:${WEB_PORT}"

log "starting ephemeral Postgres on 127.0.0.1:${PG_PORT}"
docker run --rm -d --name "$CONTAINER" \
  --tmpfs /var/lib/postgresql/data \
  -e POSTGRES_PASSWORD="$PG_PASSWORD" \
  -e POSTGRES_DB=olb \
  -p "127.0.0.1:${PG_PORT}:5432" \
  postgres:16-alpine >>"$LOGS/stack.log" 2>&1
CONTAINER_STARTED=1

# The entrypoint starts a temporary server during initdb; wait past it and
# require a real query, not just pg_isready on the transient socket.
sleep 3
for _ in $(seq 1 60); do
  docker exec "$CONTAINER" psql -U postgres -d olb -tAc "SELECT 1" >/dev/null 2>&1 && break
  sleep 1
done
docker exec "$CONTAINER" psql -U postgres -d olb -tAc "SELECT 1" >/dev/null

log "building API"
(cd "$API_REPO" && npm run build) >>"$LOGS/stack.log" 2>&1
log "running migrations"
(cd "$API_REPO" && DATABASE_URL="$DB_URL" npm run db:migrate) >>"$LOGS/stack.log" 2>&1
log "seeding league and auth"
(cd "$API_REPO" && DATABASE_URL="$DB_URL" \
  SEED_ADMIN_PASSWORD="$ACCEPTANCE_ADMIN_PASSWORD" \
  SEED_NORTE_PASSWORD="$ACCEPTANCE_NORTE_PASSWORD" \
  SEED_TIBURONES_PASSWORD="$ACCEPTANCE_TIBURONES_PASSWORD" \
  SEED_VERIFIER_PASSWORD="$ACCEPTANCE_VERIFIER_PASSWORD" \
  npm run seed:league) >>"$LOGS/stack.log" 2>&1

log "starting API on 127.0.0.1:${API_PORT}"
(cd "$API_REPO" && exec env \
  NODE_ENV=production \
  DATABASE_URL="$DB_URL" \
  PORT="$API_PORT" \
  CORS_ORIGIN="http://127.0.0.1:${WEB_PORT}" \
  SETUP_TOKEN="$(random_secret)" \
  INSTANCE_ID=acceptance \
  LOG_LEVEL=warn \
  node dist/main.js >>"$LOGS/api.log" 2>&1) &
API_PID=$!
for _ in $(seq 1 90); do
  curl -fsS "http://127.0.0.1:${API_PORT}/health/ready" >/dev/null 2>&1 && break
  sleep 1
done
curl -fsS "http://127.0.0.1:${API_PORT}/health/ready" >/dev/null

log "building web"
(cd "$WEB_REPO" && \
  NEXT_PUBLIC_API_URL="http://127.0.0.1:${API_PORT}" \
  API_URL="http://127.0.0.1:${API_PORT}" \
  npm run build) >>"$LOGS/stack.log" 2>&1

log "starting web on 127.0.0.1:${WEB_PORT}"
(cd "$WEB_REPO" && exec env \
  NODE_ENV=production \
  NEXT_PUBLIC_API_URL="http://127.0.0.1:${API_PORT}" \
  API_URL="http://127.0.0.1:${API_PORT}" \
  ./node_modules/.bin/next start -p "$WEB_PORT" -H 127.0.0.1 >>"$LOGS/web.log" 2>&1) &
WEB_PID=$!
for _ in $(seq 1 60); do
  curl -fsS "http://127.0.0.1:${WEB_PORT}/score" >/dev/null 2>&1 && break
  sleep 1
done
curl -fsS "http://127.0.0.1:${WEB_PORT}/score" >/dev/null

log "running Playwright acceptance suite"
status=0
npx playwright test "$@" || status=$?
node summarize.mjs >>"$LOGS/stack.log" 2>&1 || true
log "suite exit status: $status"
exit "$status"
