'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const path = require('path');
const config = require('./config');
const { db } = require('./db');
const { seed } = require('./seed');
const { issueSession, verifySession, parseCookies } = require('./helpers');

seed();

const app = express();
app.disable('x-powered-by');
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: false, limit: '64kb' }));
app.use('/api/submissions', express.text({ type: '*/*', limit: '8kb' }));
app.use(express.json({ limit: '32kb' }));

app.use((req, res, next) => {
  res.set('X-Resource-Path', req.path);
  res.set('X-Backend', 'tugaskita-backend/1.0');
  next();
});

app.use((req, res, next) => {
  const cookies = parseCookies(req.headers.cookie);
  req.session = cookies.session ? verifySession(cookies.session) : null;
  next();
});

function requireAuth(role) {
  return (req, res, next) => {
    if (!req.session) return res.status(401).json({ error: 'unauthorized' });
    if (role && req.session.role !== role) return res.status(403).json({ error: 'forbidden' });
    next();
  };
}

app.get('/login', (req, res) => {
  res.render('login', { error: null });
});

app.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username || '');
  if (!user || !bcrypt.compareSync(password || '', user.password_hash)) {
    return res.status(401).render('login', { error: 'Username atau password salah.' });
  }
  const token = issueSession({ sub: user.username, role: user.role, name: user.display_name });
  res.cookie('session', token, { httpOnly: true, sameSite: 'lax', path: '/' });
  res.redirect(user.role === 'reviewer' ? '/reviewer/queue' : '/assignments');
});

app.post('/logout', (req, res) => {
  res.clearCookie('session', { path: '/' });
  res.redirect('/login');
});

app.get('/', (req, res) => {
  res.render('home', { session: req.session });
});

app.get('/assignments', requireAuth(), (req, res) => {
  const assignments = db
    .prepare(
      `SELECT a.*, c.code AS course_code, c.name AS course_name
       FROM assignments a JOIN courses c ON c.id = a.course_id
       ORDER BY a.deadline ASC`
    )
    .all();
  res.render('assignments', { session: req.session, assignments });
});

app.get('/submissions', requireAuth(), (req, res) => {
  const submissions = db
    .prepare(
      `SELECT s.id, s.content, s.submitted_at, a.title AS assignment_title
       FROM submissions s JOIN assignments a ON a.id = s.assignment_id
       WHERE s.student_username = ?
       ORDER BY s.submitted_at DESC`
    )
    .all(req.session.sub);
  res.render('submissions', { session: req.session, submissions });
});

app.post('/api/submissions', requireAuth(), (req, res) => {
  const content = typeof req.body === 'string' ? req.body : '';
  const trimmed = content.slice(0, 2000).trim();
  if (!trimmed) return res.status(400).json({ error: 'isi tugas kosong' });

  const assignment = db.prepare('SELECT id FROM assignments ORDER BY id ASC LIMIT 1').get();
  const info = db
    .prepare(
      `INSERT INTO submissions (assignment_id, student_username, content, submitted_at)
       VALUES (?, ?, ?, ?)`
    )
    .run(assignment.id, req.session.sub, trimmed, new Date().toISOString());

  res.status(201).json({ status: 'submitted', submission_id: info.lastInsertRowid });
});

app.get('/profile', requireAuth(), (req, res) => {
  const user = db.prepare('SELECT username, display_name, nim, role FROM users WHERE username = ?').get(req.session.sub);
  res.render('profile', { session: req.session, user });
});

app.get('/reviewer/queue', requireAuth('reviewer'), (req, res) => {
  const items = db
    .prepare(
      `SELECT s.id, s.student_username, s.submitted_at, a.title AS assignment_title
       FROM submissions s JOIN assignments a ON a.id = s.assignment_id
       ORDER BY s.id DESC LIMIT 25`
    )
    .all();
  res.render('reviewer_queue', { session: req.session, items });
});

app.get('/reviewer/submission/:id', requireAuth('reviewer'), (req, res) => {
  const sub = db
    .prepare(
      `SELECT s.*, a.title AS assignment_title
       FROM submissions s JOIN assignments a ON a.id = s.assignment_id
       WHERE s.id = ?`
    )
    .get(req.params.id);
  if (!sub) return res.status(404).json({ error: 'not found' });
  res.json({
    submission_id: sub.id,
    student: sub.student_username,
    assignment: sub.assignment_title,
    content: sub.content,
    submitted_at: sub.submitted_at,
    internal_score: sub.internal_score,
    review_notes: sub.review_notes,
  });
});

app.get('/svc/reviews/:id', requireAuth('reviewer'), (req, res) => {
  const sub = db
    .prepare(
      `SELECT s.*, a.title AS assignment_title
       FROM submissions s JOIN assignments a ON a.id = s.assignment_id
       WHERE s.id = ?`
    )
    .get(req.params.id);
  if (!sub) return res.status(404).json({ error: 'not found' });
  res.set('X-Resource-Path', `/reviewer/submission/${req.params.id}`);
  res.json({
    submission_id: sub.id,
    student: sub.student_username,
    assignment: sub.assignment_title,
    content: sub.content,
    submitted_at: sub.submitted_at,
    internal_score: sub.internal_score,
    review_notes: sub.review_notes,
  });
});

app.use((req, res) => {
  res.status(404).json({ error: 'not found' });
});

const server = app.listen(config.BACKEND_PORT, config.BACKEND_HOST, () => {
  console.log(`[backend] listening on http://${config.BACKEND_HOST}:${config.BACKEND_PORT}`);
});

server.keepAliveTimeout = 300000;
server.headersTimeout = 305000;
