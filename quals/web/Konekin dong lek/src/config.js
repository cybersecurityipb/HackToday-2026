'use strict';

const fs = require('fs');

function getFlag() {
  const flagFile = process.env.FLAG_FILE;
  if (!flagFile) {
    throw new Error('FLAG_FILE is not set');
  }
  const content = fs.readFileSync(flagFile, 'utf8').trim();
  if (!content) {
    throw new Error('dynamic flag file is empty');
  }
  return content;
}

module.exports = {
  getFlag,

  BACKEND_HOST: '127.0.0.1',
  BACKEND_PORT: 3001,

  GATEWAY_PORT: parseInt(process.env.GATEWAY_PORT || '8443', 10),

  TLS_KEY_PATH: process.env.TLS_KEY_PATH || '/tmp/tugaskita/server-key.pem',
  TLS_CERT_PATH: process.env.TLS_CERT_PATH || '/tmp/tugaskita/server-cert.pem',

  DB_PATH: process.env.DB_PATH || '/tmp/tugaskita/data.sqlite',

  JWT_SECRET: process.env.JWT_SECRET || 'insecure-dev-secret-do-not-use-in-prod',
  REVIEWER_BOT_PASSWORD: process.env.REVIEWER_BOT_PASSWORD || 'insecure-dev-bot-password',

  TARGET_SUBMISSION_ID: 481,

  BOT_POLL_INTERVAL_MS: parseInt(process.env.BOT_POLL_INTERVAL_MS || '5000', 10),
  BOT_POLL_JITTER_MS: parseInt(process.env.BOT_POLL_JITTER_MS || '800', 10),

  CACHE_TTL_MS: parseInt(process.env.CACHE_TTL_MS || '120000', 10),

  SESSION_TTL_SEC: 60 * 60 * 6,
};
