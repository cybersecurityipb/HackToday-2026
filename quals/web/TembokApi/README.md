# Tembok Api

**Author:** <isi nama di sini>

## Deskripsi

Jaringan internal Oscorp duduk di belakang pengendali perimeter bernama
**Tembok Api**. Panelnya memberi operator cara menarik berkas konfigurasi dari
penyimpanan internal, supaya sebuah deployment bisa diperiksa tanpa perlu shell
ke host-nya.

Manajemen meminta perimeter itu setelah audit terakhir. Apa yang bisa salah.

Flag diterbitkan oleh endpoint vault. Kamu tidak punya kunci operator.

Soal ini **whitebox** — sumber aplikasinya ikut dibagikan.

## Hints

1. `fs.readFileSync` menerima lebih dari sekadar string. Lihat daftar tipe yang
   didukungnya di dokumentasi Node.
2. Query parser `extended` mengubah `?nama[x]=1` menjadi objek, dan perimeter
   memeriksa objek itu sebagai teks biasa.
3. Hitung berapa kali nilai di-decode sebelum mencapai `fs`. Parser Express dan
   Node tidak sama jumlahnya.
4. Yang kamu dapat dari berkas vault bukan flag, melainkan kunci untuk endpoint
   lain.

Catatan deployment untuk penyelenggara ada di `docs/DEPLOY.md`, walkthrough
lengkapnya di `docs/SOLVE.md`.
