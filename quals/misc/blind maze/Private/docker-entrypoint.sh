#!/bin/sh
set -eu

GZCTF_FLAG="${GZCTF_FLAG:-Hacktoday2026{fl4g_st4t1c_d0n3_2}}"

# Menulis flag secara dinamis ke /flag.txt khusus untuk tim tersebut
umask 077
printf '%s\n' "$GZCTF_FLAG" > /tmp/flag.txt
chown root:root /tmp/flag.txt
chmod 0444 /tmp/flag.txt

# Menghapus env variable agar tidak bocor ke dalam game/program python
#unset GZCTF_FLAG

# Menurunkan hak akses dari root ke user 'ctf' lalu menjalankan socat/python
exec setpriv \
    --reuid=ctf \
    --regid=ctf \
    --init-groups \
    --no-new-privs \
    "$@"