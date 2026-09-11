'use strict';

const express = require('express');
const path = require('path');
const nunjucks = require('nunjucks');
const config = require('./config');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

const env = nunjucks.configure(path.join(__dirname, 'templates'), { autoescape: true });

const ALLOWED_TEMPLATES = new Set(['standard', 'magazine', 'breaking-news', 'minimal']);

app.post('/internal/preview', (req, res) => {
  if (req.headers['x-internal-token'] !== config.INTERNAL_TOKEN) {
    return res.status(403).json({ error: 'forbidden' });
  }

  const { template, raw, context } = req.body || {};
  const ctx = context && typeof context === 'object' ? context : {};

  try {
    let html;
    if (typeof raw === 'string' && raw.length > 0) {
      html = env.renderString(raw, ctx);
    } else {
      const safeName = ALLOWED_TEMPLATES.has(template) ? template : 'standard';
      html = env.render(`${safeName}.njk`, ctx);
    }
    res.json({ html });
  } catch (err) {
    res.status(500).json({ error: 'render failed', message: err.message });
  }
});

app.use((req, res) => res.status(404).json({ error: 'not found' }));

app.listen(config.RENDERER_PORT, config.RENDERER_HOST, () => {
  console.log(`[renderer] listening on http://${config.RENDERER_HOST}:${config.RENDERER_PORT}`);
});
