FROM python:3.11-slim

WORKDIR /app
ENV PYTHONUNBUFFERED=1
ENV REQUIRE_SECRET_KEY=0

COPY requirements.txt .
RUN pip install --no-cache-dir --timeout 60 --retries 5 -r requirements.txt

RUN addgroup --system challenge && adduser --system --ingroup challenge challenge
COPY --chown=challenge:challenge . .

# Pastikan artifact challenge dan verifikasi flag di-generate saat build
RUN python generate_seed.py

USER challenge

EXPOSE 5000

CMD ["gunicorn", "-b", "0.0.0.0:5000", "-w", "1", "--threads", "8", "--access-logfile", "-", "--error-logfile", "-", "app:app"]
