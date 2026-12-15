'use strict';
/* =========================================================================
   Aditivo contratual — Lei nº 14.133/2021, arts. 124 a 127, 132 e 125
   -------------------------------------------------------------------------
   O limite de 25% (ou 50% em reforma de edifício ou equipamento) é medido
   sobre o VALOR INICIAL ATUALIZADO do contrato — não sobre o saldo, não sobre
   o valor atual com aditivos. Confundir a base do limite é o erro que faz o
   gestor estourar o teto sem perceber.

   Acréscimo acima do limite é nulo; supressão acima de 25% só por acordo
   entre as partes. Preço de item novo segue o art. 127.
   ========================================================================= */

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const num = (v, d = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};

const TIPOS = Object.freeze([
  { id: 'acrescimo', nome: 'Acréscimo de quantidade ou de objeto', sujeitoLimite: true, sinal: 1 },
  { id: 'supressao', nome: 'Supressão de quantidade ou de objeto', sujeitoLimite: true, sinal: -1 },
  { id: 'qualitativa', nome: 'Alteração qualitativa (sem mudança de valor)', sujeitoLimite: false, sinal: 0 },
  { id: 'prorrogacao', nome: 'Prorrogação de prazo', sujeitoLimite: false, sinal: 0 }
]);

/**
 * @param {object} d
 * @param {number} d.valorInicialAtualizado  valor inicial corrigido (base do limite)
 * @param {number} d.aditivosAnteriores      soma dos acréscimos já formalizados
 * @param {string} d.tipo
 * @param {number} d.valor                   valor do aditivo pretendido (positivo)
 * @param {boolean} d.reformaEdificio        reforma de edifício ou de equipamento
 * @param {number} d.limiteBase              limite geral (padrão 25)
 * @param {number} d.limiteReforma           limite em reforma (padrão 50)
 */
function calcular(d = {}) {
  const tipo = TIPOS.find((t) => t.id === d.tipo) || TIPOS[0];
  const base = num(d.valorInicialAtualizado);
  const anteriores = num(d.aditivosAnteriores);
  const valor = Math.abs(num(d.valor));
  const limiteGeral = num(d.limiteBase, 25);
  const limiteReforma = num(d.limiteReforma, 50);

  const limite = d.reformaEdificio && tipo.id === 'acrescimo' ? limiteReforma : limiteGeral;
  const alertas = [];
  const impedimentos = [];

  if (!base) {
    impedimentos.push('Informe o valor inicial atualizado do contrato — é a base legal do limite.');
  }
  if (!valor) alertas.push('O valor do aditivo está zerado: nada a formalizar.');

  const acumuladoAntes = r2(anteriores);
  const acumuladoDepois = r2(anteriores + (tipo.sujeitoLimite ? valor : 0));
  const pctAntes = base > 0 ? acumuladoAntes / base : 0;
  const pctDepois = base > 0 ? acumuladoDepois / base : 0;
  const limiteRs = r2(base * (limite / 100));
  const disponivel = r2(Math.max(0, limiteRs - acumuladoAntes));

  let excedeu = false;
  if (tipo.sujeitoLimite && base > 0) {
    if (tipo.id === 'acrescimo' && acumuladoDepois > limiteRs + 0.005) {
      excedeu = true;
      impedimentos.push(`Acréscimo acumulado de ${pctDepois * 100 > 0 ? (pctDepois * 100).toFixed(2).replace('.', ',') : '0'}% ultrapassa o limite de ${limite}% (${limiteRs.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}). Excesso de ${r2(acumuladoDepois - limiteRs).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} — acréscimo acima do limite é nulo.`);
    }
    if (tipo.id === 'supressao' && pctDepois > limiteGeral / 100 + 0.00005) {
      excedeu = true;
      impedimentos.push(`Supressão acumulada de ${(pctDepois * 100).toFixed(2).replace('.', ',')}% acima de ${limiteGeral}%: só é admitida por acordo entre as partes (art. 125).`);
    }
  }

  if (d.reformaEdificio && tipo.id !== 'acrescimo') {
    alertas.push('O limite de 50% vale apenas para acréscimos em reforma de edifício ou de equipamento — não para supressão.');
  }
  if (tipo.id === 'qualitativa' || tipo.id === 'prorrogacao') {
    alertas.push('Alteração qualitativa e prorrogação não consomem o limite de 25%, mas exigem justificativa técnica e, na qualitativa com mudança de valor, observância do art. 127.');
  }

  const valorFinal = tipo.sinal >= 0 ? valor : -valor;

  return {
    tipo: 'aditivo',
    tipoId: tipo.id,
    tipoNome: tipo.nome,
    valorInicialAtualizado: base,
    aditivosAnteriores: acumuladoAntes,
    valor, valorFinal,
    reformaEdificio: !!d.reformaEdificio,
    limite, limiteRs, disponivel,
    acumuladoAntes, acumuladoDepois,
    pctAntes, pctDepois,
    excedeu,
    bloqueado: excedeu || impedimentos.length > 0,
    alertas, impedimentos,
    conclusao: impedimentos.length
      ? 'Aditivo não pode ser formalizado nos termos propostos.'
      : tipo.id === 'qualitativa' || tipo.id === 'prorrogacao'
        ? 'Aditivo sem consumo de limite — formalizar com justificativa técnica.'
        : `Aditivo de ${(pctDepois * 100).toFixed(2).replace('.', ',')}% acumulado, dentro do limite de ${limite}%.`,
    base: [
      { norma: 'Lei nº 14.133/2021, art. 125', uso: 'Acréscimos e supressões de até 25% do valor inicial atualizado; até 50% para acréscimo em reforma de edifício ou equipamento; supressão acima de 25% só por acordo.' },
      { norma: 'Lei nº 14.133/2021, art. 124', uso: 'Hipóteses de alteração unilateral e consensual do contrato.' },
      { norma: 'Lei nº 14.133/2021, art. 127', uso: 'Preço de item novo: mercado ou preço unitário do contrato com desconto.' },
      { norma: 'Lei nº 14.133/2021, art. 132', uso: 'Formalização por termo aditivo, com publicação.' }
    ],
    memoria: [
      {
        etapa: 'Base do limite (valor inicial atualizado)',
        formula: 'valor inicial corrigido',
        substituicao: base.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
        resultado: base, tipo: 'brl'
      },
      {
        etapa: 'Aditivos anteriores',
        formula: 'Σ acréscimos já formalizados',
        substituicao: acumuladoAntes.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
        resultado: acumuladoAntes, tipo: 'brl'
      },
      {
        etapa: 'Percentual acumulado com o novo aditivo',
        formula: '(anteriores + novo) ÷ valor inicial atualizado',
        substituicao: `(${acumuladoAntes.toFixed(2)} + ${(tipo.sujeitoLimite ? valor : 0).toFixed(2)}) ÷ ${base.toFixed(2)}`,
        resultado: pctDepois, tipo: 'pct'
      },
      {
        etapa: 'Limite legal em reais',
        formula: `valor inicial atualizado × ${limite}%`,
        substituicao: `${base.toFixed(2)} × ${(limite / 100).toFixed(2)}`,
        resultado: limiteRs, tipo: 'brl'
      },
      {
        etapa: 'Saldo disponível antes do aditivo',
        formula: 'limite em reais − aditivos anteriores',
        substituicao: `${limiteRs.toFixed(2)} − ${acumuladoAntes.toFixed(2)}`,
        resultado: disponivel, tipo: 'brl'
      }
    ]
  };
}

module.exports = { calcular, TIPOS };
