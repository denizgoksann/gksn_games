#!/bin/sh
set -eu
cd "$(dirname "$0")/.."

# The value is captured by the shell, not printed to container logs.
DATABASE_URL="$(node docker/database-url.mjs)"
export DATABASE_URL

# Maintenance commands use the same runtime database configuration.
if [ "${1:-serve}" != "serve" ]; then
    exec "$@"
fi

case "${MIGRATE_ON_START:-true}" in
    true) npm run db:deploy ;;
    false) echo "Migration adımı atlandı (MIGRATE_ON_START=false)." ;;
    *) echo "MIGRATE_ON_START true veya false olmalıdır." >&2; exit 1 ;;
esac

# Only an empty/uninitialized database needs the first admin credentials.
node --import tsx prisma/seed.ts --if-needed
unset MASTER_ADMIN_PASSWORD

# Run Next directly so Docker can deliver stop signals to the process.
exec node node_modules/next/dist/bin/next start \
    --hostname "${BIND_HOST:-0.0.0.0}" --port "${PORT:-3000}"
