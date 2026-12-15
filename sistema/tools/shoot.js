'use strict';
/* =========================================================================
   Captura de tela para revisão de design — usa o Chrome já instalado, via
   DevTools Protocol. Não é parte do produto; é ferramenta de QA visual.

   Uso:  node tools/shoot.js <url> <saida.png> [largura] [altura] [email] [senha]
   ========================================================================= */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
].find((p) => fs.existsSync(p));

const [, , url = 'http://127.0.0.1:4173/', saida = 'shot.png', larg = '1440', alt = '900', email, senha] = process.argv;

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

async function json(p) {
  const r = await fetch(`http://127.0.0.1:${PORTA}${p}`);
  return r.json();
}

let PORTA = 9333;

async function main() {
  if (!CHROME) throw new Error('Chrome/Edge não encontrado.');
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'shoot-'));

  const proc = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${PORTA}`,
    `--user-data-dir=${perfil}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--hide-scrollbars',
    `--window-size=${larg},${alt}`,
    'about:blank'
  ], { stdio: 'ignore' });

  // espera o endpoint de debug subir
  let alvos = null;
  for (let i = 0; i < 60; i++) {
    try { alvos = await json('/json/list'); if (alvos && alvos.length) break; } catch { /* ainda subindo */ }
    await dormir(250);
  }
  if (!alvos || !alvos.length) throw new Error('DevTools não respondeu.');

  const alvo = alvos.find((t) => t.type === 'page') || alvos[0];
  const ws = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

  let id = 0;
  const pend = new Map();
  const erros = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    /* Erro de console é o que mais escapa da revisão visual: a tela parece
       certa e a lógica falhou. Reportar sempre. */
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      erros.push(d.exception && d.exception.description ? d.exception.description.split('\n')[0] : d.text);
    }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      erros.push(m.params.args.map((a) => a.value || a.description || '').join(' '));
    }
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
      erros.push(m.params.entry.text);
    }
  };
  const cmd = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id;
    pend.set(i, (m) => (m.error ? rej(new Error(method + ': ' + m.error.message)) : res(m.result)));
    ws.send(JSON.stringify({ id: i, method, params }));
  });

  await cmd('Page.enable');
  await cmd('Runtime.enable');
  await cmd('Log.enable');
  await cmd('Emulation.setDeviceMetricsOverride', {
    width: Number(larg), height: Number(alt), deviceScaleFactor: 2, mobile: Number(larg) < 700
  });

  const origem = new URL(url).origin;

  // login pela própria origem, para que o cookie de sessão seja aceito
  if (email && senha) {
    await cmd('Page.navigate', { url: origem + '/' });
    await dormir(1200);
    const r = await cmd('Runtime.evaluate', {
      expression: `fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:${JSON.stringify(email)},senha:${JSON.stringify(senha)}})}).then(r=>r.status)`,
      awaitPromise: true, returnByValue: true
    });
    if (r.result && r.result.value !== 200) console.error('aviso: login devolveu', r.result.value);
  }

  await cmd('Page.navigate', { url });
  await dormir(2600);

  const shot = await cmd('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  fs.writeFileSync(saida, Buffer.from(shot.data, 'base64'));
  console.log('ok', saida, fs.statSync(saida).size, 'bytes');
  if (erros.length) {
    console.log(`  ${erros.length} erro(s) de console:`);
    for (const e of [...new Set(erros)].slice(0, 6)) console.log('   · ' + e);
  }

  ws.close();
  proc.kill();
  try { fs.rmSync(perfil, { recursive: true, force: true }); } catch { /* perfil em uso */ }
}

main().catch((e) => { console.error('falhou:', e.message); process.exit(1); });
