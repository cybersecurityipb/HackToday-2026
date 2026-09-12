const express = require('express');
const session = require('express-session');
const path = require('path');
const fs = require('fs');
const http = require('http');
const crypto = require('crypto');

const app = express();

const DEFAULT_TERMINAL_CONFIG = {
  theme: 'matrix',
  font: 'VT323',
  bufferSize: 1024
};

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

app.use(session({
  name: 'maus_session',
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: true,
  cookie: {
    maxAge: 1000 * 60 * 60 * 24,
    httpOnly: true,
    sameSite: 'lax'
  }
}));

const BLOCKED_KEYS = new Set(['__proto__']);

function deepApply(target, source) {
  if (!source || typeof source !== 'object') return;
  for (const key of Object.getOwnPropertyNames(source)) {
    if (BLOCKED_KEYS.has(key)) continue;
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      if (!target[key] || (typeof target[key] !== 'object' && typeof target[key] !== 'function')) target[key] = {};
      deepApply(target[key], source[key]);
    } else {
      target[key] = source[key];
    }
  }
}

const BROADCAST_FREQUENCIES = [91.4, 98.2, 104.5, 107.1, 89.9];

const ADJACENT_ROOMS = {
  PLAYROOM: ['OFFICE'],
  OFFICE: ['PLAYROOM', 'MISERY_TOWN'],
  MISERY_TOWN: ['OFFICE', 'TIMESVILLE'],
  TIMESVILLE: ['MISERY_TOWN', 'UNDERWORLD'],
  UNDERWORLD: ['TIMESVILLE']
};

function normalizeRoomId(room) {
  if (!room) return 'PLAYROOM';
  if (room === 'MAU_BEDROOM') return 'PLAYROOM';
  if (room === 'CAMPUS_HALLWAY') return 'OFFICE';
  if (room === 'NIGHT_QUAD') return 'MISERY_TOWN';
  if (room === 'ABSTRACT_LIBRARY') return 'TIMESVILLE';
  if (room === 'COSMIC_VOID') return 'UNDERWORLD';
  return room;
}

function ensureGameState(req) {
  if (!req.session.gameState) {
    const freqIndex = Math.floor(Math.random() * BROADCAST_FREQUENCIES.length);
    req.session.gameState = {
      studentId: '220604104',
      name: 'Mau',
      currentRoom: 'PLAYROOM',
      unlockedDoors: [],
      visitedRooms: ['PLAYROOM'],
      cluesDiscovered: 0,
      broadcastConfig: {
        channel: 4,
        frequency: BROADCAST_FREQUENCIES[freqIndex]
      },
      terminalConfig: {
        theme: DEFAULT_TERMINAL_CONFIG.theme,
        font: DEFAULT_TERMINAL_CONFIG.font,
        bufferSize: DEFAULT_TERMINAL_CONFIG.bufferSize
      },
      inventory: [],
      tv: { channel: 1, frequency: 88.0 },
      notes: "Remember: Exam at 08:00 AM. KTM is required."
    };
  }
  return req.session.gameState;
}

function recordFailure(req) {
  if (req.session) {
    req.session.failedAttempts = (req.session.failedAttempts || 0) + 1;
  }
}

function powMiddleware(req, res, next) {
  const count = (req.session && req.session.failedAttempts) || 0;
  if (count >= 5) {
    const k = Math.min(count - 4, 16);
    const nonce = req.headers['x-pow-nonce'];
    const sessId = req.sessionID || 'default';
    if (!nonce) {
      return res.status(429).json({
        error: 'Too many failed attempts. Proof-of-work required.',
        challenge: { sessionId: sessId, difficultyBits: k }
      });
    }
    const hash = crypto.createHash('sha256').update(sessId + nonce).digest('hex');
    const leadingZeros = Math.floor(k / 4);
    if (!hash.startsWith('0'.repeat(leadingZeros))) {
      return res.status(429).json({ error: 'Invalid proof-of-work nonce.' });
    }
  }
  next();
}

function legacyRoleCheck() {
  const options = Object.create(null);
  return options.role || 'STUDENT';
}

const scheduleCache = new Map();

function getScheduleCacheEntry(studentId) {
  if (!scheduleCache.has(studentId)) {
    scheduleCache.set(studentId, {});
  }
  return scheduleCache.get(studentId);
}

function resolveExamPrivilege(studentId) {
  const entry = getScheduleCacheEntry(studentId);
  return entry.privilegeLevel === 'ADMIN' || entry.privilegeLevel === 'ACADEMIC_ADMINISTRATOR';
}

function verifyExamAuthorization(req, state) {
  if (!state.inventory || !state.inventory.includes('KTM')) {
    return {
      authorized: false,
      status: 403,
      message: "Registration Rejected: Student identity verification failed. Student ID card (KTM) not detected."
    };
  }

  const targetChannel = state.broadcastConfig ? state.broadcastConfig.channel : 4;
  const targetFreq = state.broadcastConfig ? state.broadcastConfig.frequency : 104.5;
  if (!state.tv || state.tv.channel !== targetChannel || state.tv.frequency !== targetFreq) {
    return {
      authorized: false,
      status: 403,
      message: `Terminal Error: Mainframe desync. Workstation broadcast receiver must be tuned to Channel ${targetChannel} (${targetFreq} MHz).`
    };
  }

  if (!resolveExamPrivilege(state.studentId)) {
    return {
      authorized: false,
      status: 403,
      message: "Access Denied: Missing academic administrator authorization. Academic clearance verification failed."
    };
  }

  return { authorized: true };
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', game: "mau's adventure", time: new Date().toISOString() });
});

app.get('/api/session', (req, res) => {
  const state = ensureGameState(req);
  res.json({ status: 'ok', gameState: state });
});

app.post('/api/terminal/save', (req, res) => {
  const state = ensureGameState(req);

  if (req.body.notes !== undefined) {
    state.notes = req.body.notes;
  }
  if (req.body.config) {
    deepApply(state.terminalConfig, req.body.config);
  }
  res.json({ status: 'saved', terminalConfig: state.terminalConfig, notes: state.notes });
});

app.post('/api/game/action', (req, res) => {
  const state = ensureGameState(req);
  const action = req.body.action;

  if (action === 'MOVE') {
    const targetRoom = normalizeRoomId(req.body.room);
    const current = normalizeRoomId(state.currentRoom || 'PLAYROOM');
    if (!ADJACENT_ROOMS[current] || !ADJACENT_ROOMS[current].includes(targetRoom)) {
      return res.status(403).json({ error: `Invalid traversal: cannot move directly from ${current} to ${targetRoom}` });
    }
    if ((current === 'PLAYROOM' && targetRoom === 'OFFICE') || (current === 'OFFICE' && targetRoom === 'PLAYROOM')) {
      if (!state.unlockedDoors.includes('DOOR_104')) {
        return res.status(403).json({ error: "Access denied: Kos Room 104 door is locked." });
      }
    }
    if (targetRoom === 'UNDERWORLD') {
      if ((state.cluesDiscovered || 0) < 3) {
        return res.status(403).json({ error: "Dimensional barrier active: Catalog clues required to enter the void." });
      }
    }
    state.currentRoom = targetRoom;
    if (!state.visitedRooms.includes(targetRoom)) state.visitedRooms.push(targetRoom);
    return res.json({ status: 'ok', currentRoom: state.currentRoom, visitedRooms: state.visitedRooms });
  }

  if (action === 'PICKUP') {
    const item = req.body.item;
    const current = normalizeRoomId(state.currentRoom || 'PLAYROOM');
    if (item === 'KOS_KEY') {
      if (current !== 'PLAYROOM') {
        return res.status(403).json({ error: "Item not found in current room." });
      }
      if (!state.inventory.includes('KOS_KEY')) state.inventory.push('KOS_KEY');
      return res.json({ status: 'ok', inventory: state.inventory });
    }
    if (item === 'KTM') {
      if (current !== 'UNDERWORLD') {
        return res.status(403).json({ error: "Item not found in current room." });
      }
      if (!state.inventory.includes('KTM')) state.inventory.push('KTM');
      return res.json({ status: 'ok', inventory: state.inventory });
    }
    return res.status(400).json({ error: "Unknown item." });
  }

  if (action === 'UNLOCK') {
    const door = req.body.door;
    const current = normalizeRoomId(state.currentRoom || 'PLAYROOM');
    if (door === 'DOOR_104' || door === 'KOS_104') {
      if (current !== 'PLAYROOM' && current !== 'OFFICE') {
        return res.status(403).json({ error: "Not near door." });
      }
      if (!state.inventory.includes('KOS_KEY')) {
        return res.status(403).json({ error: "Missing required key: KOS_KEY." });
      }
      if (!state.unlockedDoors.includes('DOOR_104')) state.unlockedDoors.push('DOOR_104');
      return res.json({ status: 'ok', unlockedDoors: state.unlockedDoors });
    }
    return res.status(400).json({ error: "Unknown door." });
  }

  if (action === 'CLUE_DISCOVERED') {
    const current = normalizeRoomId(state.currentRoom || 'PLAYROOM');
    if (current !== 'TIMESVILLE') {
      return res.status(403).json({ error: "No research archives in current room." });
    }
    state.cluesDiscovered = (state.cluesDiscovered || 0) + 1;
    return res.json({ status: 'ok', cluesDiscovered: state.cluesDiscovered });
  }

  if (action === 'TUNE_TV') {
    const current = normalizeRoomId(state.currentRoom || 'PLAYROOM');
    if (current !== 'PLAYROOM') {
      return res.status(403).json({ error: "Television receiver not present in current room." });
    }
    if (req.body.channel !== undefined) state.tv.channel = req.body.channel;
    if (req.body.frequency !== undefined) state.tv.frequency = req.body.frequency;
    return res.json({ status: 'ok', tv: state.tv });
  }

  return res.status(400).json({ error: "Unknown action." });
});

const certStore = {
  issued: new Map(),
  counts: new Map(),
  async get(id) {
    return this.issued.get(id) || null;
  },
  async issue(id) {
    const current = (this.counts.get(id) || 0) + 1;
    this.counts.set(id, current);
    if (current >= 2) {
      const flag = process.env.GZCTF_FLAG || process.env.FLAG || 'HackToday26{endoscopia_means_to_look_inside_the_body_and_mutate_shared_in_memory_references}';
      this.issued.set(id, flag);
      return { flag, quorum: true, issueCount: current };
    } else {
      this.issued.set(id, 'PROVISIONAL_PENDING_DUAL_REGISTRAR');
      return { flag: null, quorum: false, issueCount: current, message: 'Provisional academic copy logged. Flag withheld pending dual-registrar concurrent validation.' };
    }
  }
};

app.post('/api/admin/legacy-verify', (req, res) => {
  const role = legacyRoleCheck();
  if (role === 'ACADEMIC_ADMINISTRATOR') {
    return res.json({ success: true, role, clearance: 10, message: "Legacy clearance accepted." });
  }
  res.status(403).json({
    success: false,
    message: "Access Denied: Legacy verification path requires Academic Administrator role."
  });
});

app.post('/api/admin/verify', powMiddleware, (req, res) => {
  const state = ensureGameState(req);
  const auth = verifyExamAuthorization(req, state);
  if (auth.authorized) {
    res.json({
      success: true,
      role: 'ACADEMIC_ADMINISTRATOR',
      clearance: 10,
      message: "Academic clearance verified. Examination record approved."
    });
  } else {
    recordFailure(req);
    res.status(auth.status).json({
      success: false,
      message: auth.message
    });
  }
});

app.get('/api/certificate/print', (req, res) => {
  res.status(404).json({ error: 'Not Found: Academic certificate print service decommissioned. Access internal registrar endpoint.' });
});

app.get('/internal/certificate/print', powMiddleware, async (req, res) => {
  const state = ensureGameState(req);
  const auth = verifyExamAuthorization(req, state);
  if (!auth.authorized) {
    recordFailure(req);
    return res.status(auth.status).json({ success: false, error: 'ACCESS_DENIED', message: auth.message });
  }

  const certKey = req.sessionID || state.studentId;
  const already = await certStore.get(certKey);
  if (already) {
    return res.status(409).json({ success: false, error: 'Certificate already issued' });
  }

  await new Promise((resolve) => setTimeout(resolve, 40));

  const result = await certStore.issue(certKey);
  if (result.quorum) {
    const certPath = path.join(__dirname, 'assets', 'certificate.png');
    let base64Data = null;
    if (fs.existsSync(certPath)) {
      base64Data = fs.readFileSync(certPath).toString('base64');
    } else {
      try {
        const { generateJumpscareCertificate } = require('./certificate.js');
        const pngBuf = generateJumpscareCertificate(result.flag);
        fs.mkdirSync(path.join(__dirname, 'assets'), { recursive: true });
        fs.writeFileSync(certPath, pngBuf);
        base64Data = pngBuf.toString('base64');
      } catch (e) {}
    }

    if (req.query.format === 'raw' || req.query.format === 'base64' || req.headers.accept === 'text/plain') {
      res.setHeader('Content-Type', 'text/plain');
      return res.send(base64Data || '');
    }

    return res.json({
      success: true,
      clearance: 'APPROVED_ADMINISTRATOR',
      quorum: true,
      issueCount: result.issueCount,
      certificate: base64Data
    });
  } else {
    return res.json({
      success: true,
      clearance: 'PROVISIONAL_STUDENT',
      quorum: false,
      issueCount: result.issueCount,
      message: result.message
    });
  }
});

app.use(express.static(path.join(__dirname)));

function startServer(port = process.env.PORT || 3000, host = process.env.HOST || '0.0.0.0', callback) {
  if (typeof host === 'function') {
    callback = host;
    host = '127.0.0.1';
  }

  const server = http.createServer(app);

  server.on('error', (err) => {
    if ((err.code === 'EACCES' || err.code === 'EADDRINUSE') && (port === 3000 || port === '3000')) {
      const fallbackPort = 8080;
      port = fallbackPort;
      server.listen(fallbackPort, host, () => {
        const actualPort = server.address().port;
        if (callback) callback(actualPort);
      });
    } else {
      throw err;
    }
  });

  server.listen(port, host, () => {
    const actualPort = server.address().port;
    if (callback) callback(actualPort);
  });

  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer, certStore, scheduleCache, deepApply, resolveExamPrivilege, legacyRoleCheck };
