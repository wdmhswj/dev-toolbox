#!/usr/bin/env bash
set -euo pipefail

REMOTE_HOST="${1:-gcp-dev}"
REMOTE_DIR="${2:-/var/www/dev-toolbox}"

echo "==> 1. Building production bundle..."
npm run build

echo "==> 2. Packaging dist/..."
TAR_FILE="$(mktemp /tmp/dev-toolbox-dist.XXXXXX.tar.gz)"
trap 'rm -f "$TAR_FILE"' EXIT
tar -czf "$TAR_FILE" -C dist .

echo "==> 3. Uploading to ${REMOTE_HOST}..."
scp "$TAR_FILE" "${REMOTE_HOST}:/tmp/dev-toolbox-dist.tar.gz"

echo "==> 4. Extracting on ${REMOTE_HOST}:${REMOTE_DIR}..."
ssh "$REMOTE_HOST" "mkdir -p '${REMOTE_DIR}' && rm -rf '${REMOTE_DIR:?}'/* && tar -xzf /tmp/dev-toolbox-dist.tar.gz -C '${REMOTE_DIR}' && rm -f /tmp/dev-toolbox-dist.tar.gz"

echo "==> Done! Deployed to ${REMOTE_HOST}:${REMOTE_DIR}"
