#!/bin/bash
#
# OSCORP Tembok Api — entrypoint.
#
# WAJIB idempoten: container yang sama boleh di-restart berkali-kali, dan
# setiap start harus menghasilkan keadaan yang sama. Jangan pernah menghapus
# atau memindahkan berkas masukan di sini — versi pertama skrip ini menghapus
# template-nya sendiri sesudah dipakai, sehingga restart kedua selalu gagal dan
# container masuk crash loop tanpa pernah melayani lagi.
#
set -euo pipefail

# Tidak ada nilai bawaan di sini. Sumber aplikasi dibagikan ke peserta, jadi
# flag maupun kunci vault tidak boleh punya fallback di dalam kode. Nilai
# bawaan yang ada di compose.yaml adalah placeholder untuk pengujian lokal.
: "${GZCTF_FLAG:?GZCTF_FLAG tidak diset}"
: "${TEMBOK_KUNCI:?TEMBOK_KUNCI tidak diset}"

TEMPLATE=/opt/tembok/templates/symbiote.conf.tpl
if [ ! -f "$TEMPLATE" ]; then
    echo "[entrypoint] template konfigurasi hilang: $TEMPLATE" >&2
    exit 1
fi

CATATAN_BAWAAN=/opt/tembok/catatan.conf
if [ ! -f "$CATATAN_BAWAAN" ]; then
    echo "[entrypoint] catatan bawaan hilang: $CATATAN_BAWAAN" >&2
    exit 1
fi

install -d -m 0755 /run/tembok /srv/tembok

# /srv/tembok adalah tmpfs dan filesystem container read-only, jadi direktori
# ini kosong setiap kali container lahir. Catatan operator disemai ulang dari
# salinan di image supaya panel tetap punya berkas bawaan untuk ditampilkan.
install -m 0644 "$CATATAN_BAWAAN" /srv/tembok/catatan.conf

# Flag hidup hanya di memori proses: aplikasi membacanya saat start, lalu
# berkasnya dihapus. Tidak ada salinan di disk maupun di environment.
printf '%s\n' "$GZCTF_FLAG" > /run/tembok/flag
chmod 0600 /run/tembok/flag

# Kunci vault: nilai tetap untuk semua instance, tapi tidak ikut di sumber yang
# dibagikan ke peserta. Template-nya tetap ada supaya render bisa diulang.
sed -e "s|@@KUNCI@@|${TEMBOK_KUNCI}|" "$TEMPLATE" > /srv/tembok/symbiote.conf
chmod 0644 /srv/tembok/symbiote.conf

# Environment tidak boleh menyimpan keduanya: /proc/self/environ bisa dibaca
# lewat panel berkas, dan itu akan melewati seluruh rantai soalnya.
unset GZCTF_FLAG TEMBOK_KUNCI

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
# ---------------------------------------------------------------------------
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
