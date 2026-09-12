# ===========================================================================
# OSCORP — Tembok Api
#
# Pin ke node:18.1.0 SECARA SENGAJA, jangan dinaikkan.
#
# Seluruh soalnya bergantung pada fs.readFileSync menerima objek biasa sebagai
# URL (duck-typing lewat properti .href dan .origin). Perilaku itu sudah
# ditutup di rilis Node berikutnya:
#
#   node:18.1.0-bullseye-slim   RENTAN
#   node:18-slim (18.20.x)      AMAN   <- challenge mati
#   node:20-slim                RENTAN (tag mengambang, bisa berubah kapan saja)
#
# Diuji langsung, bukan diasumsikan. Kalau base image ini dinaikkan tanpa
# menguji ulang, tantangannya rusak diam-diam tanpa pesan galat apa pun.
# ===========================================================================
FROM node:18.1.0-bullseye-slim

# Penanda build, diisi tools/deploy.sh dengan sha256 src/server.js. Skrip itu
# membandingkannya dengan working tree untuk membuktikan container yang
# berjalan benar-benar memuat kode yang baru saja dibangun, bukan image lama
# yang tertinggal ketika satu langkah deploy gagal diam-diam.
ARG TEMBOK_BUILD=dev
ENV TEMBOK_BUILD=${TEMBOK_BUILD}

ENV NODE_ENV=production
WORKDIR /app

# npm ci memakai package-lock.json apa adanya, jadi pohon dependensi tidak
# bergeser seiring waktu. "npm install" dengan rentang ^ akan berbeda tiap build.
COPY src/package.json src/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY src/server.js ./server.js
COPY src/public ./public

# Berkas internal ditaruh di /opt/tembok, bukan langsung di /srv/tembok.
# /srv/tembok adalah tmpfs saat runtime: apa pun yang di-bake ke sana akan
# tertutup dan hilang. docker-entrypoint.sh yang menyalinnya ke tempat yang
# benar setiap kali container start.
COPY templates/ /opt/tembok/templates/
COPY rootfs/ /

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod 0755 /usr/local/bin/docker-entrypoint.sh

EXPOSE 3000

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
