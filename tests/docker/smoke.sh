#!/usr/bin/env bash
# Requires Docker Compose v2, openssl, node >=22 and access to the image registries.
# Creates and removes only its own randomly named project, volumes and temporary cert.
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd)
cd "$root"
tmp=$(mktemp -d "${TMPDIR:-/tmp}/site-compose-smoke.XXXXXXXX")
project="site-smoke-$(basename "$tmp" | tr '[:upper:]' '[:lower:]' | tr -cd '[:alnum:]-')"
export SMOKE_CERTS="$tmp/certs" SMOKE_ACME="$tmp/acme"
export SMOKE_HTTP_PORT="${SMOKE_HTTP_PORT:-18080}" SMOKE_HTTPS_PORT="${SMOKE_HTTPS_PORT:-18443}"
mkdir -p "$SMOKE_CERTS/live/zelenyeusy.ru" "$SMOKE_ACME"
compose=(docker compose -p "$project" -f "$root/tests/docker/compose.smoke.yml")
cleanup() {
  status=$?
  if (( status != 0 )); then "${compose[@]}" logs --tail=100 || true; fi
  "${compose[@]}" down --volumes --remove-orphans || true
  rm -rf -- "$tmp"
}
trap cleanup EXIT
openssl req -x509 -nodes -newkey rsa:2048 -days 1 -subj '/CN=zelenyeusy.ru' \
  -addext 'subjectAltName=DNS:zelenyeusy.ru,DNS:www.zelenyeusy.ru,DNS:admin.zelenyeusy.ru' \
  -keyout "$SMOKE_CERTS/live/zelenyeusy.ru/privkey.pem" \
  -out "$SMOKE_CERTS/live/zelenyeusy.ru/fullchain.pem" >/dev/null 2>&1
"${compose[@]}" config -q
"${compose[@]}" --profile tools build api web nginx migrate
"${compose[@]}" up -d --wait --wait-timeout 180 db
"${compose[@]}" --profile tools run --rm migrate
# Repeat to verify migration history and idempotence, not seed test data.
"${compose[@]}" --profile tools run --rm migrate
"${compose[@]}" up -d --wait --wait-timeout 180 api web nginx
"${compose[@]}" exec -T nginx nginx -t
"${compose[@]}" --profile tools run --rm --no-deps certbot --version
printf '%s\n' 'smoke-test-password-123' | "${compose[@]}" exec -T api node scripts/create-admin.mjs smoke-admin
SMOKE_RESULT_FILE="$tmp/image-url" node "$root/tests/docker/smoke.mjs" "$SMOKE_HTTP_PORT" "$SMOKE_HTTPS_PORT"
# The same named volume must still serve uploaded files after the API restarts.
"${compose[@]}" restart api
"${compose[@]}" up -d --wait --wait-timeout 180 api
node "$root/tests/docker/verify-image.mjs" "$SMOKE_HTTPS_PORT" "$tmp/image-url"
echo "Isolated Docker Compose smoke test passed."
