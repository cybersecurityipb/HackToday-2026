FROM python:3.11-slim

RUN apt-get update && apt-get install -y socat && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY src/quiz.py /app/quiz.py
COPY flag.sh /flag.sh
RUN chmod +x /flag.sh

EXPOSE 9999

ENTRYPOINT ["/flag.sh"]
