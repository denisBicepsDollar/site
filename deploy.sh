#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [[ "${1:-}" != "--backup-verified" || $# -ne 1 ]]; then
  echo "Create and verify a database AND uploaded-images backup first." >&2
  echo "Then run: ./deploy.sh --backup-verified" >&2
  echo "This script builds the current checkout, stops the API, applies migrations and starts services." >&2
  exit 2
fi
if [[ ! -f .env ]]; then
  echo "Missing .env; see README.md before deployment." >&2
  exit 2
fi

# Do not fetch, reset, delete volumes, prune images, or change branches.
docker compose config -q
docker compose --profile tools build api web nginx migrate
docker compose up -d db
docker compose stop api
docker compose --profile tools run --rm migrate
docker compose up -d api web
# nginx resolves Docker upstream names on startup; refresh after containers are recreated.
docker compose up -d --force-recreate nginx
echo "Deployment started. Verify health, logs, TLS, the storefront and the admin login."
