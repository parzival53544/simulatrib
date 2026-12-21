'use strict';
/* =========================================================================
   Servidor — HTTP + estáticos + API. Sem dependências externas.
   ========================================================================= */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { handle } = require('./lib/api');

const PORT = Number(process.env.PORT) || 4173;
const PUBLIC = path.join(__dirname, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon'
};

function lerCorpo(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    let tamanho = 0;
    req.on('data', (c) => {
      tamanho += c.length;
      if (tamanho > 8e6) { reject(new Error('Corpo grande demais')); req.destroy(); return; }
      data += c;
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); } catch { resolve({}); }
    });
    req.on('error', reject);
  });
}

function servirEstatico(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.join(PUBLIC, rel);
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end('403'); }

  fs.readFile(file, (err, buf) => {
    if (err) {
      // SPA fallback
      if (!path.extname(rel)) return fs.readFile(path.join(PUBLIC, 'index.html'), (e2, b2) => {
        if (e2) { res.writeHead(404); return res.end('404'); }
        res.writeHead(200, { 'Content-Type': MIME['.html'] });
        res.end(b2);
      });
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404 — não encontrado');
    }
    const ext = path.extname(file).toLowerCase();
    /* Código do app nunca deve ficar preso em cache de uma hora: um deploy
       novo ficaria servindo JS/CSS antigos para quem já tinha aberto o app. */
    const semCache = ['.html', '.js', '.css', '.json'].includes(ext);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': semCache ? 'no-cache' : 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
      'X-Frame-Options': 'SAMEORIGIN'
    });
    res.end(buf);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (url.pathname.startsWith('/api/')) {
    try {
      const body = req.method === 'GET' || req.method === 'DELETE' ? {} : await lerCorpo(req);
      await handle(req, res, url, body);
    } catch (e) {
      console.error('[api]', e);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ erro: 'Erro interno: ' + e.message }));
      }
    }
    return;
  }

  servirEstatico(req, res, url);
});

server.listen(PORT, () => {
  const { USUARIOS_MODELO } = require('./lib/db');
  console.log(`\n  SimulaTrib · autos do processo`);
  console.log(`  http://localhost:${PORT}\n`);
  console.log(`  Perfis de acesso:`);
  const largura = Math.max(...USUARIOS_MODELO.map((u) => u.email.length));
  for (const u of USUARIOS_MODELO) {
    console.log(`    ${u.email.padEnd(largura)}  /  ${u.senha}   (${u.papel})`);
  }
  console.log('');
});
