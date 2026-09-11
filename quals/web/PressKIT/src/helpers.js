'use strict';

const crypto = require('crypto');
const config = require('./config');

function b64url(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(str) {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';
  return Buffer.from(str, 'base64');
}

function issueSession(payload) {
  const body = { ...payload, exp: Math.floor(Date.now() / 1000) + config.SESSION_TTL_SEC };
  const json = Buffer.from(JSON.stringify(body), 'utf8');
  const sig = crypto.createHmac('sha256', config.JWT_SECRET).update(json).digest();
  return `${b64url(json)}.${b64url(sig)}`;
}

function verifySession(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [jsonPart, sigPart] = token.split('.');
  try {
    const json = fromB64url(jsonPart);
    const expectedSig = crypto.createHmac('sha256', config.JWT_SECRET).update(json).digest();
    const gotSig = fromB64url(sigPart);
    if (expectedSig.length !== gotSig.length || !crypto.timingSafeEqual(expectedSig, gotSig)) {
      return null;
    }
    const payload = JSON.parse(json.toString('utf8'));
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  header.split(';').forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx === -1) return;
    const k = pair.slice(0, idx).trim();
    const v = pair.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  });
  return out;
}

function deepMerge(target, source) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return target;
  for (const key of Object.keys(source)) {
    const value = source[key];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      if (!target[key] || typeof target[key] !== 'object') target[key] = {};
      deepMerge(target[key], value);
    } else {
      target[key] = value;
    }
  }
  return target;
}

module.exports = { issueSession, verifySession, parseCookies, deepMerge };
