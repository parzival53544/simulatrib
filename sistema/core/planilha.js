'use strict';
/* =========================================================================
   Planilha orçamentária — leitura de texto colado do Excel (TSV) ou CSV
   -------------------------------------------------------------------------
   Três formatos:
   sintetico  Item · Código · Descrição · Unidade · Quantidade · Preço · Total
   analitico  Item · Código · Descrição · Unidade · Coeficiente · Preço · Total
   cronograma Etapa · Mês 1 · Mês 2 · ...
   ========================================================================= */

const { chave } = require('./normalize');

/* ------------------------------ utilidades ------------------------------ */

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

function detectarDelimitador(texto) {
  const amostra = String(texto || '').split(/\r?\n/).slice(0, 12).join('\n');
  const tabs = (amostra.match(/\t/g) || []).length;
  const pontosVirgula = (amostra.match(/;/g) || []).length;
  const virgulas = (amostra.match(/,/g) || []).length;
  if (tabs > 0 && tabs >= pontosVirgula) return '\t';
  if (pontosVirgula > virgulas) return ';';
  return ',';
}

function dividirLinha(linha, delim) {
  const out = [];
  let atual = '';
  let aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (c === '"') {
      if (aspas && linha[i + 1] === '"') { atual += '"'; i++; }
      else aspas = !aspas;
    } else if (c === delim && !aspas) {
      out.push(atual);
      atual = '';
    } else {
      atual += c;
    }
  }
  out.push(atual);
  return out.map((x) => x.trim());
}

/**
 * "R$ 1.234,56" · "1,234.56" · "12,5%" · "-" · "" → número
 * @param {*} valor
 * @param {boolean} decimalVirgula  true = padrão brasileiro (vírgula decimal,
 *   ponto de milhar). Vem do delimitador: CSV com ";" ou tabulação é pt-BR;
 *   CSV com "," é en-US.
 */
function paraNumero(valor, decimalVirgula = true) {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0;
  let s = String(valor == null ? '' : valor).trim();
  if (!s || /^[-–—]+$/.test(s)) return 0;
  s = s.replace(/r\$/gi, '').replace(/%/g, '').replace(/\s/g, '');

  const temPonto = s.includes('.');
  const temVirgula = s.includes(',');

  if (decimalVirgula) {
    if (temVirgula) {
      // vírgula é decimal, ponto é milhar
      s = s.replace(/\./g, '').replace(',', '.');
    } else if (temPonto) {
      // um único ponto com 1 ou 2 casas é decimal ("1.5"); com 3 é milhar ("1.000")
      const casas = s.length - s.lastIndexOf('.') - 1;
      const pontos = (s.match(/\./g) || []).length;
      if (!(pontos === 1 && casas > 0 && casas <= 2)) s = s.replace(/\./g, '');
    }
  } else {
    if (temPonto && temVirgula) {
      s = s.replace(/,/g, '');
    } else if (temVirgula) {
      const partes = s.split(',');
      s = partes.length === 2 && partes[1].length === 3 && partes[0].length <= 3
        ? s.replace(',', '')
        : s.replace(',', '.');
    }
  }

  const n = Number(s.replace(/[^\d.\-]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

/* --------------------------- detecção de colunas ------------------------ */

const CAMPOS = {
  item: ['item', 'it', 'n', 'no', 'num', 'numero', 'nº', 'ordem'],
  codigo: ['codigo', 'cod', 'referencia', 'ref', 'codigo sinapi', 'codigo sicro', 'insumo'],
  descricao: ['descricao', 'desc', 'discriminacao', 'especificacao', 'servico', 'servicos', 'insumo', 'etapa', 'nome'],
  unidade: ['unidade', 'unid', 'und', 'un', 'unid.'],
  quantidade: ['quantidade', 'quant', 'qtd', 'qtde', 'quant.'],
  coeficiente: ['coeficiente', 'coef', 'coef.', 'indice'],
  preco: ['preco unitario', 'preco unit', 'preco', 'p unit', 'unitario', 'valor unitario', 'custo unitario', 'valor unit'],
  total: ['total', 'valor total', 'subtotal', 'parcial', 'valor']
};

function mapearCabecalho(celulas) {
  const mapa = {};
  celulas.forEach((c, i) => {
    const k = chave(c);
    if (!k) return;
    for (const [campo, nomes] of Object.entries(CAMPOS)) {
      if (mapa[campo] != null) continue;
      if (nomes.some((n) => k === chave(n) || k.includes(chave(n)))) mapa[campo] = i;
    }
  });
  return mapa;
}

function pareceCabecalho(celulas) {
  const mapa = mapearCabecalho(celulas);
  return (mapa.descricao != null || mapa.item != null) && (mapa.quantidade != null || mapa.preco != null || mapa.total != null);
}

/* Linhas de fechamento ("TOTAL GERAL", "Subtotal 1.2", "Soma") não são itens.
   Em exportações do Excel o rótulo costuma cair na coluna do item — por isso
   a checagem olha o item, a descrição e as três primeiras células. */
const ROTULO_TOTAL = /^(total|subtotal|soma|valor\s+total|total\s+geral|total\s+do\s+or[çc]amento)\b/i;

function ehLinhaDeTotal(item, descricao, celulas) {
  if (/^[\d]/.test(String(item || ''))) return false; // item numerado é serviço
  if (ROTULO_TOTAL.test(`${item} ${descricao}`.trim())) return true;
  return (celulas || []).slice(0, 3).some((x) => {
    const s = String(x || '').trim();
    return s.length > 0 && s.length < 40 && ROTULO_TOTAL.test(s);
  });
}

/* ------------------------------- parsers -------------------------------- */

function nivelDoItem(item, indice) {
  const s = String(item || '').trim();
  if (!s) return 1;
  const pontos = (s.match(/[.\-]/g) || []).length;
  if (pontos > 0) return pontos + 1;
  // item puramente numérico sem separador: usa a sequência
  return 1;
}

/**
 * Lê o orçamento sintético ou a composição analítica.
 * @param {string} texto
 * @param {'sintetico'|'analitico'} tipo
 */
function lerOrcamento(texto, tipo = 'sintetico') {
  const delim = detectarDelimitador(texto);
  const linhas = String(texto || '').split(/\r?\n/).filter((l) => l.trim() !== '');
  if (!linhas.length) return { tipo, itens: [], avisos: ['Nada para ler.'], colunas: {} };

  const avisos = [];
  let inicio = 0;
  let mapa = mapearCabecalho(dividirLinha(linhas[0], delim));

  if (!pareceCabecalho(dividirLinha(linhas[0], delim))) {
    mapa = tipo === 'analitico'
      ? { item: 0, codigo: 1, descricao: 2, unidade: 3, coeficiente: 4, preco: 5, total: 6 }
      : { item: 0, codigo: 1, descricao: 2, unidade: 3, quantidade: 4, preco: 5, total: 6 };
    avisos.push('Cabeçalho não reconhecido — assumida a ordem: Item, Código, Descrição, Unidade, ' +
      (tipo === 'analitico' ? 'Coeficiente' : 'Quantidade') + ', Preço, Total.');
  } else {
    inicio = 1;
  }

  const decimalVirgula = delim !== ',';

  const itens = [];
  for (let i = inicio; i < linhas.length; i++) {
    const c = dividirLinha(linhas[i], delim);
    const pega = (campo) => (mapa[campo] != null ? c[mapa[campo]] : '');

    const descricao = String(pega('descricao') || '').trim();
    const item = String(pega('item') || '').trim();
    if (!descricao && !item) continue;
    if (ehLinhaDeTotal(item, descricao, c)) continue;

    const quantidade = paraNumero(pega('quantidade'), decimalVirgula);
    const coeficiente = paraNumero(pega('coeficiente'), decimalVirgula);
    const preco = paraNumero(pega('preco'), decimalVirgula);
    const totalLido = paraNumero(pega('total'), decimalVirgula);
    const calculado = tipo === 'analitico' ? coeficiente * preco : quantidade * preco;
    const total = totalLido || calculado;

    itens.push({
      ordem: itens.length,
      item: item || String(itens.length + 1),
      codigo: String(pega('codigo') || '').trim(),
      descricao,
      unidade: String(pega('unidade') || '').trim(),
      quantidade: tipo === 'sintetico' ? quantidade : 0,
      coeficiente: tipo === 'analitico' ? coeficiente : 0,
      preco_unitario: preco,
      total: r2(total),
      nivel: nivelDoItem(item),
      pai: null
    });
  }

  if (tipo === 'analitico') {
    // o campo "item" da analítica é o código do serviço; o pai vem da coluna item
    itens.forEach((it) => { it.pai = it.item; });
  }

  // hierarquia do sintético: cada linha é filha do último ancestral de nível menor
  if (tipo === 'sintetico') {
    const pilha = [];
    itens.forEach((it) => {
      while (pilha.length && pilha[pilha.length - 1].nivel >= it.nivel) pilha.pop();
      it.pai = pilha.length ? pilha[pilha.length - 1].item : null;
      pilha.push(it);
    });
    const pais = new Set(itens.map((i) => i.pai).filter(Boolean));
    itens.forEach((it) => { it.temFilhos = pais.has(it.item); });
  }

  const somaTotal = itens.filter((i) => tipo === 'sintetico' ? !i.temFilhos : true)
    .reduce((s, i) => s + i.total, 0);

  return {
    tipo,
    itens,
    colunas: mapa,
    delimitador: delim === '\t' ? 'tabulação' : delim,
    total: r2(somaTotal),
    avisos
  };
}

/**
 * Cronograma físico-financeiro: primeira coluna é a etapa, as demais são meses.
 */
function lerCronograma(texto) {
  const delim = detectarDelimitador(texto);
  const linhas = String(texto || '').split(/\r?\n/).filter((l) => l.trim() !== '');
  if (linhas.length < 2) return { meses: [], linhas: [], total: 0, avisos: ['Planilha vazia.'] };

  const decimalVirgula = delim !== ',';
  const cabecalho = dividirLinha(linhas[0], delim);
  const meses = cabecalho.slice(1).filter((m) => m !== '');
  const out = [];
  let total = 0;

  for (let i = 1; i < linhas.length; i++) {
    const c = dividirLinha(linhas[i], delim);
    const rotulo = c[0];
    if (!rotulo) continue;
    if (/^total/i.test(rotulo)) continue;
    const valores = meses.map((_, j) => paraNumero(c[j + 1], decimalVirgula));
    const soma = valores.reduce((a, b) => a + b, 0);
    total += soma;
    out.push({ rotulo, valores, total: soma });
  }

  return { meses, linhas: out, total: r2(total), avisos: [] };
}

/* ------------------------------- curva ABC ------------------------------ */

function curvaABC(itens, limiteA = 0.8, limiteB = 0.95) {
  const lista = itens.filter((i) => i.total > 0).slice().sort((a, b) => b.total - a.total);
  const total = lista.reduce((s, i) => s + i.total, 0);
  let acumulado = 0;
  return lista.map((i) => {
    acumulado += i.total;
    const acumuladoPct = total ? acumulado / total : 0;
    return {
      ...i,
      participacao: total ? i.total / total : 0,
      acumulado: acumuladoPct,
      classe: acumuladoPct <= limiteA ? 'A' : acumuladoPct <= limiteB ? 'B' : 'C'
    };
  });
}

/** Agrega insumos de todas as composições analíticas por código. */
function curvaInsumos(itensAnaliticos) {
  const mapa = new Map();
  for (const it of itensAnaliticos) {
    const k = it.codigo || chave(it.descricao);
    if (!k) continue;
    const atual = mapa.get(k) || {
      codigo: it.codigo, descricao: it.descricao, unidade: it.unidade,
      coeficiente: 0, total: 0, ocorrencias: 0
    };
    atual.coeficiente += it.coeficiente || 0;
    atual.total += it.total || 0;
    atual.ocorrencias += 1;
    mapa.set(k, atual);
  }
  return curvaABC([...mapa.values()]);
}

/** Resumo por etapa de primeiro nível, para o painel do orçamento. */
function resumoPorEtapa(itens) {
  const mapa = new Map();
  for (const it of itens) {
    if (it.temFilhos) continue; // só as folhas somam
    const raiz = raizDe(it, itens);
    if (!raiz) continue;
    const atual = mapa.get(raiz.item) || { item: raiz.item, descricao: raiz.descricao, total: 0, servicos: 0 };
    atual.total += it.total;
    atual.servicos += 1;
    mapa.set(raiz.item, atual);
  }
  return [...mapa.values()].sort((a, b) => b.total - a.total);
}

function raizDe(item, itens) {
  let atual = item;
  let guarda = 0;
  while (atual.pai && guarda++ < 20) {
    const pai = itens.find((x) => x.item === atual.pai);
    if (!pai) break;
    atual = pai;
  }
  return atual;
}

module.exports = {
  detectarDelimitador, dividirLinha, paraNumero, mapearCabecalho,
  lerOrcamento, lerCronograma, curvaABC, curvaInsumos, resumoPorEtapa, raizDe,
  ehLinhaDeTotal
};
