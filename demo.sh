#!/usr/bin/env bash
# Run the seeded demo with throwaway secrets on loopback.
#
#   ./demo.sh up       # build, start, seed, wait, print credentials once
#   ./demo.sh down     # stop, remove the database volume and local images
#   ./demo.sh logs     # follow the stack logs
#
# This is the only compose path in this repository. Production deployment is
# documented in ../olb-api/deploy.
set -euo pipefail
umask 077

ROOT=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
ENV_FILE="$ROOT/docker/.env"
PROJECT="${DEMO_PROJECT_NAME:-olb-demo}"
COMPOSE=(docker compose --env-file "$ENV_FILE" -f "$ROOT/docker-compose.yml" -p "$PROJECT")
API_PORT="${DEMO_API_PORT:-3101}"
WEB_PORT="${DEMO_WEB_PORT:-3100}"
CREATED=0

secret() { openssl rand -hex 24; }
password() { printf 'Aa1-%s' "$(secret)"; }

init_env() {
  if [[ -f "$ENV_FILE" ]]; then
    return
  fi
  mkdir -p "$(dirname "$ENV_FILE")"
  {
    printf 'DEMO_DB_PASSWORD=%s\n' "$(secret)"
    printf 'DEMO_SETUP_TOKEN=%s\n' "$(secret)"
    printf 'DEMO_SEED_ADMIN_PASSWORD=%s\n' "$(password)"
    printf 'DEMO_SEED_NORTE_PASSWORD=%s\n' "$(password)"
    printf 'DEMO_SEED_TIBURONES_PASSWORD=%s\n' "$(password)"
    printf 'DEMO_SEED_VERIFIER_PASSWORD=%s\n' "$(password)"
    printf 'DEMO_WEB_PORT=%s\n' "$WEB_PORT"
    printf 'DEMO_API_PORT=%s\n' "$API_PORT"
  } >"$ENV_FILE"
  chmod 600 "$ENV_FILE"
  CREATED=1
}

compose() { "${COMPOSE[@]}" "$@"; }

wait_for() {
  local url=$1 label=$2
  for _ in $(seq 1 180); do
    if curl -fsS "$url" >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  echo "demo: timed out waiting for $label ($url)" >&2
  compose ps >&2 || true
  compose logs --tail=80 >&2 || true
  return 1
}

up() {
  init_env
  # The build context is the workspace root, so the ignore file must live there.
  # The canonical API and web Dockerfiles consume the tracked @olb/contract
  # build under dist/, which the shared ignore file excludes as build output.
  # Re-include that one tracked artifact for the demo images.
  {
    cat "$ROOT/docker/workspace.dockerignore"
    printf '\n# Demo build: the canonical Dockerfiles consume the tracked contract build.\n!olb-contract/dist\n!olb-contract/dist/**\n'
  } >"$ROOT/../.dockerignore"
  compose config -q
  # Build the two application images once; one-shot seed services reuse the API
  # image by tag instead of building it again.
  compose build api web
  compose up -d
  wait_for "http://127.0.0.1:${API_PORT}/health/ready" "the API"
  wait_for "http://127.0.0.1:${WEB_PORT}/score" "the web app"
  echo
  echo "Demo ready:"
  echo "  Portal   http://127.0.0.1:${WEB_PORT}/"
  echo "  Scorer   http://127.0.0.1:${WEB_PORT}/score"
  echo "  API      http://127.0.0.1:${API_PORT}/health"
  echo "  Postgres is internal; stop with ./demo.sh down."
  if [[ "$CREATED" == "1" ]]; then
    # Demo credentials only. The file is mode 600 and gitignored.
    # shellcheck disable=SC1090
    set -a
    source "$ENV_FILE"
    set +a
    echo
    echo "Seeded accounts (printed once; also stored in docker/.env):"
    printf '  %-34s %s\n' "admin@liga-metropolitana.olb" "$DEMO_SEED_ADMIN_PASSWORD"
    printf '  %-34s %s\n' "norte@liga-metropolitana.olb" "$DEMO_SEED_NORTE_PASSWORD"
    printf '  %-34s %s\n' "tiburones@liga-metropolitana.olb" "$DEMO_SEED_TIBURONES_PASSWORD"
    printf '  %-34s %s\n' "verificador@liga-metropolitana.olb" "$DEMO_SEED_VERIFIER_PASSWORD"
  else
    echo
    echo "Credentials were already created in docker/.env; this run did not print them again."
  fi
}

down() {
  if [[ -f "$ENV_FILE" ]]; then
    compose down -v --remove-orphans --rmi local
  fi
  docker image rm -f \
    "${DEMO_API_IMAGE:-olb-demo-api:local}" \
    "${DEMO_WEB_IMAGE:-olb-demo-web:local}" >/dev/null 2>&1 || true
  echo "Demo stopped; containers, volume and local images removed."
}

case "${1:-up}" in
  up) up ;;
  down) down ;;
  logs) compose logs -f --tail=100 ;;
  *)
    echo "usage: $0 [up|down|logs]" >&2
    exit 2
    ;;
esac
