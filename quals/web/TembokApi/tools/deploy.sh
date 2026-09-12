#!/bin/bash
#
# Kirim sumber Tembok Api ke host tujuan, bangun image DI SANA, jalankan, lalu
# buktikan bahwa container yang berjalan memang memuat kode dari working tree.
#
# Kenapa dibangun di host, bukan di mesin operator:
#
#   Versi pertama skrip ini membangun image di lokal lalu mengirimnya dengan
#   `docker save | ssh docker load`. Cara itu rapuh. Docker Desktop operator
#   sering mati, dan ketika build gagal sementara langkah load dan up tetap
#   berjalan, host diam-diam terus menjalankan image lama tanpa satu pun pesan
#   galat. Itu persis yang terjadi pada perbaikan DoS /berkas: kode penjaganya
#   ada di repo, tapi tidak pernah sampai ke container, dan host-nya kemudian
#   mati.
#
# Penjaga terakhirnya adalah penanda build. Dockerfile menyimpan sha256
# src/server.js sebagai env TEMBOK_BUILD, dan skrip ini membandingkannya dengan
# working tree. Kalau berbeda, deploy dianggap gagal.
#
# Pemakaian:
#
#   tools/deploy.sh                  # host default
#   tools/deploy.sh ctf-host         # host lain dari ~/.ssh/config
#   tools/deploy.sh root@10.0.0.5    # atau user@host langsung
#
set -euo pipefail

HOST="${1:-srdlab-vps}"
REMOTE_DIR=/opt/tembok

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO"

# Penanda mencakup SELURUH isi src/, bukan hanya server.js. Perubahan pada panel
# statis tidak menyentuh server.js sama sekali, dan gerbang yang hanya melihat
# satu berkas akan meloloskan image lama untuk perubahan seperti itu.
MARK="$(tar -cf - --sort=name --mtime=@0 --owner=0 --group=0 --numeric-owner src | sha256sum | cut -d' ' -f1)"

if ! ssh "$HOST" "test -f $REMOTE_DIR/.env"; then
    cat >&2 <<EOF
[-] $HOST:$REMOTE_DIR/.env tidak ada.
    Berkas itu harus memuat GZCTF_FLAG dan TEMBOK_KUNCI; container menolak
    start tanpa keduanya. Siapkan host-nya dengan tools/bootstrap-host.sh.
EOF
    exit 1
fi

echo "[*] mengirim sumber ke $HOST"
# Yang dibersihkan hanya berkas kiriman lama; .env tidak pernah disentuh.
ssh "$HOST" "mkdir -p $REMOTE_DIR && cd $REMOTE_DIR && rm -rf Dockerfile docker-entrypoint.sh compose.yaml src rootfs templates app entrypoint.sh docker-compose.yml deploy"
tar --exclude='*/node_modules' --exclude='*/node_modules/*' \
    -czf - Dockerfile docker-entrypoint.sh compose.yaml src rootfs \
  | ssh "$HOST" "tar -xzf - -C $REMOTE_DIR"

echo "[*] membangun dan menjalankan di $HOST (penanda $MARK)"
ssh "$HOST" "cd $REMOTE_DIR && TEMBOK_BUILD=$MARK docker compose up -d --build"

echo "[*] memverifikasi image yang berjalan"
terpasang="$(ssh "$HOST" "cd $REMOTE_DIR && docker compose exec -T tembok printenv TEMBOK_BUILD" | tr -d '\r')"
if [ "$terpasang" != "$MARK" ]; then
    echo "[-] penanda build tidak cocok, container menjalankan kode lain." >&2
    echo "    working tree : $MARK" >&2
    echo "    di container : $terpasang" >&2
    exit 1
fi
echo "[+] container memuat src/ versi $MARK"

echo "[*] status"
ssh "$HOST" "cd $REMOTE_DIR && docker compose ps"
