#!/bin/sh
set -e

# Always enforce paper-trading-only mode inside container runtime
export PAPER_TRADING_ONLY=true

# Ensure persistent data and backup directories exist
DATA_DIR="${OMNIVERSE_DATA_DIR:-/app/data}"
mkdir -p "$DATA_DIR" "$DATA_DIR/backups"

# Warn clearly if ADMIN_PASSWORD is not set (server stays fail-closed)
if [ -z "${ADMIN_PASSWORD:-}" ]; then
  echo "[OMNIVERSE] WARNING: ADMIN_PASSWORD is not set. Admin & Boardroom endpoints will remain fail-closed."
fi

# Run database migrations idempotently
node /app/node_modules/prisma/build/index.js migrate deploy --schema /app/packages/prisma/src/schema.prisma

# Idempotent seed of default admin user record (never stores password in DB)
node /app/packages/prisma/seed.mjs

# Start the application (PID 1 receives SIGTERM for graceful shutdown)
exec "$@"
