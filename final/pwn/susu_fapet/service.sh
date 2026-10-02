#!/bin/sh

if [ -z "$GZCTF_FLAG" ]; then
    GZCTF_FLAG="HackToday26{cucu_mpet}"
fi

export GZCTF_FLAG

exec /usr/sbin/xinetd -dontfork