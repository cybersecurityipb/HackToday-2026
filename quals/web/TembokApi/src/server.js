"use strict";

/*
 * OSCORP — Tembok Api
 * Perimeter control for the Oscorp internal network.
 *
 * Reads operator configuration off the internal store, screens every request
 * against the perimeter rules, and serves the control panel.
 */

const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

const BERKAS_INTERNAL = "/srv/tembok";
const CATATAN_OPERATOR = path.join(BERKAS_INTERNAL, "catatan.conf");
const KONFIG_VAULT = path.join(BERKAS_INTERNAL, "symbiote.conf");

// Batas ukuran satu berkas yang boleh ditampilkan panel.
const BATAS_BACA = 1024 * 1024;

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

// Tampilkan nilai apa pun secara aman untuk pesan galat.
function jelaskan(nilai) {
  try {
    return JSON.stringify(nilai);
  } catch (err) {
    return String(nilai);
  }
}

// Pembaca konfigurasi gaya ini: "kunci = nilai", abaikan komentar.
function bacaKonfigurasi(teks) {
  const hasil = {};
  for (const baris of teks.split("\n")) {
    const t = baris.trim();
    if (!t || t.startsWith("#") || t.startsWith(";")) continue;
    const i = t.indexOf("=");
    if (i === -1) continue;
    hasil[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }
  return hasil;
}

// ---------------------------------------------------------------------------
// Kunci vault dan flag
// ---------------------------------------------------------------------------

let FLAG = "";
try {
  FLAG = fs.readFileSync("/run/tembok/flag", "utf8").trim();
  fs.unlinkSync("/run/tembok/flag");
} catch (err) {
  console.error("[tembok-api] flag tidak tersedia:", err.code || err.message);
}

let KUNCI_VAULT = "";
try {
  KUNCI_VAULT = bacaKonfigurasi(fs.readFileSync(KONFIG_VAULT, "utf8")).kunci_operator || "";
} catch (err) {
  console.error("[tembok-api] konfigurasi vault tidak terbaca:", err.code || err.message);
}

// ---------------------------------------------------------------------------
// Data panel
// ---------------------------------------------------------------------------

const ATURAN = [
  { nama: "tolak-ssh-luar", sumber: "*:22", aksi: "DENY" },
  { nama: "izinkan-intranet", sumber: "10.0.0.0/8", aksi: "ALLOW" },
  { nama: "tolak-panel-operator", sumber: "*", aksi: "DENY" },
  { nama: "batas-laju-konfig", sumber: "10.20.0.0/16", aksi: "LIMIT" },
  { nama: "izinkan-pemantauan", sumber: "10.30.4.0/24", aksi: "ALLOW" },
  { nama: "tolak-berkas-terbatas", sumber: "*", aksi: "DENY" },
];

// ---------------------------------------------------------------------------
// Tembok Api — penyaringan permintaan
//
// Middleware ini berjalan sebelum handler mana pun.
// ---------------------------------------------------------------------------

const KATA_TERLARANG = ["symbiote", "confidential", "internal-only"];

function kataTerlarang(permintaan) {
  const bagian = [permintaan.query, permintaan.body, permintaan.headers];
  for (const b of bagian) {
    if (!b) continue;
    let datar;
    try {
      datar = JSON.stringify(b);
    } catch (err) {
      continue;
    }
    if (typeof datar !== "string") continue;
    for (const kata of KATA_TERLARANG) {
      if (datar.includes(kata)) return kata;
    }
  }
  return null;
}

app.set("query parser", "extended");

app.use(express.urlencoded({ extended: true }));
app.use(express.json({ limit: "32kb" }));

app.use((req, res, next) => {
  const kena = kataTerlarang(req);
  if (kena) {
    res.status(403).type("text/plain");
    return res.send("Permintaan ditolak oleh Tembok Api.\nKata terlarang: " + kena + "\n");
  }
  next();
});

app.use(express.static(path.join(__dirname, "public")));

// ---------------------------------------------------------------------------
// Panel berkas
// ---------------------------------------------------------------------------

app.get("/berkas", (req, res) => {
  // Tanpa nama berkas, panel menampilkan catatan operator bawaan.
  const berkas = req.query.nama || CATATAN_OPERATOR;

  let isi;
  try {
    // Hanya berkas biasa yang boleh dibaca. Pipe, socket, dan device bisa
    // membuat readFileSync memblokir proses ini selamanya, dan karena panel
    // berjalan di satu proses, seluruh instance ikut mati tanpa pesan galat.
    const info = fs.statSync(berkas);
    if (!info.isFile()) {
      const galat = new Error("bukan berkas biasa");
      galat.code = "EINVAL";
      throw galat;
    }
    if (info.size > BATAS_BACA) {
      const galat = new Error("berkas melebihi batas baca");
      galat.code = "EFBIG";
      throw galat;
    }
    isi = fs.readFileSync(berkas).toString();
  } catch (err) {
    res.status(404).type("text/plain");
    return res.send(
      "Berkas tidak dapat dibaca.\n" +
      "  diminta : " + jelaskan(berkas) + "\n" +
      "  galat   : " + (err.code || err.name || "ERROR") + "\n"
    );
  }

  res.type("text/plain").send(isi);
});

/*
 * Versi 1.2 memakai bentuk ini:
 *
 *   const berkas = path.join(BERKAS_INTERNAL, req.query.nama);
 *   res.send(fs.readFileSync(berkas).toString());
 *
 * Diganti di 1.3.
 */

// Dinonaktifkan sejak 1.4. Disisakan supaya dasbor pemantauan lama tidak error.
app.get("/berkas/:nama", (req, res) => {
  res.status(410).type("text/plain").send("Jalur lama dinonaktifkan.\n");
});

// Tidak dipanggil sejak 1.3.
function periksaBerkasInternal(nama) {
  if (typeof nama !== "string") return false;
  return /^\/srv\/tembok\/[a-z0-9._-]+\.conf$/.test(nama);
}

// ---------------------------------------------------------------------------
// Vault operator
// ---------------------------------------------------------------------------

app.post("/vault", (req, res) => {
  const dikirim = typeof req.body.kunci === "string" ? req.body.kunci.trim() : "";

  if (!KUNCI_VAULT || dikirim !== KUNCI_VAULT) {
    res.status(401).type("text/plain");
    return res.send("Kunci operator tidak sah.\n");
  }

  res.type("text/plain").send(FLAG + "\n");
});

// ---------------------------------------------------------------------------
// Endpoint pendukung panel
// ---------------------------------------------------------------------------

// Dipakai panel versi lama sebelum penyimpanan terpusat. Panel sekarang
// memakai /berkas langsung, jadi ini tinggal arsip.
function bersihkanNamaBerkas(nama) {
  if (typeof nama !== "string") return "";
  return nama.replace(/\.\./g, "").replace(/^\/+/, "");
}

app.get("/api/status", (req, res) => {
  res.json({
    tembok: "aktif",
    mode: "ketat",
    aturan: ATURAN.length,
    diblokir_hari_ini: 1284,
    uptime_detik: Math.floor(process.uptime()),
  });
});

app.get("/api/aturan", (req, res) => {
  res.json(ATURAN);
});

// Panel operator memakai token yang diterbitkan di luar jalur HTTP.
app.get("/api/operator", (req, res) => {
  if (!req.headers["x-operator-token"]) {
    return res.status(401).json({ galat: "token operator diperlukan" });
  }
  res.status(403).json({ galat: "token tidak dikenali" });
});

app.listen(PORT, () => {
  console.log("[tembok-api] mendengarkan pada " + PORT);
});
