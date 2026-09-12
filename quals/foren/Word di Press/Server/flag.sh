#!/bin/sh
# flag.sh

exec socat TCP-LISTEN:9999,reuseaddr,fork EXEC:"timeout 900 python3 /app/quiz.py"
