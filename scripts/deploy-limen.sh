#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
REMOTE_HOST="${LIMEN_HOST:-myten}"
REMOTE_DIR="${LIMEN_REMOTE_DIR:-/var/www/limen.codes/mil}"
REMOTE_STAGE="/tmp/mil-stage-$$"

cd "$ROOT_DIR"
bun run build:web

STAGE_DIR="$(mktemp -d)"
trap 'rm -rf "$STAGE_DIR"' EXIT

mkdir -p "$STAGE_DIR/assets"
cp index.html styles.css "$STAGE_DIR/"
cp assets/app.js "$STAGE_DIR/assets/"

rsync -az --delete "$STAGE_DIR/" "$REMOTE_HOST:$REMOTE_STAGE/"
ssh "$REMOTE_HOST" "sudo mkdir -p '$REMOTE_DIR' && sudo rsync -a --delete '$REMOTE_STAGE/' '$REMOTE_DIR/' && sudo chown -R www-data:www-data '$REMOTE_DIR' && sudo chmod -R a+rX '$REMOTE_DIR' && rm -rf '$REMOTE_STAGE'"

echo "Deployed static workbench to https://limen.codes/mil/"
