FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY server.py ./

RUN useradd --create-home --uid 1000 ctf
USER ctf

EXPOSE 9999

CMD ["python", "server.py"]
