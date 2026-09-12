FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DB_PATH=/data/semalam.db \
    FLAG_PATH=/flag

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# The service runs unprivileged, but the flag stays world-readable so the
# post-exploitation step can pick it up.
RUN mkdir -p /data \
    && useradd --create-home --uid 1000 ctf \
    && chown -R ctf:ctf /app /data \
    && printf 'HackToday26{pl4c3h0ld3r_m0unt_y0ur_0wn_fl4g}\n' > /flag \
    && chmod 444 /flag

USER ctf

EXPOSE 8000

CMD ["gunicorn", "--workers", "2", "--threads", "4", "--bind", "0.0.0.0:8000", "app:app"]
