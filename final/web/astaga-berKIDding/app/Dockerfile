FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

# Unprivileged service account. Member of appgrp so it can read the signing
# keys -- the group that the challenge's attacker does NOT belong to.
RUN groupadd --system --gid 1001 appgrp \
 && useradd --system --uid 1001 --gid appgrp --home-dir /apps --shell /usr/sbin/nologin appuser

WORKDIR /apps

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY app.py ./
COPY templates/ templates/
COPY static/ static/

# Signing keys live beside the code in /apps/keys, readable only by the service
# group (mode 440). The directory keeps the execute bit so path resolution can
# traverse out of it -- that is the bug's escape hatch.
RUN mkdir -p /apps/keys \
 && chown root:appgrp /apps/keys \
 && chmod 750 /apps/keys
COPY keys/ /apps/keys/
RUN chown root:appgrp /apps/keys/*.key \
 && chmod 440 /apps/keys/*.key

USER appuser
EXPOSE 5000

# --preload imports the app in the master, before forking. app.py refuses to
# start without GZCTF_FLAG; without --preload that refusal happens inside a
# worker, and gunicorn's master simply respawns the failing worker forever: the
# socket stays bound, the port stays open, and every request hangs instead of
# failing fast. Measured: see docs/DEPLOY.md.
CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "1", "--threads", "4", \
     "--preload", "--access-logfile", "-", "--error-logfile", "-", "app:app"]
