'use strict';

const http2 = require('http2');
const net = require('net');
const fs = require('fs');
const path = require('path');
const config = require('./config');

const STATIC_ROOT = path.join(__dirname, '..', 'public');
const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function serveStatic(res, reqPath) {
  const rel = reqPath.replace(/^\/static\//, '');
  const full = path.normalize(path.join(STATIC_ROOT, rel));
  if (!full.startsWith(STATIC_ROOT) || !fs.existsSync(full) || !fs.statSync(full).isFile()) {
    res.writeHead(404);
    res.end('not found');
    return;
  }
  const ext = path.extname(full);
  res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(full).pipe(res);
}

class BackendLink {
  constructor() {
    this.socket = null;
    this.pending = Buffer.alloc(0);
    this.ready = [];
    this.waiters = [];
    this.writeChain = Promise.resolve();
    this._connect();
  }

  _connect() {
    const socket = net.connect(config.BACKEND_PORT, config.BACKEND_HOST);
    socket.setNoDelay(true);
    socket.on('data', (chunk) => {
      this.pending = Buffer.concat([this.pending, chunk]);
      this._drain();
    });
    socket.on('error', (err) => console.error('[gateway] backend link error:', err.message));
    socket.on('close', () => {
      console.error('[gateway] backend link closed, reconnecting in 250ms');
      this._failAllWaiters();
      this.socket = null;
      setTimeout(() => this._connect(), 250);
    });
    this.socket = socket;
  }

  _failAllWaiters() {
    const waiters = this.waiters;
    this.waiters = [];
    this.ready = [];
    this.pending = Buffer.alloc(0);
    waiters.forEach((w) => w.reject(new Error('backend link closed')));
  }

  _drain() {
    while (true) {
      const headerEnd = this.pending.indexOf('\r\n\r\n');
      if (headerEnd === -1) break;
      const headerText = this.pending.slice(0, headerEnd).toString('latin1');
      const contentLength = parseContentLength(headerText);
      if (contentLength === null) break; 
      const totalLen = headerEnd + 4 + contentLength;
      if (this.pending.length < totalLen) break;
      const raw = this.pending.slice(0, totalLen);
      this.pending = this.pending.slice(totalLen);
      this.ready.push(parseHttpResponse(raw, headerEnd));
    }
    while (this.ready.length > 0 && this.waiters.length > 0) {
      const resp = this.ready.shift();
      const waiter = this.waiters.shift();
      if (process.env.GATEWAY_DEBUG) {
        console.log(
          `[drain] waiter(${waiter.label}) <- response(status=${resp.status} x-resource-path=${resp.headers['x-resource-path']})`
        );
      }
      waiter.resolve(resp);
    }
  }

  call(headBuf, bodyBuf, label) {
    const resultPromise = new Promise((resolve, reject) => {
      this.writeChain = this.writeChain.then(
        () =>
          new Promise((doneWriting) => {
            if (!this.socket) {
              reject(new Error('backend link not connected'));
              doneWriting();
              return;
            }
            this.waiters.push({ resolve, reject, label });
            if (process.env.GATEWAY_DEBUG) console.log(`[call] writing request for waiter(${label})`);
            this.socket.write(headBuf, () => {
              this.socket.write(bodyBuf, () => {
                this._drain();
                doneWriting();
              });
            });
          })
      );
    });
    return resultPromise;
  }
}

function parseContentLength(headerText) {
  const match = /^content-length:\s*(\d+)\s*$/im.exec(headerText);
  if (!match) return 0; 
  return parseInt(match[1], 10);
}

function parseHttpResponse(raw, headerEnd) {
  const headerText = raw.slice(0, headerEnd).toString('latin1');
  const lines = headerText.split('\r\n');
  const statusLine = lines[0];
  const statusMatch = /^HTTP\/1\.[01]\s+(\d{3})/.exec(statusLine);
  const status = statusMatch ? parseInt(statusMatch[1], 10) : 502;
  const headers = {};
  for (let i = 1; i < lines.length; i++) {
    const idx = lines[i].indexOf(':');
    if (idx === -1) continue;
    const k = lines[i].slice(0, idx).trim().toLowerCase();
    const v = lines[i].slice(idx + 1).trim();
    headers[k] = v;
  }
  const body = raw.slice(headerEnd + 4);
  return { status, headers, body };
}

function buildRequestHead(method, reqPath, h2Headers, declaredBodyLength) {
  const skip = new Set(['host', 'connection', 'content-length', 'te', 'upgrade', 'http2-settings']);
  const lines = [`${method} ${reqPath} HTTP/1.1`, 'Host: 127.0.0.1'];
  for (const [k, v] of Object.entries(h2Headers)) {
    if (k.startsWith(':')) continue;
    if (skip.has(k.toLowerCase())) continue;
    if (v === undefined || v === null) continue;
    lines.push(`${k}: ${Array.isArray(v) ? v.join(', ') : v}`);
  }
  lines.push(`Content-Length: ${declaredBodyLength}`);
  lines.push('Connection: keep-alive');
  lines.push('', '');
  return Buffer.from(lines.join('\r\n'), 'latin1');
}

const HOP_BY_HOP = new Set(['connection', 'keep-alive', 'transfer-encoding', 'content-length']);

function respondToStream(stream, resp, extraHeaders) {
  if (stream.destroyed || stream.closed) return;
  const out = { ':status': resp.status };
  for (const [k, v] of Object.entries(resp.headers)) {
    if (HOP_BY_HOP.has(k)) continue;
    out[k] = v;
  }
  Object.assign(out, extraHeaders);
  try {
    stream.respond(out);
    stream.end(resp.body);
  } catch {
  }
}

const cache = new Map();

function cacheGet(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.cachedAt > config.CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry;
}

function cacheSet(key, resp) {
  cache.set(key, { status: resp.status, headers: resp.headers, body: resp.body, cachedAt: Date.now() });
}

const backendLink = new BackendLink();

const tlsOptions = {
  key: fs.readFileSync(config.TLS_KEY_PATH),
  cert: fs.readFileSync(config.TLS_CERT_PATH),
  allowHTTP1: true, 
};

const server = http2.createSecureServer(tlsOptions);

server.on('request', (req, res) => {
  const reqPath = (req.url || '/').split('?')[0];

  const chunks = [];
  let firstChunkLength = null;
  req.on('data', (c) => {
    if (firstChunkLength === null) firstChunkLength = c.length;
    chunks.push(c);
  });
  req.on('error', () => {});

  req.on('end', () => {
    const body = Buffer.concat(chunks);
    const declaredLength = firstChunkLength === null ? body.length : firstChunkLength;
    if (process.env.GATEWAY_DEBUG) {
      console.log(
        `[debug] ${req.method} ${reqPath} v${req.httpVersion} chunks=${chunks.length} firstChunkLen=${firstChunkLength} totalLen=${body.length}`
      );
    }
    const respStream = {
      respond(headersObj) {
        const status = headersObj[':status'];
        const rest = { ...headersObj };
        delete rest[':status'];
        res.writeHead(status, rest);
      },
      end(payload) {
        res.end(payload);
      },
    };
    handleRequest(respStream, res, req.method, reqPath, { ...req.headers, ':method': req.method, ':path': req.url }, body, declaredLength).catch(
      (err) => {
        console.error('[gateway] request handling error:', err.message);
        if (!res.headersSent) res.writeHead(502);
        res.end('bad gateway');
      }
    );
  });
});

async function handleRequest(stream, res, method, reqPath, headers, body, declaredLength) {
  if (reqPath === '/healthz') {
    stream.respond({ ':status': 200, 'content-type': 'text/plain' });
    stream.end('ok');
    return;
  }

  if (reqPath.startsWith('/static/')) {
    serveStatic(res, reqPath);
    return;
  }

  if (method === 'GET') {
    const cached = cacheGet(reqPath);
    if (cached) {
      respondToStream(stream, cached, { 'x-cache': 'HIT' });
      return;
    }
  }

  if (reqPath === '/reviewer' || reqPath.startsWith('/reviewer/')) {
    stream.respond({ ':status': 403, 'content-type': 'application/json' });
    stream.end(JSON.stringify({ error: 'forbidden', message: 'Restricted to internal reviewer access.' }));
    return;
  }

  const headBuf = buildRequestHead(method, reqPath, headers, declaredLength);
  const resp = await backendLink.call(headBuf, body, `${method} ${reqPath}`);

  if (method === 'GET' && resp.status === 200) {
    const cacheKey = resp.headers['x-resource-path'] || reqPath;
    cacheSet(cacheKey, resp);
    if (process.env.GATEWAY_DEBUG) {
      console.log(`[debug] cacheSet key=${cacheKey} (requested=${reqPath}) status=${resp.status}`);
    }
  }

  respondToStream(stream, resp, { 'x-cache': 'MISS' });
}

server.listen(config.GATEWAY_PORT, '0.0.0.0', () => {
  console.log(`[gateway] listening on :${config.GATEWAY_PORT} (h2, HTTP/1.1 fallback enabled)`);
});
