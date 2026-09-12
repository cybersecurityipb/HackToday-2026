FROM python:3.9-slim

# Install socat untuk membungkus I/O terminal menjadi TCP server
RUN apt-get update && \
    apt-get install -y --no-install-recommends socat util-linux && \
    rm -rf /var/lib/apt/lists/*

# Install library kriptografi yang dibutuhkan
RUN pip install --no-cache-dir pycryptodome

# Membuat user non-root untuk keamanan (Best Practice CTF)
RUN useradd --system --uid 10001 --create-home ctf

# Mengatur direktori kerja
WORKDIR /home/ctf

# Memasukkan file server.py ke dalam container
COPY server.py .
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

# Mengatur permission agar file hanya bisa dibaca dan dieksekusi, tidak bisa diubah
# RUN chown -R ctf:ctf /home/ctf && \
#     chmod 750 /home/ctf/server.py

RUN chown -R root:root /home/ctf && \
    chmod 555 /home/ctf && \
    chmod 555 /home/ctf/server.py && \
    chmod 555 /usr/local/bin/docker-entrypoint.sh

# Beralih ke user ctf (Drop privileges)
# USER ctf

# Mengekspos port 6767
EXPOSE 6767

# Menjalankan socat: mendengarkan di port 6767, dan menjalankan server.py setiap ada koneksi masuk
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["socat", "TCP-LISTEN:6767,reuseaddr,fork", "EXEC:'python3 server.py',stderr"]