FROM ubuntu:22.04

# non-interactive supaya apt gak nanya timezone dll saat build
ENV DEBIAN_FRONTEND=noninteractive

RUN apt update && apt-get install -y lib32z1 xinetd \
    && rm -rf /var/lib/apt/lists/* \
    && rm -rf /root/.cache \
    && apt-get autoclean \
    && rm -rf /tmp/* /var/lib/apt/* /var/cache/* /var/log/*

COPY pwn.xinetd /etc/xinetd.d/pwn

COPY service.sh /service.sh
RUN chmod +x /service.sh

# useradd
RUN useradd -m ctf

# copy binary challenge
COPY ./bin/chall /home/ctf/chall

# copy shell statis buat dalam chroot jail
COPY sh /home/ctf/bin/sh

# copy lib & /bin dari sistem (buat binary dinamis bisa jalan setelah di-chroot)
RUN mkdir -p /home/ctf/lib /home/ctf/lib64 /home/ctf/usr/lib \
    && cp -a /lib/. /home/ctf/lib/ \
    && cp -a /lib64/. /home/ctf/lib64/ \
    && cp -a /usr/lib/. /home/ctf/usr/lib/ \
    && mkdir /home/ctf/dev \
    && mknod /home/ctf/dev/null c 1 3 \
    && mknod /home/ctf/dev/zero c 1 5 \
    && mknod /home/ctf/dev/random c 1 8 \
    && mknod /home/ctf/dev/urandom c 1 9 \
    && chmod 666 /home/ctf/dev/* \
    && cp /bin/ls /home/ctf/bin \
    && cp /bin/cat /home/ctf/bin

# chown & chmod DIPINDAH KE PALING AKHIR, setelah semua COPY/cp selesai
RUN chown -R root:ctf /home/ctf && chmod -R 750 /home/ctf

EXPOSE 10000

CMD ["/service.sh"]
