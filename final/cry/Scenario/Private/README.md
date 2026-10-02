# The Unseen Future — GZCTF Dynamic Deployment

Docker-ready package for HackToday 2026.

## Runtime model

The container keeps `socat` listening on TCP port `5000`. Each TCP connection spawns a fresh `python3 -u /app/chall.py`, so every connection gets an independent Prophet state, reward, IV, and ciphertext state.

The GZCTF dynamic flag is inherited from the container environment through `GZCTF_FLAG`. The original `flag.txt` is intentionally not copied into the image.

## Build

```bash
docker build -t unseen-future:latest .
```

## Local test

```bash
docker run --rm \
  --name unseen-future-test \
  -e 'GZCTF_FLAG=HackToday26{local_dynamic_test}' \
  -p 39003:5000 \
  unseen-future:latest
```

Then:

```bash
nc 127.0.0.1 39003
```

Reconnect to verify a fresh independent session.

## GZCTF

```text
Image        : unseen-future:latest
Service Port : 5000
SkipPull     : true
Flag env     : GZCTF_FLAG
```
