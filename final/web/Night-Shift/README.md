# Nama Soal

NIGHT SHIFT — Building Operations System

## Deskripsi Soal

Kamu lagi jaga malam di ruang kontrol sebuah fasilitas keamanan tinggi.
Semua kelihatan normal — kamera nyala, pintu terkunci, sistem stabil.
Tapi kalau kamu jeli meriksa gimana sistem ini ngobrol sama server-nya,
bakal ketemu sesuatu yang harusnya gak ada di sana.

Cari flag-nya.

Akses:

```
http://localhost:8080
Operator ID:  operator
Access Code:  N1ghtShift#2026
```

## Author

Afarik

## Flag

```
HackToday26{n1ght_sh1ft_unauth0riz3d_m41nt3n4nce_ch4nn3l}
```

## Hint

1. Cek tab Network pas buka halaman Cameras — ada koneksi WebSocket, liat format pesan JSON-nya.
2. `/api/cameras` cuma nampilin id 1-6. Coba kirim id lain lewat WebSocket, gak cuma dari yang ada di UI.
3. Command di maintenance console dieksekusi lewat shell tanpa filter — coba selipin `;` atau `&&`.
4. Cari file yang permission-nya ketat, terus cari binary yang punya SUID bit buat baca file itu.

---

*Solver otomatis: `solver/solve.py`. Alur exploit lengkap: `WRITEUP.md`.
Setup & arsitektur buat run challenge-nya: lihat komentar di
`docker-compose.yml` dan `app/Dockerfile`, atau langsung `docker compose up --build`.*
