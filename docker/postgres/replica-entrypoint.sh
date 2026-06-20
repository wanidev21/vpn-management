#!/bin/sh
set -e

PGDATA=/var/lib/postgresql/data

# If running as root, fix permissions and re-exec as postgres user
if [ "$(id -u)" = "0" ]; then
    mkdir -p "$PGDATA"
    chown postgres:postgres "$PGDATA"
    chmod 700 "$PGDATA"
    exec su-exec postgres "$0" "$@"
fi

# Running as postgres user from here
if [ ! -f "$PGDATA/PG_VERSION" ]; then
    echo "[replica] Data directory empty — starting pg_basebackup from db-primary..."
    until pg_basebackup \
        -h db-primary -p 5432 -U replicator \
        -D "$PGDATA" -Fp -Xs -R -P --checkpoint=fast; do
        echo "[replica] Primary not ready yet, retrying in 3s..."
        sleep 3
    done
    echo "[replica] pg_basebackup complete."
fi

exec postgres -D "$PGDATA" -c hot_standby=on
