FROM ubuntu:22.04

ENV DEBIAN_FRONTEND=noninteractive

RUN apt update && apt-get install -y xinetd \
    && rm -rf /var/lib/apt/lists/* \
    && rm -rf /root/.cache \
    && apt-get autoclean \
    && rm -rf /tmp/* /var/lib/apt/* /var/cache/* /var/log/*

COPY pwn.xinetd /etc/xinetd.d/pwn

COPY service.sh /service.sh
RUN chmod +x /service.sh

RUN useradd -m ctf

COPY ./bin/chall /home/ctf/chall

RUN chown -R root:ctf /home/ctf && chmod -R 750 /home/ctf

EXPOSE 10000
CMD ["/service.sh"]