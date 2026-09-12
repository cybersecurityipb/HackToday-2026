FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DB_PATH=/data/semalam.db \
    FLAG_PATH=/flag

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# The service runs unprivileged. /flag is owned by the ctf user so the
# entrypoint can replace it with the per-team $GZCTF_FLAG at container start;
# the post-exploitation `cat /flag` then reads whatever flag was injected.
RUN mkdir -p /data \
    && useradd --create-home --uid 1000 ctf \
    && chown -R ctf:ctf /app /data \
    && printf 'HackToday26{pl4c3h0ld3r_s3t_gzctf_flag}\n' > /flag \
    && chown ctf:ctf /flag \
    && chmod 644 /flag

# GZCTF injects the flag via $GZCTF_FLAG; the entrypoint writes it to /flag.
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod 0555 /usr/local/bin/docker-entrypoint.sh

USER ctf

EXPOSE 8000

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
