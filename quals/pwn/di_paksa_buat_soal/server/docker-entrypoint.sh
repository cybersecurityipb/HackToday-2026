#!/bin/sh
set -eu

# GZCTF meng-inject dynamic flag saat container start lewat env GZCTF_FLAG.
# Untuk local test/manual docker run, FLAG bisa dipakai sebagai fallback opsional.
if [ "${GZCTF_FLAG:-}" ]; then
    RUNTIME_FLAG="$GZCTF_FLAG"
elif [ "${FLAG:-}" ]; then
    RUNTIME_FLAG="$FLAG"
else
    RUNTIME_FLAG="CTF{d1p4ks4_bu4t_s0al_t4pi_m4l4h_p4ks4_h34p}"
fi

printf '%s\n' "$RUNTIME_FLAG" > /home/ctf/flag.txt
chown root:ctf /home/ctf/flag.txt
chmod 0440 /home/ctf/flag.txt

# Jangan biarkan dynamic flag tetap ada di environment proses challenge.
unset GZCTF_FLAG
unset FLAG
unset RUNTIME_FLAG

cd /home/ctf
exec su -s /bin/sh ctf -c 'exec socat TCP-LISTEN:9999,reuseaddr,fork EXEC:/home/ctf/chall,stderr,pty,raw,echo=0'
