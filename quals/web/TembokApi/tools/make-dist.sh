#!/bin/bash
#
# Bangun distribusi peserta untuk Tembok Api.
#
# Dua versi tantangan ini:
#
#   versi deploy  (repo ini)              untuk arsip event dan untuk server
#   versi peserta (tembok-api.zip)        yang dibagikan ke pemain
#
# Keduanya IDENTIK untuk semua berkas di src/. Versi peserta hanya membawa src/:
# tanpa Dockerfile, tanpa entrypoint, tanpa catatan deployment, dan tanpa
# README — deskripsi soal ditayangkan oleh platform, dan teksnya ada di
# docs/BRIEF.md.
#
# Sumbernya bebas komentar, dan itu berlaku untuk kedua versi sekaligus karena
# keduanya memang berkas yang sama. Tidak ada salinan kedua yang bisa melenceng.
# Pemeriksaan di bawah adalah jaring pengamannya: kalau suatu saat komentar atau
# kata yang membocorkan teknik masuk lagi, build gagal.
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

# --- contoh berkas kunci, dengan nilai palsu ------------------------------
# Peserta melihat bentuk berkas yang dipakai vault, tapi nilainya tidak
# berlaku di instance mana pun. Kunci yang asli hidup di
# rootfs/opt/tembok/key.txt dan tidak pernah ikut ke sini; pemeriksaan (e)
# di bawah yang menjaganya.
printf '%s\n' 'T3MB0K-4P1-CONTOH-JANGAN-DIPAKAI' > "$DEST/key.txt"

echo "[*] pohon: $DEST"
find "$DEST" -type f | sed "s|$DEST/||" | sort | sed 's/^/    /'

# ---------------------------------------------------------------------------
# Jaring pengaman
# ---------------------------------------------------------------------------
fail=0
catat() { echo "[-] $1" >&2; fail=1; }

# a) tidak boleh ada artefak solusi
for bad in solve WRITEUP SOLVE exploit reference payload brief; do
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
if LC_ALL=C grep -rInE 'HackToday26\{[ -~]{6,}\}' "$DEST" 2>/dev/null; then
    catat "ada yang terlihat seperti flag"
fi

# d) tidak boleh ada komentar sama sekali. Pemain membaca sumber ini, jadi
#    komentar apa pun terbaca sebagai petunjuk — termasuk yang tidak berniat
#    menjelaskan tekniknya.
#
#    Pola // dan /* di sini dijangkarkan ke awal baris. Tanpa jangkar itu,
#    "https://..." di package-lock.json akan tertangkap dan build gagal padahal
#    tidak ada yang salah.
if LC_ALL=C grep -rInE '/\*|\*/|^[[:space:]]*//|<!--|-->' "$DEST" 2>/dev/null; then
    catat "distribusi membawa komentar"
fi

# e) kunci vault yang asli tidak boleh ikut terbawa
KUNCI_ASLI="$(tr -d '\n' < rootfs/opt/tembok/key.txt)"
if [ -n "$KUNCI_ASLI" ] && LC_ALL=C grep -rIFq "$KUNCI_ASLI" "$DEST" 2>/dev/null; then
    catat "kunci vault yang asli ada di distribusi"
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
