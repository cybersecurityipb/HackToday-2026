#!/bin/sh
set -eu

if [ "${GZCTF_FLAG+x}" = x ]; then
    FLAG_VALUE="$GZCTF_FLAG"
elif [ "${FLAG+x}" = x ]; then
    FLAG_VALUE="$FLAG"
elif [ "${DYNAMIC_FLAG+x}" = x ]; then
    FLAG_VALUE="$DYNAMIC_FLAG"
else
    FLAG_VALUE='HAKCTODAY{test_flag_for_local_run}'
fi
printf '%s\n' "$FLAG_VALUE" > /home/ctf/flag.txt
chown root:root /home/ctf/flag.txt
chmod 444 /home/ctf/flag.txt

unset GZCTF_FLAG FLAG DYNAMIC_FLAG FLAG_VALUE
cd /home/ctf
exec su -s /bin/sh -c 'exec ./pemalas' ctf
