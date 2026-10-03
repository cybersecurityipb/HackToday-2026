# astaga berKIDding — hint

Empat hint untuk daftar hint di platform, urut dari yang paling ringan. Bisa
ditemukan pemain dari instance yang jalan saja, tanpa source. README sengaja
tanpa section Hints; file ini teksnya untuk ditempel.

1. Pass pembaca yang kamu dapat punya header `kid`. Buka Editor's Desk pakai
   pass itu — panel debug di bawah pesan errornya menyebut `kid`-nya.

2. `kid` dipakai server sebagai path ke berkas kunci, dan `..` tidak disaring.
   Isi dengan traversal, panelnya bakal menunjukkan path yang dicarinya.

3. Kamu tidak perlu membaca isi berkas kuncinya: server menandatangani pass
   memakai **isi** berkas yang kamu tunjuk. Jadi yang kamu cari adalah berkas
   yang isinya tetap dan bisa kamu tebak.

4. Arahkan `kid` ke berkas yang isinya cuma `Linux` — plus newline-nya. Isi
   berkas itu dipakai apa adanya sebagai kunci, pakai untuk menandatangani pass
   `role: editor`.
