FROM ubuntu:22.04

ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential socat ca-certificates \
    && rm -rf /var/lib/apt/lists/*

RUN useradd -m -u 1000 ctf
WORKDIR /home/ctf

COPY chall.c Makefile flag.txt ./
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN make clean && make release \
    && chown -R root:root /home/ctf \
    && chmod 755 /home/ctf /home/ctf/chall \
    && chmod 444 /home/ctf/flag.txt \
    && chmod 755 /usr/local/bin/docker-entrypoint.sh

EXPOSE 9999
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
