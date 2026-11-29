#!/usr/bin/env bash
set -euo pipefail

cleanup() {
  docker compose down -v --remove-orphans >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "Building and starting Sahayak container..."
docker compose up -d --build

echo "Waiting for http://localhost:3000/api/health..."
for i in $(seq 1 30); do
  if curl -fsS http://localhost:3000/api/health >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

HEALTH=$(curl -fsS http://localhost:3000/api/health)
echo "Health: $HEALTH"
echo "$HEALTH" | grep -q '"ok":true'

STATUS=$(curl -fsS http://localhost:3000/api/status)
echo "Status: $STATUS"
echo "$STATUS" | grep -q '"brain":"scripted"'

HTML=$(curl -fsS http://localhost:3000/)
echo "$HTML" | grep -q '<div id="root"></div>'

echo "Smoke test passed!"
