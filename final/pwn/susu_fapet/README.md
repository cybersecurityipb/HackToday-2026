# Susu Fapet

## Author

maccalen

## Categories

Binary Exploitation

## Description

sumideng selalu kehabisan ketika berebut susu fapet, jadi sumideng bangun jam 3 pagi dan...

## Hint

- nitip pesan, tapi bocor
- coba ngintip dulu
- persen n

## Flag

```HackToday26{aku mau mandi susu fapet hiyaaa[TEAM_HASH]}```

## Solution

Challenge ini punya format string vulnerability (CWE-134) di menu 2 ("Titip pesan buat penjual"), di mana input user langsung dilempar ke `printf(buf)` tanpa format specifier. Flag cuma bisa diambil kalau sebuah gate variable (`punya_kunci`, di-`mmap` dengan `MAP_SHARED`) bernilai non-zero - dan karena variabel ini ada di stack frame yang sama dengan titik vulnerable-nya, dia bisa dibaca dan ditulis lewat format specifier seperti `%p`, `%s`, dan `%n`.

Posisi `punya_kunci` di stack itu random tiap koneksi baru (ada padding acak di awal fungsi menu), jadi harus di-probe ulang tiap sesi: kirim banyak `%N$p` buat nge-leak isi stack, cari kandidat alamat yang page-aligned (berakhiran `000`, ciri khas hasil `mmap`), lalu validasi pakai `%N$s` - kalau hasilnya string kosong, itu kemungkinan `punya_kunci`.

Begitu kandidat ketemu, tulis ke alamat itu pakai `%N$n` (misal `AAAA%20$n`), lalu verifikasi lewat menu "Cek status kulkas". Kalau statusnya berubah jadi terbuka, ambil flag lewat menu "Ambil susu".

## Deployment

Distribute to players:

- `chall`

Keep private:

- Everything else