'use strict';
/* =========================================================================
   Núcleo — cromo do processo, rotas, componentes e telas de acervo
   -------------------------------------------------------------------------
   Tudo que não é cálculo vive aqui: cabeçalho institucional, folha, tarja,
   carimbo, tabela, campo de formulário, ajuda "?" e o roteador por hash.

   Regra de composição: os módulos (contrato, institutos, saída) registram
   abas em NUCLEO.abas; o núcleo não conhece o conteúdo delas.
   ========================================================================= */

const NUCLEO = window.NUCLEO = {
  estado: {
    usuario: null,
    papel: null,
    meta: null,
    explicacoes: localStorage.getItem('autos.explicacoes') !== '0',
    cache: new Map()
  },
  abas: {},
  views: {}
};

/* ------------------------------ utilidades ------------------------------ */

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const attr = (s) => esc(s).replace(/`/g, '&#96;');

const fmt = {
  brl(v, casas = 2) {
    const n = Number(v);
    if (!Number.isFinite(n)) return '—';
    return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: casas, maximumFractionDigits: casas })
      .replace('-', '\u2212');
  },
  brlCurto(v) {
    const n = Number(v) || 0;
    const abs = Math.abs(n);
    /* Sempre duas casas, para a coluna do registro alinhar, e o sinal sempre
       antes do símbolo (português: "−R$ 46,31 mil", não "R$ −46,31 mil"). */
    const fix = (x) => x.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const corpo = abs >= 1e9 ? `${fix(abs / 1e9)} bi`
      : abs >= 1e6 ? `${fix(abs / 1e6)} mi`
        : abs >= 1e3 ? `${fix(abs / 1e3)} mil`
          : fix(abs);
    return `${n < 0 ? '\u2212' : ''}R$ ${corpo}`;
  },
  pct(v, casas = 2) {
    const n = Number(v);
    if (!Number.isFinite(n)) return '—';
    return `${(n * 100).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`;
  },
  pctp(v, casas = 2) {
    const n = Number(v);
    if (!Number.isFinite(n)) return '—';
    return `${n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`;
  },
  num(v, casas = 2) {
    const n = Number(v);
    if (!Number.isFinite(n)) return '—';
    return n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  },
  fator(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n.toLocaleString('pt-BR', { minimumFractionDigits: 4, maximumFractionDigits: 4 }) : '—';
  },
  data(iso) {
    if (!iso) return '—';
    const s = String(iso).slice(0, 10);
    const d = new Date(`${s}T12:00:00Z`);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
  },
  dataHora(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  },
  competencia(chave) {
    if (!chave) return '—';
    const [a, m] = String(chave).split('-');
    const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    return `${meses[Number(m) - 1] || m}/${a}`;
  },
  sinal(v) {
    const n = Number(v) || 0;
    return n > 0 ? 'positivo' : n < 0 ? 'negativo' : '';
  }
};

const rotuloClasse = {
  mais: 'Reequilíbrio para mais',
  menos: 'Revisão de ofício para menos',
  sem: 'Sem desequilíbrio',
  inconclusivo: 'Inconclusivo'
};

/* Rótulo de coluna estreita: no registro e nas fichas o carimbo inteiro não
   cabe, e abreviar é melhor do que quebrar em quatro linhas. */
const rotuloCurto = {
  mais: 'Para mais',
  menos: 'Para menos',
  sem: 'Sem desequilíbrio',
  inconclusivo: 'Inconclusivo'
};

/* --------------------------------- API --------------------------------- */

async function api(metodo, caminho, corpo) {
  const opt = { method: metodo, headers: {}, credentials: 'same-origin' };
  if (corpo !== undefined) {
    opt.headers['Content-Type'] = 'application/json';
    opt.body = JSON.stringify(corpo);
  }
  const r = await fetch(caminho, opt);
  const texto = await r.text();
  let dados = null;
  try { dados = texto ? JSON.parse(texto) : null; } catch { dados = { erro: texto }; }
  if (!r.ok) {
    const e = new Error((dados && dados.erro) || `Falha ${r.status}`);
    e.status = r.status;
    throw e;
  }
  return dados;
}

let avisoTimer = null;
function avisar(msg, erro) {
  const el = document.getElementById('aviso');
  el.textContent = msg;
  el.className = 'aviso' + (erro ? ' erro' : '');
  el.hidden = false;
  clearTimeout(avisoTimer);
  avisoTimer = setTimeout(() => { el.hidden = true; }, erro ? 6500 : 3200);
}

/* --------------------------------- ajuda -------------------------------- */

function ajudaBtn(o) {
  if (!o) return '';
  return `<button type="button" class="ajuda" aria-label="O que é ${attr(o.t)}"
    data-t="${attr(o.t)}" data-d="${attr(o.d || '')}" data-ex="${attr(o.ex || '')}">?</button>`;
}

function explica(t, d, molde) {
  if (!t) return '';
  return `<div class="explica"><b>${esc(t)}</b> ${esc(d || '')}${molde ? ` <span class="molde">Exemplo-molde: ${esc(molde)}</span>` : ''}</div>`;
}

function abrirPopover(botao) {
  const pop = document.getElementById('pop');
  pop.innerHTML = `
    <div class="pop-t">${esc(botao.dataset.t)}</div>
    <div class="pop-d">${esc(botao.dataset.d)}</div>
    ${botao.dataset.ex ? `<div class="pop-l">Exemplo-molde</div><div class="pop-ex">${esc(botao.dataset.ex)}</div>` : ''}`;
  pop.hidden = false;
  const r = botao.getBoundingClientRect();
  const largura = Math.min(340, window.innerWidth - 32);
  let left = r.left + window.scrollX - 10;
  if (left + largura > window.scrollX + window.innerWidth - 16) left = window.scrollX + window.innerWidth - largura - 16;
  pop.style.left = `${Math.max(12, left)}px`;
  pop.style.top = `${r.bottom + window.scrollY + 8}px`;
  botao.setAttribute('aria-expanded', 'true');
}

function fecharPopover() {
  const pop = document.getElementById('pop');
  if (!pop.hidden) {
    pop.hidden = true;
    document.querySelectorAll('.ajuda[aria-expanded="true"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  }
}

/* ------------------------------ componentes ----------------------------- */

function folha(conteudo, classe = '') {
  return `<section class="folha ${classe}">${conteudo}</section>`;
}

function secao(numero, titulo, conteudo, opcoes = {}) {
  const sub = opcoes.sub ? `<div class="secao-sub">${opcoes.sub}</div>` : '';
  const ajudaHtml = opcoes.ajuda ? ` ${ajudaBtn(opcoes.ajuda)}` : '';
  return `<section class="secao">
    <span class="secao-num">${esc(numero)}</span>
    <h2 class="secao-titulo">${esc(titulo)}${ajudaHtml}</h2>
    ${sub}
    ${conteudo}
  </section>`;
}

function carimbo(classe, valor, nota) {
  return `<div class="carimbo ${esc(classe)}" role="status">
    <span class="carimbo-classe">${esc(rotuloClasse[classe] || classe)}</span>
    <span class="carimbo-valor">${esc(valor)}</span>
    ${nota ? `<span class="carimbo-nota">${esc(nota)}</span>` : ''}
  </div>`;
}

function tabela(colunas, linhas, opcoes = {}) {
  const cls = ['tabela', opcoes.ficha ? 'tabela-ficha' : '', opcoes.fina ? 'tabela-fina' : '', opcoes.compacta ? 'tabela-compacta' : ''].filter(Boolean).join(' ');
  const th = colunas.map((c) => `<th class="${c.num ? 'num' : ''}" ${c.largura ? `style="width:${c.largura}"` : ''}>${esc(c.rotulo)}</th>`).join('');
  const corpo = linhas.map((linha) => {
    if (linha && linha.destaque) {
      return `<tr class="forte-linha">${linha.celulas.map((cel, i) => `<td class="${colunas[i] && colunas[i].num ? 'num' : ''}" data-rotulo="${attr(colunas[i] ? colunas[i].rotulo : '')}">${cel}</td>`).join('')}</tr>`;
    }
    const cels = Array.isArray(linha) ? linha : linha.celulas;
    return `<tr>${cels.map((cel, i) => `<td class="${colunas[i] && colunas[i].num ? 'num' : ''}" data-rotulo="${attr(colunas[i] ? colunas[i].rotulo : '')}">${cel}</td>`).join('')}</tr>`;
  }).join('');
  return `<div class="tabela-wrap"><table class="${cls}"><thead><tr>${th}</tr></thead><tbody>${corpo}</tbody></table></div>`;
}

function ficha(pares) {
  return `<dl class="ficha">${pares.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;
}

function metricas(itens) {
  return `<div class="metricas">${itens.map((i) => `<div>
    <div class="num-rotulo">${esc(i.rotulo)}</div>
    <div class="num-medio ${i.classe || ''}">${i.valor}</div>
    ${i.nota ? `<div class="mini mudo">${esc(i.nota)}</div>` : ''}
  </div>`).join('')}</div>`;
}

function campo(o) {
  const id = `c-${o.nome}`;
  const valor = o.valor == null ? '' : o.valor;
  let entrada;
  if (o.tipo === 'select') {
    entrada = `<select class="campo-entrada" id="${id}" name="${o.nome}" ${o.desabilitado ? 'disabled' : ''}>
      ${(o.opcoes || []).map((op) => `<option value="${attr(op.valor)}" ${String(op.valor) === String(valor) ? 'selected' : ''}>${esc(op.rotulo)}</option>`).join('')}
    </select>`;
  } else if (o.tipo === 'textarea') {
    entrada = `<textarea class="campo-entrada" id="${id}" name="${o.nome}" rows="${o.linhas || 3}" ${o.desabilitado ? 'disabled' : ''}>${esc(valor)}</textarea>`;
  } else if (o.tipo === 'checkbox') {
    return `<label class="campo" style="display:flex;gap:10px;align-items:flex-start">
      <input type="checkbox" name="${o.nome}" ${valor ? 'checked' : ''} style="margin-top:4px;width:16px;height:16px;accent-color:#0E1C1A">
      <span><span class="forte pequeno">${esc(o.rotulo)}</span>${o.ajuda ? ' ' + ajudaBtn(o.ajuda) : ''}
      ${o.dica ? `<span class="campo-dica" style="display:block">${esc(o.dica)}</span>` : ''}</span>
    </label>`;
  } else {
    entrada = `<input class="campo-entrada" id="${id}" name="${o.nome}" type="${o.tipo || 'text'}"
      ${o.passo ? `step="${o.passo}"` : ''} ${o.min != null ? `min="${o.min}"` : ''} ${o.max != null ? `max="${o.max}"` : ''}
      value="${attr(valor)}" ${o.desabilitado ? 'disabled' : ''} ${o.placeholder ? `placeholder="${attr(o.placeholder)}"` : ''}
      ${o.mono ? 'inputmode="decimal"' : ''}>`;
  }
  return `<label class="campo" for="${id}">
    <span class="campo-rotulo">${esc(o.rotulo)}${o.ajuda ? ajudaBtn(o.ajuda) : ''}</span>
    ${entrada}
    ${o.dica ? `<span class="campo-dica">${esc(o.dica)}</span>` : ''}
  </label>`;
}

function vazio(titulo, texto, acao) {
  return `<div class="vazio"><strong>${esc(titulo)}</strong>${texto ? `<div>${esc(texto)}</div>` : ''}${acao || ''}</div>`;
}

function avisoLinha(texto, tipo = '', marca = '') {
  return `<div class="aviso-linha ${tipo}">${marca ? `<span class="aviso-marca">${esc(marca)}</span>` : ''}<span>${texto}</span></div>`;
}

function selo(texto, tipo = '') {
  return `<span class="selo ${tipo}">${esc(texto)}</span>`;
}

function etiqueta(classe, texto) {
  return `<span class="etiqueta ${esc(classe)}">${esc(texto)}</span>`;
}

/* ------------------------------- cromo ---------------------------------- */

const NAV = [
  { rota: '#/painel', rotulo: 'Painel' },
  { rota: '#/contratos', rotulo: 'Contratos' },
  { rota: '#/parametros', rotulo: 'Parâmetros' },
  { rota: '#/empresas', rotulo: 'Empresas' },
  { rota: '#/guia', rotulo: 'Guia' }
];

/* Cabeçalho institucional. Fica isolado porque a folha do contrato monta o
   próprio <main> (capa + divisórias + aba) e precisa do mesmo cromo. */
function cabecalho(ativo) {
  const u = NUCLEO.estado.usuario || {};
  const papel = (NUCLEO.estado.meta && NUCLEO.estado.meta.papeis.find((p) => p.id === u.papel)) || {};
  const links = NAV.filter((n) => n.rota !== '#/empresas' || NUCLEO.podeEditar())
    .map((n) => `<a class="cabecalho-link" href="${n.rota}" ${ativo === n.rota ? 'aria-current="page"' : ''}>${n.rotulo}</a>`).join('');
  const segundo = papel.nome && papel.nome !== u.nome ? papel.nome : u.email;

  return `<header class="cabecalho">
    <div class="cabecalho-in">
      <a class="marca" href="#/painel">
        <span class="marca-sigla serif">SimulaContrato</span>
        <span class="marca-orgao">Engenharia · LC 214/2025</span>
      </a>
      <nav class="cabecalho-nav" aria-label="Navegação principal">${links}</nav>
      <div class="sessao">
        <div>
          <div class="sessao-nome">${esc(u.nome)}</div>
          <div class="sessao-papel">${esc(segundo || '')}</div>
        </div>
        <button class="btn btn-fantasma btn-pequeno" data-acao="sair">Sair</button>
      </div>
    </div>
  </header>`;
}

function shell(ativo, conteudo) {
  return `${cabecalho(ativo)}
  <main class="conteudo" id="conteudo">${conteudo}</main>`;
}

NUCLEO.podeEditar = function () {
  const p = NUCLEO.estado.papel;
  return !!(p && p.edita);
};

NUCLEO.podeParametros = function () {
  const p = NUCLEO.estado.papel;
  return !!(p && p.parametros);
};

/* ------------------------------- rotas ---------------------------------- */

function parseRota() {
  const h = (location.hash || '#/painel').replace(/^#/, '');
  const partes = h.split('/').filter(Boolean);
  return { nome: partes[0] || 'painel', arg: partes[1] || null, arg2: partes[2] || null };
}

function ir(hash) {
  if (location.hash === hash) return NUCLEO.rotear();
  location.hash = hash;
}

NUCLEO.ir = ir;
NUCLEO.api = api;
NUCLEO.fmt = fmt;
NUCLEO.esc = esc;

/* Peças de composição usadas pelos módulos (contrato, institutos, saída).
   Sem esta ponte, cada módulo teria de reimplementar o cromo do processo. */
NUCLEO.shell = shell;
NUCLEO.cabecalho = cabecalho;
NUCLEO.folha = folha;
NUCLEO.secao = secao;
NUCLEO.carimbo = carimbo;
NUCLEO.tabela = tabela;
NUCLEO.ficha = ficha;
NUCLEO.metricas = metricas;
NUCLEO.campo = campo;
NUCLEO.vazio = vazio;
NUCLEO.avisoLinha = avisoLinha;
NUCLEO.selo = selo;
NUCLEO.etiqueta = etiqueta;
NUCLEO.avisar = avisar;
NUCLEO.explica = explica;
NUCLEO.ajudaBtn = ajudaBtn;

/* ------------------------------- login ---------------------------------- */

function telaLogin(msg) {
  const contas = [
    { email: 'admin@simulatrib.com.br', senha: 'Admin@2026', nome: 'Administrador', papel: 'administra e edita parâmetros' },
    { email: 'gestor@simulatrib.com.br', senha: 'Gestor@2026', nome: 'Gestor', papel: 'edita o acervo' },
    { email: 'orcamentista@simulatrib.com.br', senha: 'Orcamento@2026', nome: 'Orçamentista', papel: 'instrui planilha e BDI' },
    { email: 'juridico@simulatrib.com.br', senha: 'Juridico@2026', nome: 'Jurídico', papel: 'lê e opina' },
    { email: 'controle@simulatrib.com.br', senha: 'Controle@2026', nome: 'Controle interno', papel: 'somente leitura' },
    { email: 'contratada@simulatrib.com.br', senha: 'Contratada@2026', nome: 'Contratada', papel: 'só o próprio contrato' }
  ];

  document.getElementById('app').innerHTML = `
  <div class="login">
    <div class="login-capa">
      <div>
        <div class="rotulo">Universidade do Estado do Amazonas · Prefeitura Universitária</div>
        <h1>O contrato, a reforma e a conta que se defende.</h1>
        <p>Verificação de reequilíbrio econômico-financeiro, revisão, reajuste, repactuação e aditivo — com memória de cálculo auditável e parecer em Word e PDF.</p>
      </div>
      <div class="login-equacao">
        <div class="rotulo" style="color:#93a49d;margin-bottom:10px">A equação que o sistema protege</div>
        <div class="login-equacao-linha"><span>BDI = [(1+AC+S+R+G)(1+DF)(1+L)] ÷ (1−I) − 1</span><b>TCU 2.622/2013</b></div>
        <div class="login-equacao-linha"><span>2026 · PIS 0,65 + COFINS 3,00 + ISS 5,00</span><b>23,48%</b></div>
        <div class="login-equacao-linha"><span>2027 · CBS 10,40 + IBS 0,10 + ISS 5,00</span><b>33,49%</b></div>
        <div class="login-equacao-linha"><span>2027 · CBS 6,2712 com redutor de 39,70%</span><b>27,27%</b></div>
      </div>
      <div class="login-pe">Ferramenta de apoio à instrução. Não substitui parecer jurídico, apuração fiscal nem decisão da autoridade competente.</div>
    </div>
    <div class="login-form">
      <form class="login-caixa" id="form-login">
        <h2 class="serif">Entrar nos autos</h2>
        <p class="pequeno mudo mb">Acesso restrito ao órgão contratante e à contratada do contrato.</p>
        ${msg ? avisoLinha(esc(msg), 'erro') : ''}
        ${campo({ nome: 'email', rotulo: 'E-mail institucional', tipo: 'email', valor: '', dica: '' })}
        ${campo({ nome: 'senha', rotulo: 'Senha', tipo: 'password' })}
        <button class="btn btn-largo mt" type="submit">Entrar</button>
        <div class="contas">
          <div class="rotulo" style="margin-bottom:6px">Contas de demonstração</div>
          ${contas.map((c) => `<button type="button" class="conta" data-email="${attr(c.email)}" data-senha="${attr(c.senha)}">
            <span>${esc(c.nome)}</span><span class="conta-papel">${esc(c.papel)}</span>
          </button>`).join('')}
        </div>
      </form>
    </div>
  </div>`;

  document.getElementById('form-login').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    try {
      const r = await api('POST', '/api/login', { email: f.get('email'), senha: f.get('senha') });
      NUCLEO.estado.usuario = r.usuario;
      await NUCLEO.carregarPapel();
      ir('#/painel');
      NUCLEO.rotear();
    } catch (e) {
      telaLogin(e.message);
    }
  });

  document.querySelectorAll('.conta').forEach((b) => b.addEventListener('click', () => {
    document.querySelector('[name="email"]').value = b.dataset.email;
    document.querySelector('[name="senha"]').value = b.dataset.senha;
    document.getElementById('form-login').requestSubmit();
  }));
}

NUCLEO.carregarPapel = async function () {
  const r = await api('GET', '/api/me');
  NUCLEO.estado.usuario = r.usuario;
  NUCLEO.estado.papel = r.papel;
};

/* ------------------------------- painel --------------------------------- */

NUCLEO.views.painel = async function () {
  const ano = new Date().getFullYear() >= 2027 ? 2027 : 2027;
  const d = await api('GET', `/api/painel?anoRef=${ano}`);
  const t = d.totais;
  const classes = NUCLEO.estado.meta.classes;

  const linhas = d.itens.map((i) => [
    `<span class="mono pequeno">${esc(i.numero || '—')}</span>`,
    `<div class="titulo">${esc(i.nome)}</div><div class="sub">${esc(i.orgao || '')}${i.unidade ? ' · ' + esc(i.unidade) : ''}</div>`,
    `<div>${esc(i.contratada || '—')}</div><div class="sub">${esc((NUCLEO.estado.meta.regimes.find((r) => r.id === i.regime) || {}).nome || '')}</div>`,
    `<span class="mono">${fmt.brlCurto(i.saldo)}</span>`,
    `<span class="mono ${fmt.sinal(i.pleitoRs)}">${fmt.brlCurto(i.pleitoRs)}</span>`,
    `${etiqueta(i.veredito, rotuloCurto[i.veredito] || i.veredito)}${i.pendencias ? `<div class="mini fraco" style="margin-top:4px">${i.pendencias} pendência(s)</div>` : ''}`
  ]);

  return shell('#/painel', `
    <div class="entre mb" style="margin-bottom:14px">
      <div>
        <div class="rotulo">Livro de registro · exercício ${ano}</div>
        <h1 class="serif" style="font-size:27px;letter-spacing:-.015em;margin-top:4px">Carteira de contratos</h1>
      </div>
      <label class="interruptor">
        <input type="checkbox" id="interruptor-explica" ${NUCLEO.estado.explicacoes ? 'checked' : ''}>
        <span class="interruptor-trilho"></span>
        <span>Explicações</span>
      </label>
    </div>

    ${folha(`
      <div class="registro">
        <div><div class="num-rotulo">Contratos</div><div class="num-grande">${t.contratos}</div><div class="mini mudo">em acompanhamento</div></div>
        <div><div class="num-rotulo">Saldo a executar</div><div class="num-grande">${fmt.brlCurto(t.saldo)}</div><div class="mini mudo">a partir de 01/2027</div></div>
        <div><div class="num-rotulo">Efeito líquido somado</div><div class="num-grande ${fmt.sinal(t.pleito)}">${fmt.brlCurto(t.pleito)}</div><div class="mini mudo">direto menos crédito</div></div>
        <div><div class="num-rotulo">Pendências de instrução</div><div class="num-grande">${t.pendencias}</div><div class="mini mudo">documentos e dados</div></div>
      </div>
      <div style="display:flex;gap:18px;flex-wrap:wrap;margin-top:16px;padding-top:14px;border-top:1px solid var(--filete-fraco)">
        ${classes.map((c) => `<span class="mini mudo"><b class="mono" style="color:var(--tinta)">${t.porClasse[c.chave] || 0}</b> ${esc(c.titulo)}</span>`).join('')}
      </div>
    `)}

    <div class="mt-g entre" style="margin-bottom:8px">
      <h2 class="serif" style="font-size:19px">Registro por contrato</h2>
      <a class="btn btn-claro btn-pequeno" href="#/contratos">Ver cadastro completo</a>
    </div>
    ${folha(d.itens.length ? `
      <div class="grade-lista">
        ${d.itens.map((i) => `
          <a class="linha-registro" href="#/contrato/${i.id}/verificacao">
            <span class="mono pequeno">${esc(i.numero || '—')}</span>
            <span><span class="titulo">${esc(i.nome)}</span><span class="sub" style="display:block">${esc(i.orgao || '')}${i.unidade ? ' · ' + esc(i.unidade) : ''}</span></span>
            <span class="col-oculta"><span class="pequeno">${esc(i.contratada || '—')}</span><span class="sub" style="display:block">${esc((NUCLEO.estado.meta.regimes.find((r) => r.id === i.regime) || {}).nome || '')}</span></span>
            <span class="mono agora col-oculta">${fmt.brlCurto(i.saldo)}</span>
            <span class="mono agora ${fmt.sinal(i.pleitoRs)}">${fmt.brlCurto(i.pleitoRs)}</span>
            <span>${etiqueta(i.veredito, rotuloCurto[i.veredito] || i.veredito)}</span>
          </a>`).join('')}
      </div>
    ` : vazio('Nenhum contrato no acervo', 'Cadastre o primeiro contrato para começar a instruir.', '<div class="mt"><a class="btn" href="#/contratos">Cadastrar contrato</a></div>'))}
  `);
};

/* ------------------------------ contratos ------------------------------- */

NUCLEO.views.contratos = async function () {
  const lista = await api('GET', '/api/contratos');
  const linhas = lista.map((c) => [
    `<span class="mono pequeno">${esc(c.numero || '—')}</span>`,
    `<a href="#/contrato/${c.id}/dados" class="titulo">${esc(c.nome)}</a><div class="sub">${esc(c.processo || 'sem processo')}</div>`,
    `<div>${esc(c.empresa ? c.empresa.razaoSocial : '—')}</div><div class="sub">${esc((NUCLEO.estado.meta.regimes.find((r) => r.id === (c.empresa && c.empresa.regime)) || {}).nome || '')}</div>`,
    `<span class="mono">${fmt.brlCurto(c.valorAtual)}</span>`,
    `<span class="pequeno">${fmt.data(c.dataInicio)} → ${fmt.data(c.dataFim)}</span>`,
    `${etiqueta(c.status === 'ativo' ? 'sem' : 'inconclusivo', c.status || '—')}`
  ]);

  return shell('#/contratos', `
    <div class="entre mb">
      <div>
        <div class="rotulo">Acervo</div>
        <h1 class="serif" style="font-size:27px;margin-top:4px">Contratos</h1>
      </div>
      ${NUCLEO.podeEditar() ? '<button class="btn" data-acao="novo-contrato">Novo contrato</button>' : ''}
    </div>
    ${folha(lista.length ? tabela(
      [{ rotulo: 'Número' }, { rotulo: 'Objeto' }, { rotulo: 'Contratada' }, { rotulo: 'Valor atual', num: true }, { rotulo: 'Vigência' }, { rotulo: 'Situação' }],
      linhas, { ficha: true }
    ) : vazio('Nenhum contrato cadastrado', 'O acervo começa com o cadastro do contrato e da proposta vencedora.'))}
  `);
};

/* ------------------------------- empresas ------------------------------- */

NUCLEO.views.empresas = async function () {
  const lista = await api('GET', '/api/empresas');
  const regimes = NUCLEO.estado.meta.regimes.map((r) => ({ valor: r.id, rotulo: r.nome }));

  const linhas = lista.map((e) => [
    `<span class="titulo">${esc(e.razaoSocial)}</span>`,
    `<span class="mono pequeno">${esc(e.cnpj || '—')}</span>`,
    `<span class="pequeno">${esc(e.municipio || '')}${e.uf ? '/' + esc(e.uf) : ''}</span>`,
    `<span class="pequeno">${esc((NUCLEO.estado.meta.regimes.find((r) => r.id === e.regime) || {}).nome || e.regime)}</span>`,
    `<span class="mono agora">${fmt.pctp(e.insumosPct || 0, 0)}</span>`,
    `<span class="mono agora">${e.contratos || 0}</span>`,
    `<span class="quebra"><button class="btn btn-claro btn-pequeno" data-editar-empresa="${e.id}">Editar</button>
      ${NUCLEO.podeEditar() ? `<button class="btn btn-perigo btn-pequeno" data-excluir-empresa="${e.id}">Excluir</button>` : ''}</span>`
  ]);

  return shell('#/empresas', `
    <div class="entre mb">
      <div>
        <div class="rotulo">Cadastro</div>
        <h1 class="serif" style="font-size:27px;margin-top:4px">Empresas contratadas</h1>
      </div>
      ${NUCLEO.podeEditar() ? '<button class="btn" data-acao="nova-empresa">Nova empresa</button>' : ''}
    </div>
    ${folha(lista.length ? tabela(
      [{ rotulo: 'Razão social' }, { rotulo: 'CNPJ' }, { rotulo: 'Município' }, { rotulo: 'Regime' }, { rotulo: 'Insumos', num: true }, { rotulo: 'Contratos', num: true }, { rotulo: '' }],
      linhas, { ficha: true }
    ) : vazio('Nenhuma empresa cadastrada', 'A empresa é a contraparte do contrato e define o regime tributário da equação original.'))}
  `);
};

NUCLEO.formEmpresa = function (empresa) {
  const e = empresa || {};
  return `
    <form id="form-empresa" class="folha">
      <div class="rotulo mb">${e.id ? 'Editar empresa' : 'Nova empresa'}</div>
      <div class="grade grade-2">
        ${campo({ nome: 'razaoSocial', rotulo: 'Razão social', valor: e.razaoSocial || '', ajuda: { t: 'Razão social', d: 'Nome empresarial da contratada, como consta do contrato social.', ex: 'Construtora Rio Negro Ltda' } })}
        ${campo({ nome: 'cnpj', rotulo: 'CNPJ', valor: e.cnpj || '', dica: 'Validado nos dois dígitos verificadores.', ajuda: { t: 'CNPJ', d: 'Identifica a empresa. O sistema recusa CNPJ repetido dentro do acervo visível.', ex: '04.252.011/0001-10' } })}
        ${campo({ nome: 'municipio', rotulo: 'Município', valor: e.municipio || '' })}
        ${campo({ nome: 'uf', rotulo: 'UF', valor: e.uf || '', maxlength: 2 })}
        ${campo({ nome: 'regime', rotulo: 'Regime tributário', tipo: 'select', valor: e.regime || 'presumido', opcoes: NUCLEO.estado.meta.regimes.map((r) => ({ valor: r.id, rotulo: r.nome })), ajuda: { t: 'Regime tributário', d: 'Define a carga sobre a receita na equação original. Presumido é cumulativo (PIS 0,65 + COFINS 3,00); Real é não cumulativo; Simples tem DAS e não entra no redutor como fornecedor.', ex: 'Lucro Presumido em obra: I de 8,65% (PIS, COFINS e ISS).' } })}
        ${campo({ nome: 'atividade', rotulo: 'Atividade', valor: e.atividade || '' })}
        ${campo({ nome: 'insumosPct', rotulo: 'Insumos (% da receita)', tipo: 'number', passo: '0.01', valor: e.insumosPct == null ? '' : e.insumosPct, dica: 'Base do crédito de CBS/IBS.', ajuda: { t: 'Insumos', d: 'Parcela da receita gasta em materiais e serviços que geram crédito. Em obra típica fica entre 35% e 50%.', ex: '45% de insumos sobre R$ 100 de receita = R$ 45 de base de crédito.' } })}
        ${campo({ nome: 'faturamentoAnual', rotulo: 'Faturamento anual (R$)', tipo: 'number', passo: '0.01', valor: e.faturamentoAnual == null ? '' : e.faturamentoAnual })}
      </div>
      <div class="btn-grupo mt">
        <button class="btn" type="submit">Salvar</button>
        <button class="btn btn-claro" type="button" data-acao="cancelar">Cancelar</button>
      </div>
    </form>`;
};

NUCLEO.abrirFormEmpresa = function (empresa) {
  const alvo = document.getElementById('conteudo');
  const div = document.createElement('div');
  div.innerHTML = NUCLEO.formEmpresa(empresa);
  const form = div.firstElementChild;
  form.style.marginTop = '18px';
  alvo.appendChild(form);
  form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  form.querySelector('[data-acao="cancelar"]').addEventListener('click', () => form.remove());
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = new FormData(form);
    const corpo = {
      razaoSocial: f.get('razaoSocial'), cnpj: f.get('cnpj'), municipio: f.get('municipio'),
      uf: f.get('uf'), regime: f.get('regime'), atividade: f.get('atividade'),
      insumosPct: f.get('insumosPct'), faturamentoAnual: f.get('faturamentoAnual')
    };
    try {
      if (empresa && empresa.id) await api('PUT', `/api/empresas/${empresa.id}`, corpo);
      else await api('POST', '/api/empresas', corpo);
      avisar('Empresa salva.');
      NUCLEO.rotear();
    } catch (e) { avisar(e.message, true); }
  });
};

/* ------------------------------ parâmetros ------------------------------ */

NUCLEO.views.parametros = async function () {
  const d = await api('GET', '/api/parametros');
  const pode = d.podeEditar;

  const grupos = d.grupos.map((g) => {
    const itens = d.catalogo.filter((p) => p.grupo === g.id);
    if (!itens.length) return '';
    const linhas = itens.map((p) => [
      `<span class="titulo">${esc(p.rotulo)}</span><div class="sub">${esc(p.norma || '')}${p.artigo ? ' · ' + esc(p.artigo) : ''}</div>`,
      `<span class="mono">${p.unidade === 'data' ? fmt.data(p.valor) : p.unidade === '%' ? fmt.pctp(p.valor, 4) : p.unidade === 'R$' ? fmt.brl(p.valor, 0) : fmt.num(p.valor, 2) + ' ' + esc(p.unidade || '')}</span>`,
      `<span class="pequeno mudo">${esc(p.vigencia || '—')}</span>`,
      `<span class="mono pequeno">v${p.versao}</span>`,
      `<span class="pequeno">${esc(p.consultadoEm || '—')}</span>`,
      pode ? `<button class="btn btn-claro btn-pequeno" data-editar-param="${p.id}">Nova versão</button>` : '<span class="mini fraco">somente leitura</span>'
    ]);

    return secao(g.nome, '', tabela(
      [{ rotulo: 'Parâmetro' }, { rotulo: 'Valor', num: true }, { rotulo: 'Vigência' }, { rotulo: 'Versão' }, { rotulo: 'Consultado' }, { rotulo: '' }],
      linhas, { ficha: true, fina: true }
    ), { sub: '' });
  }).join('');

  return shell('#/parametros', `
    <div class="mb">
      <div class="rotulo">Prova de que nada é número solto</div>
      <h1 class="serif" style="font-size:27px;margin-top:4px">Parâmetros versionados</h1>
      <p class="pequeno mudo" style="max-width:70ch;margin-top:8px">Cada alíquota, redutor, prazo e limite guarda norma, artigo, vigência, data de consulta e versão. Editar não sobrescreve: cria versão nova, para que a simulação de ontem continue reproduzível. ${pode ? '' : 'Seu perfil consulta, não altera.'}</p>
    </div>
    ${folha(grupos)}
    ${folha(`<div class="rotulo mb">Premissas a confirmar</div>
      ${avisoLinha('Base do redutor: 10,40% × (1 − 39,70%) = 6,2712%. A leitura sobre a CBS de referência (10,50%) daria ≈ 6,33% — diferença de 0,06 p.p. a confirmar na regulamentação.', 'alerta', '01')}
      ${avisoLinha('Alíquotas e redutores de 2028 em diante dependem de fixação anual. O sistema os trata como cenário, não como certeza.', 'alerta', '02')}
      ${avisoLinha('Referencial definitivo do TCU para BDI de obras e adequação de SINAPI/SICRO ao custo líquido de tributos recuperáveis seguem em discussão.', 'alerta', '03')}
    `)}
  `);
};

NUCLEO.abrirFormParametro = function (id) {
  const p = NUCLEO.estado.parametros.find((x) => String(x.id) === String(id));
  if (!p) return;
  const alvo = document.getElementById('conteudo');
  const div = document.createElement('div');
  div.innerHTML = `<form id="form-param" class="folha" style="margin-top:18px">
    <div class="rotulo mb">Nova versão de parâmetro</div>
    <div class="serie" style="font-family:var(--serif);font-size:17px;margin-bottom:10px">${esc(p.rotulo)}</div>
    ${ficha([['Valor atual', p.unidade === 'data' ? fmt.data(p.valor) : `${fmt.num(p.valor, 4)} ${esc(p.unidade || '')}`], ['Norma', `${esc(p.norma || '')} ${esc(p.artigo || '')}`], ['Versão', `v${p.versao}`]])}
    <div class="grade grade-2 mt">
      ${campo({ nome: 'valor', rotulo: 'Novo valor', tipo: 'number', passo: '0.0001', valor: p.unidade === 'data' ? '' : p.valor, desabilitado: p.unidade === 'data' })}
      ${p.unidade === 'data' ? campo({ nome: 'data', rotulo: 'Nova data', tipo: 'date', valor: p.valor }) : ''}
    </div>
    ${campo({ nome: 'motivo', rotulo: 'Motivo da alteração', tipo: 'textarea', linhas: 2, dica: 'Obrigatório. É o que sustenta a trilha de auditoria.' })}
    <div class="btn-grupo mt">
      <button class="btn" type="submit">Gravar nova versão</button>
      <button class="btn btn-claro" type="button" data-acao="cancelar">Cancelar</button>
    </div>
  </form>`;
  const form = div.firstElementChild;
  alvo.appendChild(form);
  form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  form.querySelector('[data-acao="cancelar"]').addEventListener('click', () => form.remove());
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = new FormData(form);
    try {
      await api('PUT', `/api/parametros/${p.id}`, {
        valor: f.get('valor'), data: f.get('data') || null, motivo: f.get('motivo')
      });
      avisar('Nova versão gravada. A anterior segue disponível para auditoria.');
      NUCLEO.rotear();
    } catch (e) { avisar(e.message, true); }
  });
};

/* ------------------------------- usuários ------------------------------- */

NUCLEO.views.usuarios = async function () {
  const lista = await api('GET', '/api/usuarios');
  const papeis = NUCLEO.estado.meta.papeis;
  const linhas = lista.map((u) => [
    `<span class="titulo">${esc(u.nome)}</span>`,
    `<span class="mono pequeno">${esc(u.email)}</span>`,
    `<span class="pequeno">${esc((papeis.find((p) => p.id === u.papel) || {}).nome || u.papel)}</span>`,
    `<span class="pequeno">${esc(u.unidade || '—')}</span>`,
    `<span>${etiqueta(u.ativo ? 'sem' : 'inconclusivo', u.ativo ? 'ativo' : 'inativo')}</span>`
  ]);
  return shell('#/usuarios', `
    <div class="mb"><div class="rotulo">Governança</div><h1 class="serif" style="font-size:27px;margin-top:4px">Usuários e perfis</h1></div>
    ${folha(tabela([{ rotulo: 'Nome' }, { rotulo: 'E-mail' }, { rotulo: 'Perfil' }, { rotulo: 'Unidade' }, { rotulo: 'Situação' }], linhas, { ficha: true }))}
    ${folha(`<div class="rotulo mb">O que cada perfil pode</div>
      ${tabela([{ rotulo: 'Perfil' }, { rotulo: 'Vê' }, { rotulo: 'Escreve' }, { rotulo: 'Parâmetros' }],
        papeis.map((p) => [`<span class="pequeno forte">${esc(p.nome)}</span>`, p.veTudo ? 'todo o acervo' : 'só o próprio contrato', p.edita ? 'sim' : 'não', p.parametros ? 'sim' : 'não']),
        { fina: true, compacta: true })}`)}
  `);
};

/* --------------------------------- guia --------------------------------- */

NUCLEO.views.guia = async function () {
  const g = NUCLEO.estado.meta.glossario || [];
  const uea = await api('GET', '/api/uea');

  return shell('#/guia', `
    <div class="mb">
      <div class="rotulo">Operação autossuficiente</div>
      <h1 class="serif" style="font-size:27px;margin-top:4px">Guia e glossário</h1>
      <p class="pequeno mudo" style="max-width:70ch;margin-top:8px">${g.length} termos explicados e o roteiro de instrução em ${uea.fases.reduce((s, f) => s + f.passos.length, 0)} passos. Serve para quem nunca abriu um processo de reequilíbrio — e para quem já abriu muitos.</p>
    </div>

    ${folha(`
      <div class="flex mb" style="gap:10px">
        <input class="campo-entrada" id="busca-glossario" placeholder="Buscar termo: CBS, BDI, split payment, álea..." style="flex:1">
      </div>
      <div id="lista-glossario" class="grade-lista">
        ${g.map((t) => `<div class="glossario-item" data-busca="${attr((t.termo + ' ' + (t.definicao || '')).toLowerCase())}" style="padding:10px 0;border-bottom:1px solid var(--filete-fraco)">
          <div class="forte">${esc(t.termo)}</div>
          <div class="pequeno" style="color:var(--tinta-2)">${esc(t.definicao || '')}</div>
          ${t.exemplo ? `<div class="mini mudo" style="margin-top:3px">Exemplo: ${esc(t.exemplo)}</div>` : ''}
        </div>`).join('')}
      </div>
    `)}

    <div class="mt-g"><h2 class="serif" style="font-size:19px;margin-bottom:10px">Roteiro de instrução</h2></div>
    ${folha(uea.fases.map((f, i) => `
      <div style="margin-bottom:22px">
        <div class="rotulo">Fase ${i + 1} · ${esc(f.nome)}</div>
        ${f.passos.map((p) => `<div class="pendencia">
          <span class="pendencia-tipo">${esc(p.numero || '')}</span>
          <div><div class="forte pequeno">${esc(p.titulo)}</div>
          <div class="mini mudo">${esc(p.descricao || '')}</div>
          ${p.base ? `<div class="mini fraco" style="margin-top:2px">${esc(p.base)}</div>` : ''}</div>
        </div>`).join('')}
      </div>`).join('') + `
      <div class="mini fraco">O roteiro é checklist de apoio: não substitui a tramitação no processo oficial do órgão.</div>`)}
  `);
};

/* ------------------------------- auditoria ------------------------------ */

NUCLEO.views.auditoria = async function () {
  const lista = await api('GET', '/api/auditoria?limite=120');
  const linhas = lista.map((a) => [
    `<span class="mono pequeno">${fmt.dataHora(a.criadoEm)}</span>`,
    `<span class="pequeno">${esc(a.usuario)}</span>`,
    `<span class="mono pequeno">${esc(a.entidade)}${a.entidadeId ? ' #' + a.entidadeId : ''}</span>`,
    `<span class="pequeno">${esc(a.acao)}</span>`,
    `<span class="pequeno mudo">${esc(a.detalhe || '')}</span>`
  ]);
  return shell('', `
    <div class="mb"><div class="rotulo">Controle interno</div><h1 class="serif" style="font-size:27px;margin-top:4px">Trilha de auditoria</h1></div>
    ${folha(linhas.length ? tabela([{ rotulo: 'Quando' }, { rotulo: 'Quem' }, { rotulo: 'Objeto' }, { rotulo: 'Ação' }, { rotulo: 'Detalhe' }], linhas, { ficha: true, fina: true }) : vazio('Sem registros', 'A trilha começa na primeira alteração.'))}
  `);
};

/* -------------------------------- roteador ------------------------------ */

NUCLEO.rotear = async function () {
  fecharPopover();
  const r = parseRota();
  const app = document.getElementById('app');
  try {
    if (!NUCLEO.estado.usuario) {
      const me = await api('GET', '/api/me').catch(() => null);
      if (!me) return telaLogin();
      NUCLEO.estado.usuario = me.usuario;
      NUCLEO.estado.papel = me.papel;
    }
    if (!NUCLEO.estado.meta) NUCLEO.estado.meta = await api('GET', '/api/meta');

    let html;
    if (r.nome === 'contrato') {
      html = await window.CONTRATO.abrir(Number(r.arg), r.arg2 || 'dados');
    } else if (r.nome === 'parametros') {
      const d = await api('GET', '/api/parametros');
      NUCLEO.estado.parametros = d.catalogo;
      html = await NUCLEO.views.parametros();
    } else if (r.nome === 'usuarios') {
      html = await NUCLEO.views.usuarios();
    } else if (r.nome === 'auditoria') {
      html = await NUCLEO.views.auditoria();
    } else if (NUCLEO.views[r.nome]) {
      html = await NUCLEO.views[r.nome]();
    } else {
      html = await NUCLEO.views.painel();
    }
    app.innerHTML = html;
    window.scrollTo(0, 0);
    NUCLEO.ligar(app);
  } catch (e) {
    if (e.status === 401) return telaLogin('Sessão expirada.');
    app.innerHTML = shell('', folha(vazio('Não foi possível abrir esta folha', e.message)));
  }
};

/* ------------------------------- eventos -------------------------------- */

NUCLEO.ligar = function (raiz) {
  raiz.querySelectorAll('[data-acao="sair"]').forEach((b) => b.addEventListener('click', async () => {
    await api('POST', '/api/logout');
    NUCLEO.estado.usuario = null;
    NUCLEO.estado.meta = null;
    telaLogin();
  }));

  raiz.querySelectorAll('[data-acao="novo-contrato"]').forEach((b) => b.addEventListener('click', () => window.CONTRATO.novo()));
  raiz.querySelectorAll('[data-acao="nova-empresa"]').forEach((b) => b.addEventListener('click', () => NUCLEO.abrirFormEmpresa(null)));
  raiz.querySelectorAll('[data-editar-empresa]').forEach((b) => b.addEventListener('click', async () => {
    const lista = await api('GET', '/api/empresas');
    NUCLEO.abrirFormEmpresa(lista.find((e) => String(e.id) === b.dataset.editarEmpresa));
  }));
  raiz.querySelectorAll('[data-excluir-empresa]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Excluir esta empresa? A ação não pode ser desfeita.')) return;
    try { await api('DELETE', `/api/empresas/${b.dataset.excluirEmpresa}`); avisar('Empresa excluída.'); NUCLEO.rotear(); }
    catch (e) { avisar(e.message, true); }
  }));
  raiz.querySelectorAll('[data-editar-param]').forEach((b) => b.addEventListener('click', () => NUCLEO.abrirFormParametro(b.dataset.editarParam)));

  const inter = raiz.querySelector('#interruptor-explica');
  if (inter) inter.addEventListener('change', () => {
    NUCLEO.estado.explicacoes = inter.checked;
    localStorage.setItem('autos.explicacoes', inter.checked ? '1' : '0');
    document.body.classList.toggle('sem-explica', !inter.checked);
  });

  const busca = raiz.querySelector('#busca-glossario');
  if (busca) busca.addEventListener('input', () => {
    const q = busca.value.toLowerCase().trim();
    raiz.querySelectorAll('.glossario-item').forEach((el) => {
      el.style.display = !q || el.dataset.busca.includes(q) ? '' : 'none';
    });
  });

  raiz.querySelectorAll('.ajuda').forEach((b) => b.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const aberto = b.getAttribute('aria-expanded') === 'true';
    fecharPopover();
    if (!aberto) abrirPopover(b);
  }));
};

document.addEventListener('click', (ev) => {
  if (!ev.target.closest('.ajuda') && !ev.target.closest('#pop')) fecharPopover();
});
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') fecharPopover(); });
window.addEventListener('resize', fecharPopover);
window.addEventListener('hashchange', () => NUCLEO.rotear());

/* -------------------------------- início -------------------------------- */

NUCLEO.iniciar = async function () {
  document.body.classList.toggle('sem-explica', !NUCLEO.estado.explicacoes);
  await NUCLEO.rotear();
};
