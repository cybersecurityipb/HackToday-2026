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

  PORT: parseInt(process.env.PORT, 10) || 3000,

  RENDERER_HOST: '127.0.0.1',
  RENDERER_PORT: parseInt(process.env.RENDERER_PORT, 10) || 4000,

  INTERNAL_TOKEN:
    process.env.INTERNAL_TOKEN || 'presskit-dev-internal-token-do-not-use-in-real-life',

  JWT_SECRET:
    process.env.JWT_SECRET || 'presskit-dev-secret-do-not-use-in-real-life',

  DB_PATH: process.env.DB_PATH || '/tmp/presskit/data.sqlite',

  SESSION_TTL_SEC: 60 * 60 * 6,
};
