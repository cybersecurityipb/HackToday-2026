FROM ubuntu:24.04 AS build

RUN apt-get update && apt-get install -y --no-install-recommends \
    g++ \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /src
COPY durr_miracle.cpp build.sh flag.txt ./
RUN chmod +x build.sh && ./build.sh

FROM ubuntu:24.04

RUN apt-get update && apt-get install -y --no-install-recommends \
    socat \
    libstdc++6 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd -m -s /usr/sbin/nologin ctf

WORKDIR /home/ctf
COPY --from=build /src/durr_miracle ./durr_miracle
COPY --from=build /src/flag.txt ./flag.txt
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chown -R root:root /home/ctf \
    && chmod 755 /home/ctf/durr_miracle \
    && chmod 440 /home/ctf/flag.txt \
    && chmod 755 /usr/local/bin/docker-entrypoint.sh

EXPOSE 31337

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
