'use strict';
/* =========================================================================
   Carga tributária sobre a receita do contrato (T), por regime e por ano.
   -------------------------------------------------------------------------
   Fontes: EC 132/2023 (ADCT art. 130), LC 214/2025 (art. 12, §2º, V, com a
   redação da LC 227/2026), LC 227/2026, Resolução do Senado 61/2026.

   Todos os números vêm de `core/parametros.js` — nenhum fica fixo aqui. A
   função aceita um conjunto de parâmetros já resolvido (`params`) para que a
   tela de Parâmetros consiga simular com a versão que o operador escolher.
   ========================================================================= */

const parametros = require('./parametros');

/* Retrato padrão de cada exercício, sem consultar banco. Serve de fallback
   para os testes e para o primeiro start, antes do seed. */
const padrao = (ano) => parametros.conjunto([], ano);

const CRONOGRAMA = Object.freeze(parametros.CRONOGRAMA_PADRAO);

const ALIQUOTAS = Object.freeze({
  pis: 0.65,
  cofinsCumulativo: 3.00,
  cofinsNaoCumulativo: 9.25,
  cbsReferencia: 10.50,
  cbsPadrao: 10.40,
  ibsReferencia: 17.70,
  redutorPublico: 39.70
});

const REGIMES = Object.freeze([
  { id: 'presumido', nome: 'Lucro Presumido', cumulativo: true, creditos: false },
  { id: 'real', nome: 'Lucro Real', cumulativo: false, creditos: true },
  { id: 'simples', nome: 'Simples Nacional', cumulativo: true, creditos: false }
]);

const ESFERAS = Object.freeze([
  { id: 'federal', nome: 'Federal', redutor: true },
  { id: 'estadual', nome: 'Estadual', redutor: true },
  { id: 'municipal', nome: 'Municipal', redutor: true },
  { id: 'autarquia', nome: 'Autarquia ou fundação pública', redutor: true },
  { id: 'estatal', nome: 'Empresa estatal', redutor: false },
  { id: 'privado', nome: 'Comprador privado', redutor: false }
]);

/* Exceções do art. 472, parágrafo único, da LC 214/2025: hipóteses em que o
   redutor não se aplica mesmo sendo compra pública. */
const EXCECOES_REDUTOR = Object.freeze([
  { id: 'presencial', nome: 'Compra presencial com dispensa de licitação' },
  { id: 'simples', nome: 'Fornecedor optante do Simples Nacional ou MEI' },
  { id: 'uniforme', nome: 'Operação com alíquota uniforme nacional' }
]);

/**
 * CBS efetiva do ano.
 * @param {object} o
 * @param {number} o.ano
 * @param {boolean} o.redutor  aplica o redutor de compras públicas
 * @param {object} [o.params]  conjunto de parâmetros já resolvido
 */
function cbsEfetiva({ ano, redutor = false, params, cbsReferencia, cbsPadrao, redutorPct } = {}) {
  const p = params || padrao(ano);
  if (ano <= 2026) return p.cbsTeste;
  const base = cbsReferencia != null
    ? Number(cbsReferencia)
    : (ano <= 2028 ? p.cbsPadrao : p.cbsReferencia);
  const red = redutorPct != null ? Number(redutorPct) : p.redutorPublico;
  return redutor ? base * (1 - red / 100) : base;
}

/**
 * Monta a composição de T para um contrato num dado ano.
 * @returns {{ano:number, componentes:Array, total:number, regime:string, redutor:boolean, notas:string[]}}
 */
function carga({
  ano = 2027, regime = 'presumido', iss = null, esfera = 'federal', cprb = null,
  redutor = null, cbsReferencia, cbsPadrao, redutorPct, ibsReferencia, params,
  excecoes = []
} = {}) {
  const a = Number(ano);
  const p = params || padrao(a);
  const cron = p.cron || CRONOGRAMA[a] || CRONOGRAMA[2033];
  const reg = REGIMES.find((r) => r.id === regime) || REGIMES[0];
  const esf = ESFERAS.find((e) => e.id === esfera) || ESFERAS[0];
  const issEfetivo = iss == null ? p.issPadrao : Number(iss);
  const cprbEfetivo = cprb == null ? p.cprbPadrao : Number(cprb);

  /* O redutor depende da esfera E das exceções do art. 472. */
  const temDireito = !!esf.redutor;
  const excecaoAtiva = (excecoes || []).length > 0;
  const usaRedutor = redutor == null ? (temDireito && !excecaoAtiva) : !!redutor;

  const componentes = [];
  const notas = [];
  const push = (nome, aliquota, base, obs) => {
    if (aliquota > 0) componentes.push({ nome, aliquota, base, obs: obs || '' });
  };

  if (a <= 2026) {
    /* Ano de teste: o sistema antigo permanece integral. */
    push('PIS', p.pis, 'receita', 'Regime cumulativo');
    push('COFINS', reg.cumulativo ? p.cofinsCumulativo : (p.cofinsNaoCumulativo - p.pis), 'receita',
      reg.cumulativo ? 'Cumulativo' : 'Não cumulativo (9,25% com crédito)');
    push('ISS', issEfetivo, 'receita', 'Alíquota municipal');
    push('CPRB', cprbEfetivo, 'receita', 'Contribuição previdenciária sobre a receita');
    notas.push('2026 é ano de teste: CBS 0,90% e IBS 0,10% convivem com PIS/COFINS/ICMS/ISS e são compensáveis.');
  } else {
    const cbs = cbsEfetiva({ ano: a, redutor: usaRedutor, params: p, cbsReferencia, cbsPadrao, redutorPct });
    push('CBS', cbs, 'receita', usaRedutor ? 'Com redutor de compras públicas' : 'Sem redutor');

    const ibsBase = ibsReferencia != null ? Number(ibsReferencia) : p.ibsReferencia;
    const ibs = cron.ibsTeste != null ? p.ibsTeste : ibsBase * cron.ibsRamp;
    push('IBS', ibs, 'receita', cron.ibsTeste != null ? 'Fase de teste' : `Ramp-up ${(cron.ibsRamp * 100).toFixed(0)}%`);

    const issResidual = issEfetivo * (1 - cron.ibsRamp);
    push('ISS', issResidual, 'receita', cron.ibsRamp > 0 ? `Residual ${(100 - cron.ibsRamp * 100).toFixed(0)}%` : 'Integral');
    push('CPRB', cprbEfetivo, 'receita', 'Contribuição previdenciária sobre a receita');

    if (a <= 2028) {
      notas.push('PIS/COFINS extintos. CBS integral desde 01/01/2027 (LC 214/2025).');
      notas.push('Art. 12, §2º, V, da LC 214/2025: os tributos substituídos não integram a base do IBS/CBS até 31/12/2032 — o cálculo é "por fora".');
    } else {
      notas.push(`IBS em ${(cron.ibsRamp * 100).toFixed(0)}% da alíquota de referência; ICMS/ISS reduzidos na mesma proporção.`);
    }
    if (usaRedutor) {
      notas.push(`Redutor de ${p.redutorPublico.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% (RS 61/2026) aplicado sobre a CBS — administração direta, autarquias e fundações, inclusive importações.`);
    } else if (excecaoAtiva) {
      notas.push('Redutor afastado por exceção do art. 472, parágrafo único, da LC 214/2025. CBS cheia.');
    } else if (!temDireito) {
      notas.push('Esfera sem direito ao redutor: CBS cheia.');
    }
  }

  const total = componentes.reduce((s, c) => s + c.aliquota, 0);
  return {
    ano: a, regime: reg.id, regimeNome: reg.nome, esfera, redutor: usaRedutor,
    componentes, total, notas, cronograma: cron,
    parametrosVersao: p.versao
  };
}

/** Série 2026–2033 para um mesmo contrato. */
function serie(opts = {}) {
  const out = [];
  for (let a = 2026; a <= 2033; a++) out.push(carga({ ...opts, ano: a }));
  return out;
}

/**
 * Crédito recuperável sobre insumos, por regime e ano.
 * CBS/IBS são não cumulativos para todos os regimes regulares (LC 214/2025).
 */
function credito({ ano = 2027, regime = 'presumido', aproveitamento = null, params, cbsReferencia } = {}) {
  const p = params || padrao(ano);
  const aprov = aproveitamento == null ? p.aproveitamentoCredito / 100 : Number(aproveitamento);

  if (ano <= 2026) {
    return {
      aliquota: regime === 'real' ? p.cofinsNaoCumulativo * aprov : 0,
      base: 'insumos',
      obs: regime === 'real' ? 'PIS/COFINS não cumulativo' : 'Sem crédito no regime cumulativo'
    };
  }
  const cheia = cbsReferencia != null ? Number(cbsReferencia) : p.cbsReferencia;
  return {
    aliquota: cheia * aprov,
    base: 'insumos',
    obs: 'CBS não cumulativa (crédito amplo)'
  };
}

/**
 * Crédito extraído de uma base bruta.
 * Regra do roteiro: 60% de custo bruto com CBS de 6,2712% gera 3,54 de crédito,
 * porque o tributo se extrai da base — 60 × 6,2712 ÷ 106,2712.
 */
function creditoDaBaseBruta({ baseBruta, percentualCreditavel, aliquota }) {
  const b = Number(baseBruta) || 0;
  const pc = Number(percentualCreditavel) || 0;
  const aliq = Number(aliquota) || 0;
  if (!b || !pc || !aliq) return 0;
  return b * (pc / 100) * (aliq / (100 + aliq));
}

module.exports = {
  CRONOGRAMA, ALIQUOTAS, REGIMES, ESFERAS, EXCECOES_REDUTOR,
  cbsEfetiva, carga, serie, credito, creditoDaBaseBruta, padrao
};
