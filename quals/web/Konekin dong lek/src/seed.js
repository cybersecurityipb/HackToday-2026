'use strict';

const bcrypt = require('bcryptjs');
const { db, isFreshDb } = require('./db');
const config = require('./config');

function seed() {
  if (!isFreshDb) return;

  const insertUser = db.prepare(
    `INSERT INTO users (username, password_hash, role, display_name, nim) VALUES (?, ?, ?, ?, ?)`
  );
  insertUser.run('mahasiswa01', bcrypt.hashSync('tugaskita123', 10), 'student', 'Dwi Anggara', '23091001');
  insertUser.run(
    'reviewer-bot',
    bcrypt.hashSync(config.REVIEWER_BOT_PASSWORD, 10),
    'reviewer',
    'Academic Reviewer',
    null
  );

  const insertCourse = db.prepare(
    `INSERT INTO courses (code, name, lecturer) VALUES (?, ?, ?)`
  );
  insertCourse.run('WEB301', 'Rekayasa Aplikasi Web', 'Dr. Sinta Prawira, M.Kom.');
  insertCourse.run('JAR302', 'Jaringan Komputer Lanjut', 'Ir. Bagas Wirawan, M.T.');
  insertCourse.run('KEA210', 'Keamanan Informasi', 'Dr. Farah Oktaviani, M.Sc.');

  const insertAssignment = db.prepare(
    `INSERT INTO assignments (course_id, title, deadline, description) VALUES (?, ?, ?, ?)`
  );
  insertAssignment.run(
    1,
    'Tugas Akhir Modul: Arsitektur Reverse Proxy',
    '2026-09-14',
    'Rancang arsitektur reverse proxy sederhana beserta analisis potensi kerentanannya. Kumpulkan dalam bentuk narasi teknis.'
  );
  insertAssignment.run(
    2,
    'Laporan Praktikum: Analisis Framing Protokol',
    '2026-09-20',
    'Jelaskan perbedaan mekanisme framing pada dua versi protokol HTTP yang berbeda dan dampaknya terhadap perangkat perantara.'
  );
  insertAssignment.run(
    3,
    'Studi Kasus: Kontrol Akses Bertingkat',
    '2026-09-28',
    'Analisis studi kasus sistem dengan lapisan kontrol akses lebih dari satu dan potensi inkonsistensi antar lapisan.'
  );

  const insertSubmission = db.prepare(
    `INSERT INTO submissions (id, assignment_id, student_username, content, submitted_at, internal_score, review_notes) VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  insertSubmission.run(
    config.TARGET_SUBMISSION_ID,
    1,
    'mahasiswa01',
    'Draf awal analisis arsitektur reverse proxy (revisi menunggu catatan reviewer).',
    new Date().toISOString(),
    100,
    `Catatan internal reviewer - JANGAN dibagikan ke mahasiswa. Nilai akhir dikunci. Kode verifikasi tinjauan: ${config.getFlag()}`
  );

  console.log('[seed] database seeded');
}

module.exports = { seed };
