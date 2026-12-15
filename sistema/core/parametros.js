'use strict';
/* =========================================================================
   Catálogo de parâmetros — a fonte única de todo número do sistema
   -------------------------------------------------------------------------
   Nenhum parâmetro tributário ou de cálculo vive fixo no código de cálculo.
   Cada um nasce aqui como *semente* (com norma, artigo, vigência e data de
   consulta), é gravado na tabela `parametros` e passa a ser editável pelo
   administrador. A edição não sobrescreve: cria uma nova versão, e a antiga
   permanece para que simulações passadas continuem reproduzíveis.

   Regra de leitura: `conjunto(linhas, exercicio)` devolve o retrato dos
   parâmetros válidos naquele exercício, com a fonte de cada um.
   ========================================================================= */

const CONSULTA = '2026-12-13';

/* ------------------------------ cronograma ------------------------------ */
/* A transição não é uma alíquota: é um calendário. Cada exercício tem o seu
   próprio estado — o que já foi substituído, o que ainda convive. */

const CRONOGRAMA_PADRAO = Object.freeze({
  2026: { ibsRamp: 0, ibsTeste: 0.10, cbsTeste: 0.90, pisCofins: true },
  2027: { ibsRamp: 0, ibsTeste: 0.10, cbsTeste: null, pisCofins: false },
  2028: { ibsRamp: 0, ibsTeste: 0.10, cbsTeste: null, pisCofins: false },
  2029: { ibsRamp: 0.10, ibsTeste: null, cbsTeste: null, pisCofins: false },
  2030: { ibsRamp: 0.20, ibsTeste: null, cbsTeste: null, pisCofins: false },
  2031: { ibsRamp: 0.30, ibsTeste: null, cbsTeste: null, pisCofins: false },
  2032: { ibsRamp: 0.40, ibsTeste: null, cbsTeste: null, pisCofins: false },
  2033: { ibsRamp: 1.00, ibsTeste: null, cbsTeste: null, pisCofins: false }
});

/* -------------------------------- catálogo ------------------------------ */

const NORMAS = {
  ec132: 'EC nº 132/2023',
  lc214: 'LC nº 214/2025',
  lc227: 'LC nº 227/2026',
  rs61: 'Resolução do Senado nº 61/2026',
  lei14133: 'Lei nº 14.133/2021',
  lei10192: 'Lei nº 10.192/2001',
  tcu2622: 'Acórdão TCU nº 2.622/2013-Plenário',
  tcu3290: 'Acórdão TCU nº 3.290/2026-Plenário'
};

const DEF = [
  /* ---- tributos do regime anterior ---- */
  {
    chave: 'pis', grupo: 'aliquotas', exercicio: 2026, rotulo: 'PIS', valor: 0.65, unidade: '%',
    norma: NORMAS.lc214, artigo: 'art. 1º (extinção em 31/12/2026)', vigencia: 'até 2026-12-31',
    ajuda: {
      t: 'PIS — Programa de Integração Social',
      d: 'Contribuição federal sobre o faturamento. No regime cumulativo é 0,65%; no não cumulativo, 1,65% com crédito. É extinto em 31/12/2026 e absorvido pela CBS.',
      ex: 'Receita de R$ 1.000.000 em 2026 → PIS de R$ 6.500 no regime cumulativo.'
    }
  },
  {
    chave: 'cofins_cumulativo', grupo: 'aliquotas', exercicio: 2026, rotulo: 'COFINS — regime cumulativo', valor: 3.00, unidade: '%',
    norma: NORMAS.lc214, artigo: 'art. 1º (extinção em 31/12/2026)', vigencia: 'até 2026-12-31',
    ajuda: {
      t: 'COFINS cumulativa',
      d: 'Contribuição federal de 3,00% sobre a receita, sem direito a crédito sobre insumos. É o regime do Lucro Presumido hoje.',
      ex: 'Receita de R$ 1.000.000 → COFINS de R$ 30.000, sem crédito.'
    }
  },
  {
    chave: 'cofins_nao_cumulativo', grupo: 'aliquotas', exercicio: 2026, rotulo: 'COFINS — regime não cumulativo', valor: 9.25, unidade: '%',
    norma: NORMAS.lc214, artigo: 'art. 1º (extinção em 31/12/2026)', vigencia: 'até 2026-12-31',
    ajuda: {
      t: 'COFINS não cumulativa',
      d: 'Alíquota de 9,25% (PIS 1,65% + COFINS 7,60%) com crédito sobre insumos. É o regime do Lucro Real hoje.',
      ex: 'Receita de R$ 1.000.000 com R$ 400.000 de insumos → 9,25% sobre a receita menos o crédito sobre os insumos.'
    }
  },

  /* ---- CBS / IBS ---- */
  {
    chave: 'cbs_referencia', grupo: 'aliquotas', exercicio: 2027, rotulo: 'CBS de referência', valor: 10.50, unidade: '%',
    norma: NORMAS.rs61, artigo: 'art. 1º', vigencia: '2027-01-01',
    ajuda: {
      t: 'CBS de referência',
      d: 'Alíquota fixada pelo Senado para a Contribuição sobre Bens e Serviços. É a base da conta; a alíquota-padrão aplicada em 2027 e 2028 é 0,10 p.p. menor, por força do art. 347 da LC 214/2025.',
      ex: '10,50% de referência − 0,10 p.p. = 10,40% de alíquota-padrão em 2027.'
    }
  },
  {
    chave: 'cbs_padrao', grupo: 'aliquotas', exercicio: 2027, rotulo: 'CBS alíquota-padrão 2027–2028', valor: 10.40, unidade: '%',
    norma: NORMAS.lc214, artigo: 'art. 347', vigencia: '2027-01-01 a 2028-12-31',
    ajuda: {
      t: 'CBS padrão',
      d: 'Alíquota efetivamente aplicada em 2027 e 2028: a de referência menos 0,10 p.p. É o número que entra no T do BDI quando não há redutor.',
      ex: 'T de 2027 sem redutor = CBS 10,40% + IBS 0,10% + ISS 5,00% = 15,50%.'
    }
  },
  {
    chave: 'ibs_referencia', grupo: 'aliquotas', exercicio: 2029, rotulo: 'IBS de referência (alíquota cheia)', valor: 17.70, unidade: '%',
    norma: NORMAS.lc214, artigo: 'art. 12', vigencia: '2029-01-01',
    ajuda: {
      t: 'IBS de referência',
      d: 'Soma das alíquotas estaduais e municipais do Imposto sobre Bens e Serviços. Entra por 10% em 2029, 20% em 2030 e assim por diante até 100% em 2033.',
      ex: 'Em 2030, IBS = 17,70% × 20% = 3,54%; o ISS cai para 80% do valor original.'
    }
  },
  {
    chave: 'ibs_teste', grupo: 'aliquotas', exercicio: 2026, rotulo: 'IBS — fase de teste', valor: 0.10, unidade: '%',
    norma: NORMAS.ec132, artigo: 'art. 130 do ADCT', vigencia: '2026-01-01 a 2028-12-31',
    ajuda: {
      t: 'IBS de teste',
      d: 'Alíquota simbólica de 0,10% que vigora de 2026 a 2028. Serve para testar o sistema; o valor recolhido é compensável com o ICMS/ISS do período.',
      ex: 'Em 2027, o IBS de 0,10% soma-se à CBS de 10,40% e ao ISS de 5,00%.'
    }
  },
  {
    chave: 'cbs_teste', grupo: 'aliquotas', exercicio: 2026, rotulo: 'CBS — fase de teste', valor: 0.90, unidade: '%',
    norma: NORMAS.ec132, artigo: 'art. 130 do ADCT', vigencia: '2026-01-01 a 2026-12-31',
    ajuda: {
      t: 'CBS de teste',
      d: 'Em 2026 a CBS é de 0,90%, compensável com PIS/COFINS. O sistema antigo continua integral — 2026 é ano de convivência, não de substituição.',
      ex: 'Em 2026 convivem PIS 0,65% + COFINS 3,00% + CBS 0,90% + IBS 0,10% + ISS 5,00%, com compensação.'
    }
  },

  /* ---- redutor das compras públicas ---- */
  {
    chave: 'redutor_publico', grupo: 'redutor', exercicio: 2027, rotulo: 'Redutor das compras públicas', valor: 39.70, unidade: '%',
    norma: NORMAS.rs61, artigo: 'art. 2º', vigencia: '2027-01-01',
    ajuda: {
      t: 'Redutor das compras públicas',
      d: 'Percentual de redução da CBS nas aquisições da administração direta, autarquias e fundações públicas, inclusive importações. Não alcança empresa estatal nem comprador privado.',
      ex: 'CBS 10,40% × (1 − 39,70%) = 6,2712% — a alíquota que entra no contrato da UEA em 2027.'
    }
  },
  {
    chave: 'redutor_base', grupo: 'redutor', exercicio: 2027, rotulo: 'Base do redutor (leitura alternativa)', valor: 6.33, unidade: '%',
    norma: NORMAS.rs61, artigo: 'art. 2º (leitura em debate)', vigencia: '2027-01-01',
    ajuda: {
      t: 'Leitura alternativa do redutor',
      d: 'Se o redutor incidir sobre a CBS de referência (10,50%) em vez da alíquota-padrão (10,40%), o resultado é 6,33% e não 6,2712%. É premissa a confirmar na regulamentação — o sistema mostra as duas.',
      ex: '10,50% × (1 − 39,70%) = 6,3315%. Diferença de 0,06 p.p. sobre a receita do contrato.'
    }
  },

  /* ---- crédito ---- */
  {
    chave: 'aproveitamento_credito', grupo: 'credito', exercicio: 2027, rotulo: 'Aproveitamento de crédito sobre insumos', valor: 85, unidade: '%',
    norma: NORMAS.lc214, artigo: 'arts. 45 a 57', vigencia: '2027-01-01',
    ajuda: {
      t: 'Aproveitamento de crédito',
      d: 'Quanto dos insumos adquiridos gera crédito efetivo de CBS/IBS. Não é 100% porque parte dos fornecedores está no Simples, é MEI ou vende com alíquota uniforme — hipóteses sem crédito pleno.',
      ex: 'Insumos de R$ 45 em cada R$ 100 de receita, com 85% de aproveitamento, geram crédito sobre R$ 38,25.'
    }
  },
  {
    chave: 'base_credito', grupo: 'credito', exercicio: 2027, rotulo: 'Base declarada do percentual creditável', valor: 0, unidade: 'bruto=0 / líquido=1',
    norma: NORMAS.tcu3290, artigo: 'referencial provisório', vigencia: '2027-01-01',
    ajuda: {
      t: 'Base bruta ou líquida',
      d: 'Se o percentual creditável incide sobre custo bruto (com tributo embutido), o crédito se extrai da base: 60 × 6,2712 ÷ 106,2712 = 3,54. Se incidisse sobre base líquida, seria 60 × 6,2712% = 3,76. Multiplicar alíquota por fora sobre base que já contém tributo é erro de dupla contagem.',
      ex: 'Custo bruto 100 com 60% creditável → crédito de CBS de 3,54 por 100 de custo bruto.'
    }
  },

  /* ---- processo ---- */
  {
    chave: 'data_corte_especial', grupo: 'processo', exercicio: null, rotulo: 'Data de corte da trilha especial', valor: 0, unidade: 'data', data: '2025-01-16',
    norma: NORMAS.lc214, artigo: 'arts. 373 a 377', vigencia: '2025-01-16',
    ajuda: {
      t: 'Data de corte de 16/01/2025',
      d: 'Contratos firmados antes dessa data — e propostas apresentadas antes dela — seguem o regime especial de reequilíbrio dos arts. 373 a 377 da LC 214/2025. Depois disso, aplica-se a trilha geral do art. 134 da Lei 14.133/2021.',
      ex: 'Proposta de 20/11/2024 → trilha especial, com decisão em 90 dias. Proposta de 10/03/2025 → trilha geral.'
    }
  },
  {
    chave: 'data_fixacao_aliquotas', grupo: 'processo', exercicio: null, rotulo: 'Data de fixação das alíquotas de 2027', valor: 0, unidade: 'data', data: '2026-12-11',
    norma: NORMAS.rs61, artigo: 'publicação', vigencia: '2026-12-11',
    ajuda: {
      t: 'Fixação em 11/12/2026',
      d: 'Enquanto a alíquota de referência e o redutor não estavam fixados, o parâmetro essencial da precificação era indeterminado. Proposta anterior a essa data não pode ser tratada como já precificada sem prova em contrário.',
      ex: 'Proposta de 05/2026, com alíquota fixada só em 12/2026 → abre a trilha do art. 134, com prova de repercussão.'
    }
  },
  {
    chave: 'prazo_decisao_dias', grupo: 'processo', exercicio: null, rotulo: 'Prazo de decisão na trilha especial', valor: 90, unidade: 'dias',
    norma: NORMAS.lc214, artigo: 'art. 376', vigencia: '2025-01-16',
    ajuda: {
      t: 'Prazo de 90 dias',
      d: 'Na trilha dos arts. 373 a 377, a Administração decide em 90 dias, prorrogáveis uma única vez por igual período para instrução suplementar.',
      ex: 'Pedido protocolado em 02/01/2027 → decisão até 03/04/2027, prorrogável até 02/07/2027.'
    }
  },
  {
    chave: 'materialidade_pct', grupo: 'processo', exercicio: null, rotulo: 'Materialidade — percentual do saldo', valor: 0.5, unidade: '%',
    norma: NORMAS.tcu3290, artigo: 'referencial provisório (materialidade)', vigencia: '2026-01-01',
    ajuda: {
      t: 'Materialidade',
      d: 'Abaixo deste percentual do saldo, a variação é tratada como imaterial. Materialidade organiza a triagem; não extingue direito — o sistema nunca converte falta de materialidade em negativa automática.',
      ex: 'Saldo de R$ 1.000.000 com materialidade de 0,5% → variações abaixo de R$ 5.000 não abrem pleito isolado.'
    }
  },
  {
    chave: 'materialidade_valor', grupo: 'processo', exercicio: null, rotulo: 'Materialidade — valor mínimo', valor: 10000, unidade: 'R$',
    norma: NORMAS.tcu3290, artigo: 'referencial provisório (materialidade)', vigencia: '2026-01-01',
    ajuda: {
      t: 'Materialidade em reais',
      d: 'Piso em valor absoluto, somado ao critério percentual. O órgão calibra conforme o porte da carteira; 10 mil é o ponto de partida de uma carteira de obras universitárias, não um número legal.',
      ex: 'Variação de R$ 30.000 em contrato pequeno: passa no percentual, não passa no piso.'
    }
  },
  {
    chave: 'limite_aditivo', grupo: 'processo', exercicio: null, rotulo: 'Limite de acréscimo e supressão', valor: 25, unidade: '%',
    norma: NORMAS.lei14133, artigo: 'art. 125', vigencia: '2021-04-01',
    ajuda: {
      t: 'Limite de 25%',
      d: 'Acréscimos e supressões medidos sobre o valor inicial atualizado do contrato. Supressão acima de 25% só por acordo entre as partes.',
      ex: 'Contrato de R$ 1.000.000 → acréscimo máximo de R$ 250.000.'
    }
  },
  {
    chave: 'limite_aditivo_reforma', grupo: 'processo', exercicio: null, rotulo: 'Limite em reforma de edifício ou equipamento', valor: 50, unidade: '%',
    norma: NORMAS.lei14133, artigo: 'art. 125', vigencia: '2021-04-01',
    ajuda: {
      t: 'Limite de 50%',
      d: 'Exclusivamente para acréscimos em reforma de edifício ou de equipamento. Não vale para obra nova nem para supressão.',
      ex: 'Reforma de edifício com valor inicial atualizado de R$ 2.000.000 → acréscimo máximo de R$ 1.000.000.'
    }
  },
  {
    chave: 'reajuste_periodicidade', grupo: 'processo', exercicio: null, rotulo: 'Periodicidade mínima do reajuste', valor: 12, unidade: 'meses',
    norma: NORMAS.lei10192, artigo: 'art. 2º', vigencia: '2001-05-11',
    ajuda: {
      t: 'Um ano é o mínimo',
      d: 'O reajuste de preços exige intervalo mínimo de doze meses da data-base. Antes disso, cabe repactuação (quando vinculada a CCT) ou revisão (quando há fato que desequilibra).',
      ex: 'Data-base em 01/03/2026 → primeiro reajuste possível em 01/03/2027.'
    }
  },
  {
    chave: 'iss_padrao', grupo: 'processo', exercicio: null, rotulo: 'ISS padrão do município', valor: 5.00, unidade: '%',
    norma: 'LC nº 116/2003', artigo: 'art. 8º, II', vigencia: '2003-07-31',
    ajuda: {
      t: 'ISS',
      d: 'Alíquota municipal sobre serviços, entre 2% e 5%. É o tributo que o IBS substitui gradualmente a partir de 2029. O valor varia por município e deve ser conferido no local da prestação.',
      ex: 'Manaus aplica 5% sobre serviços de engenharia; alguns municípios aplicam 2% a 3%.'
    }
  },
  {
    chave: 'cprb_padrao', grupo: 'processo', exercicio: null, rotulo: 'CPRB padrão', valor: 0, unidade: '%',
    norma: 'Lei nº 12.546/2011', artigo: 'arts. 7º e 8º', vigencia: '2011-12-14',
    ajuda: {
      t: 'CPRB',
      d: 'Contribuição previdenciária sobre a receita bruta, opcional para alguns setores, em lugar dos 20% sobre a folha. Quando a empresa opta, ela entra no T do BDI.',
      ex: 'CPRB de 4,5% sobre a receita substitui a contribuição patronal de 20% sobre a folha.'
    }
  },
  {
    chave: 'taxa_financeira', grupo: 'processo', exercicio: null, rotulo: 'Custo financeiro do split payment', valor: 1.00, unidade: '% a.m.',
    norma: NORMAS.lc214, artigo: 'arts. 31 a 36 (split payment)', vigencia: '2027-01-01',
    ajuda: {
      t: 'Custo do split payment',
      d: 'Com o recolhimento segregado, o tributo sai do caixa no ato do pagamento e não no vencimento. O custo financeiro disso não integra o pleito por falta de previsão legal, mas entra no DF das próximas propostas.',
      ex: 'R$ 100.000 retidos por 1,5 mês a 1,00% a.m. → R$ 1.500 de custo financeiro.'
    }
  },
  {
    chave: 'prazo_recebimento', grupo: 'processo', exercicio: null, rotulo: 'Prazo médio de recebimento', valor: 1.5, unidade: 'meses',
    norma: NORMAS.lei14133, artigo: 'art. 145', vigencia: '2021-04-01',
    ajuda: {
      t: 'Prazo de recebimento',
      d: 'Tempo entre a execução e o crédito do recurso. Entra no cálculo do custo financeiro do split payment.',
      ex: 'Medição em janeiro, pagamento em meados de fevereiro → 1,5 mês de defasagem.'
    }
  },
  {
    chave: 'cbs_tcu', grupo: 'cenario', exercicio: 2027, rotulo: 'CBS no cenário TCU', valor: 11.30, unidade: '%',
    norma: NORMAS.tcu3290, artigo: 'referencial provisório', vigencia: '2026-10-28',
    ajuda: {
      t: 'Cenário TCU',
      d: 'O TCU trabalhou com 11,3468% (11,30%) e redutor de 44,20% em outubro de 2026. A RS 61/2026 superou esse número, mas o cenário segue útil como provisão conservadora.',
      ex: '11,30% × (1 − 44,20%) = 6,31% — praticamente o mesmo efetivo da RS 61/2026 (6,27%).'
    }
  },
  {
    chave: 'redutor_tcu', grupo: 'cenario', exercicio: 2027, rotulo: 'Redutor no cenário TCU', valor: 44.20, unidade: '%',
    norma: NORMAS.tcu3290, artigo: 'referencial provisório', vigencia: '2026-10-28',
    ajuda: {
      t: 'Redutor do cenário TCU',
      d: 'Redutor de 44,20% proposto pelo TCU em outubro de 2026 sobre a CBS de 11,30%.',
      ex: 'Serve para provisão: se o Senado tivesse fixado 11,30%, o efetivo seria 6,31%.'
    }
  }
];

/* ------------------------------- leitura -------------------------------- */

const unidadeDe = (p) => p.unidade || '';
const chaveDe = (p, ex) => `${p.chave}|${p.exercicio == null ? 'geral' : p.exercicio}`;

/** Cópia rasa do catálogo — o que o seed grava no banco. */
function sementes() {
  return DEF.map((p, i) => ({
    ordem: i,
    chave: p.chave,
    grupo: p.grupo,
    exercicio: p.exercicio,
    rotulo: p.rotulo,
    valor: p.data ? null : Number(p.valor),
    data: p.data || null,
    unidade: unidadeDe(p),
    norma: p.norma,
    artigo: p.artigo,
    vigencia: p.vigencia,
    consultadoEm: CONSULTA,
    versao: 1,
    ajuda: p.ajuda || null
  }));
}

/** Índice das linhas vindas do banco: `chave|exercicio` → linha. */
function indexar(linhas = []) {
  const mapa = new Map();
  for (const l of linhas) {
    if (!l) continue;
    const k = `${l.chave}|${l.exercicio == null ? 'geral' : l.exercicio}`;
    const atual = mapa.get(k);
    if (!atual || Number(l.versao) >= Number(atual.versao)) mapa.set(k, l);
  }
  return mapa;
}

function valorDe(mapa, chave, exercicio, def) {
  const tentativas = [`${chave}|${exercicio}`, `${chave}|geral`];
  for (const k of tentativas) {
    const l = mapa.get(k);
    if (!l) continue;
    if (l.data) return l.data;
    const v = Number(l.valor);
    if (Number.isFinite(v)) return v;
  }
  return def;
}

function fonteDe(mapa, chave, exercicio) {
  const l = mapa.get(`${chave}|${exercicio}`) || mapa.get(`${chave}|geral`);
  if (!l) return null;
  return {
    chave, rotulo: l.rotulo, valor: l.data || Number(l.valor), unidade: l.unidade,
    norma: l.norma, artigo: l.artigo, vigencia: l.vigencia,
    consultadoEm: l.consultadoEm || l.consultado_em, versao: Number(l.versao) || 1,
    id: l.id
  };
}

/**
 * Retrato dos parâmetros válidos num exercício.
 * @param {Array} linhas  linhas da tabela `parametros`
 * @param {number} exercicio
 */
function conjunto(linhas = [], exercicio = 2027) {
  const mapa = indexar(linhas);
  const ex = Number(exercicio) || 2027;
  const cron = CRONOGRAMA_PADRAO[ex] || CRONOGRAMA_PADRAO[2033];

  const v = (chave, def) => valorDe(mapa, chave, ex, def);

  return {
    exercicio: ex,
    pis: v('pis', 0.65),
    cofinsCumulativo: v('cofins_cumulativo', 3.00),
    cofinsNaoCumulativo: v('cofins_nao_cumulativo', 9.25),
    cbsReferencia: v('cbs_referencia', 10.50),
    cbsPadrao: v('cbs_padrao', 10.40),
    ibsReferencia: v('ibs_referencia', 17.70),
    ibsTeste: v('ibs_teste', 0.10),
    cbsTeste: v('cbs_teste', 0.90),
    redutorPublico: v('redutor_publico', 39.70),
    redutorBase: v('redutor_base', 6.33),
    aproveitamentoCredito: v('aproveitamento_credito', 85),
    baseCreditoBruta: v('base_credito', 0) === 0,
    issPadrao: v('iss_padrao', 5.00),
    cprbPadrao: v('cprb_padrao', 0),
    taxaFinanceira: v('taxa_financeira', 1.00),
    prazoRecebimento: v('prazo_recebimento', 1.5),
    cbsTcu: v('cbs_tcu', 11.30),
    redutorTcu: v('redutor_tcu', 44.20),
    materialidadePct: v('materialidade_pct', 0.5),
    materialidadeValor: v('materialidade_valor', 10000),
    limiteAditivo: v('limite_aditivo', 25),
    limiteAditivoReforma: v('limite_aditivo_reforma', 50),
    reajustePeriodicidade: v('reajuste_periodicidade', 12),
    dataCorteEspecial: valorDe(mapa, 'data_corte_especial', ex, '2025-01-16'),
    dataFixacaoAliquotas: valorDe(mapa, 'data_fixacao_aliquotas', ex, '2026-12-11'),
    prazoDecisaoDias: v('prazo_decisao_dias', 90),
    cron,
    fonte: (chave) => fonteDe(mapa, chave, ex),
    versao: [...mapa.values()].reduce((m, l) => Math.max(m, Number(l.versao) || 1), 1)
  };
}

/** Lista de parâmetros com a fonte, para a tela de Parâmetros. */
function catalogo(linhas = []) {
  const mapa = indexar(linhas);
  return DEF.map((p, ordem) => {
    const f = fonteDe(mapa, p.chave, p.exercicio == null ? 2027 : p.exercicio) || {};
    return {
      ordem,
      chave: p.chave,
      grupo: p.grupo,
      exercicio: p.exercicio,
      rotulo: p.rotulo,
      unidade: p.unidade,
      valor: f.valor != null ? f.valor : (p.data || p.valor),
      norma: f.norma || p.norma,
      artigo: f.artigo || p.artigo,
      vigencia: f.vigencia || p.vigencia,
      consultadoEm: f.consultadoEm || CONSULTA,
      versao: f.versao || 1,
      id: f.id || null,
      ajuda: p.ajuda || null
    };
  });
}

const GRUPOS = [
  { id: 'aliquotas', nome: 'Alíquotas por exercício' },
  { id: 'redutor', nome: 'Redutor das compras públicas' },
  { id: 'credito', nome: 'Crédito e base creditável' },
  { id: 'processo', nome: 'Prazos, materialidade e limites' },
  { id: 'cenario', nome: 'Cenário de provisão (TCU)' }
];

module.exports = {
  DEF, NORMAS, GRUPOS, CRONOGRAMA_PADRAO, CONSULTA,
  sementes, indexar, conjunto, catalogo, fonteDe, valorDe
};
