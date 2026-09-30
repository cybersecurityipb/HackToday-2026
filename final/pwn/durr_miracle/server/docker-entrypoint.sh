#!/bin/sh
set -eu

cd /home/ctf

if [ -n "${GZCTF_FLAG:-}" ]; then
    printf '%s\n' "$GZCTF_FLAG" > flag.txt
fi

chown root:ctf flag.txt
chmod 440 flag.txt

exec su -s /bin/sh ctf -c 'exec socat TCP-LISTEN:31337,reuseaddr,fork EXEC:/home/ctf/durr_miracle,pty,stderr,setsid,sigint,sane'
