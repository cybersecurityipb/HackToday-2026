FROM ubuntu:24.04

RUN useradd -m -u 10001 ctf

WORKDIR /home/ctf
COPY ./pemalas ./pemalas
COPY entrypoint.sh /entrypoint.sh
RUN chown -R root:root /home/ctf /entrypoint.sh \
    && chmod 555 /home/ctf \
    && chmod 555 /home/ctf/pemalas \
    && chmod 555 /entrypoint.sh

EXPOSE 1337
ENTRYPOINT ["/entrypoint.sh"]
