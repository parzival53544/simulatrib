'use strict';
/* =========================================================================
   Verificação de interface — sobe o Chrome já instalado via DevTools
   Protocol, entra como administrador e percorre rotas, abas e fluxos.
   Não tem dependências: é o teste de fumaça da UI, irmão de core.test.js.

   Uso:  node tools/ui-check.js            (servidor em http://127.0.0.1:4173)
         BASE_URL=http://127.0.0.1:4173 node tools/ui-check.js
   ========================================================================= */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
].find((p) => fs.existsSync(p));

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:4173').replace(/\/+$/, '');
const PORTA = 9345;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

let ws;
let seq = 0;
const pend = new Map();
const errosConsole = [];
let coletando = false;

function cmd(method, params = {}) {
  return new Promise((res, rej) => {
    const i = ++seq;
    pend.set(i, (m) => (m.error ? rej(new Error(method + ': ' + m.error.message)) : res(m.result)));
    ws.send(JSON.stringify({ id: i, method, params }));
  });
}

async function ev(expression) {
  const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) {
    const d = r.exceptionDetails;
    throw new Error((d.exception && d.exception.description) || d.text || 'erro na avaliação');
  }
  return r.result ? r.result.value : undefined;
}

const resultados = [];
function check(nome, ok, detalhe) {
  resultados.push({ nome, ok: !!ok, detalhe: detalhe || '' });
  console.log(`${ok ? '  ok ' : 'FALHA'} ${nome}${detalhe ? ' — ' + detalhe : ''}`);
}

async function nav(hash, espera = 1100) {
  await cmd('Page.navigate', { url: BASE + '/' + hash });
  await dormir(espera);
}

async function infoPagina() {
  return ev(`(() => {
    const app = document.getElementById('app');
    const txt = app ? app.textContent : '';
    const tabs = document.querySelector('.divisorias');
    const sel = tabs ? tabs.querySelector('.div-aba[aria-selected="true"]') : null;
    return {
      temApp: !!app,
      erroFolha: txt.includes('Não foi possível abrir esta folha'),
      titulo: (document.querySelector('.pagina-titulo') || document.querySelector('.capa-titulo') || {}).textContent || '',
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      abaAtiva: sel ? (sel.getAttribute('href') || '').split('/').pop() : '',
      temFolha: !!document.querySelector('#folha-aba .folha, #folha-aba .card'),
      temLateral: !!document.querySelector('.lateral'),
      temTopo: !!document.querySelector('.topo')
    };
  })()`);
}

async function main() {
  if (!CHROME) throw new Error('Chrome/Edge não encontrado.');
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-check-'));

  const proc = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${PORTA}`,
    `--user-data-dir=${perfil}`,
    '--no-first-run', '--no-default-browser-check',
    '--disable-gpu', '--hide-scrollbars',
    '--window-size=1440,1000',
    'about:blank'
  ], { stdio: 'ignore' });

  let alvos = null;
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORTA}/json/list`);
      alvos = await r.json();
      if (alvos && alvos.length) break;
    } catch { /* ainda subindo */ }
    await dormir(250);
  }
  if (!alvos || !alvos.length) throw new Error('DevTools não respondeu.');

  const alvo = alvos.find((t) => t.type === 'page') || alvos[0];
  ws = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); return; }
    if (!coletando) return;
    if (d.method === 'Runtime.exceptionThrown') {
      const x = d.params.exceptionDetails;
      errosConsole.push((x.exception && x.exception.description ? x.exception.description.split('\n')[0] : x.text) || 'exceção');
    }
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') {
      const t = d.params.args.map((a) => a.value || a.description || '').join(' ');
      if (!/401/.test(t)) errosConsole.push(t);
    }
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') {
      const t = d.params.entry.text || '';
      if (!/401/.test(t)) errosConsole.push(t);
    }
  };

  await cmd('Page.enable');
  await cmd('Runtime.enable');
  await cmd('Log.enable');
  await cmd('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

  /* --- login --- */
  await cmd('Page.navigate', { url: BASE + '/' });
  await dormir(1200);
  const status = await ev(`fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'admin@simulatrib.com.br',senha:'Admin@2026'})}).then(r=>r.status)`);
  check('login do administrador', status === 200, 'HTTP ' + status);
  coletando = true;

  /* --- rotas de acervo --- */
  console.log('\nRotas de acervo (desktop 1440):');
  for (const rota of ['#/painel', '#/contratos', '#/empresas', '#/parametros', '#/usuarios', '#/auditoria', '#/guia']) {
    await nav(rota, 1200);
    const p = await infoPagina();
    check(`rota ${rota}`, p.temApp && !p.erroFolha && p.temLateral && p.temTopo && p.overflow <= 1 && !!p.titulo,
      `${p.titulo ? '“' + p.titulo.trim().slice(0, 40) + '”' : 'sem título'} · overflow ${p.overflow}px`);
  }

  /* --- 15 abas do contrato, em dois contratos --- */
  const abas = ['dados', 'planilha', 'bdi', 'cronograma', 'abc', 'memoria', 'verificacao', 'revisao',
    'reajuste', 'repactuacao', 'aditivo', 'parecer', 'medicoes', 'cenarios', 'processo'];
  console.log('\nAbas do contrato:');
  for (const id of [1, 5]) {
    let falhas = [];
    for (const aba of abas) {
      await nav(`#/contrato/${id}/${aba}`, 950);
      const p = await infoPagina();
      const ok = p.temFolha && !p.erroFolha && p.abaAtiva === aba && p.overflow <= 1 && p.temLateral;
      if (!ok) falhas.push(`${aba}(folha=${p.temFolha},erro=${p.erroFolha},ativa=${p.abaAtiva},ov=${p.overflow})`);
    }
    check(`contrato ${id}: 15 abas abrem com a aba marcada e sem overflow`, falhas.length === 0, falhas.join(' '));
  }

  /* --- recalcular persiste premissas --- */
  console.log('\nFluxos:');
  await nav('#/contrato/1/verificacao', 1300);
  const antes = await ev(`(() => {
    const sel = document.querySelector('#folha-aba select[name="anoRef"]');
    const metricas = [...document.querySelectorAll('#folha-aba .metricas .num-medio')].map(e => e.textContent.trim());
    if (sel) { sel.value = '2029'; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    return { ano: sel ? sel.value : null, marco: (document.querySelector('#folha-aba input[name="marco"]') || {}).value, metricas };
  })()`);
  await dormir(250);
  const marcoNovo = await ev(`(document.querySelector('#folha-aba input[name="marco"]') || {}).value`);
  await ev(`document.querySelector('[data-recalcular]').click()`);
  await dormir(1600);
  const depois = await ev(`(() => ({
    ano: (document.querySelector('#folha-aba select[name="anoRef"]') || {}).value,
    marco: (document.querySelector('#folha-aba input[name="marco"]') || {}).value,
    metricas: [...document.querySelectorAll('#folha-aba .metricas .num-medio')].map(e => e.textContent.trim()),
    opc: (window.CONTRATO && window.CONTRATO.opcoes && window.CONTRATO.opcoes['1']) || null
  }))()`);
  check('trocar exercício acompanha o marco de corte', antes.ano === '2029' && marcoNovo === '2029-01', `marco ${antes.marco} → ${marcoNovo}`);
  check('Recalcular persiste o exercício escolhido', depois.ano === '2029' && depois.marco === '2029-01' && depois.opc && Number(depois.opc.anoRef) === 2029,
    `ano=${depois.ano} marco=${depois.marco} opc=${JSON.stringify(depois.opc)}`);
  check('Recalcular muda o resultado exibido', JSON.stringify(antes.metricas) !== JSON.stringify(depois.metricas),
    `${antes.metricas.join(' / ')} → ${depois.metricas.join(' / ')}`);

  await nav('#/painel', 900);
  await nav('#/contrato/1/verificacao', 1300);
  const persistido = await ev(`(document.querySelector('#folha-aba select[name="anoRef"]') || {}).value`);
  check('premissa sobrevive a sair e voltar ao contrato', persistido === '2029', 'ano=' + persistido);

  /* --- reajuste: resultado e formulário preservado por contrato --- */
  await nav('#/contrato/1/reajuste', 1100);
  await ev(`(() => {
    const set = (n, v) => { const el = document.querySelector('#folha-aba [name="' + n + '"]'); if (el) el.value = v; };
    set('valorBase', '100000'); set('indiceBase', '100'); set('indiceAtual', '110');
    document.querySelector('[data-calcular-reajuste]').click();
  })()`);
  await dormir(1500);
  const reaj = await ev(`(() => ({
    txt: document.querySelector('#folha-aba').textContent,
    valor: (document.querySelector('#folha-aba [name="valorBase"]') || {}).value,
    indice: (document.querySelector('#folha-aba [name="indiceAtual"]') || {}).value
  }))()`);
  check('reajuste calcula e mostra o resultado', /Reajuste de/.test(reaj.txt) && /Resultado/.test(reaj.txt), '');
  check('reajuste mantém os valores digitados no formulário', reaj.valor === '100000' && reaj.indice === '110', `valorBase=${reaj.valor} indiceAtual=${reaj.indice}`);

  await nav('#/contrato/2/reajuste', 1100);
  const reaj2 = await ev(`document.querySelector('#folha-aba').textContent`);
  check('resultado de reajuste não vaza para outro contrato', !/Reajuste de/.test(reaj2) && !/Resultado/.test(reaj2), '');

  /* --- aditivo: por contrato --- */
  await nav('#/contrato/1/aditivo', 1100);
  await ev(`(() => { const el = document.querySelector('#folha-aba [name="valorAditivo"]'); if (el) el.value = '100000'; document.querySelector('[data-calcular-aditivo]').click(); })()`);
  await dormir(1400);
  const ad1 = await ev(`document.querySelector('#folha-aba').textContent`);
  check('aditivo verifica o limite e mostra a memória', /Limite legal/.test(ad1) && /Base do limite/.test(ad1), '');
  await nav('#/contrato/3/aditivo', 1100);
  const ad3 = await ev(`document.querySelector('#folha-aba').textContent`);
  check('resultado de aditivo não vaza para outro contrato', !/Limite legal/.test(ad3), '');

  /* --- busca global --- */
  await nav('#/painel', 1200);
  await ev(`(() => { const i = document.getElementById('busca-global'); i.value = 'aterro'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await dormir(500);
  const busca = await ev(`(() => { const r = document.getElementById('busca-res'); return { hidden: r.hidden, itens: r.querySelectorAll('.busca-item').length }; })()`);
  check('busca global encontra contrato por nome', !busca.hidden && busca.itens > 0, `${busca.itens} item(ns)`);

  /* --- mobile 390 --- */
  console.log('\nMobile (390 × 844):');
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await nav('#/painel', 1300);
  const mp = await infoPagina();
  check('painel mobile sem overflow horizontal', mp.overflow <= 1, 'overflow ' + mp.overflow + 'px');
  await ev(`document.querySelector('[data-acao="abrir-menu"]').click()`);
  await dormir(350);
  const menu = await ev(`(() => { const l = document.getElementById('layout'); const a = document.getElementById('lateral'); return { aberto: l.classList.contains('menu-aberto'), visivel: a.getBoundingClientRect().left >= -2 }; })()`);
  check('menu lateral abre como gaveta no mobile', menu.aberto && menu.visivel, JSON.stringify(menu));
  await ev(`document.querySelector('.overlay').click()`);
  await dormir(250);

  await nav('#/contrato/1/verificacao', 1300);
  const mc = await infoPagina();
  check('contrato mobile sem overflow horizontal', mc.overflow <= 1 && mc.temFolha, 'overflow ' + mc.overflow + 'px');

  /* --- erros de console --- */
  const unicos = [...new Set(errosConsole)];
  check('sem erros de console após o login', unicos.length === 0, unicos.slice(0, 3).join(' | '));

  const falhas = resultados.filter((r) => !r.ok);
  console.log(`\n${resultados.length - falhas.length}/${resultados.length} verificações passaram.`);
  ws.close();
  proc.kill();
  try { fs.rmSync(perfil, { recursive: true, force: true }); } catch { /* perfil em uso */ }
  process.exit(falhas.length ? 1 : 0);
}

main().catch((e) => { console.error('falhou:', e.message); process.exit(1); });
