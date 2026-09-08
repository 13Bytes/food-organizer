#!/bin/sh
set -eu

: "${DATABASE_URL:?DATABASE_URL must point to the migrated MySQL database}"
: "${REDIS_URL:?REDIS_URL is required}"
: "${CLERK_SECRET_KEY:?CLERK_SECRET_KEY is required}"
: "${NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:?NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY is required}"
: "${BLOB_READ_WRITE_TOKEN:?BLOB_READ_WRITE_TOKEN is required}"
: "${CRON_SECRET:?CRON_SECRET is required}"

exec node server.js
