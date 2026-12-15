'use strict';
/* =========================================================================
   Diagnóstico de reequilíbrio econômico-financeiro
   -------------------------------------------------------------------------
   Três camadas, deliberadamente separadas:

   1. PREÇO   — recomposição do T dentro do BDI (o que o contrato pede)
   2. CRÉDITO — efeito dos créditos de CBS sobre insumos (o que a
                Administração vai alegar para reduzir o pleito)
   3. CAIXA   — custo financeiro do split payment (não integra o pleito;
                entra no DF das próximas licitações)

   Pleito defensável = camada 1 − camada 2.
   ========================================================================= */

const bdiCore = require('./bdi');
const tax = require('./tax');

const TIPOS = Object.freeze([
  { id: 'obra',             nome: 'Obra / engenharia',              insumos: 45, maoObra: 25 },
  { id: 'servico_continuado', nome: 'Serviço continuado com dedicação exclusiva', insumos: 15, maoObra: 60 },
  { id: 'servico_comum',    nome: 'Serviço comum',                  insumos: 30, maoObra: 40 },
  { id: 'fornecimento',     nome: 'Fornecimento de bens',           insumos: 60, maoObra: 10 },
  { id: 'locacao',          nome: 'Locação de equipamentos',        insumos: 20, maoObra: 20 }
]);

const REGIMES_EXECUCAO = Object.freeze([
  { id: 'preco_unitario', nome: 'Empreitada por preço unitário' },
  { id: 'preco_global',   nome: 'Empreitada por preço global' },
  { id: 'integrada',      nome: 'Contratação integrada' },
  { id: 'tarefa',         nome: 'Tarefa' },
  { id: 'demanda',        nome: 'Execução por demanda' }
]);

const DEFAULTS = Object.freeze({
  anoRef: 2027,
  aproveitamentoCredito: 85,   // % dos insumos adquiridos de fornecedores no regime regular
  taxaFinanceira: 1.00,        // % ao mês
  prazoRecebimento: 1.5,       // meses entre execução e crédito do recurso
  baseCalculo: 'anual',
  deduzirCredito: true         // pleito líquido; desligue para ver o pleito bruto do contratado
});

/* ------------------------------ utilidades ------------------------------ */

function mesesEntre(inicio, fim) {
  if (!inicio || !fim) return 12;
  const a = new Date(inicio), b = new Date(fim);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 12;
  const m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  return Math.max(1, m);
}

function premissasDoContrato(c = {}) {
  const p = c.premissas || {};
  return {
    ac: num(p.ac, bdiCore.PREMISSAS.ac),
    s: num(p.s, bdiCore.PREMISSAS.s),
    r: num(p.r, bdiCore.PREMISSAS.r),
    g: num(p.g, bdiCore.PREMISSAS.g),
    df: num(p.df, bdiCore.PREMISSAS.df),
    l: num(p.l, bdiCore.PREMISSAS.l)
  };
}

function num(v, def = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}

/* ------------------------------- motor --------------------------------- */

/**
 * @param {object} contrato
 * @param {object} empresa
 * @param {object} opts
 */
function diagnosticar(contrato = {}, empresa = {}, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const prem = premissasDoContrato(contrato);
  const tipo = TIPOS.find((t) => t.id === contrato.tipo) || TIPOS[0];
  const regime = empresa.regime || 'presumido';
  const iss = num(contrato.iss, 5);
  const insumosPct = num(contrato.insumosPct, tipo.insumos);
  const valorTotal = num(contrato.valorAtual, num(contrato.valorInicial, 0));
  const prazoMeses = mesesEntre(contrato.dataInicio, contrato.dataFim);
  const valorMensal = valorTotal / prazoMeses;
  const receitaAnualRef = valorMensal * 12;

  // Base de cálculo escolhida
  let base;
  if (o.baseCalculo === 'total') base = valorTotal;
  else if (o.baseCalculo === 'mensal') base = valorMensal;
  else base = receitaAnualRef;

  // ---------------- camada 0: T antes e depois ----------------
  const antes = tax.carga({
    ano: 2026, regime, iss,
    cprb: num(contrato.cprb, 0),
    redutor: false,
    params: o.params
  });
  const depois = tax.carga({
    ano: o.anoRef, regime, iss,
    esfera: contrato.esfera || 'federal',
    cprb: num(contrato.cprb, 0),
    redutor: o.redutor,
    params: o.params
  });

  const tAntes = antes.total;
  const tDepois = depois.total;
  const deltaT = tDepois - tAntes;

  // ---------------- camada 1: preço ----------------
  const bdiAntes = bdiCore.calcular({ ...prem, tributos: tAntes });
  const bdiDepois = bdiCore.calcular({ ...prem, tributos: tDepois });
  const impactoPrecoPct = bdiCore.impactoNoPreco(tAntes, tDepois);
  const impactoPrecoRs = base * impactoPrecoPct;

  // ---------------- camada 2: crédito ----------------
  /* Atenção à assimetria, que é o núcleo econômico do reequilíbrio: a contratada
     compra insumos pagando CBS CHEIA (fornecedor em regime regular) e vende ao
     órgão com CBS REDUZIDA pelo redutor de compras públicas. O crédito, portanto,
     incide sobre a alíquota de referência cheia — não sobre a reduzida. É esse
     descompasso que pode gerar ganho de crédito superior à alta de preço e
     fundamentar revisão para menos. Não igualar as duas alíquotas. */
  const cAntes = tax.credito({ ano: 2026, regime, params: o.params });
  const cDepois = tax.credito({ ano: o.anoRef, regime, aproveitamento: o.aproveitamentoCredito / 100, params: o.params });
  const creditoAntesRs = base * (insumosPct / 100) * (cAntes.aliquota / 100);
  const creditoDepoisRs = base * (insumosPct / 100) * (cDepois.aliquota / 100);
  const deltaCreditoRs = creditoDepoisRs - creditoAntesRs;

  // ---------------- pleito líquido ----------------
  const deducao = o.deduzirCredito ? deltaCreditoRs : 0;
  const pleitoRs = impactoPrecoRs - deducao;
  const pleitoPct = base > 0 ? pleitoRs / base : 0;

  // ---------------- camada 3: caixa ----------------
  const tributoRetido = base * (tDepois / 100);
  const custoFinanceiroRs = tributoRetido * (o.taxaFinanceira / 100) * o.prazoRecebimento;

  // ---------------- cenário TCU ----------------
  const tcu = tax.carga({
    ano: o.anoRef, regime, iss,
    esfera: contrato.esfera || 'federal',
    cprb: num(contrato.cprb, 0),
    cbsReferencia: 11.30, cbsPadrao: 11.30, redutorPct: 44.20, redutor: true,
    params: o.params
  });
  const impactoPrecoTcu = bdiCore.impactoNoPreco(tAntes, tcu.total);

  // ---------------- série anual ----------------
  const serie = tax.serie({ regime, iss, esfera: contrato.esfera || 'federal', cprb: num(contrato.cprb, 0), redutor: o.redutor, params: o.params }).map((c) => {
    const b = bdiCore.calcular({ ...prem, tributos: c.total });
    const imp = bdiCore.impactoNoPreco(tAntes, c.total);
    return {
      ano: c.ano, t: c.total, bdi: b.bdiPct, impactoPct: imp, impactoRs: base * imp,
      cbs: (c.componentes.find((x) => x.nome === 'CBS') || {}).aliquota || 0,
      ibs: (c.componentes.find((x) => x.nome === 'IBS') || {}).aliquota || 0,
      iss: (c.componentes.find((x) => x.nome === 'ISS') || {}).aliquota || 0
    };
  });

  // ---------------- veredito ----------------
  const veredito = classificar(pleitoPct, pleitoRs);
  const riscos = avaliarRiscos(contrato, empresa, { pleitoPct, insumosPct, regime, o });
  const fundamentos = fundamentar({ contrato, o, antes, depois });

  return {
    entrada: {
      base, baseCalculo: o.baseCalculo, valorTotal, prazoMeses, valorMensal, receitaAnualRef,
      insumosPct, regime, iss, anoRef: o.anoRef, redutor: depois.redutor, tipo: tipo.nome
    },
    camadas: {
      preco: {
        tAntes, tDepois, deltaT,
        bdiAntes: bdiAntes.bdiPct, bdiDepois: bdiDepois.bdiPct,
        deltaBdi: bdiDepois.bdiPct - bdiAntes.bdiPct,
        impactoPct: impactoPrecoPct, impactoRs: impactoPrecoRs
      },
      credito: {
        aliquotaAntes: cAntes.aliquota, aliquotaDepois: cDepois.aliquota,
        creditoAntesRs, creditoDepoisRs, deltaRs: deltaCreditoRs,
        aproveitamento: o.aproveitamentoCredito, obsAntes: cAntes.obs, obsDepois: cDepois.obs
      },
      caixa: {
        tributoRetido, taxaFinanceira: o.taxaFinanceira, prazoRecebimento: o.prazoRecebimento,
        custoFinanceiroRs
      }
    },
    pleito: {
      valor: pleitoRs,
      percentual: pleitoPct,
      valorBruto: impactoPrecoRs,
      deducaoCredito: deltaCreditoRs,
      deduziu: !!o.deduzirCredito
    },
    tcu: { t: tcu.total, impactoPct: impactoPrecoTcu, impactoRs: base * impactoPrecoTcu },
    serie,
    composicaoAntes: antes,
    composicaoDepois: depois,
    veredito,
    riscos,
    fundamentos,
    memoria: memoria({ prem, tAntes, tDepois, bdiAntes, bdiDepois, base, impactoPrecoRs, pleitoRs, insumosPct, cAntes, cDepois, deltaCreditoRs, o })  };
}

function classificar(pct, rs) {
  const abs = Math.abs(pct);
  if (pct >= 0.01) {
    return {
      chave: 'favoravel',
      titulo: 'Reequilíbrio favorável ao contratado',
      resumo: 'A variação de carga supera o ganho de crédito. Há fundamento para pleitear recomposição.',
      acao: 'Instruir pleito com memória de cálculo e comprovação da repercussão (art. 135 da Lei 14.133/2021), BDI de origem e declaração do regime tributário.',
      material: abs >= 0.03 ? 'alta' : 'moderada'
    };
  }
  if (pct > 0) {
    return {
      chave: 'marginal',
      titulo: 'Variação marginal',
      resumo: 'O efeito líquido é positivo, mas abaixo de 1% do valor de referência.',
      acao: 'Recomenda-se não pleitear isoladamente; absorver no próximo reajuste ou repactuação.',
      material: 'baixa'
    };
  }
  if (pct > -0.01) {
    return {
      chave: 'neutro',
      titulo: 'Neutro — sem pleito',
      resumo: 'Ganho de crédito compensa a alta da alíquota. Não há desequilíbrio demonstrável.',
      acao: 'Manter o preço. Documentar a análise para eventual questionamento do controle externo.',
      material: 'baixa'
    };
  }
  return {
    chave: 'desfavoravel',
    titulo: 'Revisão em favor da Administração',
    resumo: 'O ganho de crédito supera a variação de carga. O preço atual embute margem acima da original.',
    acao: 'Risco de revisão de preços pelo controle externo. Avaliar repactuação antes de ser provocado.',
    material: abs >= 0.03 ? 'alta' : 'moderada'
  };
}

function avaliarRiscos(contrato, empresa, ctx) {
  const out = [];
  const proposta = contrato.dataProposta ? new Date(contrato.dataProposta) : null;
  const assinatura = contrato.dataAssinatura ? new Date(contrato.dataAssinatura) : null;
  const ec132 = new Date('2023-12-20');
  const lc214 = new Date('2025-01-16');

  if (proposta && proposta > ec132) {
    out.push({
      nivel: proposta > lc214 ? 'alto' : 'medio',
      titulo: 'Álea previsível na data da proposta',
      texto: `Proposta de ${fmtData(proposta)}, posterior à EC 132/2023. A Administração e o TCU tendem a tratar a reforma como risco ordinário do negócio, já precificável na proposta. O pleito precisa demonstrar que a variação superou a previsão razoável.`
    });
  } else if (assinatura && assinatura < ec132) {
    out.push({
      nivel: 'baixo',
      titulo: 'Contrato anterior à reforma',
      texto: 'Assinado antes da EC 132/2023: a reforma é fato externo, imprevisível e extracontratual na origem do contrato — posição mais confortável para pleitear com base no art. 124, II, "d", da Lei 14.133/2021.'
    });
  }

  if (ctx.regime === 'simples') {
    out.push({
      nivel: 'alto',
      titulo: 'Simples Nacional tem tratamento próprio',
      texto: 'O optante recolhe o DAS e pode permanecer com CBS/IBS por fora, com crédito limitado ao valor devido no Simples. A conta de T não se aplica diretamente — a análise exige o modelo específico do Simples na reforma.'
    });
  }

  if (contrato.esfera === 'estatal' || contrato.esfera === 'privado') {
    out.push({
      nivel: 'alto',
      titulo: 'Sem direito ao redutor de 39,70%',
      texto: 'O redutor da RS 61/2026 alcança administração direta, autarquias e fundações. Estatais e compradores privados pagam CBS cheia — o impacto no contrato é bem maior.'
    });
  }

  if (ctx.insumosPct < 20) {
    out.push({
      nivel: 'medio',
      titulo: 'Pouco insumo, muito valor agregado',
      texto: `Insumos em ${ctx.insumosPct}% da receita: sobra pouca base de crédito para absorver a alta da alíquota. É o perfil em que o pleito tem mais chance de prosperar — e o mais sensível a serviços com dedicação exclusiva de mão de obra.`
    });
  }

  if (contrato.regimeExecucao === 'integrada' || contrato.regimeExecucao === 'preco_global') {
    out.push({
      nivel: 'medio',
      titulo: 'Preço fechado',
      texto: 'Empreitada por preço global e contratação integrada concentram o risco no contratado. A variação tributária não é absorvida por medição — tende a gerar pleito integral.'
    });
  }

  if (contrato.tipo === 'servico_continuado') {
    out.push({
      nivel: 'medio',
      titulo: 'Repactuação anual pode absorver o efeito',
      texto: 'Em serviços continuados com dedicação exclusiva, a repactuação por variação de custos é o veículo natural. Verifique se o efeito cabe na repactuação antes de abrir pleito de reequilíbrio.'
    });
  }

  if (ctx.o.prazoRecebimento > 1) {
    out.push({
      nivel: 'baixo',
      titulo: 'Split payment pressiona o capital de giro',
      texto: 'Com o recolhimento segregado no pagamento, o tributo sai do caixa antes de o contrato receber. O custo financeiro apurado não integra o pleito por falta de previsão legal, mas deve entrar no DF das próximas propostas.'
    });
  }

  return out;
}

function fundamentar({ contrato, o, antes, depois }) {
  const f = [
    {
      norma: 'Lei 14.133/2021 — art. 135',
      uso: 'Base principal: os preços contratados serão alterados, para mais ou para menos, se houver, após a data da proposta, criação, alteração ou extinção de tributos com comprovada repercussão sobre os preços. É fundamento objetivo — não exige discutir imprevisibilidade, apenas comprovar a repercussão.'
    },
    {
      norma: 'EC 132/2023 — art. 130 do ADCT',
      uso: 'Cronograma de transição: CBS integral em 2027, IBS em ramp-up de 2029 a 2033, extinção de ICMS/ISS em 2033.'
    },
    {
      norma: 'LC 214/2025 — art. 12, §2º, V (redação da LC 227/2026)',
      uso: 'Os tributos substituídos não integram a base de cálculo do IBS/CBS entre 01/01/2026 e 31/12/2032. O cálculo é "por fora", o que muda a formação do preço no contrato.'
    },
    {
      norma: 'LC 227/2026',
      uso: 'Institui o CGIBS, o contencioso administrativo do IBS e as regras de transição de créditos acumulados de ICMS.'
    },
    {
      norma: 'Resolução do Senado 61/2026',
      uso: 'CBS de referência de 10,50% para 2027; alíquota-padrão de 10,40%; redutor de 39,70% nas compras da administração direta, autarquias e fundações, levando a CBS a 6,27%.'
    },
    {
      norma: 'Lei 14.133/2021 — art. 124, II, "d"',
      uso: 'Fundamento subsidiário: restabelecimento da relação entre encargos e retribuição na hipótese de fato imprevisível, ou previsível de consequências incalculáveis, configurando álea econômica extraordinária e extracontratual.'
    },
    {
      norma: 'Lei 14.133/2021 — art. 131, parágrafo único',
      uso: 'O pleito de reequilíbrio deve ser formulado durante a vigência do contrato e antes de eventual prorrogação.'
    },
    {
      norma: 'Lei 14.133/2021 — art. 136',
      uso: 'Reequilíbrio se formaliza por termo aditivo. Apostilamento serve apenas a reajuste e a registros que não alteram o contrato.'
    },
    {
      norma: 'TCU — Acórdão 2.622/2013-Plenário',
      uso: 'Fórmula e faixas do BDI: [(1+AC+S+R+G)(1+DF)(1+L)/(1−T)] − 1, com T reunindo PIS, COFINS, ISS e CPRB.'
    },
    {
      norma: 'TCU — cálculo da CBS para 2027 (sessão de 28/10/2026)',
      uso: 'Alíquota de referência de 11,30% (11,3468% arredondado) e redutor de 44,20% nas compras públicas. Superado pela RS 61/2026, mas útil como cenário conservador de provisão.'
    }
  ];
  return f;
}

function memoria(d) {
  const p = d.prem;
  return [
    {
      tipo: 'fator', etapa: 'Bloco (1+AC+S+R+G)',
      formula: '1 + AC + S + R + G',
      substituicao: `1 + ${p.ac}% + ${p.s}% + ${p.r}% + ${p.g}%`,
      resultado: 1 + p.ac / 100 + p.s / 100 + p.r / 100 + p.g / 100
    },
    {
      tipo: 'pct', etapa: 'BDI antes',
      formula: '[(1+AC+S+R+G)(1+DF)(1+L)] / (1−T) − 1',
      substituicao: `T = ${d.tAntes.toFixed(2)}%`,
      resultado: d.bdiAntes.bdiPct / 100
    },
    {
      tipo: 'pct', etapa: 'BDI depois',
      formula: '[(1+AC+S+R+G)(1+DF)(1+L)] / (1−T) − 1',
      substituicao: `T = ${d.tDepois.toFixed(2)}%`,
      resultado: d.bdiDepois.bdiPct / 100
    },
    {
      tipo: 'pct', etapa: 'Variação de preço',
      formula: '(1−T_antes) / (1−T_depois) − 1',
      substituicao: `(${1 - d.tAntes / 100} / ${(1 - d.tDepois / 100).toFixed(4)}) − 1`,
      resultado: (1 - d.tAntes / 100) / (1 - d.tDepois / 100) - 1
    },
    {
      tipo: 'brl', etapa: 'Impacto bruto em R$',
      formula: 'base × variação de preço',
      substituicao: `base = ${d.base.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`,
      resultado: d.impactoPrecoRs
    },
    {
      tipo: 'brl', etapa: 'Crédito sobre insumos',
      formula: 'base × insumos% × (alíquota_depois − alíquota_antes)',
      substituicao: `${d.insumosPct}% × (${d.cDepois.aliquota.toFixed(2)}% − ${d.cAntes.aliquota.toFixed(2)}%)`,
      resultado: d.deltaCreditoRs
    },
    {
      tipo: 'brl', etapa: 'Pleito defensável',
      formula: d.o.deduzirCredito ? 'impacto bruto − ganho de crédito' : 'impacto bruto (sem dedução de crédito)',
      substituicao: d.o.deduzirCredito
        ? `${d.impactoPrecoRs.toFixed(2)} − ${d.deltaCreditoRs.toFixed(2)}`
        : 'dedução desligada pelo usuário',
      resultado: d.pleitoRs
    }
  ];
}

function fmtData(d) {
  return d.toLocaleDateString('pt-BR');
}

module.exports = { TIPOS, REGIMES_EXECUCAO, DEFAULTS, diagnosticar, mesesEntre };
