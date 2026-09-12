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
# append the dynamically injected flag after the ASCII art
echo "$GZCTF_FLAG" >> /home/ctf/flag.txt
chown ctf:ctf /home/ctf/flag.txt
chmod 0400 /home/ctf/flag.txt
unset GZCTF_FLAG
unset FLAG

exec socat -T 180 \
    TCP-LISTEN:1337,reuseaddr,fork,nodelay,max-children=64,su=ctf \
    EXEC:"/home/ctf/tonedeaf",stderr
