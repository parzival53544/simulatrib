'use strict';
/* Importa as três planilhas de exemplo no contrato 1 e imprime o resultado.
   Uso: node tests/importar-fixtures.js */

const fs = require('node:fs');
const path = require('node:path');

const BASE = 'http://localhost:4173';
const FIX = path.join(__dirname, 'fixtures');

async function login() {
  const r = await fetch(BASE + '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@simulatrib.com.br', senha: 'Admin@2026' })
  });
  if (!r.ok) throw new Error('login falhou: ' + r.status);
  const c = r.headers.getSetCookie ? r.headers.getSetCookie() : [r.headers.get('set-cookie')];
  return c.map((x) => String(x).split(';')[0]).join('; ');
}

async function main() {
  const cookie = await login();
  const casos = [
    ['sintetico', 'orcamento-sintetico.csv', 'Sintética — aterro'],
    ['analitico', 'orcamento-analitico.csv', 'Analítica — CBUQ'],
    ['cronograma', 'cronograma.csv', 'Cronograma — aterro']
  ];

  for (const [tipo, arquivo, nome] of casos) {
    const conteudo = fs.readFileSync(path.join(FIX, arquivo), 'utf8');
    const r = await fetch(BASE + '/api/contratos/1/planilhas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ tipo, nome, conteudo })
    });
    console.log(tipo.padEnd(11), r.status, JSON.stringify(await r.json()));
  }

  const g = await fetch(BASE + '/api/contratos/1/planilhas', { headers: { Cookie: cookie } });
  const d = await g.json();
  console.log('\nlista:', d.lista.map((x) => `${x.tipo}(${x.total})`).join(' '));
  console.log('etapas:', d.resumoEtapas.map((e) => `${e.descricao}=${e.total}`).join(' | '));
  console.log('curva serviços:', d.curvaServicos.map((x) => `${x.descricao.slice(0, 18)}:${x.classe}`).join(' '));
  console.log('curva insumos:', d.curvaInsumos.map((x) => `${x.descricao}:${x.classe}`).join(' '));

  const m = await fetch(BASE + '/api/contratos/1/medicoes?anoRef=2027&distribuicao=cronograma', { headers: { Cookie: cookie } });
  const med = await m.json();
  console.log('\nmedições:', med.meses.length, 'meses · origem', med.parametros.distribuicao);
  console.log('resumo:', JSON.stringify(med.resumo));
  med.meses.slice(0, 4).forEach((x) => console.log(' ', x.competencia, x.base, '→', x.valor, 'fis', (x.fisicoAcumulado * 100).toFixed(1) + '%'));
}

main().catch((e) => { console.error(e); process.exit(1); });
