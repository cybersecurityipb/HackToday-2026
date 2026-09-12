#!/bin/bash
#
# Bangun distribusi peserta untuk Tembok Api.
#
# Dua versi tantangan ini:
#
#   versi deploy  (repo ini)              untuk arsip event dan untuk server
#   versi peserta (tembok-api.zip)        yang dibagikan ke pemain
#
# Keduanya IDENTIK untuk semua berkas di app/. Versi peserta hanya membawa
# app/ + brief. Tanpa Dockerfile, tanpa entrypoint, tanpa catatan deployment.
#
# Komentar yang menjelaskan tekniknya sudah dihapus dari sumber bersama, jadi
# kedua versi sama-sama bersih dan tidak ada salinan kedua yang bisa melenceng.
# Pemeriksaan di bawah tetap ada sebagai jaring pengaman: kalau suatu saat ada
# komentar penjelasan masuk lagi, build gagal.
#
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEST="$REPO/dist/tembok-api"
ZIP="$REPO/tembok-api.zip"

cd "$REPO"

rm -rf "$DEST" "$ZIP"
mkdir -p "$DEST"

# --- aplikasi: identik di kedua versi -------------------------------------
cp -r src "$DEST/src"

# --- brief peserta, tanpa tangga petunjuk ---------------------------------
# Petunjuk diberikan atas permintaan, jadi tidak boleh ikut di handout.
# Dipotong dengan Python, bukan sed: brief memakai "---" sebagai pemisah antar
# bagian, jadi menghapus semua baris "---" akan merusak dokumennya. Yang perlu
# dibuang hanya bagian Hints beserta pemisah tepat sebelum itu.
python3 - "$REPO/docs/BRIEF.md" "$DEST/README.md" <<'PY'
import re, sys

src, out = sys.argv[1], sys.argv[2]
text = open(src, encoding="utf-8").read()

# buang dari pemisah sebelum "## Hints" sampai akhir
text = re.split(r"\n---\n+## Hints", text)[0].rstrip()

text += (
    "\n\n---\n\n"
    "## Hints\n\n"
    "Available on request from the organiser.\n"
)

open(out, "w", encoding="utf-8").write(text)
PY

rm -rf "$DEST/solve" "$DEST/docs"

echo "[*] pohon: $DEST"
find "$DEST" -type f | sed "s|$DEST/||" | sort | sed 's/^/    /'

# ---------------------------------------------------------------------------
# Jaring pengaman
# ---------------------------------------------------------------------------
fail=0
catat() { echo "[-] $1" >&2; fail=1; }

# a) tidak boleh ada artefak solusi
for bad in solve WRITEUP SOLVE exploit reference payload; do
    find "$DEST" -iname "*$bad*" | grep -q . && catat "artefak '$bad' ada di distribusi"
done

# b) tidak boleh ada prosa yang menjelaskan tekniknya.
#    Kata-kata ini hanya muncul di komentar penjelasan, bukan di kode.
#
#    LC_ALL=C itu wajib, bukan hiasan. Di bawah locale UTF-8, rentang kelas
#    seperti [ -~] mengikuti urutan collation, bukan urutan byte, sehingga
#    tidak mencakup rentang ASCII yang dimaksud. Akibatnya pemeriksaan lolos
#    diam-diam — persis jenis kegagalan yang tidak terlihat sampai ada yang
#    benar-benar membocorkan sesuatu.
if LC_ALL=C grep -rInE 'bypass|exploit|vulnerab|kerentanan|celah|symlink|traversal|didekode|duck.?typ|decodeURIComponent|fileURLToPath|isURLInstance|solusi|jawaban|petunjuk' "$DEST" 2>/dev/null; then
    catat "distribusi menjelaskan tekniknya"
fi

# c) tidak boleh ada yang terlihat seperti flag sungguhan.
#    (README memuat bentuk flag, tapi isinya "..." jadi tidak cocok.)
if LC_ALL=C grep -rInE 'HackToday26\{[ -~]{6,}\}' "$DEST" 2>/dev/null; then
    catat "ada yang terlihat seperti flag"
fi

[ "$fail" -eq 0 ] || { echo "build distribusi GAGAL" >&2; exit 1; }
echo "[*] pemeriksaan lolos"

# ---------------------------------------------------------------------------
# Arsip
#
# Cap waktunya dipatok supaya arsip yang isinya sama menghasilkan berkas yang
# sama persis. Tanpa itu, setiap build mengubah hash dan diff di git jadi kotor
# tanpa ada perubahan yang berarti.
# ---------------------------------------------------------------------------
python3 - "$DEST" "$ZIP" <<'PY'
import os, sys, zipfile

src, out = sys.argv[1], sys.argv[2]
root = os.path.basename(src)
STAMP = (2026, 1, 1, 0, 0, 0)
count = 0

with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for base, dirs, files in os.walk(src):
        dirs.sort()
        for name in sorted(files):
            full = os.path.join(base, name)
            rel = os.path.join(root, os.path.relpath(full, src))
            info = zipfile.ZipInfo(rel, date_time=STAMP)
            info.external_attr = 0o644 << 16
            info.compress_type = zipfile.ZIP_DEFLATED
            with open(full, "rb") as fh:
                z.writestr(info, fh.read())
            count += 1

print(f"[*] arsip: {out} ({count} berkas, {os.path.getsize(out)} byte)")
PY
