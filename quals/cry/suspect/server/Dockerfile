FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

COPY chall.py /app/chall.py
COPY secret.py /app/secret.py

RUN useradd --create-home --uid 1000 ctf \
    && chown -R ctf:ctf /app

USER ctf

EXPOSE 5000

CMD ["python3", "-u", "/app/chall.py"]
