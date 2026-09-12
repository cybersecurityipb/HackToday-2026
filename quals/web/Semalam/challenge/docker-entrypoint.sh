#!/bin/sh
set -eu

if [ -n "${GZCTF_FLAG:-}" ]; then
    if [ "${#GZCTF_FLAG}" -gt 127 ]; then
        echo "error: GZCTF_FLAG exceeds 127 characters" >&2
        exit 1
    fi
    printf '%s\n' "$GZCTF_FLAG" > /flag
    chmod 444 /flag
    unset GZCTF_FLAG
fi

if [ ! -s /flag ]; then
    echo "error: /flag is empty -- set GZCTF_FLAG or bind-mount a flag file" >&2
    exit 1
fi

exec gunicorn --workers 2 --threads 4 --bind 0.0.0.0:8000 app:app
