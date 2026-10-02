FROM ubuntu:24.04

RUN apt-get update && apt-get install -y --no-install-recommends \
    socat \
    && rm -rf /var/lib/apt/lists/*

RUN useradd -m -s /bin/bash ctf

WORKDIR /home/ctf

COPY tamagotchi /home/ctf/tamagotchi
COPY flag.txt /home/ctf/flag.txt
COPY docker-entrypoint.sh /home/ctf/docker-entrypoint.sh

RUN chown root:root /home/ctf/tamagotchi /home/ctf/flag.txt /home/ctf/docker-entrypoint.sh && \
    chmod 755 /home/ctf/tamagotchi && \
    chmod 400 /home/ctf/flag.txt && \
    chmod 755 /home/ctf/docker-entrypoint.sh

EXPOSE 1339

ENTRYPOINT ["/home/ctf/docker-entrypoint.sh"]
