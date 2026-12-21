'use strict';
/* =========================================================================
   Medições mensais e emissão de nota fiscal
   -------------------------------------------------------------------------
   Converte o diagnóstico de reequilíbrio em valores concretos:
     · novo valor global do contrato
     · valor de cada medição mensal (antes e depois do reequilíbrio)
     · tributos destacados por competência (CBS, IBS, ISS) para a NF

   A distribuição mensal vem do cronograma físico-financeiro quando existe;
   sem ele, o valor é rateado linearmente pelo prazo do contrato.
   ========================================================================= */

const tax = require('./tax');

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

function chaveMes(ano, mes) {
  return `${ano}-${String(mes).padStart(2, '0')}`;
}

function rotuloMes(ano, mes) {
  return `${MESES_CURTOS[mes - 1]}/${ano}`;
}

/** Lista de competências entre duas datas (inclusive). */
function competencias(inicio, fim, fallbackAno = 2027) {
  const a = inicio ? new Date(inicio) : null;
  const b = fim ? new Date(fim) : null;
  const out = [];

  if (!a || !b || Number.isNaN(a.getTime()) || Number.isNaN(b.getTime()) || b < a) {
    for (let m = 1; m <= 12; m++) {
      out.push({ ano: fallbackAno, mes: m, chave: chaveMes(fallbackAno, m), rotulo: rotuloMes(fallbackAno, m) });
    }
    return out;
  }

  let ano = a.getUTCFullYear();
  let mes = a.getUTCMonth() + 1;
  let guarda = 0;
  while ((ano < b.getUTCFullYear() || (ano === b.getUTCFullYear() && mes <= b.getUTCMonth() + 1)) && guarda++ < 600) {
    out.push({ ano, mes, chave: chaveMes(ano, mes), rotulo: rotuloMes(ano, mes) });
    mes += 1;
    if (mes > 12) { mes = 1; ano += 1; }
  }
  return out.length ? out : competencias(null, null, fallbackAno);
}

/** Soma por coluna (mês) de um cronograma físico-financeiro já lido. */
function colunasDoCronograma(cronograma) {
  if (!cronograma || !Array.isArray(cronograma.linhas)) return null;
  const n = (cronograma.meses || []).length;
  if (!n) return null;
  const cols = new Array(n).fill(0);
  for (const l of cronograma.linhas) {
    (l.valores || []).forEach((v, j) => { if (j < n) cols[j] += Number(v) || 0; });
  }
  const total = cols.reduce((s, v) => s + v, 0);
  return { valores: cols, total };
}

/**
 * @param {object} contrato    contrato já normalizado (camelCase)
 * @param {object} empresa     { regime }
 * @param {object} diagnostico resultado de rebalance.diagnosticar
 * @param {object} opts        { anoRef, marco, distribuicao, aplicarReequilibrio, cronograma }
 */
function simular(contrato = {}, empresa = {}, diagnostico = {}, opts = {}) {
  const anoRef = Number(opts.anoRef) || 2027;
  const marco = String(opts.marco || `${anoRef}-01`);
  const distribuicao = opts.distribuicao === 'cronograma' ? 'cronograma' : 'linear';
  const aplicar = opts.aplicarReequilibrio !== false;
  const pleitoPct = Number(diagnostico && diagnostico.pleito ? diagnostico.pleito.percentual : 0) || 0;
  const fator = aplicar ? 1 + pleitoPct : 1;

  const valorContrato = Number(contrato.valorAtual || contrato.valorInicial || 0) || 0;
  const saldoDeclarado = Number(contrato.saldo) || 0;
  const regime = (empresa && empresa.regime) || 'presumido';
  const iss = Number(contrato.iss != null ? contrato.iss : 5);
  const esfera = contrato.esfera || 'federal';
  const cprb = Number(contrato.cprb || 0);

  const cols = distribuicao === 'cronograma' ? colunasDoCronograma(opts.cronograma) : null;

  /* Com cronograma, as competências são as colunas dele: o cronograma descreve
     o saldo a executar, não a vida inteira do contrato. Sem cronograma, vale
     a vigência inteira rateada. */
  let comps;
  if (cols && Array.isArray(opts.cronograma.meses) && opts.cronograma.meses.length) {
    comps = opts.cronograma.meses.map((chave) => {
      const [a, m] = String(chave).split('-').map(Number);
      return { ano: a, mes: m, chave: String(chave), rotulo: rotuloMes(a, m) };
    });
  } else {
    comps = competencias(contrato.dataInicio, contrato.dataFim, anoRef);
  }

  // base mensal
  let bases;
  let origemBase;
  if (cols && cols.total > 0) {
    origemBase = 'cronograma';
    bases = comps.map((_, i) => (i < cols.valores.length ? cols.valores[i] : 0));
    // se o cronograma cobre menos meses que as competências, o resto fica zerado de propósito
  } else {
    origemBase = 'linear';
    const media = valorContrato / comps.length;
    bases = comps.map(() => media);
  }

  const somaBases = bases.reduce((s, v) => s + v, 0) || 1;
  const cacheCarga = new Map();
  const cargaDoAno = (ano) => {
    if (!cacheCarga.has(ano)) {
      cacheCarga.set(ano, tax.carga({ ano, regime, iss, esfera, cprb }));
    }
    return cacheCarga.get(ano);
  };

  let acumuladoFisico = 0;
  const meses = comps.map((cp, i) => {
    const base = bases[i];
    acumuladoFisico += base / somaBases;
    const reajustado = cp.chave >= marco;
    const fatorMes = reajustado ? fator : 1;
    const valor = base * fatorMes;
    const carga = cargaDoAno(cp.ano);
    const aliq = (nome) => (carga.componentes.find((x) => x.nome === nome) || {}).aliquota || 0;

    const cbs = valor * (aliq('CBS') / 100);
    const ibs = valor * (aliq('IBS') / 100);
    const issValor = valor * (aliq('ISS') / 100);
    const pisCofins = valor * ((aliq('PIS') + aliq('COFINS')) / 100);
    const tributos = cbs + ibs + issValor + pisCofins;
    const retencoes = issValor + cbs + ibs;

    return {
      competencia: cp.chave,
      rotulo: cp.rotulo,
      ano: cp.ano,
      fisico: somaBases ? base / somaBases : 0,
      fisicoAcumulado: Math.min(1, acumuladoFisico),
      base: r2(base),
      reajustado,
      fator: fatorMes,
      valor: r2(valor),
      diferenca: r2(valor - base),
      t: carga.total,
      cbs: r2(cbs),
      ibs: r2(ibs),
      iss: r2(issValor),
      pisCofins: r2(pisCofins),
      tributos: r2(tributos),
      retencoes: r2(retencoes),
      liquido: r2(valor - retencoes)
    };
  });

  const soma = (campo) => r2(meses.reduce((s, m) => s + (Number(m[campo]) || 0), 0));
  const valorAtual = soma('base');
  const valorNovo = soma('valor');

  const porAno = [];
  const mapaAno = new Map();
  for (const m of meses) {
    const a = mapaAno.get(m.ano) || { ano: m.ano, meses: 0, base: 0, valor: 0, tributos: 0, cbs: 0, ibs: 0, iss: 0, t: m.t };
    a.meses += 1;
    a.base += m.base;
    a.valor += m.valor;
    a.tributos += m.tributos;
    a.cbs += m.cbs;
    a.ibs += m.ibs;
    a.iss += m.iss;
    a.t = m.t;
    mapaAno.set(m.ano, a);
  }
  for (const a of mapaAno.values()) {
    porAno.push({
      ano: a.ano, meses: a.meses, base: r2(a.base), valor: r2(a.valor),
      tributos: r2(a.tributos), cbs: r2(a.cbs), ibs: r2(a.ibs), iss: r2(a.iss), t: a.t
    });
  }
  porAno.sort((x, y) => x.ano - y.ano);

  const primeiraReajustada = meses.find((m) => m.reajustado) || null;

  return {
    parametros: {
      anoRef, marco, distribuicao: origemBase, aplicarReequilibrio: aplicar,
      pleitoPct, fator, regime, iss, esfera, competencias: meses.length
    },
    resumo: {
      valorAtual,
      valorNovo,
      efeito: r2(valorNovo - valorAtual),
      efeitoPct: valorAtual ? (valorNovo - valorAtual) / valorAtual : 0,
      mediaAntes: r2(valorAtual / (meses.length || 1)),
      mediaDepois: r2(valorNovo / (meses.length || 1)),
      primeiraReajustada: primeiraReajustada ? primeiraReajustada.competencia : null,
      tributosTotais: soma('tributos'),
      liquidoTotal: soma('liquido'),
      valorContratoInformado: valorContrato
    },
    meses,
    porAno,
    avisos: avisos({ origemBase, valorContrato, saldoDeclarado, valorAtual, cols, meses, marco })
  };
}

function avisos({ origemBase, valorContrato, saldoDeclarado, valorAtual, cols, meses, marco }) {
  const out = [];
  const referencia = origemBase === 'cronograma' && saldoDeclarado > 0 ? saldoDeclarado : valorContrato;
  if (origemBase === 'linear') {
    out.push('Sem cronograma físico-financeiro importado: o valor foi rateado em partes iguais entre as competências. Importe o cronograma para medir por avanço real.');
  } else if (cols && cols.valores.length < meses.length) {
    out.push(`O cronograma cobre ${cols.valores.length} meses e as competências somam ${meses.length}. As competências sem previsão ficaram zeradas.`);
  }
  if (referencia > 0 && Math.abs(valorAtual - referencia) / referencia > 0.01) {
    const nome = referencia === saldoDeclarado ? 'saldo declarado' : 'valor atual do contrato';
    out.push(`A soma das medições (${valorAtual.toFixed(2)}) difere do ${nome} (${referencia.toFixed(2)}) em mais de 1%. Confira o cronograma e o valor contratual.`);
  }
  if (!meses.some((m) => m.reajustado)) {
    out.push(`Nenhuma competência a partir de ${marco} — o reequilíbrio não chegou a ser aplicado nesta simulação.`);
  }
  out.push('CBS e IBS são destacados na nota, não acrescidos ao valor: o preço da medição já os embute. O art. 12, §2º, V, da LC 214/2025 impede que os tributos substituídos (ISS) componham a base do IBS/CBS.');
  return out;
}

module.exports = { simular, competencias, colunasDoCronograma, MESES_CURTOS };
