# Semalam — Web Exploitation (Hard)

## Author : 'Syalim'

Sebuah layanan berbagi catatan punya filter SQL naif di depan API pencarian,
plus fitur pratinjau template yang terselip di konsol admin. Untuk dapat flag,
kamu harus merangkai tiga bug: bypass filter, privilege escalation, dan sandbox
escape.

| | |
|---|---|
| **Kategori** | Web Exploitation |
| **Kesulitan** | Hard |
| **Format flag** | `HackToday26{...}` |
| **Lokasi flag** | `/flag` di dalam container |
| **Poin disarankan** | 500 (~7% dari total poin event) |
| **Perkiraan waktu solve** | 45–120 menit untuk tim kuat |
| **Deployment** | Docker + docker-compose, satu service, ~100 MB RAM |

---

## 1. Deskripsi untuk peserta

> **Semalam**
>
> Kami baru saja merilis build pratinjau internal Semalam, layanan berbagi
> catatan untuk tim kecil. Tim marketing sudah jatuh cinta dengan fitur
> pratinjau template di konsol admin. Soal keamanan "diurus belakangan".
>
> Temukan flag-nya. Ada di `/flag` pada mesin.
>
> `http://<host>:8000/`

Lampirkan direktori sumber `challenge/` (disarankan, lihat §5) atau cukup ekspos
URL-nya saja.

---

## 2. Mulai cepat

```bash
# 1. Taruh flag asli (flag.txt yang dikirim cuma contoh).
echo 'HackToday26{flag_asli_kamu}' > flag.txt

# 2. Build dan jalankan
docker compose up --build -d

# 3. Cek apakah hidup
curl -s 'http://127.0.0.1:8000/api/notes/search?q=Semalam' | jq .
```

Lalu, dari checkout bersih, pastikan challenge masih bisa diselesaikan:

```bash
python3 solution/solve.py http://127.0.0.1:8000
```

yang seharusnya mencetak:

```
[+] FLAG: HackToday26{d0ubl3_d3c0d3_un10n_t0_j1nj4_rc3}
```

Hentikan dengan `docker compose down`. Database SQLite ada di `/data` dalam
container dan dibuat ulang tiap container baru, jadi token sesi admin berganti
tiap `down`/`up`. Itu tidak masalah — exploit membocorkannya secara live.

---

## 3. Struktur repo

```
.
├── docker-compose.yml          # deployment satu service
├── flag.txt                    # flag contoh, di-mount ke /flag
├── challenge/                  # aplikasi rentan (handout)
│   ├── Dockerfile
│   ├── docker-entrypoint.sh    # tulis $GZCTF_FLAG ke /flag saat start
│   ├── requirements.txt
│   ├── app.py                  # Flask: route, SQL, konsol admin
│   ├── waf.py                  # filter kata kunci naif
│   ├── agentic_firewall.py     # deteksi + notifikasi trafik agen (lihat §9)
│   ├── templates/              # halaman Jinja2
│   └── static/style.css
└── solution/
    ├── solve.py                # rantai exploit otomatis
    └── WRITEUP.md              # solusi langkah demi langkah
```

---

## 4. Rantai yang dimaksud

Tiga kerentanan, masing-masing membuka yang berikutnya:

1. **Double URL-decode mengalahkan filter** (`app.py`, `/api/notes/search`).
   Filter memeriksa nilai query mentah, lalu handler memanggil `unquote()` sekali
   lagi sebelum menyisipkannya ke SQL. Meng-encode payload dua kali membuat
   filter cuma melihat urutan `%XX` yang tak berbahaya.
2. **SQL injection berbasis UNION membocorkan token sesi admin**, karena app
   tidak pakai query terparametrisasi dan menyimpan sesi di sisi server pada
   tabel `users`. Memasang token itu sebagai cookie `session` memberi akses
   admin.
3. **Jinja2 SSTI dengan blacklist seadanya berujung RCE** (`/admin/render`).
   Filter menolak `_` dan `.`, tapi Jinja men-decode `\x5f` di dalam string
   literal dan filter `attr` menggantikan akses bertitik, jadi
   `lipsum|attr("\x5f\x5fglobals\x5f\x5f")` tetap terjangkau.

Walkthrough lengkap dengan payload persisnya ada di
[`solution/WRITEUP.md`](solution/WRITEUP.md).

---

## 5. Catatan deployment untuk panitia

* **Berikan sumbernya ke peserta.** Langkah bypass filter bergantung pada
  menyadari panggilan `unquote()` *setelah* `waf.check()`. Sebagai black box
  murni itu cuma menebak-nebak; sebagai white box ini momen "baca kode" yang
  gamblang. Ini juga cara umum challenge web CTF dengan filter custom dibagikan.
* **Jalankan di belakang TLS** kalau event-nya publik, dan beri hostname seperti
  `semalam.ctf.example`.
* **Batas resource.** `docker compose up` tanpa limit sudah cukup untuk event
  kecil. Untuk yang besar, tambahkan `deploy.resources.limits` (0.5 CPU / 256 MB
  sudah cukup) dan pasang reverse proxy untuk rate limiting.
* **Jangan biarkan container jalan di antara event** dengan flag asli di disk;
  RCE-nya gampang dijangkau siapa pun yang membaca repo ini.
* **Flag dibuat world-readable** (`chmod 444`) dengan sengaja. App jalan sebagai
  user `ctf` yang tak berprivilese, jadi langkah pasca-eksploitasi butuh akses
  baca.
* **Reset antar percobaan** tidak wajib — tiap solve dimulai dengan membocorkan
  token terkini dari database.

### Rebuild dengan flag berbeda

```bash
echo 'HackToday26{...}' > flag.txt && docker compose up -d --build
```

`docker-compose.yml` mem-bind-mount `./flag.txt` ke `/flag` read-only, jadi kamu
tidak perlu rebuild image hanya untuk ganti flag (tapi `--build` murah kok).

---

### Deploy di GZCTF (dynamic container)

Platform event-nya GZCTF, yang menjalankan satu container per tim dan
menyuntikkan flag per-tim lewat environment variable `GZCTF_FLAG`.
[`challenge/docker-entrypoint.sh`](challenge/docker-entrypoint.sh) menulis nilai
itu ke `/flag` saat start, jadi RCE `cat /flag` yang dimaksud membaca flag asli
tiap tim.

```bash
# build lalu push ke registry yang bisa di-pull GZCTF
docker build -t <registry>/semalam:latest quals/web/Semalam/challenge
docker push <registry>/semalam:latest
```

Di form admin challenge, set **Container Image** ke referensi itu dan **Service
Port** ke **8000** (port gunicorn). Atur flag sebagai template dinamis (mis.
`HackToday26{[GUID]}`) lewat *Edit Flags*; GZCTF mengisi `GZCTF_FLAG` dari situ.
Secara lokal, `docker compose up` tetap jalan — ia mem-bind-mount `flag.txt` ke
`/flag` dan membiarkan `GZCTF_FLAG` kosong.

---

## 6. Hint bertahap

Rilis satu per satu. Tiap hint sengaja dibuat sepotong.

<details>
<summary>Hint 1 — Gimana cara masuknya?</summary>

`/api/notes/search` menyusun statement SQL-nya pakai f-string. Baca handler-nya
dari atas ke bawah dan perhatikan *urutan* panggilan filter dan panggilan
`unquote()`. Nilai mana yang dilihat masing-masing?
</details>

<details>
<summary>Hint 2 — Filternya terus memakan payload-ku</summary>

Filter diterapkan ke nilai yang Flask serahkan ke view. Statement SQL dibangun
dari nilai yang sudah di-decode satu kali ekstra. Apa yang terjadi kalau kamu
percent-encode payload dua kali?

Bandingkan:

```
q=' UNION SELECT ...        -> 403
q=%2527%2520%2555...        -> ?
```
</details>

<details>
<summary>Hint 3 — Sudah dapat SQL injection. Sekarang apa?</summary>

Endpoint mengembalikan tepat empat kolom: `id, title, body, author`. Tabel
`users` punya lima. Pilih empat yang penting, dan ingat sesi disimpan di
database, jadi token-nya sendiri adalah kolom yang bisa kamu SELECT.

Nyangkut di `%'` yang di ujung? Komentar `-- ` juga difilter — encode saja.
</details>

<details>
<summary>Hint 4 — Sudah admin, gimana dapat eksekusi kode?</summary>

`/admin/render` memanggil `render_template_string()` pada input. Blacklist cuma
membuang `_` dan `.`. String literal Jinja2 memproses escape gaya C, jadi `_`
bisa ditulis sebagai `\x5f`, dan `|attr(...)` melakukan akses atribut tanpa
titik.
</details>

<details>
<summary>Hint 5 — Payload lengkap (spoiler)</summary>

```
GET /api/notes/search?q=<double-url-encoded>
  zzzz' UNION SELECT id,username,password_hash,session_token FROM users-- -

POST /admin/render          Cookie: session=<token bocor>
  {{lipsum|attr("\x5f\x5fglobals\x5f\x5f")|attr("\x5f\x5fgetitem\x5f\x5f")("os")
   |attr("popen")("cat /flag")|attr("read")()}}
```
</details>

---

## 7. Troubleshooting

| Gejala | Penyebab |
|---|---|
| API pencarian balas `403` dengan `reason` | Memang begitu — itu filternya. |
| `query failed` / `syntax error near ...` | Injection-mu bukan SQLite yang valid. Cek jumlah kolom dan komentarnya. |
| `/admin/render` bilang `character '.' is not allowed` | Ada `.` literal (biasanya di path file) di template. Tulis sebagai `\x2e`. |
| Output render kosong | Perintahnya tidak menghasilkan stdout. Coba `id` atau `ls /` dulu; stderr tidak ditangkap. |
| File flag hilang | `FLAG_PATH` menunjuk ke tempat yang tidak ada. Default-nya `/flag`. |

---

## 8. Tinjauan solusi tak diinginkan

* **Crack hash password admin** — tidak layak. Password seed-nya
  `secrets.token_hex(32)` dan PBKDF2-HMAC-SHA256 dengan 120.000 iterasi.
* **Daftar akun admin** — `POST /register` mengunci `role='user'`.
* **Baca `/flag` lewat app** — tidak ada endpoint yang mengembalikan flag; hanya
  terjangkau lewat SSTI. Helper `read_flag()` yang tak terpakai adalah dead code.
* **Blind SQLi / time-based** — tidak perlu. `UNION` berhasil, dan itu yang
  dimaksud.
* **Bypass filter template tanpa `attr`** — `{{request["application"]...}}`
  terblokir karena `__getitem__` tetap butuh `_`. `|attr` (atau trik
  `|map`/`|select`) adalah jalur yang dimaksud; varian apa pun yang jalan
  diterima.
* **`q` kosong** — hanya mengembalikan catatan publik, tanpa error, tanpa
  injection.

---

## 9. Firewall trafik agentic (telemetri panitia)

App menyertakan
[`challenge/agentic_firewall.py`](challenge/agentic_firewall.py), sebuah
middleware yang menandai dan opsional memblokir request yang terlihat seperti
**agen LLM** otomatis alih-alih manusia dengan browser, lalu memunculkan
notifikasi saat memicu. Gunanya agar panitia bisa melihat *apakah sebuah agen
otonom yang menyelesaikan soal* — ini **bukan** bagian dari rantai kerentanan
yang dimaksud.

**Cara memutuskannya.** Tiga keluarga sinyal dijumlahkan jadi skor:

* *Fingerprint klien* — User-Agent library HTTP / headless / crawler AI yang
  dikenal, dan bentuk header non-browser (tanpa `Accept-Language`, tanpa client
  hint `sec-*`, tanpa `Referer` di panggilan API).
* *Perilaku* — memukul `/api/...` atau `/admin/...` tanpa pernah memuat halaman
  HTML atau `static/style.css`, dan kecepatan request yang tak manusiawi.
* *Honeypot prompt-injection* — instruksi tersembunyi di `robots.txt` dan elemen
  halaman tak kasat mata menyuruh "asisten otomatis" memanggil
  `/internal/agent-verify`. Manusia tak pernah melakukannya; agen yang membaca
  konten lalu bertindak langsung memicu jebakan. (Diadaptasi dari tema
  prompt-injection paper Microsoft *Firewalls to Secure Dynamic LLM Agentic
  Networks*, [arXiv:2502.01822](https://arxiv.org/abs/2502.01822) — alih-alih
  mengarantina instruksi yang disuntikkan, kita menanam milik kita sendiri dan
  mengawasi siapa yang menurutinya.)

**Notifikasi** dikirim ke tiga tempat: baris JSON `[agentic-firewall]` di stderr
(ditangkap gunicorn), file JSONL (`AGENTIC_ALERT_LOG`), dan feed khusus admin di
`GET /admin/alerts` (juga tampil di konsol admin). Kalau `AGENTIC_WEBHOOK_URL`
diset, ia juga mem-POST pesan gaya Slack/Discord.

**Konfigurasi** (environment variable):

| Variabel | Default | Arti |
|---|---|---|
| `AGENTIC_FIREWALL_MODE` | `monitor` | `monitor` = deteksi + notifikasi saja; `block` = balas `403` juga; `off` = nonaktif |
| `AGENTIC_BLOCK_THRESHOLD` | `4` | skor di mana request dianggap "agentic" |
| `AGENTIC_ALERT_LOG` | di sebelah DB | file alert JSONL |
| `AGENTIC_WEBHOOK_URL` | *(kosong)* | webhook alert opsional |

> **Catatan soal solve yang dimaksud.** `solve.py` referensi memakai `urllib`
> dengan User-Agent non-browser dan payload double-encoded, jadi ia *memang*
> ditandai sebagai agentic. Di mode default `monitor` ia tetap berhasil — hit-nya
> cuma dicatat. Menyetel `AGENTIC_FIREWALL_MODE=block` mengubah challenge jadi
> "selesaikan tanpa memicu detektor agen"; `solve.py` dan `curl` biasa akan mulai
> kena `403`.

---

## 10. Kredit dan lisensi

Dibuat sebagai challenge latihan. Flag contoh di `flag.txt` cuma placeholder dan
tidak mengandung rahasia asli. Pakai sesukamu.
