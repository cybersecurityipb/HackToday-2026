#!/bin/sh
set -e

mkdir -p /app/secrets
echo "${FLAG:-HackToday26{flag_not_set}}" > /app/secrets/final.key
chown root:root /app/secrets/final.key
chmod 600 /app/secrets/final.key

exec su-exec appuser node /app/server.js
