const crypto = require('crypto');

// In-memory session store. Single-instance app, so this is sufficient
// for a CTF deployment and avoids adding a Redis dependency.
const sessions = new Map();

// Intended credential for the CTF player. Authentication itself is
// not the vulnerability being tested here.
const VALID_USERNAME = 'operator';
const VALID_PASSWORD = 'N1ghtShift#2026';

function checkCredentials(username, password) {
  return username === VALID_USERNAME && password === VALID_PASSWORD;
}

function createSession(username) {
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, {
    username,
    createdAt: Date.now(),
  });
  return token;
}

function getSession(token) {
  if (!token) return null;
  return sessions.get(token) || null;
}

function destroySession(token) {
  sessions.delete(token);
}

const COOKIE_NAME = 'nsid';

function requireAuth(req, res, next) {
  const token = req.cookies && req.cookies[COOKIE_NAME];
  const session = getSession(token);
  if (!session) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  req.session = session;
  next();
}

module.exports = {
  checkCredentials,
  createSession,
  getSession,
  destroySession,
  requireAuth,
  COOKIE_NAME,
};
