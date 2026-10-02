# Solution — Minefields

---

## Overview

```
hint.png  →  LSB Extract  →  Seed  →  Main Game →  Console JS  →  Flag
```

---

## Step 1: Extract Seed dari `hint.png`

File `hint.png` adalah gambar biasa yang di dalamnya tersimpan seed game melalui teknik **LSB Steganography** — bit paling rendah dari channel R, G, B setiap piksel membentuk karakter seed yang diakhiri byte `0x00`.

Simpan script berikut sebagai `extract.py` di folder yang sama dengan `hint.png`, lalu jalankan:

```python
from PIL import Image

img = Image.open("hint.png").convert("RGB")

bits = []
for r, g, b in img.getdata():
    bits.append(r & 1)
    bits.append(g & 1)
    bits.append(b & 1)

data = bytearray()
for i in range(0, len(bits) - 7, 8):
    byte = 0
    for j in range(8):
        byte = (byte << 1) | bits[i + j]
    if byte == 0:
        break
    data.append(byte)

seed = data.decode("utf-8")
print(f"[+] Seed berhasil ditemukan: {seed}")
```

```
pip install pillow
python extract.py
```

Output:

```
[+] Seed berhasil ditemukan: 375386
```

---

## Step 2: Masukkan Seed ke Web

1. Buka browser, akses `http://103.160.213.168:5000/`
2. Masukkan seed **`375386`** pada kolom input
3. Klik **▶ START**

Board Minesweeper 16×16 dengan 38 ranjau akan muncul.

> **Catatan:** Gambar `hint.png` bukan peta ranjau yang sebenarnya — posisi ranjau di gambar berbeda dengan board game. Peserta harus main Minesweeper secara normal.

---

## Step 3: Selesaikan Board

Main Minesweeper sampai semua kotak aman terbuka (218 kotak):

- **Klik kiri** → buka kotak
- **Klik kanan** → pasang/cabut flag 🚩
- Kotak **0** akan membuka area sekitarnya secara otomatis (flood fill)
- Kena ranjau → klik **↻ RETRY** (board tetap sama)

Kalau berhasil, layar menampilkan:

```
✨ Board Cleared ✨
Minefields remember when you found the mines.
GET /api/log  ·  GET /api/extract
```

---

## Step 4: Ambil Flag via Browser Console

Saat board cleared, server membuka dua endpoint baru yang hanya bisa diakses dari session yang sudah menang. Tetap di tab browser yang sama (jangan refresh!), tekan **F12** → tab **Console**.

### `/api/log`

`/api/log` mengembalikan **daftar move** yang tercatat selama game berlangsung. Setiap move menyimpan koordinat kotak yang diklik dan **value** — yaitu angka yang tertera di kotak tersebut (berapa banyak ranjau di sekitarnya, 0–8):

```json
{
  "moves": [
    {"r": 0, "c": 0, "t": 1000, "value": 0},
    {"r": 0, "c": 1, "t": 1137, "value": 0},
    {"r": 0, "c": 3, "t": 1274, "value": 1},
    {"r": 1, "c": 4, "t": 1411, "value": 2},
    ...
  ]
}
```

Yang penting di sini bukan koordinatnya, tapi field **`value`** di setiap move.

### `/api/extract`

`/api/extract` memberikan **petunjuk decoding** dan sebuah **charset** — string berisi 81 karakter yang berfungsi sebagai tabel substitusi:

```json
{
  "hint": "Minefields remember your last moves. Pair the values: index = v1 * 9 + v2",
  "charset": "1_l0vfghi3mnswopqrEepr<xyz...",
  "example": "v1=1, v2=2 -> index=11 -> charset[11]"
}
```

Hint-nya sudah sangat jelas: **pasangkan dua value berurutan, hitung indeks dengan rumus `v1 * 9 + v2`, lalu petakan ke karakter di `charset`**.

Angka pada kotak Minesweeper hanya ada di rentang **0 sampai 8** (paling banyak 8 ranjau mengitari satu kotak). Artinya setiap pasangan `(v1, v2)` adalah **bilangan basis-9 dua digit**:

```
(v1, v2)  →  v1 * 9 + v2  →  indeks
 (0, 0)   →  0 * 9 + 0   =   0
 (0, 1)   →  0 * 9 + 1   =   1
 (1, 2)   →  1 * 9 + 2   =   11
 (3, 4)   →  3 * 9 + 4   =   31
 (8, 8)   →  8 * 9 + 8   =   80   ← maksimum
```

Total kombinasi yang mungkin: 9 × 9 = **81 indeks unik** (0–80), sehingga charset juga punya tepat 81 karakter.

Contoh dari 4 move pertama `[0, 0, 1, 2, ...]`:
```
Move 0: value = 0  ┐
Move 1: value = 0  ┘ → 0*9 + 0 = 0  → charset[0]  = '1'

Move 2: value = 0  ┐
Move 3: value = 1  ┘ → 0*9 + 1 = 1  → charset[1]  = '_'

Move 4: value = 1  ┐
Move 5: value = 2  ┘ → 1*9 + 2 = 11 → charset[11] = 'l'
...
```

Dari 40 move → 20 pasang → 20 karakter → flag.

### Kode lengkap

Paste di Console F12 lalu tekan Enter:

```javascript
(async () => {
    const log = (await (await fetch("/api/log")).json()).moves;
    const ex = await (await fetch("/api/extract")).json();
    let flag = "";
    for (let i = 0; i < log.length - 1; i += 2) {
        flag += ex.charset[log[i].value * 9 + log[i+1].value];
    }
    console.log(flag);
})();
```

Output di Console:

```
1_l0v3_m1n3swEeper<3
```

---

## Flag

```
1_l0v3_m1n3swEeper<3
```
