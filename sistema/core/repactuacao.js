'use strict';
/* =========================================================================
   Repactuação — Lei nº 14.133/2021, art. 135 e art. 136, II
   -------------------------------------------------------------------------
   Só cabe em serviço continuado com dedicação exclusiva ou predominância de
   mão de obra, com data-base vinculada ao acordo, convenção ou dissídio
   coletivo da categoria. A recomposição é analítica, item a item da planilha
   de custos, e retroage à data-base.

   Em obra ou serviço comum de engenharia sem dedicação exclusiva, a
   repactuação em regra não se aplica: o sistema alerta e indica reajuste
   (índice) ou revisão (fato novo).
   ========================================================================= */

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const num = (v, d = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};

const TIPOS_ELEGIVEIS = Object.freeze([
  { id: 'servico_continuado', nome: 'Serviço continuado com dedicação exclusiva', elegivel: true },
  { id: 'servico_comum', nome: 'Serviço comum', elegivel: false },
  { id: 'obra', nome: 'Obra / engenharia', elegivel: false },
  { id: 'fornecimento', nome: 'Fornecimento de bens', elegivel: false },
  { id: 'locacao', nome: 'Locação de equipamentos', elegivel: false }
]);

/**
 * @param {object} d
 * @param {string} d.tipoObjeto
 * @param {Array}  d.itens  [{ descricao, valor, variacaoPct, elegivel, grupo }]
 * @param {string} d.dataBase        data-base da categoria (CCT/dissídio)
 * @param {string} d.dataRepactuacao data do pedido
 * @param {boolean} d.deducaoExclusiva  há dedução de itens não elegíveis
 */
function calcular(d = {}) {
  const tipo = TIPOS_ELEGIVEIS.find((t) => t.id === d.tipoObjeto) || TIPOS_ELEGIVEIS[0];
  const itens = Array.isArray(d.itens) ? d.itens : [];
  const alertas = [];

  const aplicavel = tipo.elegivel;
  if (!aplicavel) {
    alertas.push(`Repactuação não se aplica a "${tipo.nome}": falta dedicação exclusiva ou predominância de mão de obra. Use reajuste pelo índice contratual (art. 25, § 7º) ou revisão por fato novo (art. 124, II, "d").`);
  }

  const linhas = itens.map((it) => {
    const valor = num(it.valor);
    const variacao = num(it.variacaoPct);
    const elegivel = it.elegivel !== false;
    const efeito = elegivel ? r2(valor * (variacao / 100)) : 0;
    return {
      descricao: String(it.descricao || '—'),
      grupo: it.grupo || 'mão de obra',
      valor, variacaoPct: variacao, elegivel,
      efeito,
      novoValor: r2(valor + efeito)
    };
  });

  const totalBase = r2(linhas.reduce((s, l) => s + l.valor, 0));
  const totalEfeito = r2(linhas.reduce((s, l) => s + l.efeito, 0));
  const totalNovo = r2(totalBase + totalEfeito);
  const deltaPct = totalBase > 0 ? totalEfeito / totalBase : 0;

  const naoElegiveis = linhas.filter((l) => !l.elegivel);
  if (naoElegiveis.length) {
    alertas.push(`${naoElegiveis.length} item(ns) não elegível(is) ficaram fora da repactuação — insumos e equipamentos seguem o índice contratual, não a variação da CCT.`);
  }
  if (!linhas.length) alertas.push('Informe a planilha de custos: sem os itens não há como recompor.');
  if (!d.dataBase) alertas.push('Informe a data-base da categoria (CCT ou dissídio) — é dela que corre a retroatividade.');
  if (!d.dataRepactuacao) alertas.push('Informe a data do pedido de repactuação.');

  const retro = d.dataBase && d.dataRepactuacao
    ? `Efeitos retroagem à data-base de ${formatarData(d.dataBase)}.`
    : 'Retroatividade não calculada por falta de datas.';

  return {
    tipo: 'repactuacao',
    aplicavel,
    tipoObjeto: tipo.id,
    tipoObjetoNome: tipo.nome,
    dataBase: d.dataBase || null,
    dataRepactuacao: d.dataRepactuacao || null,
    itens: linhas,
    totalBase, totalEfeito, totalNovo, deltaPct,
    retro,
    alertas,
    conclusao: aplicavel
      ? `Repactuação de ${(deltaPct * 100).toFixed(2).replace('.', ',')}% sobre a planilha de custos, com efeito retroativo à data-base.`
      : 'Repactuação não aplicável ao objeto — usar reajuste ou revisão.',
    base: [
      { norma: 'Lei nº 14.133/2021, art. 135', uso: 'Repactuação para serviços contínuos com dedicação exclusiva ou predominância de mão de obra, com demonstração analítica da variação dos custos.' },
      { norma: 'Lei nº 14.133/2021, art. 136, II', uso: 'Formaliza-se por apostilamento quando não altera o valor inicial por fato novo.' },
      { norma: 'Lei nº 14.133/2021, art. 25, § 7º', uso: 'Para os demais objetos, o caminho é o reajuste pelo índice do edital.' },
      { norma: 'Súmula TCU nº 250', uso: 'A repactuação deve observar a data-base da categoria e a demonstração analítica dos custos.' }
    ],
    memoria: [
      {
        etapa: 'Base elegível',
        formula: 'Σ valor dos itens elegíveis',
        substituicao: linhas.filter((l) => l.elegivel).map((l) => l.valor.toFixed(2)).join(' + ') || '—',
        resultado: r2(linhas.filter((l) => l.elegivel).reduce((s, l) => s + l.valor, 0)), tipo: 'brl'
      },
      {
        etapa: 'Efeito da repactuação',
        formula: 'Σ (valor do item × variação da CCT)',
        substituicao: linhas.filter((l) => l.elegivel).map((l) => `${l.valor.toFixed(2)} × ${l.variacaoPct.toFixed(2)}%`).join(' + ') || '—',
        resultado: totalEfeito, tipo: 'brl'
      },
      {
        etapa: 'Variação sobre a planilha',
        formula: 'efeito ÷ base total',
        substituicao: `${totalEfeito.toFixed(2)} ÷ ${totalBase.toFixed(2)}`,
        resultado: deltaPct, tipo: 'pct'
      }
    ]
  };
}

function formatarData(iso) {
  const d = new Date(`${String(iso).slice(0, 10)}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

module.exports = { calcular, TIPOS_ELEGIVEIS };
