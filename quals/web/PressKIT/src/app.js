'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const path = require('path');
const http = require('http');
const config = require('./config');
const { db } = require('./db');
const { seed } = require('./seed');
const { issueSession, verifySession, parseCookies, deepMerge } = require('./helpers');

seed();

const app = express();
app.disable('x-powered-by');
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.json({ limit: '64kb' }));
app.use(express.urlencoded({ extended: false, limit: '16kb' }));
app.use('/static', express.static(path.join(__dirname, '..', 'public')));

app.use((req, res, next) => {
  const cookies = parseCookies(req.headers.cookie);
  req.session = cookies.session ? verifySession(cookies.session) : null;
  next();
});

function requireAuth(req, res, next) {
  if (!req.session) {
    if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'unauthorized' });
    return res.redirect('/login');
  }
  next();
}
function callRenderer(job) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(job);
    const req = http.request(
      {
        hostname: config.RENDERER_HOST,
        port: config.RENDERER_PORT,
        path: '/internal/preview',
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'content-length': Buffer.byteLength(body),
          'x-internal-token': config.INTERNAL_TOKEN,
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => resolve({ status: res.statusCode, body: data }));
      }
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function buildRenderJob(article) {
  const options = JSON.parse(article.options_json || '{}');
  const job = {};
  deepMerge(job, options);
  return {
    template: typeof job.template === 'string' ? job.template : article.template,
    raw: typeof job.raw === 'string' ? job.raw : undefined,
    context: {
      title: article.title,
      author: article.author,
      layout: job.layout && typeof job.layout === 'object' ? job.layout : { header: true, footer: true },
      theme: typeof job.theme === 'string' ? job.theme : 'default',
    },
  };
}

function getArticle(id) {
  return db.prepare('SELECT * FROM articles WHERE id = ?').get(id);
}

app.get('/healthz', (req, res) => res.status(200).send('ok'));

app.get('/login', (req, res) => res.render('login', { error: null }));

app.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username || '');
  if (!user || !bcrypt.compareSync(password || '', user.password_hash)) {
    return res.status(401).render('login', { error: 'Username atau password salah.' });
  }
  const token = issueSession({ sub: user.username, name: user.display_name });
  res.cookie('session', token, { httpOnly: true, sameSite: 'lax', path: '/' });
  res.redirect('/dashboard');
});

app.post('/logout', (req, res) => {
  res.clearCookie('session', { path: '/' });
  res.redirect('/login');
});

app.get('/', (req, res) => res.redirect(req.session ? '/dashboard' : '/login'));

app.get('/dashboard', requireAuth, (req, res) => {
  const articles = db.prepare('SELECT * FROM articles ORDER BY id DESC').all();
  res.render('dashboard', { session: req.session, active: 'dashboard', articles });
});

app.get('/articles/:id', requireAuth, (req, res) => {
  const article = getArticle(req.params.id);
  if (!article) return res.status(404).send('Article not found');
  res.render('article_edit', {
    session: req.session,
    active: 'articles',
    article,
    options: JSON.parse(article.options_json || '{}'),
  });
});

app.get('/templates', requireAuth, (req, res) => {
  res.render('templates_gallery', { session: req.session, active: 'templates' });
});

app.get('/media', requireAuth, (req, res) => {
  const articles = db.prepare('SELECT id, title, cover_image_url FROM articles WHERE cover_image_url IS NOT NULL').all();
  res.render('media', { session: req.session, active: 'media', articles });
});

app.get('/settings', requireAuth, (req, res) => {
  res.render('settings', { session: req.session, active: 'settings' });
});

app.post('/api/articles', requireAuth, (req, res) => {
  const { title, author, template } = req.body || {};
  if (!title || !author) return res.status(400).json({ error: 'title and author are required' });
  const validTemplate = ['standard', 'magazine', 'breaking-news', 'minimal'].includes(template)
    ? template
    : 'standard';
  const info = db
    .prepare(
      `INSERT INTO articles (title, author, template, cover_image_url, options_json, created_at)
       VALUES (?, ?, ?, NULL, '{}', ?)`
    )
    .run(title.slice(0, 200), author.slice(0, 100), validTemplate, new Date().toISOString());
  res.status(201).json({ id: info.lastInsertRowid });
});

app.post('/api/articles/:id', requireAuth, (req, res) => {
  const article = getArticle(req.params.id);
  if (!article) return res.status(404).json({ error: 'not found' });
  const { title, author, template, cover_image_url } = req.body || {};
  const validTemplate = ['standard', 'magazine', 'breaking-news', 'minimal'].includes(template)
    ? template
    : article.template;
  db.prepare(
    `UPDATE articles SET title = ?, author = ?, template = ?, cover_image_url = ? WHERE id = ?`
  ).run(
    (title || article.title).slice(0, 200),
    (author || article.author).slice(0, 100),
    validTemplate,
    cover_image_url || null,
    article.id
  );
  res.json({ status: 'updated' });
});

app.post('/api/articles/:id/customize', requireAuth, (req, res) => {
  const article = getArticle(req.params.id);
  if (!article) return res.status(404).json({ error: 'not found' });
  const { options } = req.body || {};
  if (!options || typeof options !== 'object') {
    return res.status(400).json({ error: 'options must be an object' });
  }
  const current = JSON.parse(article.options_json || '{}');
  deepMerge(current, options);
  db.prepare('UPDATE articles SET options_json = ? WHERE id = ?').run(JSON.stringify(current), article.id);
  res.json({ status: 'customized', options: current });
});

app.get('/api/articles/:id/config', requireAuth, (req, res) => {
  const article = getArticle(req.params.id);
  if (!article) return res.status(404).json({ error: 'not found' });
  const merged = {};
  deepMerge(merged, JSON.parse(article.options_json || '{}'));
  const resolved = {};
  for (const key in merged) {
    resolved[key] = merged[key];
  }
  res.json({ resolved });
});

app.post('/api/articles/:id/preview', requireAuth, async (req, res) => {
  const article = getArticle(req.params.id);
  if (!article) return res.status(404).json({ error: 'not found' });
  const job = buildRenderJob(article);
  try {
    const result = await callRenderer(job);
    if (result.status !== 200) return res.status(502).json({ error: 'preview render failed' });
    const parsed = JSON.parse(result.body);
    res.json({ html: parsed.html });
  } catch {
    res.status(502).json({ error: 'preview service unreachable' });
  }
});

app.use((req, res) => res.status(404).json({ error: 'not found' }));

app.listen(config.PORT, () => {
  console.log(`[app] listening on http://0.0.0.0:${config.PORT}`);
});
