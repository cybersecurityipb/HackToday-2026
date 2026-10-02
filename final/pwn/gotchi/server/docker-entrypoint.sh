#!/bin/sh
set -eu

if [ -z "${GZCTF_FLAG:-}" ]; then
    echo "error: GZCTF_FLAG is empty or was not injected" >&2
    exit 1
fi

if [ "${#GZCTF_FLAG}" -gt 127 ]; then
    echo "error: GZCTF_FLAG exceeds 127 characters" >&2
    exit 1
fi

umask 077

# Write the dynamically injected flag
printf '%s\n' "$GZCTF_FLAG" > /home/ctf/flag.txt

chown ctf:ctf /home/ctf/flag.txt
chmod 0400 /home/ctf/flag.txt

unset GZCTF_FLAG
unset FLAG

exec socat -T 180 \
    TCP-LISTEN:1339,reuseaddr,fork,nodelay,max-children=64,su=ctf \
    EXEC:"/home/ctf/tamagotchi",stderr
