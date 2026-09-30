const express = require('express');
const cookieParser = require('cookie-parser');
const path = require('path');
const http = require('http');
const { WebSocketServer } = require('ws');

const {
  checkCredentials,
  createSession,
  destroySession,
  requireAuth,
  COOKIE_NAME,
} = require('./src/auth');
const { buildingStatus, cameras, doors, logs } = require('./src/data');
const { handleConnection } = require('./src/wsHandler');

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!checkCredentials(username, password)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = createSession(username);
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 8 * 60 * 60 * 1000,
  });
  res.json({ ok: true });
});

app.post('/api/logout', (req, res) => {
  const token = req.cookies && req.cookies[COOKIE_NAME];
  destroySession(token);
  res.clearCookie(COOKIE_NAME);
  res.json({ ok: true });
});

app.get('/api/session', requireAuth, (req, res) => {
  res.json({ username: req.session.username });
});

app.get('/api/control', requireAuth, (req, res) => {
  res.json(buildingStatus);
});

app.get('/api/cameras', requireAuth, (req, res) => {
  res.json({ cameras });
});

app.get('/api/access', requireAuth, (req, res) => {
  res.json({ doors });
});

app.get('/api/logs', requireAuth, (req, res) => {
  res.json({ logs });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', handleConnection);

const PORT = process.env.PORT || 8080;
server.listen(PORT, () => {
  console.log(`night-shift backend listening on ${PORT}`);
});
