'use strict';
/* =========================================================================
   Núcleo — shell, ícones, rotas, componentes e telas de acervo
   -------------------------------------------------------------------------
   Tudo que não é cálculo vive aqui: barra lateral, topo, busca global, cartão,
   seção, veredito, tabela, campo de formulário, ajuda "?" e o roteador por
   hash.

   Regra de composição: os módulos (contrato, institutos, saída) registram
   abas em NUCLEO.abas; o núcleo não conhece o conteúdo delas.
   ========================================================================= */

const NUCLEO = window.NUCLEO = {
  estado: {
    usuario: null,
    papel: null,
    meta: null,
    explicacoes: localStorage.getItem('autos.explicacoes') !== '0',
    anoPainel: Number(localStorage.getItem('autos.anoPainel')) || 2027,
    cache: new Map()
  },
  abas: {},
  views: {}
};

/* ------------------------------ utilidades ------------------------------ */

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const attr = (s) => esc(s).replace(/`/g, '&#96;');

/* Normaliza para busca: minúsculas e sem acento. */
const semAcento = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/* O glossário vem da API como dicionário { chave: { t, d, ex } }; a tela
   trabalha com lista. Normalizar aqui evita repetir a conversão em cada uso. */
function glossarioLista() {
  const g = NUCLEO.estado.meta && NUCLEO.estado.meta.glossario;
  if (Array.isArray(g)) return g;
  if (!g || typeof g !== 'object') return [];
  return Object.entries(g).map(([chave, v]) => ({
    chave,
    termo: v.t || v.termo || chave,
    definicao: v.d || v.definicao || '',
    exemplo: v.ex || v.exemplo || ''
  }));
}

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
  /* Eixo de gráfico: compacto, sem símbolo, para caber na margem. */
  eixoRs(v) {
    const n = Number(v) || 0;
    const abs = Math.abs(n);
    const sinal = n < 0 ? '\u2212' : '';
    if (abs >= 1e6) return `${sinal}${(abs / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
    if (abs >= 1e3) return `${sinal}${Math.round(abs / 1e3).toLocaleString('pt-BR')} mil`;
    return `${sinal}${Math.round(abs).toLocaleString('pt-BR')}`;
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

/* Rótulo de coluna estreita: no registro e nas fichas o veredito inteiro não
   cabe, e abreviar é melhor do que quebrar em quatro linhas. */
const rotuloCurto = {
  mais: 'Para mais',
  menos: 'Para menos',
  sem: 'Sem desequilíbrio',
  inconclusivo: 'Inconclusivo'
};

function iniciais(nome) {
  const partes = String(nome || '?').trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return '?';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

/* ------------------------------- ícones --------------------------------- */
/* Traço de 1.8 px, 24×24, sem preenchimento — o vocabulário da referência. */

const ICONES = {
  painel: '<rect x="3" y="3" width="7" height="9" rx="1.6"/><rect x="14" y="3" width="7" height="5" rx="1.6"/><rect x="14" y="12" width="7" height="9" rx="1.6"/><rect x="3" y="16" width="7" height="5" rx="1.6"/>',
  contratos: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/>',
  empresas: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/><path d="M16 9h2a2 2 0 0 1 2 2v10"/><path d="M2 21h20"/><path d="M8 7h4M8 11h4M8 15h4"/>',
  parametros: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  usuarios: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  auditoria: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  guia: '<path d="M2 5h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 5h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/>',
  simulador: '<rect x="4" y="2" width="16" height="20" rx="2.5"/><path d="M8 6h8"/><path d="M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h.01M12 19h.01M16 19h.01"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  sair: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  seta: '<path d="m9 18 6-6-6-6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  alerta: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  carteira: '<path d="M20 7H5a2 2 0 0 1 0-4h13v4"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1H5"/><path d="M16 13h.01"/>',
  tendencia: '<path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  documento: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  planilha: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  calendario: '<rect x="3" y="4" width="18" height="18" rx="2.5"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  grafico: '<path d="M3 3v18h18"/><path d="M7 16v-5M12 16V8M17 16v-8"/>',
  lista: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  verificacao: '<circle cx="12" cy="12" r="10"/><path d="m8 12 3 3 5-6"/>',
  revisao: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>',
  reajuste: '<path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  repactuacao: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  aditivo: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M12 18v-6M9 15h6"/>',
  parecer: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="m9 15 2 2 4-4"/>',
  medicoes: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  cenarios: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  processo: '<rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/><path d="M10 6.5h4a3 3 0 0 1 3 3V14"/>',
  pasta: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9L9.9 4.1A2 2 0 0 0 8.2 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/>',
  raio: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pontos: '<circle cx="12" cy="5" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="1.5" fill="currentColor" stroke="none"/>',
  usuario: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  estrela: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>'
};

function ic(nome, tam = 18) {
  const d = ICONES[nome] || '';
  return `<svg width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
}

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
  const num = numero ? `<span class="secao-num">${esc(numero)}</span>` : '';
  return `<section class="secao">
    <h2 class="secao-titulo">${num}${esc(titulo)}${ajudaHtml}</h2>
    ${sub}
    ${conteudo}
  </section>`;
}

function carimbo(classe, valor, nota, rotulo) {
  return `<div class="carimbo ${esc(classe)}" role="status">
    <span class="carimbo-classe">${esc(rotulo || rotuloClasse[classe] || classe)}</span>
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
    const attrs = !Array.isArray(linha) && linha.href ? ` data-href="${attr(linha.href)}"` : '';
    return `<tr${attrs}>${cels.map((cel, i) => `<td class="${colunas[i] && colunas[i].num ? 'num' : ''}" data-rotulo="${attr(colunas[i] ? colunas[i].rotulo : '')}">${cel}</td>`).join('')}</tr>`;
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
      <input type="checkbox" name="${o.nome}" ${valor ? 'checked' : ''} style="margin-top:3px;width:17px;height:17px">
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

/* ------------------------------- gráficos ------------------------------- */

function passoBonito(x) {
  if (!(x > 0) || !Number.isFinite(x)) return 1;
  const mag = Math.pow(10, Math.floor(Math.log10(x)));
  const f = x / mag;
  const passo = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return passo * mag;
}

/**
 * Gráfico de linha da carteira (série anual). Área com gradiente azul, linha
 * cheia, linha tracejada na média e destaque no exercício selecionado.
 */
function graficoLinha(serie, anoRef) {
  const W = 700, H = 240, L = 62, R = 20, T = 26, B = 34;
  const dados = (serie || []).map((s) => ({ ano: Number(s.ano), v: Number(s.pleito) || 0 }));
  if (!dados.length) return '';
  const vals = dados.map((d) => d.v);
  const min = Math.min(0, ...vals);
  const max = Math.max(0, ...vals);
  const passo = passoBonito((max - min || 1) / 4);
  const yMin = Math.floor(min / passo) * passo;
  let yMax = Math.ceil(max / passo) * passo;
  if (yMax - yMin < passo * 2) yMax = yMin + passo * 2;
  const px = (i) => L + (dados.length > 1 ? i / (dados.length - 1) : 0.5) * (W - L - R);
  const py = (v) => T + (1 - (v - yMin) / (yMax - yMin)) * (H - T - B);
  const yZero = py(0);

  const ticks = [];
  for (let v = yMin; v <= yMax + passo * 0.001; v += passo) ticks.push(Math.round(v * 1e6) / 1e6);

  const grade = ticks.map((v) => {
    const y = py(v).toFixed(1);
    const zero = Math.abs(v) < 1e-6;
    return `<line x1="${L}" y1="${y}" x2="${W - R}" y2="${y}" stroke="${zero ? '#cfd6e3' : '#e9edf5'}" stroke-width="1" ${zero ? '' : 'stroke-dasharray="3 5"'}/>
      <text x="${L - 10}" y="${Number(y) + 4}" text-anchor="end" font-size="10.5" fill="#98a2b3">${esc(fmt.eixoRs(v))}</text>`;
  }).join('');

  const pontos = dados.map((d, i) => `${px(i).toFixed(1)},${py(d.v).toFixed(1)}`).join(' ');
  const area = `M ${px(0).toFixed(1)} ${yZero.toFixed(1)} ` +
    dados.map((d, i) => `L ${px(i).toFixed(1)} ${py(d.v).toFixed(1)}`).join(' ') +
    ` L ${px(dados.length - 1).toFixed(1)} ${yZero.toFixed(1)} Z`;

  /* Linha tracejada: média da série — dá régua visual ao gráfico. */
  const media = vals.reduce((a, b) => a + b, 0) / vals.length;
  const yMedia = py(media).toFixed(1);

  const idxSel = dados.findIndex((d) => d.ano === Number(anoRef));
  const sel = idxSel >= 0 ? dados[idxSel] : null;

  const rotulos = dados.map((d, i) => {
    const ativo = d.ano === Number(anoRef);
    return `<text x="${px(i).toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="11" font-weight="${ativo ? 700 : 500}" fill="${ativo ? '#2f52e0' : '#98a2b3'}">${d.ano}</text>`;
  }).join('');

  const bolhas = dados.map((d, i) => {
    const ativo = d.ano === Number(anoRef);
    return `<circle cx="${px(i).toFixed(1)}" cy="${py(d.v).toFixed(1)}" r="${ativo ? 5.5 : 3.4}" fill="${ativo ? '#3d63f5' : '#ffffff'}" stroke="${ativo ? '#ffffff' : '#3d63f5'}" stroke-width="${ativo ? 2.5 : 2}"/>`;
  }).join('');

  let destaque = '';
  if (sel) {
    const x = px(idxSel);
    const y = py(sel.v);
    const texto = fmt.brlCurto(sel.v);
    const larg = texto.length * 6.3 + 18;
    const bx = Math.max(L, Math.min(W - R - larg, x - larg / 2));
    const acima = y - 34 > T;
    const by = acima ? y - 34 : y + 14;
    destaque = `
      <line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x.toFixed(1)}" y2="${yZero.toFixed(1)}" stroke="#3d63f5" stroke-width="1.5" stroke-dasharray="4 4" opacity=".45"/>
      <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${larg.toFixed(1)}" height="24" rx="8" fill="#101828"/>
      <text x="${(bx + larg / 2).toFixed(1)}" y="${(by + 16).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#ffffff">${esc(texto)}</text>`;
  }

  return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Efeito líquido da carteira por exercício, de 2026 a 2033">
    <defs>
      <linearGradient id="gradArea" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#3d63f5" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="#3d63f5" stop-opacity="0"/>
      </linearGradient>
    </defs>
    ${grade}
    <line x1="${L}" y1="${yMedia}" x2="${W - R}" y2="${yMedia}" stroke="#b6bfd1" stroke-width="1.2" stroke-dasharray="6 5"/>
    <path d="${area}" fill="url(#gradArea)"/>
    <polyline points="${pontos}" fill="none" stroke="#3d63f5" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
    ${bolhas}
    ${destaque}
    ${rotulos}
  </svg>`;
}

/** Medidor semicircular de segmentos (instrução da carteira). */
function gauge(frac) {
  const f = Math.max(0, Math.min(1, Number(frac) || 0));
  const W = 240, H = 132, cx = 120, cy = 118, r1 = 80, r2 = 102, N = 30;
  let out = '';
  for (let i = 0; i < N; i++) {
    const ang = Math.PI - (i + 0.5) * Math.PI / N;
    const x1 = cx + r1 * Math.cos(ang), y1 = cy - r1 * Math.sin(ang);
    const x2 = cx + r2 * Math.cos(ang), y2 = cy - r2 * Math.sin(ang);
    const on = (i + 0.5) / N <= f;
    out += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${on ? '#12b76a' : '#e9edf5'}" stroke-width="6.5" stroke-linecap="round"/>`;
  }
  const pct = Math.round(f * 100);
  return `<svg class="gauge" viewBox="0 0 ${W} ${H}" role="img" aria-label="${pct}% da carteira com instrução completa">
    ${out}
    <text x="${cx}" y="${cy - 18}" text-anchor="middle" font-size="30" font-weight="700" fill="#101828" letter-spacing="-1">${pct}%</text>
    <text x="${cx}" y="${cy + 1}" text-anchor="middle" font-size="10.5" fill="#98a2b3">instrução completa</text>
  </svg>`;
}

/* ------------------------------- cromo ---------------------------------- */

const NAV_GRUPOS = [
  {
    rotulo: 'Operação', itens: [
      { rota: '#/painel', rotulo: 'Painel', ic: 'painel' },
      { rota: '#/contratos', rotulo: 'Contratos', ic: 'contratos' },
      { rota: '#/empresas', rotulo: 'Empresas', ic: 'empresas', exigeEdicao: true }
    ]
  },
  {
    rotulo: 'Análise', itens: [
      { rota: '#/parametros', rotulo: 'Parâmetros', ic: 'parametros' },
      { rota: '#/guia', rotulo: 'Guia e glossário', ic: 'guia' }
    ]
  },
  {
    rotulo: 'Administração', itens: [
      { rota: '#/usuarios', rotulo: 'Usuários', ic: 'usuarios', exigeAdmin: true },
      { rota: '#/auditoria', rotulo: 'Auditoria', ic: 'auditoria' }
    ]
  },
  {
    rotulo: 'Ferramentas', itens: [
      { rota: '/simulador.html', rotulo: 'Simulador de regimes', ic: 'simulador', externo: true }
    ]
  }
];

function itensNav() {
  const admin = !!(NUCLEO.estado.usuario && NUCLEO.estado.usuario.papel === 'admin');
  return NAV_GRUPOS.map((g) => ({
    rotulo: g.rotulo,
    itens: g.itens.filter((i) => (!i.exigeAdmin || admin) && (!i.exigeEdicao || NUCLEO.podeEditar()))
  })).filter((g) => g.itens.length);
}

function barraLateral(ativo) {
  const u = NUCLEO.estado.usuario || {};
  const papel = (NUCLEO.estado.meta && NUCLEO.estado.meta.papeis.find((p) => p.id === u.papel)) || {};
  const grupos = itensNav().map((g) => `
    <div class="lateral-grupo">
      <div class="lateral-rotulo">${esc(g.rotulo)}</div>
      ${g.itens.map((i) => i.externo
        ? `<a class="lateral-item" href="${i.rota}" target="_blank" rel="noopener"><span class="lateral-ic">${ic(i.ic)}</span><span>${esc(i.rotulo)}</span></a>`
        : `<a class="lateral-item" href="${i.rota}" ${ativo === i.rota ? 'aria-current="page"' : ''}><span class="lateral-ic">${ic(i.ic)}</span><span>${esc(i.rotulo)}</span></a>`
      ).join('')}
    </div>`).join('');

  return `<aside class="lateral" id="lateral" aria-label="Navegação principal">
    <div class="lateral-topo">
      <a class="marca" href="#/painel" aria-label="SimulaContrato — ir ao painel">
        <span class="marca-icone">${ic('parecer', 19)}</span>
        <span class="marca-nome">SimulaContrato<small>Contratos · LC 214</small></span>
      </a>
      <button type="button" class="lateral-fechar" data-acao="fechar-menu" aria-label="Fechar menu">${ic('x', 18)}</button>
    </div>
    <nav class="lateral-nav" aria-label="Seções do sistema">${grupos}</nav>
    <div class="lateral-pe">
      <div class="lateral-card">
        <span class="lateral-card-ic">${ic('guia', 16)}</span>
        <div class="lateral-card-t">Guia de instrução</div>
        <div class="lateral-card-d">Do protocolo ao parecer: 26 passos com base legal, entrega e risco.</div>
        <a class="lateral-card-btn" href="#/guia">Abrir o guia ${ic('seta', 13)}</a>
      </div>
      <div class="lateral-user">
        <span class="avatar" aria-hidden="true">${esc(iniciais(u.nome))}</span>
        <span class="lateral-user-info"><b>${esc(u.nome || '')}</b><small>${esc((papel.nome && papel.nome !== u.nome) ? papel.nome : (u.email || ''))}</small></span>
        <button type="button" class="lateral-sair" data-acao="sair" title="Sair" aria-label="Sair">${ic('sair', 17)}</button>
      </div>
    </div>
  </aside>`;
}

function barraTopo() {
  const u = NUCLEO.estado.usuario || {};
  const papel = (NUCLEO.estado.meta && NUCLEO.estado.meta.papeis.find((p) => p.id === u.papel)) || {};
  return `<header class="topo">
    <button type="button" class="topo-menu" data-acao="abrir-menu" aria-label="Abrir menu">${ic('menu', 20)}</button>
    <div class="topo-busca">
      <div class="topo-busca-caixa">
        <span class="topo-busca-ic">${ic('busca', 17)}</span>
        <input id="busca-global" type="search" placeholder="Buscar contrato, empresa ou termo…" autocomplete="off" spellcheck="false" aria-label="Busca global" aria-controls="busca-res" aria-expanded="false">
        <kbd>Ctrl K</kbd>
      </div>
      <div class="busca-res" id="busca-res" role="listbox" hidden></div>
    </div>
    <div class="topo-dir">
      <a class="topo-ic" href="#/guia" title="Guia e glossário" aria-label="Guia e glossário">${ic('guia', 18)}</a>
      <div class="topo-user" title="${attr((u.nome || '') + ' · ' + (papel.nome || ''))}">
        <span class="avatar" aria-hidden="true">${esc(iniciais(u.nome))}</span>
        <span class="topo-user-txt"><b>${esc(u.nome || '')}</b><small>${esc((papel.nome && papel.nome !== u.nome) ? papel.nome : (u.email || ''))}</small></span>
      </div>
      <button type="button" class="topo-ic" data-acao="sair" title="Sair" aria-label="Sair" style="cursor:pointer">${ic('sair', 18)}</button>
    </div>
  </header>`;
}

/* Shell aberto: devolve o layout com lateral + topo prontos, para o chamador
   fechar com </div></div>. `shell()` já faz isso. */
function cabecalho(ativo) {
  return `<div class="layout" id="layout">
    ${barraLateral(ativo)}
    <div class="overlay" data-acao="fechar-menu" aria-hidden="true"></div>
    <div class="principal">
      ${barraTopo()}`;
}

function shell(ativo, conteudo) {
  return `${cabecalho(ativo)}
    <main class="conteudo" id="conteudo">${conteudo}</main>
  </div></div>`;
}

NUCLEO.podeEditar = function () {
  const p = NUCLEO.estado.papel;
  return !!(p && p.edita);
};

NUCLEO.podeParametros = function () {
  const p = NUCLEO.estado.papel;
  return !!(p && p.parametros);
};

NUCLEO.podeAdministrar = function () {
  return !!(NUCLEO.estado.usuario && NUCLEO.estado.usuario.papel === 'admin');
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
NUCLEO.attr = attr;
NUCLEO.ic = ic;

/* Peças de composição usadas pelos módulos (contrato, institutos, saída).
   Sem esta ponte, cada módulo teria de reimplementar o cromo. */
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
NUCLEO.kpi = kpiCard;

/* ------------------------------- login ---------------------------------- */

function telaLogin(msg) {
  const contas = [
    { email: 'admin@simulatrib.com.br', senha: 'Admin@2026', nome: 'Administrador', papel: 'administra e edita parâmetros' },
    { email: 'gestor@simulatrib.com.br', senha: 'Gestor@2026', nome: 'Gestor', papel: 'edita o acervo' },
    { email: 'orcamentista@simulatrib.com.br', senha: 'Orcamento@2026', nome: 'Orçamentista', papel: 'instrui planilha e BDI' },
    { email: 'juridico@simulatrib.com.br', senha: 'Juridico@2026', nome: 'Jurídico', papel: 'lê e opina' },
    { email: 'contador@simulatrib.com.br', senha: 'Contabil@2026', nome: 'Contabilidade', papel: 'confere carga e créditos' },
    { email: 'controle@simulatrib.com.br', senha: 'Controle@2026', nome: 'Controle interno', papel: 'somente leitura' },
    { email: 'contratada@simulatrib.com.br', senha: 'Contratada@2026', nome: 'Contratada', papel: 'só o próprio contrato' }
  ];

  document.getElementById('app').innerHTML = `
  <div class="login">
    <div class="login-capa">
      <div class="login-marca"><span class="marca-icone">${ic('parecer', 19)}</span> SimulaContrato</div>
      <div>
        <div class="rotulo">Universidade do Estado do Amazonas · Prefeitura Universitária</div>
        <h1>O contrato, a reforma e a conta que se defende.</h1>
        <p>Verificação de reequilíbrio econômico-financeiro, revisão, reajuste, repactuação e aditivo — com memória de cálculo auditável e parecer em Word e PDF.</p>
      </div>
      <div class="login-equacao">
        <div class="rotulo">A equação que o sistema protege</div>
        <div class="login-equacao-linha"><span>BDI = [(1+AC+S+R+G)(1+DF)(1+L)] ÷ (1−I) − 1</span><b>TCU 2.622/2013</b></div>
        <div class="login-equacao-linha"><span>2026 · PIS 0,65 + COFINS 3,00 + ISS 5,00</span><b>23,48%</b></div>
        <div class="login-equacao-linha"><span>2027 · CBS 10,40 + IBS 0,10 + ISS 5,00</span><b>33,49%</b></div>
        <div class="login-equacao-linha"><span>2027 · CBS 6,2712 com redutor de 39,70%</span><b>27,27%</b></div>
      </div>
      <div class="login-pe">Ferramenta de apoio à instrução. Não substitui parecer jurídico, apuração fiscal nem decisão da autoridade competente.</div>
    </div>
    <div class="login-form">
      <form class="login-caixa" id="form-login">
        <h2>Entrar nos autos</h2>
        <p class="pequeno mudo mb">Acesso restrito ao órgão contratante e à contratada do contrato.</p>
        ${msg ? avisoLinha(esc(msg), 'erro') : ''}
        ${campo({ nome: 'email', rotulo: 'E-mail institucional', tipo: 'email', valor: '', placeholder: 'nome@orgao.gov.br' })}
        ${campo({ nome: 'senha', rotulo: 'Senha', tipo: 'password', placeholder: '••••••••' })}
        <button class="btn btn-largo mt" type="submit">Entrar</button>
        <div class="contas">
          <div class="rotulo" style="margin-bottom:4px">Contas de demonstração · clique para entrar</div>
          ${contas.map((c) => `<button type="button" class="conta" data-email="${attr(c.email)}" data-senha="${attr(c.senha)}">
            <span class="quebra" style="gap:8px"><span class="avatar" style="width:24px;height:24px;font-size:9.5px">${esc(iniciais(c.nome))}</span>${esc(c.nome)}</span><span class="conta-papel">${esc(c.papel)}</span>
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

function kpiCard({ rotulo, valor, icone, cor = '', pill = '', nota = '', classe = '' }) {
  return `<article class="kpi">
    <div class="kpi-top">
      <span class="kpi-rotulo">${esc(rotulo)}</span>
      <span class="kpi-ic ${cor}">${ic(icone, 17)}</span>
    </div>
    <div class="kpi-valor ${classe}">${valor}</div>
    <div class="kpi-pe">${pill}${nota ? `<span class="kpi-nota">${esc(nota)}</span>` : ''}</div>
  </article>`;
}

const CORES_REG = ['', 'verde', 'roxa', 'ambar', 'teal'];
const ICONES_REG = ['contratos', 'carteira', 'parametros', 'verificacao', 'documento'];

NUCLEO.views.painel = async function () {
  const ano = Number(NUCLEO.estado.anoPainel) || 2027;
  const d = await api('GET', `/api/painel?anoRef=${ano}`);
  const t = d.totais;
  const meta = NUCLEO.estado.meta;
  const regimeNome = (id) => (meta.regimes.find((r) => r.id === id) || {}).nome || '';

  const efeitoPill = t.pleito < 0
    ? `<span class="pill verde">${ic('tendencia', 12)} revisão para menos</span>`
    : t.pleito > 0
      ? `<span class="pill vermelha">${ic('tendencia', 12)} recomposição</span>`
      : '<span class="pill">sem efeito</span>';

  const kpis = `
    ${kpiCard({ rotulo: 'Contratos', valor: t.contratos, icone: 'contratos', cor: '', pill: `<span class="pill azul">${t.conclusivos} conclusivo(s)</span>`, nota: 'em acompanhamento' })}
    ${kpiCard({ rotulo: 'Saldo a executar', valor: fmt.brlCurto(t.saldo), icone: 'carteira', cor: 'roxa', pill: `<span class="pill roxa">${ano}</span>`, nota: `saldo de ${fmt.brlCurto(t.valor)} em contratos` })}
    ${kpiCard({ rotulo: 'Efeito líquido somado', valor: fmt.brlCurto(t.pleito), icone: 'tendencia', cor: 'verde', pill: efeitoPill, nota: 'direto menos crédito' })}
    ${kpiCard({ rotulo: 'Pendências', valor: t.pendencias, icone: 'alerta', cor: 'ambar', pill: `<span class="pill ambar">${t.pendProva} de prova</span>`, nota: `${t.pendInstrucao} de instrução` })}
  `;

  const classes = [
    { chave: 'mais', rot: 'Para mais' },
    { chave: 'menos', rot: 'Para menos' },
    { chave: 'sem', rot: 'Sem desequilíbrio' },
    { chave: 'inconclusivo', rot: 'Inconclusivo' }
  ];
  const maxClasse = Math.max(1, ...classes.map((c) => t.porClasse[c.chave] || 0));
  const barras = classes.map((c) => {
    const n = t.porClasse[c.chave] || 0;
    const ativa = n > 0 && n === maxClasse;
    const alt = n > 0 ? Math.max(10, Math.round((n / maxClasse) * 100)) : 5;
    return `<div class="vbarra ${ativa ? 'ativa' : ''}">
      <span class="vbarra-val">${n || ''}</span>
      <span class="vbarra-barra" style="height:${alt}%"></span>
      <span class="vbarra-rot">${esc(c.rot)}</span>
    </div>`;
  }).join('');

  const fracInstrucao = t.contratos ? t.instruidos / t.contratos : 0;

  const linhas = d.itens.map((i, k) => {
    const cor = CORES_REG[k % CORES_REG.length];
    const icone = ICONES_REG[k % ICONES_REG.length];
    return `<a class="reg-linha" href="#/contrato/${i.id}/verificacao">
      <span class="reg-nome">
        <span class="reg-ic ${cor}">${ic(icone, 17)}</span>
        <span style="min-width:0">
          <span class="reg-titulo" style="display:block">${esc(i.nome)}</span>
          <span class="reg-sub" style="display:block">${esc(i.numero || 'sem número')} · ${esc(i.orgao || 'órgão não informado')}</span>
        </span>
      </span>
      <span class="reg-emp">
        <span class="reg-titulo" style="font-weight:500;display:block">${esc(i.contratada || '—')}</span>
        <span class="reg-sub" style="display:block">${esc(regimeNome(i.regime))}</span>
      </span>
      <span class="reg-num reg-saldo">${fmt.brlCurto(i.saldo)}</span>
      <span class="reg-num reg-efeito ${fmt.sinal(i.pleitoRs)}">${fmt.brlCurto(i.pleitoRs)}</span>
      <span class="reg-vered">${etiqueta(i.veredito, rotuloCurto[i.veredito] || i.veredito)}</span>
      <span class="reg-seta">${ic('seta', 16)}</span>
    </a>`;
  }).join('');

  const direto = d.itens.reduce((s, i) => s + (Number(i.pleitoBruto) || 0), 0);
  const credito = d.itens.reduce((s, i) => s + (Number(i.credito) || 0), 0);

  return shell('#/painel', `
    <div class="pagina-cab">
      <div>
        <h1 class="pagina-titulo">Painel</h1>
        <p class="pagina-sub">Carteira de contratos · exercício de referência <b>${ano}</b> · efeito líquido da reforma sobre o saldo a executar.</p>
      </div>
      <div class="pagina-acoes">
        <label class="select-pill" title="Exercício de referência do painel">
          ${ic('calendario', 16)}
          <select id="ano-painel" aria-label="Exercício de referência">
            ${[2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033].map((a) => `<option value="${a}" ${a === ano ? 'selected' : ''}>Exercício ${a}</option>`).join('')}
          </select>
        </label>
        <label class="interruptor">
          <input type="checkbox" id="interruptor-explica" ${NUCLEO.estado.explicacoes ? 'checked' : ''}>
          <span class="interruptor-trilho"></span>
          <span>Explicações</span>
        </label>
        ${NUCLEO.podeEditar() ? `<button class="btn" data-acao="novo-contrato">${ic('mais', 16)} Novo contrato</button>` : ''}
      </div>
    </div>

    <div class="kpis">${kpis}</div>

    <div class="painel-grade">
      <div class="painel-col">
        <article class="card">
          <div class="card-cab">
            <div>
              <h2 class="card-titulo">Efeito líquido da carteira</h2>
              <div class="card-sub">por exercício de referência · 2026 a 2033 · linha tracejada = média do período</div>
            </div>
            <span class="card-menu">${ic('pontos', 18)}</span>
          </div>
          <div class="card-destaque">
            <span class="card-big">${fmt.brlCurto(t.pleito)}</span>
            ${efeitoPill}
            <span class="kpi-nota">no exercício ${ano}</span>
          </div>
          ${graficoLinha(d.serie, ano)}
          <div class="mini-cards">
            <div class="mini-card">
              <div class="mini-card-rot">${ic('tendencia', 14)} Efeito direto — preço</div>
              <div class="mini-card-val ${fmt.sinal(direto)}">${fmt.brlCurto(direto)}</div>
              <div class="mini-card-barra"></div>
            </div>
            <div class="mini-card">
              <div class="mini-card-rot">${ic('verificacao', 14)} Crédito de CBS/IBS</div>
              <div class="mini-card-val">${fmt.brlCurto(credito)}</div>
              <div class="mini-card-barra verde"></div>
            </div>
            <div class="mini-card">
              <div class="mini-card-rot">${ic('carteira', 14)} Efeito líquido</div>
              <div class="mini-card-val ${fmt.sinal(t.pleito)}">${fmt.brlCurto(t.pleito)}</div>
              <div class="mini-card-barra ambar"></div>
            </div>
          </div>
        </article>

        <article class="card">
          <div class="card-cab">
            <div>
              <h2 class="card-titulo">Registro por contrato</h2>
              <div class="card-sub">${d.itens.length} contrato(s) no acervo · clique para abrir a verificação</div>
            </div>
            <a class="btn btn-claro btn-pequeno" href="#/contratos">Ver cadastro completo</a>
          </div>
          ${d.itens.length ? `
            <div class="reg-cab"><span>Contrato</span><span>Contratada</span><span>Saldo</span><span>Efeito</span><span>Veredito</span><span></span></div>
            <div class="reg-lista">${linhas}</div>
          ` : vazio('Nenhum contrato no acervo', 'Cadastre o primeiro contrato para começar a instruir.', '<div class="mt"><a class="btn" href="#/contratos">Cadastrar contrato</a></div>')}
        </article>
      </div>

      <div class="painel-lado">
        <article class="card">
          <div class="card-cab">
            <div>
              <h2 class="card-titulo">Vereditos da carteira</h2>
              <div class="card-sub">quantos contratos em cada classe</div>
            </div>
            <span class="card-menu">${ic('pontos', 18)}</span>
          </div>
          <div class="vbarras">${barras}</div>
        </article>

        <article class="card">
          <div class="card-cab">
            <div>
              <h2 class="card-titulo">Instrução da carteira</h2>
              <div class="card-sub">contratos sem pendência de instrução</div>
            </div>
          </div>
          <div class="gauge-wrap">
            ${gauge(fracInstrucao)}
            <div class="gauge-nota">${t.instruidos} de ${t.contratos} contrato(s) com a instrução completa</div>
            <a class="btn btn-claro btn-pequeno" href="#/contratos">Ver contratos</a>
          </div>
        </article>

        <article class="card card-cta">
          <h2 class="card-titulo">Guia de instrução</h2>
          <p>Roteiro completo da verificação de reequilíbrio: fato gerador, trilha, prazos e o que juntar aos autos.</p>
          <a class="btn btn-pequeno" href="#/guia">${ic('guia', 15)} Abrir o guia</a>
        </article>
      </div>
    </div>
  `);
};

/* ------------------------------ contratos ------------------------------- */

NUCLEO.views.contratos = async function () {
  const lista = await api('GET', '/api/contratos');
  const regimeNome = (id) => (NUCLEO.estado.meta.regimes.find((r) => r.id === id) || {}).nome || '';
  const linhas = lista.map((c) => [
    `<span class="mono pequeno">${esc(c.numero || '—')}</span>`,
    `<a href="#/contrato/${c.id}/dados" class="titulo forte">${esc(c.nome)}</a><div class="sub">${esc(c.processo || 'sem processo')}</div>`,
    `<div>${esc(c.empresa ? c.empresa.razaoSocial : '—')}</div><div class="sub">${esc(regimeNome(c.empresa && c.empresa.regime))}</div>`,
    `<span class="mono">${fmt.brlCurto(c.valorAtual)}</span>`,
    `<span class="pequeno">${fmt.data(c.dataInicio)} → ${fmt.data(c.dataFim)}</span>`,
    `${etiqueta(c.status === 'ativo' ? 'sem' : 'inconclusivo', c.status || '—')}`
  ]);

  return shell('#/contratos', `
    <div class="pagina-cab">
      <div>
        <h1 class="pagina-titulo">Contratos</h1>
        <p class="pagina-sub">Acervo do órgão. Cada contrato abre um prontuário com instrução, institutos e saída.</p>
      </div>
      ${NUCLEO.podeEditar() ? `<div class="pagina-acoes"><button class="btn" data-acao="novo-contrato">${ic('mais', 16)} Novo contrato</button></div>` : ''}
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
  const regimeNome = (id) => (NUCLEO.estado.meta.regimes.find((r) => r.id === id) || {}).nome || id;

  const linhas = lista.map((e) => [
    `<span class="titulo">${esc(e.razaoSocial)}</span><div class="sub">${esc(e.atividade || 'atividade não informada')}</div>`,
    `<span class="mono pequeno">${esc(e.cnpj || '—')}</span>`,
    `<span class="pequeno">${esc(e.municipio || '')}${e.uf ? '/' + esc(e.uf) : ''}</span>`,
    `<span class="pill azul">${esc(regimeNome(e.regime))}</span>`,
    `<span class="mono agora">${fmt.pctp(e.insumosPct || 0, 0)}</span>`,
    `<span class="mono agora">${e.contratos || 0}</span>`,
    `<span class="quebra"><button class="btn btn-claro btn-pequeno" data-editar-empresa="${e.id}">Editar</button>
      ${NUCLEO.podeEditar() ? `<button class="btn btn-perigo btn-pequeno" data-excluir-empresa="${e.id}">Excluir</button>` : ''}</span>`
  ]);

  return shell('#/empresas', `
    <div class="pagina-cab">
      <div>
        <h1 class="pagina-titulo">Empresas contratadas</h1>
        <p class="pagina-sub">A empresa é a contraparte do contrato e define o regime tributário da equação original.</p>
      </div>
      ${NUCLEO.podeEditar() ? `<div class="pagina-acoes"><button class="btn" data-acao="nova-empresa">${ic('mais', 16)} Nova empresa</button></div>` : ''}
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
  const pode = d.podeEditavel != null ? d.podeEditavel : d.podeEditar;

  let n = 0;
  const grupos = d.grupos.map((g) => {
    const itens = d.catalogo.filter((p) => p.grupo === g.id);
    if (!itens.length) return '';
    n += 1;
    const linhas = itens.map((p) => [
      `<span class="titulo">${esc(p.rotulo)}</span><div class="sub">${esc(p.norma || '')}${p.artigo ? ' · ' + esc(p.artigo) : ''}</div>`,
      `<span class="mono">${p.unidade === 'data' ? fmt.data(p.valor) : p.unidade === '%' ? fmt.pctp(p.valor, 4) : p.unidade === 'R$' ? fmt.brl(p.valor, 0) : fmt.num(p.valor, 2) + ' ' + esc(p.unidade || '')}</span>`,
      `<span class="pequeno mudo">${esc(p.vigencia || '—')}</span>`,
      `<span class="pill">v${p.versao}</span>`,
      `<span class="pequeno mudo">${esc(p.consultadoEm || '—')}</span>`,
      pode ? `<button class="btn btn-claro btn-pequeno" data-editar-param="${p.id}">Nova versão</button>` : '<span class="mini fraco">somente leitura</span>'
    ]);

    return secao(String(n).padStart(2, '0'), g.nome, tabela(
      [{ rotulo: 'Parâmetro' }, { rotulo: 'Valor', num: true }, { rotulo: 'Vigência' }, { rotulo: 'Versão' }, { rotulo: 'Consultado' }, { rotulo: '' }],
      linhas, { ficha: true, fina: true }
    ));
  }).join('');

  return shell('#/parametros', `
    <div class="pagina-cab">
      <div>
        <h1 class="pagina-titulo">Parâmetros versionados</h1>
        <p class="pagina-sub">Cada alíquota, redutor, prazo e limite guarda norma, artigo, vigência, data de consulta e versão. Editar não sobrescreve: cria versão nova, para que a simulação de ontem continue reproduzível. ${pode ? '' : 'Seu perfil consulta, não altera.'}</p>
      </div>
      <div class="pagina-acoes"><span class="pill azul">${ic('verificacao', 13)} versão ${esc(d.versao || '—')}</span><span class="pill">consulta ${fmt.data(d.consulta)}</span></div>
    </div>
    ${folha(grupos)}
    ${folha(`<h2 class="secao-titulo"><span class="secao-num">!</span>Premissas a confirmar</h2>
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
    <h2 class="secao-titulo"><span class="secao-num">v${p.versao + 1}</span>Nova versão de parâmetro</h2>
    <div class="forte" style="font-size:15px;margin-bottom:10px">${esc(p.rotulo)}</div>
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
    `<span class="quebra" style="gap:10px;flex-wrap:nowrap"><span class="avatar" style="width:30px;height:30px;font-size:11px">${esc(iniciais(u.nome))}</span><span class="titulo">${esc(u.nome)}</span></span>`,
    `<span class="mono pequeno">${esc(u.email)}</span>`,
    `<span class="pill azul">${esc((papeis.find((p) => p.id === u.papel) || {}).nome || u.papel)}</span>`,
    `<span class="pequeno">${esc(u.unidade || '—')}</span>`,
    `<span class="pill ${u.ativo ? 'verde' : ''}">${u.ativo ? 'ativo' : 'inativo'}</span>`
  ]);
  return shell('#/usuarios', `
    <div class="pagina-cab">
      <div>
        <h1 class="pagina-titulo">Usuários e perfis</h1>
        <p class="pagina-sub">Sete perfis com escopos distintos de leitura e escrita. Só o administrador cria usuários e altera parâmetros.</p>
      </div>
    </div>
    ${folha(tabela([{ rotulo: 'Nome' }, { rotulo: 'E-mail' }, { rotulo: 'Perfil' }, { rotulo: 'Unidade' }, { rotulo: 'Situação' }], linhas, { ficha: true }))}
    ${folha(secao('01', 'O que cada perfil pode', tabela([{ rotulo: 'Perfil' }, { rotulo: 'Vê' }, { rotulo: 'Escreve' }, { rotulo: 'Parâmetros' }],
      papeis.map((p) => [`<span class="pequeno forte">${esc(p.nome)}</span>`, p.veTudo ? 'todo o acervo' : 'só o próprio contrato', p.edita ? 'sim' : 'não', p.parametros ? 'sim' : 'não']),
      { fina: true, compacta: true, ficha: true })))}
  `);
};

/* --------------------------------- guia --------------------------------- */

NUCLEO.views.guia = async function () {
  const g = glossarioLista();
  const uea = await api('GET', '/api/uea');
  const totalPassos = uea.fases.reduce((s, f) => s + f.passos.length, 0);

  return shell('#/guia', `
    <div class="pagina-cab">
      <div>
        <h1 class="pagina-titulo">Guia e glossário</h1>
        <p class="pagina-sub">${g.length} termos explicados e o roteiro de instrução em ${totalPassos} passos. Serve para quem nunca abriu um processo de reequilíbrio — e para quem já abriu muitos.</p>
      </div>
    </div>

    ${folha(`
      <h2 class="secao-titulo"><span class="secao-num">01</span>Glossário</h2>
      <div class="topo-busca" style="flex:none;max-width:520px;margin-bottom:12px">
        <div class="topo-busca-caixa">
          <span class="topo-busca-ic">${ic('busca', 17)}</span>
          <input id="busca-glossario" type="search" placeholder="Buscar termo: CBS, BDI, split payment, álea…" aria-label="Buscar termo no glossário">
        </div>
      </div>
      <div id="lista-glossario" class="grade-lista">
        ${g.map((t) => `<div class="glossario-item" data-busca="${attr(semAcento(t.termo + ' ' + (t.definicao || '')))}">
          <div class="forte">${esc(t.termo)}</div>
          <div class="pequeno" style="color:var(--ink-2)">${esc(t.definicao || '')}</div>
          ${t.exemplo ? `<div class="mini mudo" style="margin-top:3px">Exemplo: ${esc(t.exemplo)}</div>` : ''}
        </div>`).join('')}
      </div>
      <div class="mini mudo mt" id="glossario-vazio" hidden>Nenhum termo encontrado para essa busca.</div>
    `)}

    ${folha(`
      <h2 class="secao-titulo"><span class="secao-num">02</span>Roteiro de instrução</h2>
      ${uea.fases.map((f, i) => `
        <div class="passo-fase">
          <div class="rotulo" style="margin-bottom:4px">Fase ${i + 1} · ${esc(f.nome)}</div>
          ${f.passos.map((p) => `<div class="pendencia">
            <span class="pendencia-tipo">${esc(p.numero || '')}</span>
            <div><div class="forte pequeno">${esc(p.titulo)}</div>
            <div class="mini mudo">${esc(p.descricao || '')}</div>
            ${p.base ? `<div class="mini fraco" style="margin-top:2px">${esc(p.base)}</div>` : ''}</div>
          </div>`).join('')}
        </div>`).join('')}
      <div class="mini fraco">O roteiro é checklist de apoio: não substitui a tramitação no processo oficial do órgão.</div>
    `)}
  `);
};

/* ------------------------------- auditoria ------------------------------ */

NUCLEO.views.auditoria = async function () {
  const lista = await api('GET', '/api/auditoria?limite=120');
  const linhas = lista.map((a) => [
    `<span class="mono pequeno">${fmt.dataHora(a.criadoEm)}</span>`,
    `<span class="pequeno">${esc(a.usuario)}</span>`,
    `<span class="pill">${esc(a.entidade)}${a.entidadeId ? ' #' + a.entidadeId : ''}</span>`,
    `<span class="pequeno">${esc(a.acao)}</span>`,
    `<span class="pequeno mudo">${esc(a.detalhe || '')}</span>`
  ]);
  return shell('#/auditoria', `
    <div class="pagina-cab">
      <div>
        <h1 class="pagina-titulo">Trilha de auditoria</h1>
        <p class="pagina-sub">Quem fez o quê, quando e em qual objeto. Cada alteração de dado, parâmetro ou parecer entra aqui.</p>
      </div>
      <div class="pagina-acoes"><span class="pill azul">${lista.length} registro(s)</span></div>
    </div>
    ${folha(linhas.length ? tabela([{ rotulo: 'Quando' }, { rotulo: 'Quem' }, { rotulo: 'Objeto' }, { rotulo: 'Ação' }, { rotulo: 'Detalhe' }], linhas, { ficha: true, fina: true }) : vazio('Sem registros', 'A trilha começa na primeira alteração.'))}
  `);
};

/* ----------------------------- busca global ----------------------------- */

const PAGINAS_BUSCA = [
  { rotulo: 'Painel', href: '#/painel', ic: 'painel' },
  { rotulo: 'Contratos', href: '#/contratos', ic: 'contratos' },
  { rotulo: 'Empresas', href: '#/empresas', ic: 'empresas' },
  { rotulo: 'Parâmetros', href: '#/parametros', ic: 'parametros' },
  { rotulo: 'Guia e glossário', href: '#/guia', ic: 'guia' },
  { rotulo: 'Trilha de auditoria', href: '#/auditoria', ic: 'auditoria' },
  { rotulo: 'Usuários e perfis', href: '#/usuarios', ic: 'usuarios', exigeAdmin: true },
  { rotulo: 'Simulador de regimes', href: '/simulador.html', ic: 'simulador' }
];

const BUSCA = { idx: -1, itens: [] };

async function dadosBusca() {
  if (!NUCLEO.estado.cache.has('busca')) {
    const contratos = await api('GET', '/api/contratos').catch(() => []);
    NUCLEO.estado.cache.set('busca', { contratos });
  }
  return NUCLEO.estado.cache.get('busca');
}

function invalidarBusca() { NUCLEO.estado.cache.delete('busca'); }
NUCLEO.invalidarBusca = invalidarBusca;

async function renderBusca(q) {
  const res = document.getElementById('busca-res');
  const input = document.getElementById('busca-global');
  if (!res || !input) return;
  const termo = semAcento(q).trim();
  if (!termo) { res.hidden = true; input.setAttribute('aria-expanded', 'false'); BUSCA.itens = []; return; }
  const { contratos } = await dadosBusca();
  const admin = NUCLEO.podeAdministrar();
  const itens = [];

  const cs = contratos.filter((c) => semAcento(`${c.nome} ${c.numero || ''} ${c.processo || ''} ${c.empresa ? c.empresa.razaoSocial : ''} ${c.orgao || ''}`).includes(termo)).slice(0, 5);
  for (const c of cs) itens.push({ grupo: 'Contratos', rotulo: c.nome, sub: c.numero || '', href: `#/contrato/${c.id}/verificacao`, ic: 'contratos' });

  const gl = glossarioLista().filter((t) => semAcento(`${t.termo} ${t.definicao || ''}`).includes(termo)).slice(0, 4);
  for (const t of gl) itens.push({ grupo: 'Glossário', rotulo: t.termo, sub: 'guia', href: '#/guia', ic: 'guia' });

  const pgs = PAGINAS_BUSCA.filter((p) => (!p.exigeAdmin || admin) && semAcento(p.rotulo).includes(termo)).slice(0, 3);
  for (const p of pgs) itens.push({ grupo: 'Páginas', rotulo: p.rotulo, sub: '', href: p.href, ic: p.ic, externo: p.href.startsWith('/') });

  BUSCA.itens = itens;
  BUSCA.idx = itens.length ? 0 : -1;
  if (!itens.length) {
    res.innerHTML = `<div class="busca-vazio">Nada encontrado para “${esc(q)}”. Tente o número do contrato, o nome da contratada ou um termo do glossário.</div>`;
    res.hidden = false; input.setAttribute('aria-expanded', 'true');
    return;
  }
  let html = '';
  let grupoAtual = '';
  itens.forEach((it, i) => {
    if (it.grupo !== grupoAtual) { grupoAtual = it.grupo; html += `<div class="busca-grupo">${esc(grupoAtual)}</div>`; }
    html += `<button type="button" class="busca-item" role="option" data-idx="${i}" data-href="${attr(it.href)}" data-externo="${it.externo ? '1' : ''}" aria-selected="${i === BUSCA.idx}">
      <span class="busca-item-ic">${ic(it.ic, 16)}</span><span>${esc(it.rotulo)}</span>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}
    </button>`;
  });
  res.innerHTML = html;
  res.hidden = false;
  input.setAttribute('aria-expanded', 'true');
}

function fecharBusca() {
  const res = document.getElementById('busca-res');
  const input = document.getElementById('busca-global');
  if (res) res.hidden = true;
  if (input) input.setAttribute('aria-expanded', 'false');
}

function ligarBusca(raiz) {
  const input = raiz.querySelector('#busca-global');
  const res = raiz.querySelector('#busca-res');
  if (!input || !res) return;
  let timer = null;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => renderBusca(input.value), 120);
  });
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') { fecharBusca(); input.blur(); return; }
    if (!BUSCA.itens.length) return;
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      const n = BUSCA.itens.length;
      BUSCA.idx = (BUSCA.idx + (ev.key === 'ArrowDown' ? 1 : -1) + n) % n;
      res.querySelectorAll('.busca-item').forEach((b) => b.setAttribute('aria-selected', String(Number(b.dataset.idx) === BUSCA.idx)));
      const ativo = res.querySelector('.busca-item[aria-selected="true"]');
      if (ativo) ativo.scrollIntoView({ block: 'nearest' });
    }
    if (ev.key === 'Enter') {
      ev.preventDefault();
      const it = BUSCA.itens[BUSCA.idx];
      if (!it) return;
      fecharBusca(); input.value = '';
      if (it.externo) window.open(it.href, '_blank', 'noopener');
      else ir(it.href);
    }
  });
  res.addEventListener('click', (ev) => {
    const b = ev.target.closest('.busca-item');
    if (!b) return;
    fecharBusca(); input.value = '';
    if (b.dataset.externo) window.open(b.dataset.href, '_blank', 'noopener');
    else ir(b.dataset.href);
  });
}

/* -------------------------------- roteador ------------------------------ */

NUCLEO.rotear = async function () {
  fecharPopover();
  const r = parseRota();
  const app = document.getElementById('app');
  const anterior = NUCLEO._rota || null;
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
    NUCLEO._rota = { nome: r.nome, arg: r.arg, arg2: r.arg2 };

    /* Trocar de folha dentro do mesmo contrato rola até a faixa de abas, em
       vez de jogar o operador de volta ao topo da capa. */
    const mesmaPagina = anterior && anterior.nome === 'contrato' && r.nome === 'contrato' && anterior.arg === r.arg && anterior.arg2 !== r.arg2;
    if (mesmaPagina) {
      const tabs = app.querySelector('.divisorias');
      if (tabs) window.scrollTo(0, Math.max(0, tabs.getBoundingClientRect().top + window.scrollY - 82));
    } else {
      window.scrollTo(0, 0);
    }
    NUCLEO.ligar(app);
  } catch (e) {
    if (e.status === 401) return telaLogin('Sessão expirada.');
    app.innerHTML = shell('', folha(vazio('Não foi possível abrir esta folha', e.message)));
  }
};

/* ------------------------------- eventos -------------------------------- */

function fecharMenu() {
  const l = document.getElementById('layout');
  if (l) l.classList.remove('menu-aberto');
}

NUCLEO.ligar = function (raiz) {
  raiz.querySelectorAll('[data-acao="sair"]').forEach((b) => b.addEventListener('click', async () => {
    await api('POST', '/api/logout');
    NUCLEO.estado.usuario = null;
    NUCLEO.estado.papel = null;
    NUCLEO.estado.meta = null;
    NUCLEO.estado.cache.clear();
    telaLogin();
  }));

  raiz.querySelectorAll('[data-acao="abrir-menu"]').forEach((b) => b.addEventListener('click', () => {
    const l = document.getElementById('layout');
    if (l) l.classList.add('menu-aberto');
  }));
  raiz.querySelectorAll('[data-acao="fechar-menu"]').forEach((b) => b.addEventListener('click', fecharMenu));
  raiz.querySelectorAll('.lateral-item').forEach((a) => a.addEventListener('click', fecharMenu));

  raiz.querySelectorAll('[data-acao="novo-contrato"]').forEach((b) => b.addEventListener('click', () => window.CONTRATO.novo()));
  raiz.querySelectorAll('[data-acao="nova-empresa"]').forEach((b) => b.addEventListener('click', () => NUCLEO.abrirFormEmpresa(null)));
  raiz.querySelectorAll('[data-editar-empresa]').forEach((b) => b.addEventListener('click', async () => {
    const lista = await api('GET', '/api/empresas');
    NUCLEO.abrirFormEmpresa(lista.find((e) => String(e.id) === b.dataset.editarEmpresa));
  }));
  raiz.querySelectorAll('[data-excluir-empresa]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Excluir esta empresa? A ação não pode ser desfeita.')) return;
    try { await api('DELETE', `/api/empresas/${b.dataset.excluirEmpresa}`); invalidarBusca(); avisar('Empresa excluída.'); NUCLEO.rotear(); }
    catch (e) { avisar(e.message, true); }
  }));
  raiz.querySelectorAll('[data-editar-param]').forEach((b) => b.addEventListener('click', () => NUCLEO.abrirFormParametro(b.dataset.editarParam)));

  const ano = raiz.querySelector('#ano-painel');
  if (ano) ano.addEventListener('change', () => {
    NUCLEO.estado.anoPainel = Number(ano.value) || 2027;
    localStorage.setItem('autos.anoPainel', String(NUCLEO.estado.anoPainel));
    NUCLEO.rotear();
  });

  const inter = raiz.querySelector('#interruptor-explica');
  if (inter) inter.addEventListener('change', () => {
    NUCLEO.estado.explicacoes = inter.checked;
    localStorage.setItem('autos.explicacoes', inter.checked ? '1' : '0');
    document.body.classList.toggle('sem-explica', !inter.checked);
  });

  const busca = raiz.querySelector('#busca-glossario');
  if (busca) busca.addEventListener('input', () => {
    const q = semAcento(busca.value).trim();
    let visiveis = 0;
    raiz.querySelectorAll('.glossario-item').forEach((el) => {
      const ok = !q || (el.dataset.busca || '').includes(q);
      el.style.display = ok ? '' : 'none';
      if (ok) visiveis += 1;
    });
    const vazioEl = raiz.querySelector('#glossario-vazio');
    if (vazioEl) vazioEl.hidden = visiveis > 0;
  });

  /* Trocar o exercício de referência acompanha o marco de corte: se o marco
     era o padrão do exercício anterior (AAAA-01), passa a ser o do novo. */
  const selAno = raiz.querySelector('#folha-aba select[name="anoRef"]');
  if (selAno) {
    selAno.dataset.ano = selAno.value;
    selAno.addEventListener('change', () => {
      const marco = raiz.querySelector('#folha-aba input[name="marco"]');
      if (!marco) return;
      const anterior = selAno.dataset.ano || '';
      if (!marco.value || marco.value === `${anterior}-01`) marco.value = `${selAno.value}-01`;
      selAno.dataset.ano = selAno.value;
    });
  }

  /* linhas clicáveis (tabelas com data-href) */
  raiz.querySelectorAll('tr[data-href]').forEach((tr) => tr.addEventListener('click', (ev) => {
    if (ev.target.closest('a,button,input,select,textarea')) return;
    ir(tr.dataset.href);
  }));

  raiz.querySelectorAll('.ajuda').forEach((b) => b.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const aberto = b.getAttribute('aria-expanded') === 'true';
    fecharPopover();
    if (!aberto) abrirPopover(b);
  }));

  ligarBusca(raiz);
};

document.addEventListener('click', (ev) => {
  if (!ev.target.closest('.ajuda') && !ev.target.closest('#pop')) fecharPopover();
  if (!ev.target.closest('.topo-busca')) fecharBusca();
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') { fecharPopover(); fecharBusca(); fecharMenu(); }
  if ((ev.ctrlKey || ev.metaKey) && String(ev.key).toLowerCase() === 'k') {
    const input = document.getElementById('busca-global');
    if (input) { ev.preventDefault(); input.focus(); input.select(); }
  }
});
window.addEventListener('resize', () => { fecharPopover(); if (window.innerWidth > 1024) fecharMenu(); });
window.addEventListener('hashchange', () => NUCLEO.rotear());

/* -------------------------------- início -------------------------------- */

NUCLEO.iniciar = async function () {
  document.body.classList.toggle('sem-explica', !NUCLEO.estado.explicacoes);
  await NUCLEO.rotear();
};
