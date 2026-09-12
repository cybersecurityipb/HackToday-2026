# Konekin dong lek

**Author:** Karyzrus

## Deskripsi

TugasKita adalah portal pengumpulan tugas mahasiswa. Tim developer bilang
request dari mahasiswa dan reviewer diproses melalui jalur yang sama dan
semuanya sudah aman. Kamu cuma perlu membuktikan bahwa mereka benar.


## Credentials

```
username: mahasiswa01
password: tugaskita123
```

## Flag

```
HackToday26{One_shot_aja_soal_ez_ginian_doang_mah_codex_juga_tembus}
```

## Hints

1. Cek protokol koneksinya lewat ALPN/TLS, bukan asumsi HTTP/1.1.
2. Pecah body request jadi lebih dari satu HTTP/2 DATA frame.
3. Bandingkan `/reviewer/*` dengan endpoint lain yang punya fungsi serupa.
4. Cek header `x-cache` dan urutan cache-check vs access-control.
