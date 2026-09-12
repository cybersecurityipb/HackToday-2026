#!/bin/bash
#
# OSCORP Tembok Api — entrypoint.
#
# WAJIB idempoten: container yang sama boleh di-restart berkali-kali, dan
# setiap start harus menghasilkan keadaan yang sama. Jangan pernah menghapus
# atau memindahkan berkas masukan di sini — versi pertama skrip ini menghapus
# berkas masukan itu sesudah dipakai, sehingga restart kedua selalu gagal dan
# container masuk crash loop tanpa pernah melayani lagi.
#
# Aplikasi TIDAK berjalan sebagai root, dan alasannya keras serta terukur.
# Docker menaruh environment container di blok memori milik PID 1, dan "unset"
# di shell hanya membersihkan daftar di shell — blok itu tetap utuh di
# /proc/1/environ. Selama aplikasi berjalan sebagai root, ia bisa membaca
# berkas itu dan langsung memperoleh flag: satu permintaan, tanpa menyentuh
# teka-tekinya sama sekali.
#
# Pembagiannya karena itu: entrypoint tetap root supaya blok environment-nya
# menjadi milik root dan tidak terbaca aplikasi, sementara node dijalankan
# sebagai user biasa. /proc/<pid>/environ memang 0400 milik pemiliknya, jadi
# batas uid inilah yang menutup kebocoran tersebut.
#
set -euo pipefail

# Tidak ada nilai bawaan di sini. Sumber aplikasi dibagikan ke peserta, jadi
# flag tidak boleh punya fallback di dalam kode. Nilai bawaan di compose.yaml
# adalah placeholder untuk pengujian lokal.
: "${GZCTF_FLAG:?GZCTF_FLAG tidak diset}"

APP_USER=node
if ! id "$APP_USER" >/dev/null 2>&1; then
    echo "[entrypoint] user $APP_USER tidak ada di image" >&2
    exit 1
fi
APP_UID="$(id -u "$APP_USER")"
APP_GID="$(id -g "$APP_USER")"

# Kalau setpriv hilang, berhenti. Melanjutkan berarti node berjalan sebagai root
# dan /proc/1/environ terbuka lagi tanpa satu pun pesan galat.
if ! command -v setpriv >/dev/null 2>&1; then
    echo "[entrypoint] setpriv tidak ada; menolak menjalankan aplikasi sebagai root" >&2
    exit 1
fi

CATATAN_BAWAAN=/opt/tembok/catatan.conf
KUNCI_BAWAAN=/opt/tembok/key.txt
for f in "$CATATAN_BAWAAN" "$KUNCI_BAWAAN"; do
    if [ ! -f "$f" ]; then
        echo "[entrypoint] berkas hilang: $f" >&2
        exit 1
    fi
done

install -d -m 0755 /srv/tembok

# /srv/tembok adalah tmpfs dan filesystem container read-only, jadi direktori
# ini kosong setiap kali container lahir. Kedua berkas disemai ulang dari
# salinan di image.
install -m 0644 "$CATATAN_BAWAAN" /srv/tembok/catatan.conf
install -m 0644 "$KUNCI_BAWAAN" /srv/tembok/key.txt

# /run/tembok harus bisa ditulis oleh aplikasi: ia yang menghapus flag-nya
# sendiri sesudah dibaca, dan menghapus berkas butuh izin tulis pada
# DIREKTORI-nya, bukan pada berkasnya. Kepemilikan itu datang dari opsi tmpfs
# di compose.yaml, dan diperiksa di sini supaya salah setelnya berhenti dengan
# berisik alih-alih menghasilkan instance yang selalu menjawab 401.
pemilik="$(stat -c '%u' /run/tembok)"
if [ "$pemilik" != "$APP_UID" ]; then
    echo "[entrypoint] /run/tembok dimiliki uid $pemilik, bukan $APP_UID." >&2
    echo "[entrypoint] Aplikasi tidak akan bisa membaca flag. Periksa opsi tmpfs." >&2
    exit 1
fi

# Flag hidup hanya di memori proses: aplikasi membacanya saat start, lalu
# berkasnya dihapus. Tidak ada salinan di disk maupun di environment.
#
# Ditulis SEBAGAI user aplikasi, bukan sebagai root lalu di-chown: chown butuh
# CAP_CHOWN, dan kemampuan itu memang dibuang. Flag dikirim lewat stdin supaya
# tidak pernah muncul di argumen proses mana pun.
printf '%s\n' "$GZCTF_FLAG" | setpriv --reuid="$APP_UID" --regid="$APP_GID" --clear-groups \
    sh -c 'umask 077 && cat > /run/tembok/flag'

# Environment shell dibersihkan supaya proses yang lahir dari sini — termasuk
# pengawas di bawah — tidak membawa flag.
unset GZCTF_FLAG

# ---------------------------------------------------------------------------
# Pengawas
#
# Proses Node bisa berhenti menjawab tanpa mati sama sekali. Healthcheck Docker
# hanya menandainya "unhealthy" — Docker TIDAK me-restart container karena itu.
# Kejadian nyata: panel menggantung 9 jam sementara statusnya "Up", dan tidak
# ada yang tahu sampai dicoba diakses.
#
# Jadi aplikasi dijalankan sebagai anak proses dan kita yang mengawasinya.
# Kalau berhenti menjawab, kita hentikan anak itu supaya container keluar dan
# restart: unless-stopped mengangkatnya kembali.
#
# Pengawas berjalan sebagai root, aplikasinya sebagai APP_USER. Itu disengaja:
# root boleh mengirim sinyal ke anak mana pun, dan sebaliknya tidak.
# ---------------------------------------------------------------------------
setpriv --reuid="$APP_UID" --regid="$APP_GID" --clear-groups \
    node /app/server.js &
APP=$!

trap 'kill -TERM "$APP" 2>/dev/null || true' TERM INT

(
    while sleep 30; do
        node -e '
            const req = require("http").get(
                { host: "127.0.0.1", port: 3000, path: "/", timeout: 5000 },
                (r) => { req.destroy(); process.exit(r.statusCode === 200 ? 0 : 1); });
            req.on("timeout", () => { req.destroy(); process.exit(1); });
            req.on("error", () => process.exit(1));
        ' || {
            echo "[entrypoint] aplikasi berhenti menjawab; menghentikannya supaya di-restart" >&2

            # SIGTERM saja tidak cukup, dan itu terbukti. Proses yang berhenti
            # tidak menjalankan handler sinyalnya, sehingga TERM hanya tertahan
            # sebagai sinyal tertunda dan prosesnya tetap hidup; keluar dari
            # loop tanpa memaksa berhenti lalu membuat "wait" menggantung
            # selamanya, dan container tidak pernah di-restart.
            #
            # SIGKILL adalah satu-satunya sinyal yang selalu membangunkan proses
            # yang berhenti. Jadi: kesempatan singkat untuk berhenti rapi, lalu
            # paksa.
            kill -TERM "$APP" 2>/dev/null || true
            sleep 5
            kill -KILL "$APP" 2>/dev/null || true
        }
    done
) &

wait "$APP"
