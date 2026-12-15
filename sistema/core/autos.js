'use strict';
/* =========================================================================
   Autos — o prontuário do contrato
   -------------------------------------------------------------------------
   Este módulo não calcula tributo: ele monta o dossiê. Recebe o que veio do
   banco (contrato, empresa, parâmetros, planilhas) e devolve o retrato que a
   interface e o parecer consomem — sempre com a mesma forma, para que a tela
   e o documento nunca divirjam.

   Três coisas que ele garante:
     1. Todo número sai com a versão dos parâmetros que o produziu.
     2. Falta de dado essencial vira PENDÊNCIA, não valor inventado.
     3. Os três planos (direto, indireto, destinação) nunca se somam.
   ========================================================================= */

const tax = require('./tax');
const bdiCore = require('./bdi');
const parametrosCore = require('./parametros');
const rebalance = require('./rebalance');
const verificacao = require('./verificacao');
const reajusteCore = require('./reajuste');
const repactuacaoCore = require('./repactuacao');
const aditivoCore = require('./aditivo');
const planilhaCore = require('./planilha');

/* Number(null) é 0 — um exercício ausente viraria "ano zero" e o marco de
   corte sairia "0-01". Coerção estrita evita esse silêncio. */
const num = (v, d = 0) => {
  if (v === null || v === undefined || v === '') return d;
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/** Retrato dos parâmetros válidos no exercício, a partir das linhas do banco. */
function conjunto(linhas = [], exercicio = 2027) {
  return parametrosCore.conjunto(linhas, exercicio);
}

/* ------------------------------ identidade ------------------------------ */

/** Data de referência do contrato: o marco que separa executado de futuro. */
function marcoPadrao(contrato, anoRef = 2027) {
  const inicio = contrato.dataInicio ? new Date(`${String(contrato.dataInicio).slice(0, 10)}T12:00:00Z`) : null;
  const marco = new Date(`${anoRef}-01-01T12:00:00Z`);
  if (inicio && inicio > marco) return String(contrato.dataInicio).slice(0, 7);
  return `${anoRef}-01`;
}

/** Meses entre duas datas ISO (yyyy-mm-dd), nunca negativo. */
function mesesEntre(a, b) {
  const x = a ? new Date(`${String(a).slice(0, 10)}T12:00:00Z`) : null;
  const y = b ? new Date(`${String(b).slice(0, 10)}T12:00:00Z`) : null;
  if (!x || !y || Number.isNaN(x.getTime()) || Number.isNaN(y.getTime())) return 0;
  return Math.max(0, (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + (y.getUTCMonth() - x.getUTCMonth()));
}

/**
 * Saldo a executar a partir do marco. Usa o saldo declarado quando existe;
 * caso contrário rateia o valor atual pelo prazo restante.
 */
function saldoAExecutar(contrato, marco) {
  const declarado = num(contrato.saldo, 0);
  const valor = num(contrato.valorAtual, num(contrato.valorInicial, 0));
  const prazo = mesesEntre(contrato.dataInicio, contrato.dataFim) || 12;
  const decorridos = Math.max(0, mesesEntre(contrato.dataInicio, `${String(marco).slice(0, 7)}-01`));
  const restantes = Math.max(0, prazo - decorridos);
  const calculado = r2(valor * (restantes / prazo));
  return {
    valor,
    declarado: declarado > 0,
    saldo: declarado > 0 ? declarado : calculado,
    calculado,
    prazoMeses: prazo,
    mesesDecorridos: decorridos,
    mesesRestantes: restantes
  };
}

/* ------------------------------ pendências ------------------------------ */

const ESSENCIAIS = [
  { campo: 'dataProposta', rotulo: 'Data da proposta vencedora', porque: 'define a trilha jurídica (16/01/2025) e a equação original' },
  { campo: 'dataInicio', rotulo: 'Início da vigência', porque: 'delimita o que já foi executado e o saldo' },
  { campo: 'dataFim', rotulo: 'Fim da vigência', porque: 'define o prazo restante e a proximidade da prorrogação' },
  { campo: 'valorAtual', rotulo: 'Valor atual do contrato', porque: 'base do efeito financeiro' },
  { campo: 'insumosPct', rotulo: 'Percentual de insumos', porque: 'base do crédito de CBS/IBS' }
];

/**
 * O que falta para concluir. Nunca é negativa automática: é lista de juntada.
 */
function pendencias(contrato = {}, empresa = {}, planilhas = {}, documentos = []) {
  const out = [];
  for (const e of ESSENCIAIS) {
    const v = contrato[e.campo];
    if (v === null || v === undefined || v === '' || v === 0) {
      out.push({ campo: e.campo, rotulo: e.rotulo, porque: e.porque, tipo: 'dado' });
    }
  }
  if (!contrato.numero) out.push({ campo: 'numero', rotulo: 'Número do contrato', porque: 'identifica a peça nos autos', tipo: 'dado' });
  if (!contrato.processo) out.push({ campo: 'processo', rotulo: 'Número do processo administrativo', porque: 'sem ele o parecer não se junta a nada', tipo: 'dado' });
  if (!empresa || !empresa.regime) out.push({ campo: 'regime', rotulo: 'Regime tributário da contratada', porque: 'muda a carga efetiva antes e depois', tipo: 'dado' });
  if (!contrato.bdiProposta) out.push({ campo: 'bdiProposta', rotulo: 'BDI detalhado da proposta', porque: 'a parcela I é o que se recompõe', tipo: 'prova' });
  if (!planilhas.sintetico) out.push({ campo: 'planilha', rotulo: 'Planilha orçamentária', porque: 'sem ela o cálculo é global, não por item', tipo: 'prova' });
  const tipos = new Set((documentos || []).map((d) => d.tipo));
  if (!tipos.has('proposta')) out.push({ campo: 'doc-proposta', rotulo: 'Proposta vencedora juntada', porque: 'é a equação original do contrato', tipo: 'prova' });
  if (!tipos.has('matriz')) out.push({ campo: 'doc-matriz', rotulo: 'Matriz de riscos juntada', porque: 'o art. 374 exige considerar a alocação do risco tributário', tipo: 'prova' });
  return out;
}

/* ------------------------------ verificação ----------------------------- */

/**
 * Verificação de reequilíbrio com o retrato dos parâmetros do exercício.
 * @param {object} contrato  camelCase
 * @param {object} empresa   { regime }
 * @param {Array}  linhas    linhas da tabela `parametros`
 * @param {object} opts      { anoRef, marco, provaCreditos, excecoes, saldo, ... }
 */
function verificar(contrato, empresa, linhas = [], opts = {}) {
  const anoRef = num(opts.anoRef, 2027);
  const params = conjunto(linhas, anoRef);
  const marco = opts.marco || marcoPadrao(contrato, anoRef);
  const s = saldoAExecutar(contrato, marco);

  const r = verificacao.verificar(contrato, empresa || {}, {
    ...opts,
    anoRef,
    marco,
    saldo: opts.saldo != null ? num(opts.saldo) : s.saldo,
    params
  });

  return {
    ...r,
    entrada: {
      ...r.entrada,
      saldoDeclarado: s.declarado,
      saldoCalculado: s.calculado,
      prazoMeses: s.prazoMeses,
      mesesRestantes: s.mesesRestantes,
      valorContrato: s.valor
    },
    parametros: {
      versao: params.versao,
      exercicio: anoRef,
      cbsPadrao: params.cbsPadrao,
      cbsReferencia: params.cbsReferencia,
      ibsTeste: params.ibsTeste,
      redutor: params.redutorPublico,
      aproveitamento: params.aproveitamentoCredito
    }
  };
}

/* -------------------------------- reajuste ------------------------------ */

function reajustar(contrato, opts = {}) {
  const marco = opts.marco || marcoPadrao(contrato, num(opts.anoRef, 2027));
  const s = saldoAExecutar(contrato, marco);
  const valorBase = opts.valorBase != null ? num(opts.valorBase) : s.saldo;
  return {
    ...reajusteCore.calcular({
      valorBase,
      indiceBase: opts.indiceBase,
      indiceAtual: opts.indiceAtual,
      dataBase: opts.dataBase || contrato.dataBaseReajuste,
      dataReajuste: opts.dataReajuste,
      periodicidade: num(opts.periodicidade, 12),
      indice: opts.indice || contrato.indiceReajuste
    }),
    entrada: { saldo: s.saldo, saldoDeclarado: s.declarado, marco }
  };
}

/* ------------------------------ repactuação ----------------------------- */

function repactuar(contrato, opts = {}) {
  const itens = Array.isArray(opts.itens) && opts.itens.length
    ? opts.itens
    : (opts.itensDaPlanilha || []);
  return repactuacaoCore.calcular({
    tipoObjeto: opts.tipoObjeto || contrato.tipo,
    itens,
    dataBase: opts.dataBase || contrato.dataBaseReajuste,
    dataRepactuacao: opts.dataRepactuacao,
    deducaoExclusiva: contrato.deducaoExclusiva
  });
}

/* -------------------------------- aditivo ------------------------------- */

function aditar(contrato, opts = {}) {
  const valorInicial = num(contrato.valorInicial, 0);
  return aditivoCore.calcular({
    valorInicialAtualizado: opts.valorInicialAtualizado != null ? num(opts.valorInicialAtualizado) : valorInicial,
    aditivosAnteriores: opts.aditivosAnteriores != null ? num(opts.aditivosAnteriores) : num(contrato.aditivosAnteriores, 0),
    tipo: opts.tipo,
    valor: opts.valor,
    reformaEdificio: opts.reformaEdificio != null ? !!opts.reformaEdificio : !!contrato.reformaEdificio,
    limiteBase: opts.limiteBase,
    limiteReforma: opts.limiteReforma
  });
}

/* ------------------------------- cenários ------------------------------- */

/**
 * Tornado de sensibilidade: o que mais move o resultado.
 * Cada eixo varia um parâmetro e devolve o efeito líquido sobre o saldo.
 */
function cenarios(contrato, empresa, linhas = [], opts = {}) {
  const anoRef = num(opts.anoRef, 2027);
  const params = conjunto(linhas, anoRef);
  const marco = opts.marco || marcoPadrao(contrato, anoRef);
  const s = saldoAExecutar(contrato, marco);
  const base = verificar(contrato, empresa, linhas, { ...opts, anoRef, marco, saldo: s.saldo });

  const eixos = [];
  const registrar = (nome, unidade, valores, calcular) => {
    const pontos = valores.map((v) => {
      const r = calcular(v);
      return { valor: v, pleito: r.pleito.valor, pct: r.pleito.percentual, veredito: r.veredito.chave };
    });
    const min = pontos.reduce((m, p) => (p.pleito < m.pleito ? p : m), pontos[0]);
    const max = pontos.reduce((m, p) => (p.pleito > m.pleito ? p : m), pontos[0]);
    eixos.push({ nome, unidade, pontos, amplitude: r2(max.pleito - min.pleito), min, max });
  };

  registrar('Aproveitamento de crédito', '%', [40, 60, 80, 100], (v) =>
    verificar(contrato, empresa, linhas, { ...opts, anoRef, marco, saldo: s.saldo, aproveitamentoCredito: v }));

  registrar('Percentual de insumos', '%', [10, 25, 45, 60], (v) =>
    verificar({ ...contrato, insumosPct: v }, empresa, linhas, { ...opts, anoRef, marco, saldo: s.saldo }));

  registrar('Exercício de referência', 'ano', [2027, 2028, 2029, 2031, 2033], (v) =>
    verificar(contrato, empresa, linhas, { ...opts, anoRef: v, marco: marcoPadrao(contrato, v) }));

  registrar('Regime da contratada', '', ['presumido', 'real', 'simples'], (v) =>
    verificar(contrato, { regime: v }, linhas, { ...opts, anoRef, marco, saldo: s.saldo }));

  eixos.sort((a, b) => b.amplitude - a.amplitude);

  /* Cenário de provisão: CBS 11,30% com redutor de 44,20% (TCU, out/2026). */
  const tcu = rebalance.diagnosticar(contrato, empresa || {}, {
    anoRef, baseCalculo: 'total', params, deduzirCredito: true,
    aproveitamentoCredito: params.aproveitamentoCredito
  });

  return {
    base: {
      pleito: base.pleito.valor, pct: base.pleito.percentual, veredito: base.veredito.chave,
      saldo: s.saldo, marco
    },
    eixos,
    provisaoTcu: {
      pleitoPct: tcu.pleito.percentual,
      pleitoRs: r2(s.saldo * tcu.pleito.percentual),
      nota: 'Cenário de provisão conservadora: CBS de 11,30% com redutor de 44,20% (referencial do TCU de outubro de 2026), superado pela RS 61/2026.'
    },
    serie: base.serie
  };
}

/* --------------------------- resumo da planilha -------------------------- */

function resumoPlanilhas(planilhas = {}) {
  const sint = planilhas.sintetico || null;
  const ana = planilhas.analitico || null;
  const cron = planilhas.cronograma || null;

  const curvaServicos = sint
    ? planilhaCore.curvaABC(sint.itens.filter((i) => !i.temFilhos))
    : ana ? planilhaCore.curvaABC(ana.itens) : [];

  return {
    temSintetico: !!sint,
    temAnalitico: !!ana,
    temCronograma: !!cron,
    totalSintetico: sint ? sint.total : 0,
    totalAnalitico: ana ? ana.total : 0,
    itensSintetico: sint ? sint.itens.length : 0,
    itensAnalitico: ana ? ana.itens.length : 0,
    etapas: sint ? planilhaCore.resumoPorEtapa(sint.itens) : [],
    curvaServicos,
    curvaInsumos: ana ? planilhaCore.curvaInsumos(ana.itens) : [],
    cronogramaMeses: cron ? (cron.meses || []).length : 0
  };
}

/* --------------------------------- BDI --------------------------------- */

/**
 * Confronto entre o BDI da proposta e os dois métodos do roteiro.
 * (a) custo líquido de tributos recuperáveis + BDI sem gross-up cheio do IVA
 * (b) custo bruto + parcela I reduzida à carga efetiva líquida de créditos
 */
function confrontoBdi(contrato, empresa, linhas = [], opts = {}) {
  const anoRef = num(opts.anoRef, 2027);
  const p = conjunto(linhas, anoRef);
  const prem = { ...bdiCore.PREMISSAS, ...(contrato.premissas || {}) };
  const proposta = contrato.bdiProposta || {};
  const tProposta = proposta.tributos != null ? Number(proposta.tributos) : num(proposta.t, 0);

  const regime = (empresa && empresa.regime) || 'presumido';
  const iss = num(contrato.iss, p.issPadrao);
  const esfera = contrato.esfera || 'autarquia';
  const redutor = !!(tax.ESFERAS.find((e) => e.id === esfera) || {}).redutor;
  const cbs = tax.cbsEfetiva({ ano: anoRef, redutor, params: p });
  const ibs = p.ibsTeste;

  const bdiProposta = tProposta > 0 ? bdiCore.calcular({ ...prem, tributos: tProposta }) : null;

  /* Método (b): custo bruto, I = carga efetiva líquida de créditos. */
  const insumos = num(contrato.insumosPct, 45) / 100;
  const aproveitamento = num(opts.aproveitamentoCredito, p.aproveitamentoCredito) / 100;
  const credito = (cbs + ibs) * insumos * aproveitamento;
  const iLiquido = cbs + ibs + iss - credito;
  const bdiBrutoLiquido = bdiCore.calcular({ ...prem, tributos: iLiquido });

  /* Método (a): custo direto líquido de tributos recuperáveis, sem gross-up. */
  const bdiLiquido = bdiCore.calcular({ ...prem, tributos: iss });
  const fatorLiquido = 1 - (insumos * aproveitamento * (cbs + ibs)) / 100;

  const alertas = [];
  if (bdiProposta && tProposta > 0 && tProposta < cbs + ibs + iss - credito - 0.01) {
    alertas.push('A parcela I da proposta é menor que a carga efetiva líquida de créditos no novo regime: há indício de sobrepreço se o I for trocado pela alíquota cheia sem depuração.');
  }
  if (proposta.tributos == null && proposta.t == null) {
    alertas.push('O BDI da proposta não discrimina a parcela I por tributo — peça a planilha tributária à contratada antes de concluir.');
  }

  return {
    premissas: prem,
    anoRef,
    proposta: {
      bdi: bdiProposta ? bdiProposta.bdiPct : null,
      tributos: tProposta || null,
      detalhado: proposta.tributos != null
    },
    novoRegime: {
      cbs, ibs, iss,
      credito: r2(credito),
      iLiquido: r2(iLiquido),
      bdiCustoBruto: bdiBrutoLiquido.bdiPct,
      bdiCustoLiquido: bdiLiquido.bdiPct,
      fatorCustoLiquido: fatorLiquido
    },
    variacao: bdiProposta ? {
      metodoA: (bdiLiquido.bdiPct - bdiProposta.bdiPct) / 100,
      metodoB: (bdiBrutoLiquido.bdiPct - bdiProposta.bdiPct) / 100
    } : null,
    alertas,
    faixas: bdiCore.FAIXAS_TCU,
    cenarios: bdiCore.compararCenarios(prem)
  };
}

/* ------------------------------ prontuário ------------------------------ */

/**
 * Dossiê completo, na ordem em que o processo é lido.
 * @param {object} d { contrato, empresa, linhas, planilhas, documentos, auditoria, pareceres, opts }
 */
function prontuario(d = {}) {
  const contrato = d.contrato || {};
  const empresa = d.empresa || {};
  const linhas = d.linhas || [];
  const planilhas = d.planilhas || {};
  const documentos = d.documentos || [];
  const anoRef = num(d.opts && d.opts.anoRef, 2027);
  const marco = (d.opts && d.opts.marco) || marcoPadrao(contrato, anoRef);
  const s = saldoAExecutar(contrato, marco);

  const ver = verificar(contrato, empresa, linhas, { ...(d.opts || {}), anoRef, marco });
  const resumo = resumoPlanilhas(planilhas);

  return {
    capa: {
      id: contrato.id,
      nome: contrato.nome,
      numero: contrato.numero,
      processo: contrato.processo,
      orgao: contrato.orgao,
      unidade: contrato.unidade,
      objeto: contrato.objeto,
      esfera: contrato.esfera,
      municipio: contrato.municipio,
      municipios: contrato.municipios,
      uf: contrato.uf,
      fiscal: contrato.fiscal,
      gestor: contrato.gestor,
      contratada: empresa.razaoSocial || contrato.empresa && contrato.empresa.razaoSocial,
      cnpj: empresa.cnpj,
      regime: empresa.regime || contrato.regimeProposta,
      regimeNome: (tax.REGIMES.find((r) => r.id === (empresa.regime || contrato.regimeProposta)) || {}).nome,
      tipo: contrato.tipo,
      tipoNome: (rebalance.TIPOS.find((t) => t.id === contrato.tipo) || {}).nome,
      regimeExecucao: contrato.regimeExecucao,
      dataProposta: contrato.dataProposta,
      dataAssinatura: contrato.dataAssinatura,
      dataInicio: contrato.dataInicio,
      dataFim: contrato.dataFim,
      valorInicial: num(contrato.valorInicial),
      valorAtual: num(contrato.valorAtual),
      saldo: s.saldo,
      saldoDeclarado: s.declarado,
      mesesRestantes: s.mesesRestantes,
      prazoMeses: s.prazoMeses,
      status: contrato.status,
      riscoTributario: contrato.riscoTributario
    },
    instrucao: {
      documentos,
      pendencias: pendencias(contrato, empresa, planilhas, documentos),
      planilhas: resumo,
      auditoria: d.auditoria || [],
      pareceres: d.pareceres || []
    },
    verificacao: ver,
    bdi: confrontoBdi(contrato, empresa, linhas, { anoRef }),
    cenarios: cenarios(contrato, empresa, linhas, { anoRef, marco }),
    parametros: {
      versao: conjunto(linhas, anoRef).versao,
      exercicio: anoRef,
      catalogo: parametrosCore.catalogo(linhas)
    }
  };
}

module.exports = {
  conjunto, marcoPadrao, mesesEntre, saldoAExecutar, pendencias,
  verificar, reajustar, repactuar, aditar, cenarios, resumoPlanilhas,
  confrontoBdi, prontuario
};
