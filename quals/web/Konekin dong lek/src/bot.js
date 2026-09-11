'use strict';

const http2 = require('http2');
const config = require('./config');

let client = null;
function getClient() {
  if (client && !client.destroyed && !client.closed) return client;
  client = http2.connect(`https://127.0.0.1:${config.GATEWAY_PORT}`, { rejectUnauthorized: false });
  client.on('error', (err) => console.error('[bot] h2 client error:', err.message));
  return client;
}

function requestGateway(method, reqPath, { cookie, body } = {}) {
  return new Promise((resolve, reject) => {
    const c = getClient();
    const headers = {
      ':method': method,
      ':path': reqPath,
      ...(cookie ? { cookie } : {}),
      ...(body ? { 'content-type': 'application/x-www-form-urlencoded' } : {}),
    };
    const stream = c.request(headers);
    const chunks = [];
    let respHeaders = {};
    stream.on('response', (h) => { respHeaders = h; });
    stream.on('data', (d) => chunks.push(d));
    stream.on('end', () =>
      resolve({
        status: respHeaders[':status'],
        headers: respHeaders,
        body: Buffer.concat(chunks).toString('utf8'),
        setCookie: respHeaders['set-cookie'],
      })
    );
    stream.on('error', reject);
    if (body) stream.end(body); else stream.end();
  });
}

let sessionCookie = null;

async function login() {
  const body = `username=${encodeURIComponent('reviewer-bot')}&password=${encodeURIComponent(
    config.REVIEWER_BOT_PASSWORD
  )}`;
  const res = await requestGateway('POST', '/login', { body });
  const sc = res.setCookie;
  if (sc) {
    sessionCookie = (Array.isArray(sc) ? sc[0] : sc).split(';')[0];
    console.log('[bot] logged in as reviewer-bot');
  } else {
    throw new Error(`login failed, status ${res.status}`);
  }
}

function jitteredDelayMs() {
  const jitter = Math.floor((Math.random() * 2 - 1) * config.BOT_POLL_JITTER_MS);
  return Math.max(500, config.BOT_POLL_INTERVAL_MS + jitter);
}

async function pollOnce() {
  if (!sessionCookie) await login();
  const res = await requestGateway('GET', `/svc/reviews/${config.TARGET_SUBMISSION_ID}`, {
    cookie: sessionCookie,
  });
  if (res.status === 401 || res.status === 403) {
    sessionCookie = null;
  }
}

async function loop() {
  await new Promise((r) => setTimeout(r, 1000));
  for (;;) {
    try {
      await pollOnce();
    } catch (err) {
      console.error('[bot] poll cycle failed:', err.message);
      sessionCookie = null;
    }
    await new Promise((r) => setTimeout(r, jitteredDelayMs()));
  }
}

loop();
