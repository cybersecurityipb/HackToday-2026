'use strict';

const bcrypt = require('bcryptjs');
const { db, isFreshDb } = require('./db');

function seed() {
  if (!isFreshDb) return;

  const insertUser = db.prepare(
    `INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)`
  );
  insertUser.run('editor', bcrypt.hashSync('presskit123', 10), 'Rangga Wibisono');

  const insertArticle = db.prepare(
    `INSERT INTO articles (title, author, template, cover_image_url, options_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const now = new Date().toISOString();

  insertArticle.run(
    'Peluncuran Fitur Baru di Aplikasi Transportasi Lokal',
    'Rangga Wibisono',
    'standard',
    'https://cdn.presskit.local/images/transport-app.jpg',
    JSON.stringify({ theme: 'default', layout: { header: true, footer: true } }),
    now
  );
  insertArticle.run(
    'Edisi Khusus: Tren Ekonomi Kreatif 2026',
    'Sari Handayani',
    'magazine',
    'https://cdn.presskit.local/images/creative-economy.jpg',
    JSON.stringify({ theme: 'warm', layout: { header: true, footer: false } }),
    now
  );
  insertArticle.run(
    'BREAKING: Kebijakan Baru Diumumkan Pemerintah Kota',
    'Dimas Prakoso',
    'breaking-news',
    'https://cdn.presskit.local/images/policy-update.jpg',
    JSON.stringify({ theme: 'alert', layout: { header: true, footer: true } }),
    now
  );
  insertArticle.run(
    'Catatan Redaksi: Panduan Menulis Headline yang Efektif',
    'Rangga Wibisono',
    'minimal',
    null,
    JSON.stringify({ theme: 'default', layout: { header: false, footer: false } }),
    now
  );

  console.log('[seed] database seeded');
}

module.exports = { seed };
