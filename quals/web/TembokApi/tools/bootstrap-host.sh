#!/bin/bash
#
# Siapkan host Ubuntu yang baru di-rebuild untuk Tembok Api, lalu deploy.
#
# Rebuild image OS menghapus /opt/tembok, aturan firewall, dan paket docker
# sekaligus, jadi urutan pemulihannya harus lengkap dan idempoten: skrip ini
# boleh dijalankan berkali-kali pada host yang sudah siap.
#
# Nilai deployment dibaca dari deploy/.env (tidak ikut git), bukan dari argumen,
# supaya flag produksi tidak pernah muncul di riwayat shell.
#
# Pemakaian:
#
#   tools/bootstrap-host.sh                  # host default
#   tools/bootstrap-host.sh ctf-host
#
set -euo pipefail

HOST="${1:-srdlab-vps}"
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO"

if [ ! -f deploy/.env ]; then
    cat >&2 <<'EOF'
[-] deploy/.env tidak ada. Isinya:

      GZCTF_FLAG=HackToday26{...}
      TEMBOK_KUNCI=<kunci vault>
      TEMBOK_PORT=<port di host>

    Berkas ini tidak ikut git dan tidak boleh ikut.
EOF
    exit 1
fi

set -a
# shellcheck disable=SC1091
. deploy/.env
set +a
: "${GZCTF_FLAG:?GZCTF_FLAG kosong di deploy/.env}"
: "${TEMBOK_KUNCI:?TEMBOK_KUNCI kosong di deploy/.env}"
TEMBOK_PORT="${TEMBOK_PORT:-18301}"

echo "[*] memeriksa koneksi ke $HOST"
ssh -o ConnectTimeout=10 "$HOST" 'echo "[+] masuk sebagai $(whoami) di $(hostname)"'

echo "[*] memasang paket dasar"
ssh "$HOST" 'bash -s' <<'REMOTE'
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

apt-get update -qq
apt-get install -y -qq ca-certificates curl ufw python3-minimal

if ! command -v docker >/dev/null 2>&1; then
    apt-get install -y -qq docker.io
fi
systemctl enable --now docker

# Plugin compose: paket distro kalau tersedia, kalau tidak ambil rilis resmi.
# Namanya berbeda antar rilis Ubuntu, jadi jangan bergantung pada satu nama.
if ! docker compose version >/dev/null 2>&1; then
    apt-get install -y -qq docker-compose-v2 >/dev/null 2>&1 || true
fi
if ! docker compose version >/dev/null 2>&1; then
    install -d -m 0755 /usr/local/lib/docker/cli-plugins
    curl -fsSL -o /usr/local/lib/docker/cli-plugins/docker-compose \
        https://github.com/docker/compose/releases/latest/download/docker-compose-linux-x86_64
    chmod 0755 /usr/local/lib/docker/cli-plugins/docker-compose
fi

docker --version
docker compose version
REMOTE

echo "[*] menulis /opt/tembok/.env"
ssh "$HOST" 'mkdir -p /opt/tembok'
{
    printf 'GZCTF_FLAG=%s\n' "$GZCTF_FLAG"
    printf 'TEMBOK_KUNCI=%s\n' "$TEMBOK_KUNCI"
    printf 'TEMBOK_PORT=%s\n' "$TEMBOK_PORT"
} | ssh "$HOST" 'umask 077 && cat > /opt/tembok/.env && chmod 0600 /opt/tembok/.env'

echo "[*] membuka firewall"
ssh "$HOST" "
    ufw allow OpenSSH >/dev/null
    ufw allow ${TEMBOK_PORT}/tcp >/dev/null
    ufw --force enable >/dev/null
    ufw status
"

echo "[*] deploy"
tools/deploy.sh "$HOST"

echo "[*] selftest dari dalam host"
ssh "$HOST" 'mkdir -p /tmp/tembok-solve'
scp -q solver/exploit.py "$HOST":/tmp/tembok-solve/exploit.py
ssh "$HOST" "python3 /tmp/tembok-solve/exploit.py --host 127.0.0.1 --port ${TEMBOK_PORT} --selftest"
