FROM ubuntu:22.04

RUN apt-get update && apt-get install -y --no-install-recommends \
    socat \
    && rm -rf /var/lib/apt/lists/*

RUN useradd -m -s /bin/bash ctf

WORKDIR /home/ctf

COPY tonedeaf /home/ctf/tonedeaf
COPY flag.txt /home/ctf/flag.txt
COPY docker-entrypoint.sh /home/ctf/docker-entrypoint.sh

RUN chown root:root /home/ctf/tonedeaf /home/ctf/flag.txt /home/ctf/docker-entrypoint.sh && \
    chmod 755 /home/ctf/tonedeaf && \
    chmod 400 /home/ctf/flag.txt && \
    chmod 755 /home/ctf/docker-entrypoint.sh

EXPOSE 1337

ENTRYPOINT ["/home/ctf/docker-entrypoint.sh"]
