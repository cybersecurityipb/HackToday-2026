#!/bin/sh
set -eu

GZCTF_FLAG="${GZCTF_FLAG:-HACKTOD{aku_c0b4_d04n9}}"

printf '%s\n' "$GZCTF_FLAG" > /home/ctf/flag.txt
chown root:ctf /home/ctf/flag.txt
chmod 440 /home/ctf/flag.txt

KODE_AKSES="$(head -c 7 /dev/urandom | od -An -tx1 | tr -d ' \n')"
export KODE_AKSES

unset GZCTF_FLAG

exec /usr/sbin/xinetd -dontfork
