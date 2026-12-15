'use strict';
/* =========================================================================
   Reajuste de preços — Lei nº 14.133/2021, art. 25, § 7º e art. 92, V;
   periodicidade mínima de 12 meses (Lei nº 10.192/2001, art. 2º).

   Reajuste não exige prova de desequilíbrio: é aplicação automática do índice
   pactuado sobre as parcelas ainda não executadas. Formaliza-se por
   apostilamento (art. 136, I), porque não altera o valor do contrato por fato
   novo — apenas repõe a inflação prevista no edital.
   ========================================================================= */

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const num = (v, d = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};

const INDICES = [
  { id: 'incc', nome: 'INCC-DI — construção civil', fonte: 'FGV/IBGE' },
  { id: 'ipca', nome: 'IPCA — inflação ao consumidor', fonte: 'IBGE' },
  { id: 'sinapi', nome: 'SINAPI — custos da construção', fonte: 'Caixa/IBGE' },
  { id: 'igpm', nome: 'IGP-M', fonte: 'FGV' },
  { id: 'proprio', nome: 'Índice próprio previsto no edital', fonte: 'Edital' }
];

function mesesEntre(a, b) {
  const x = a ? new Date(`${a}T12:00:00Z`) : null;
  const y = b ? new Date(`${b}T12:00:00Z`) : null;
  if (!x || !y || Number.isNaN(x.getTime()) || Number.isNaN(y.getTime())) return 0;
  return Math.max(0, (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + (y.getUTCMonth() - x.getUTCMonth()));
}

/**
 * @param {object} d
 * @param {number} d.valorBase       saldo ou parcela a reajustar
 * @param {number} d.indiceBase      número-índice na data-base
 * @param {number} d.indiceAtual     número-índice na data do reajuste
 * @param {string} d.dataBase        data-base do orçamento estimado
 * @param {string} d.dataReajuste    data do reajuste pretendido
 * @param {number} [d.periodicidade] meses mínimos (padrão 12)
 * @param {string} [d.indice]        id do índice
 */
function calcular(d = {}) {
  const valorBase = num(d.valorBase);
  const indiceBase = num(d.indiceBase);
  const indiceAtual = num(d.indiceAtual);
  const periodicidade = num(d.periodicidade, 12);
  const meses = mesesEntre(d.dataBase, d.dataReajuste);

  const alertas = [];
  let aplicavel = true;
  if (!valorBase) { aplicavel = false; alertas.push('Informe o saldo ou a parcela a reajustar.'); }
  if (!indiceBase || !indiceAtual) { aplicavel = false; alertas.push('Informe os dois números-índice: o da data-base e o da data do reajuste.'); }
  if (indiceBase && indiceAtual && indiceAtual < indiceBase) {
    alertas.push('O índice atual é menor que o da data-base: o resultado é uma redução. Confirme se não houve troca de índice ou de data-base.');
  }
  if (meses > 0 && meses < periodicidade) {
    aplicavel = false;
    alertas.push(`Intervalo de ${meses} mês(es) desde a data-base: o reajuste exige ao menos ${periodicidade} meses (Lei nº 10.192/2001, art. 2º).`);
  }
  if (!d.dataBase || !d.dataReajuste) {
    alertas.push('Datas incompletas — a periodicidade não pôde ser conferida.');
  }

  const fator = indiceBase > 0 ? indiceAtual / indiceBase : 1;
  const deltaPct = fator - 1;
  const novoValor = r2(valorBase * fator);
  const delta = r2(novoValor - valorBase);

  const indice = INDICES.find((i) => i.id === d.indice) || null;

  return {
    tipo: 'reajuste',
    aplicavel,
    indice: indice ? indice.nome : 'Índice informado',
    indiceFonte: indice ? indice.fonte : null,
    meses, periodicidade,
    dataBase: d.dataBase || null,
    dataReajuste: d.dataReajuste || null,
    valorBase, indiceBase, indiceAtual,
    fator, deltaPct, novoValor, delta,
    alertas,
    conclusao: !aplicavel
      ? 'Reajuste não aplicável nos termos informados.'
      : delta >= 0
        ? `Reajuste de ${(deltaPct * 100).toFixed(2).replace('.', ',')}% sobre ${valorBase.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.`
        : `Variação negativa de ${(deltaPct * 100).toFixed(2).replace('.', ',')}%.`,
    base: [
      { norma: 'Lei nº 14.133/2021, art. 25, § 7º', uso: 'O edital deve prever o índice de reajustamento, com data-base vinculada à data do orçamento estimado.' },
      { norma: 'Lei nº 14.133/2021, art. 92, V', uso: 'O contrato deve conter cláusula com o critério de reajuste.' },
      { norma: 'Lei nº 10.192/2001, art. 2º', uso: 'Periodicidade mínima de doze meses para o reajuste.' },
      { norma: 'Lei nº 14.133/2021, art. 136, I', uso: 'Reajuste formaliza-se por apostilamento, dispensada a celebração de termo aditivo.' }
    ],
    memoria: [
      {
        etapa: 'Fator de reajuste',
        formula: 'índice atual ÷ índice da data-base',
        substituicao: `${num(d.indiceAtual).toFixed(4)} ÷ ${num(d.indiceBase).toFixed(4)}`,
        resultado: fator, tipo: 'fator'
      },
      {
        etapa: 'Variação',
        formula: 'fator − 1',
        substituicao: `${fator.toFixed(6)} − 1`,
        resultado: deltaPct, tipo: 'pct'
      },
      {
        etapa: 'Novo valor',
        formula: 'valor base × fator',
        substituicao: `${valorBase.toFixed(2)} × ${fator.toFixed(6)}`,
        resultado: novoValor, tipo: 'brl'
      },
      {
        etapa: 'Efeito financeiro',
        formula: 'novo valor − valor base',
        substituicao: `${novoValor.toFixed(2)} − ${valorBase.toFixed(2)}`,
        resultado: delta, tipo: 'brl'
      }
    ]
  };
}

/** Série de reajustes ano a ano, a partir de uma série de índices. */
function serie({ valorBase, indices = [], periodicidade = 12 }) {
  const out = [];
  const base = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const atual = indices[i];
    const r = calcular({
      valorBase, indiceBase: base.valor, indiceAtual: atual.valor,
      dataBase: base.data, dataReajuste: atual.data, periodicidade
    });
    out.push({ ...r, rotulo: atual.rotulo || atual.data });
  }
  return out;
}

module.exports = { calcular, serie, INDICES, mesesEntre };
