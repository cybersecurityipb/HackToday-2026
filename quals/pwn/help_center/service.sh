#!/bin/sh
if [ "$GZCTF_FLAG" = "" ]; then
    GZCTF_FLAG="HACKTOD{aku_c0b4_d04n9}";
fi

echo $GZCTF_FLAG > /home/ctf/flag.txt
chown root:ctf /home/ctf/flag.txt
chmod 440 /home/ctf/flag.txt

KODE_AKSES=$(head -c 7 /dev/urandom | od -An -tx1 | tr -d ' \n')
export KODE_AKSES

unset GZCTF_FLAG
rm -f $0

/etc/init.d/xinetd start;
sleep infinity;