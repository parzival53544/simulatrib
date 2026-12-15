'use strict';
/* =========================================================================
   Verificação de reequilíbrio econômico-financeiro
   -------------------------------------------------------------------------
   Implementa, em código, a árvore de decisão do roteiro UEA:

   a) data da proposta anterior a 16/01/2025 → trilha especial (arts. 373–377
      da LC 214/2025). Depois disso, verificar se os parâmetros essenciais de
      precificação já estavam fixados na data da proposta; se não estavam,
      abrir a trilha geral do art. 134 da Lei 14.133/2021.
   b) o redutor das compras públicas se aplica? Checar ente, exceções do
      art. 472, parágrafo único, e exercício.
   c) reconstruir a equação original (regime, T, BDI, ISS, créditos).
   d) recalcular a mesma prestação no novo regime, só sobre o saldo.
   e) diferença de carga efetiva comprovada e material?
   f) mudança por opção voluntária de regime não gera reequilíbrio.

   Três planos nunca se somam:
     1. DIRETO     — carga sobre o contrato (o que muda o preço)
     2. INDIRETO   — preço dos insumos (imprevisão / matriz de riscos)
     3. DESTINAÇÃO — quem recebe a arrecadação (arts. 372/473); não altera preço

   Veredito em quatro classes, como o roteiro exige:
     mais · menos · sem · inconclusivo
   ========================================================================= */

const tax = require('./tax');
const bdi = require('./bdi');
const rebalance = require('./rebalance');
const parametros = require('./parametros');

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const num = (v, d = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};
const data = (v) => {
  if (!v) return null;
  const s = String(v);
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T12:00:00Z` : s);
  return Number.isNaN(d.getTime()) ? null : d;
};
const fmtData = (d) => (d ? d.toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '—');
const mesesEntre = (a, b) => {
  const x = data(a), y = data(b);
  if (!x || !y) return 0;
  return Math.max(0, (y.getFullYear() - x.getFullYear()) * 12 + (y.getMonth() - x.getMonth()));
};

/* --------------------------- árvore de decisão -------------------------- */

const TRILHAS = {
  especial: {
    chave: 'especial',
    nome: 'Trilha especial da LC 214/2025',
    base: [
      'LC nº 214/2025, arts. 373 a 377 — regime próprio de reequilíbrio da reforma',
      'Art. 374: matriz de riscos não afasta o direito quando o impacto tributário é comprovado',
      'Art. 375: se a carga diminuir, a Administração revê de ofício, ouvida a contratada',
      'Art. 376: decisão em 90 dias, prorrogável uma vez por igual período',
      'Art. 377: omissões resolvidas pela legislação de regência do contrato'
    ],
    prazo: 'Decisão em 90 dias, prorrogável uma vez por igual período (art. 376).',
    exigeProva: true,
    resumo: 'Contrato ou proposta anteriores a 16/01/2025. O pedido segue procedimento específico e exclusivo, formulado na vigência e antes de eventual prorrogação.'
  },
  geral: {
    chave: 'geral',
    nome: 'Trilha geral do art. 134 da Lei 14.133/2021',
    base: [
      'Lei nº 14.133/2021, art. 134 — preços alterados, para mais ou para menos, por criação, alteração ou extinção de tributos com repercussão comprovada',
      'Lei nº 14.133/2021, art. 124, II, "d" — fato do príncipe e álea extraordinária, quando couber',
      'Lei nº 14.133/2021, art. 103, § 5º, II — risco tributário superveniente não se transfere integralmente à contratada',
      'CF, art. 37, XXI — manutenção das condições efetivas da proposta'
    ],
    prazo: 'Sem prazo legal específico; aplicar o prazo do procedimento do órgão e o contraditório.',
    exigeProva: true,
    resumo: 'Proposta posterior a 16/01/2025, mas anterior à fixação dos parâmetros essenciais de precificação. A trilha é a geral, com prova documental da repercussão.'
  },
  precificado: {
    chave: 'precificado',
    nome: 'Impacto presumivelmente precificado',
    base: [
      'Lei nº 14.133/2021, art. 134 — exige repercussão comprovada sobre os preços',
      'Resolução do Senado nº 61/2026, publicada em 11/12/2026 — parâmetros já fixados',
      'Lei nº 14.133/2021, art. 103, § 5º, II — alocação de risco tributário'
    ],
    prazo: 'Admitido o pedido, com prova em contrário robusta; sem ela, indeferimento fundamentado.',
    exigeProva: true,
    resumo: 'A proposta foi apresentada depois de fixados alíquota de referência e redutor. O impacto tende a estar precificado — cabe à contratada demonstrar que não estava.'
  },
  indefinida: {
    chave: 'indefinida',
    nome: 'Trilha indefinida — falta a data da proposta',
    base: ['LC nº 214/2025, arts. 373 a 377', 'Lei nº 14.133/2021, art. 134'],
    prazo: 'Não há como fixar prazo sem a data da proposta.',
    exigeProva: true,
    resumo: 'Sem a data da proposta não é possível escolher a trilha. É o primeiro dado a juntar aos autos.'
  }
};

function escolherTrilha(contrato, p) {
  const proposta = data(contrato.dataProposta);
  const assinatura = data(contrato.dataAssinatura);
  const corte = data(p.dataCorteEspecial);
  const fixacao = data(p.dataFixacaoAliquotas);

  if (!proposta && !assinatura) return { ...TRILHAS.indefinida, motivo: 'Sem data de proposta nem de assinatura registradas.' };

  const antesDoCorte = (proposta && corte && proposta < corte) || (assinatura && corte && assinatura < corte);
  if (antesDoCorte) {
    return {
      ...TRILHAS.especial,
      motivo: proposta && corte && proposta < corte
        ? `Proposta de ${fmtData(proposta)}, anterior a 16/01/2025.`
        : `Contrato assinado em ${fmtData(assinatura)}, antes de 16/01/2025.`
    };
  }
  if (proposta && fixacao && proposta >= fixacao) {
    return {
      ...TRILHAS.precificado,
      motivo: `Proposta de ${fmtData(proposta)}, posterior à fixação dos parâmetros em 11/12/2026.`
    };
  }
  return {
    ...TRILHAS.geral,
    motivo: proposta
      ? `Proposta de ${fmtData(proposta)}, posterior a 16/01/2025 e anterior à fixação das alíquotas em 11/12/2026.`
      : 'Sem data de proposta; assinatura posterior a 16/01/2025.'
  };
}

/* ------------------------------- redutor -------------------------------- */

function avaliarRedutor(contrato, empresa, p, excecoes = []) {
  const esfera = tax.ESFERAS.find((e) => e.id === contrato.esfera) || tax.ESFERAS[0];
  const ex = [];
  for (const id of excecoes) {
    const e = tax.EXCECOES_REDUTOR.find((x) => x.id === id);
    if (e) ex.push(e.nome);
  }
  /* O fornecedor optante do Simples é exceção legal expressa. */
  if ((empresa.regime || '') === 'simples' && !ex.some((n) => /Simples/.test(n))) {
    ex.push('Fornecedor optante do Simples Nacional ou MEI (art. 472, parágrafo único)');
  }

  const temDireito = !!esfera.redutor;
  const aplica = temDireito && ex.length === 0;

  let motivo;
  if (!temDireito) motivo = `${esfera.nome} não está entre os entes alcançados pelo redutor (administração direta, autarquias e fundações).`;
  else if (ex.length) motivo = 'Redutor afastado por exceção do art. 472, parágrafo único, da LC 214/2025.';
  else motivo = `${esfera.nome} alcançado pelo redutor da RS 61/2026.`;

  const cbsCheia = p.cbsPadrao;
  const cbsReduzida = cbsCheia * (1 - p.redutorPublico / 100);
  return {
    aplica, temDireito, esfera: esfera.id, esferaNome: esfera.nome,
    excecoes: ex, motivo,
    redutorPct: p.redutorPublico,
    cbsCheia, cbsReduzida,
    cbsLeituraAlternativa: p.redutorBase
  };
}

/* ------------------------------- destinação ----------------------------- */

/**
 * Arts. 372 e 473 da LC 214/2025: em regra o produto vai ao ente contratante.
 * O art. 372 não aplica essa destinação à CBS em 2027–2028.
 */
function destinacao(contrato, p, anoRef) {
  const esfera = contrato.esfera || 'municipal';
  const linhas = [];
  for (let a = 2027; a <= 2033; a++) {
    const cron = (parametros.CRONOGRAMA_PADRAO[a] || {});
    const ibsVaiPara = esfera === 'municipal' ? 'Município contratante (parcela municipal do IBS)'
      : esfera === 'estadual' || esfera === 'autarquia' ? 'Estado contratante (parcela estadual do IBS)'
        : esfera === 'federal' ? 'União (parcela federal do IBS)'
          : 'Não se aplica — ente não alcançado';
    const cbsVaiPara = a <= 2028
      ? 'União — o art. 372 não aplica a destinação à CBS em 2027–2028'
      : a >= 2033 ? 'Ente contratante (CBS com destinação plena)'
        : 'Transição — CBS ainda federal, com fases de partilha';
    linhas.push({ ano: a, ibs: ibsVaiPara, cbs: cbsVaiPara, ramp: cron.ibsRamp != null ? cron.ibsRamp : 0 });
  }
  const atual = linhas.find((l) => l.ano === Number(anoRef)) || linhas[0];
  return {
    linhas,
    atual,
    nota: 'A destinação não altera o preço do contrato. Ela importa ao ente que arrecada — e é o motivo pelo qual não se troca CBS por IBS estadual em 2027 na conta do preço.'
  };
}

/* -------------------------------- prova --------------------------------- */

const PROVAS = {
  comprovada: { chave: 'comprovada', nome: 'Comprovada', peso: 1, obs: 'Documentos de crédito juntados e conferidos.' },
  declarada: { chave: 'declarada', nome: 'Declarada', peso: 1, obs: 'A contratada declarou a carga efetiva; a Administração ainda não conferiu os documentos.' },
  ausente: { chave: 'ausente', nome: 'Ausente', peso: 0, obs: 'Não há demonstração da carga efetiva nem dos créditos aproveitáveis.' }
};

/* -------------------------------- motor --------------------------------- */

const DEFAULTS = Object.freeze({
  anoRef: 2027,
  marco: null,
  provaCreditos: 'ausente',
  excecoes: [],
  variacaoInsumosPct: 0,
  saldo: null,
  params: null,
  deduzirCredito: true,
  aproveitamentoCredito: null
});

/**
 * @param {object} contrato  contrato em camelCase
 * @param {object} empresa   { regime }
 * @param {object} opts
 */
function verificar(contrato = {}, empresa = {}, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const p = o.params || parametros.conjunto([], o.anoRef);
  const regime = empresa.regime || 'presumido';
  const iss = num(contrato.iss, p.issPadrao);
  const trilha = escolherTrilha(contrato, p);
  const red = avaliarRedutor(contrato, empresa, p, o.excecoes);

  /* ---- saldo a executar a partir do marco ---- */
  const prazoMeses = mesesEntre(contrato.dataInicio, contrato.dataFim) || 12;
  const marco = o.marco || `${o.anoRef}-01`;
  const mesesAteMarco = Math.max(0, mesesEntre(contrato.dataInicio, `${marco}-01`));
  const mesesRestantes = Math.max(0, prazoMeses - mesesAteMarco);
  const valorContrato = num(contrato.valorAtual, num(contrato.valorInicial, 0));
  const saldo = o.saldo != null ? num(o.saldo) : r2(valorContrato * (mesesRestantes / prazoMeses));

  /* ---- camadas de preço e crédito (motor comum) ---- */
  const diag = rebalance.diagnosticar(contrato, { regime }, {
    anoRef: o.anoRef,
    baseCalculo: 'total',
    deduzirCredito: o.deduzirCredito,
    aproveitamentoCredito: o.aproveitamentoCredito != null ? o.aproveitamentoCredito : p.aproveitamentoCredito,
    redutor: red.aplica,
    params: p
  });

  const tAntes = diag.camadas.preco.tAntes;
  const tDepois = diag.camadas.preco.tDepois;
  const fatorPreco = diag.camadas.preco.impactoPct;
  const deltaDireto = r2(saldo * fatorPreco);
  const deltaCredito = r2(saldo * (diag.camadas.credito.deltaRs / (diag.entrada.base || 1)));
  const prova = PROVAS[o.provaCreditos] || PROVAS.declarada;

  const liquido = r2(deltaDireto - (o.deduzirCredito ? deltaCredito : 0));
  const liquidoPct = saldo > 0 ? liquido / saldo : 0;

  /* ---- materialidade ---- */
  const limitePct = p.materialidadePct;
  const limiteRs = Math.max(num(p.materialidadeValor), saldo * (limitePct / 100));
  const superaMaterialidade = Math.abs(liquido) >= limiteRs;

  /* ---- efeito indireto (trilha separada) ---- */
  const insumosPct = num(contrato.insumosPct, 45);
  const variacaoInsumos = num(o.variacaoInsumosPct, 0);
  const efeitoIndireto = r2(saldo * (insumosPct / 100) * (variacaoInsumos / 100));

  /* ---- veredito ---- */
  const veredito = classificar({
    trilha, prova, liquido, liquidoPct, superaMaterialidade, limiteRs, saldo,
    temProposta: !!(contrato.dataProposta || contrato.dataAssinatura),
    opcaoVoluntaria: !!o.opcaoVoluntaria
  });

  const dest = destinacao(contrato, p, o.anoRef);

  return {
    entrada: {
      anoRef: o.anoRef, marco, saldo, valorContrato, prazoMeses, mesesRestantes,
      insumosPct, regime, regimeNome: (tax.REGIMES.find((r) => r.id === regime) || {}).nome,
      iss, esfera: contrato.esfera, prova: prova.chave, paramsVersao: p.versao,
      base: diag.entrada.base
    },
    trilha,
    redutor: red,
    equacao: {
      regime, regimeNome: (tax.REGIMES.find((r) => r.id === regime) || {}).nome,
      componentes: diag.composicaoAntes.componentes,
      t: tAntes,
      bdi: diag.camadas.preco.bdiAntes,
      iss,
      creditos: diag.camadas.credito.aliquotaAntes
    },
    carga: {
      tAntes, tDepois, deltaT: tDepois - tAntes,
      bdiAntes: diag.camadas.preco.bdiAntes,
      bdiDepois: diag.camadas.preco.bdiDepois,
      fatorPreco, deltaPct: fatorPreco,
      componentesDepois: diag.composicaoDepois.componentes,
      notas: diag.composicaoDepois.notas
    },
    creditos: {
      aliquotaAntes: diag.camadas.credito.aliquotaAntes,
      aliquotaDepois: diag.camadas.credito.aliquotaDepois,
      aproveitamento: diag.camadas.credito.aproveitamento,
      deltaBase: diag.camadas.credito.deltaRs,
      deltaSaldo: deltaCredito,
      prova: prova.chave, provaNome: prova.nome, provaObs: prova.obs
    },
    planos: {
      direto: {
        valor: deltaDireto, percentual: fatorPreco,
        descricao: 'Recomposição do T dentro do BDI sobre o saldo a executar. É o que altera o preço do contrato.'
      },
      indireto: {
        valor: efeitoIndireto, variacaoInsumosPct: variacaoInsumos, insumosPct,
        descricao: 'Efeito sobre o preço dos insumos adquiridos. Vai para a trilha da teoria da imprevisão e da matriz de riscos — nunca somado ao efeito direto.'
      },
      destinacao: {
        valor: 0, descricao: dest.nota, atual: dest.atual, linhas: dest.linhas
      }
    },
    materialidade: {
      limitePct, limiteRs: r2(limiteRs), supera: superaMaterialidade,
      criterio: `maior valor entre ${limitePct.toLocaleString('pt-BR')}% do saldo e R$ ${num(p.materialidadeValor).toLocaleString('pt-BR')}`
    },
    pleito: {
      valor: liquido, percentual: liquidoPct,
      bruto: deltaDireto, deducaoCredito: o.deduzirCredito ? deltaCredito : 0,
      deduziu: !!o.deduzirCredito
    },
    veredito,
    serie: diag.serie,
    tcu: diag.tcu,
    riscos: diag.riscos,
    fundamentos: diag.fundamentos,
    pendencias: pendencias({ contrato, prova, trilha, superaMaterialidade }),
    memoria: memoria({
      p, diag, tAntes, tDepois, fatorPreco, saldo, deltaDireto, deltaCredito,
      liquido, limiteRs, superaMaterialidade, red, o
    })
  };
}

/* ------------------------------ veredito -------------------------------- */

const CLASSES = {
  mais: {
    chave: 'mais',
    titulo: 'Reequilíbrio para mais indicado',
    resumo: 'A carga efetiva subiu além do ganho de crédito, em valor material. Há fundamento para recompor o preço sobre o saldo a executar.',
    acao: 'Instruir o pedido com a memória de cálculo, o BDI de origem e a demonstração da carga efetiva antes e depois. Na trilha especial, observar o prazo do art. 376.'
  },
  menos: {
    chave: 'menos',
    titulo: 'Revisão de ofício para menos indicada',
    resumo: 'O ganho de crédito superou a alta da alíquota. O preço em vigor embute margem acima da equação original.',
    acao: 'Abrir revisão de ofício, com contraditório obrigatório (art. 375 da LC 214/2025 na trilha especial). Indeferir ou deixar de revisar exige fundamentação numérica.'
  },
  sem: {
    chave: 'sem',
    titulo: 'Sem desequilíbrio comprovado',
    resumo: 'A variação líquida não alcança a materialidade definida pelo órgão. Não há desequilíbrio a recompor neste exercício.',
    acao: 'Manter o preço e arquivar a memória nos autos. Reavaliar na próxima fixação anual de alíquota ou quando o saldo mudar de patamar.'
  },
  inconclusivo: {
    chave: 'inconclusivo',
    titulo: 'Inconclusivo por falta de prova',
    resumo: 'Falta documento essencial para concluir. O sistema não estima o que não pode provar.',
    acao: 'Juntar aos autos o que está na lista de pendências e reexecutar a verificação. Não decidir sobre a minuta antes disso.'
  }
};

function classificar({ trilha, prova, liquido, liquidoPct, superaMaterialidade, limiteRs, temProposta, opcaoVoluntaria, saldo }) {
  if (!temProposta) {
    return { ...CLASSES.inconclusivo, motivo: 'Falta a data da proposta — sem ela não há trilha nem equação original.', faltando: ['data da proposta'] };
  }
  /* Sem saldo a executar não há o que recompor: cobrar prova de créditos de um
     contrato já encerrado seria ruído, não instrução. */
  if (Number(saldo) <= 0) {
    return {
      ...CLASSES.sem,
      titulo: 'Sem saldo a executar no exercício',
      resumo: 'A vigência do contrato se encerra antes do marco de referência. Não há parcelas a executar, logo não há preço a recompor.',
      acao: 'Arquivar a verificação do exercício e reabrir apenas se houver prorrogação ou saldo remanescente reconhecido.',
      motivo: 'Saldo a executar igual a zero no marco de referência.'
    };
  }
  if (prova.chave === 'ausente') {
    return {
      ...CLASSES.inconclusivo,
      motivo: 'A prova da carga efetiva e dos créditos aproveitáveis está ausente. Sem ela, o sinal do resultado não é confiável.',
      faltando: ['demonstração da carga efetiva antes e depois', 'documentos de crédito de CBS/IBS']
    };
  }
  if (opcaoVoluntaria) {
    return {
      ...CLASSES.sem,
      titulo: 'Sem desequilíbrio — mudança por opção de regime',
      resumo: 'A alteração decorre de opção voluntária da contratada pelo regime tributário, e não de imposição legal.',
      acao: 'Registrar nos autos que a mudança é decisão da empresa. Opção voluntária não gera reequilíbrio por si só.',
      motivo: 'Opção voluntária de regime.'
    };
  }
  if (!superaMaterialidade) {
    return {
      ...CLASSES.sem,
      motivo: `Variação líquida de ${liquido.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} abaixo da materialidade de ${limiteRs.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.`
    };
  }
  if (liquidoPct > 0) {
    return { ...CLASSES.mais, motivo: `Variação líquida de ${(liquidoPct * 100).toFixed(2)}% sobre o saldo.` };
  }
  return { ...CLASSES.menos, motivo: `Variação líquida de ${(liquidoPct * 100).toFixed(2)}% sobre o saldo.` };
}

/* ----------------------------- pendências ------------------------------- */

function pendencias({ contrato, prova, trilha, superaMaterialidade }) {
  const out = [];
  if (!contrato.dataProposta) out.push('Data da proposta vencedora — define a trilha jurídica.');
  if (!contrato.dataAssinatura) out.push('Data de assinatura do contrato.');
  if (prova.chave !== 'comprovada') out.push('Demonstração da carga efetiva antes e depois, com documentos de crédito (ônus de quem pede).');
  if (!contrato.insumosPct) out.push('Percentual de insumos por item da planilha — base do crédito de CBS.');
  if (!contrato.premissas || !contrato.premissas.ac) out.push('BDI detalhado da proposta, com a parcela I discriminada por tributo.');
  if (trilha.chave === 'especial') out.push('Comprovação de que o pedido é formulado na vigência e antes de eventual prorrogação (art. 376).');
  if (trilha.chave === 'precificado') out.push('Prova de que o edital não padronizou a premissa tributária — sem ela, o impacto é presumivelmente precificado.');
  if (superaMaterialidade) out.push('Manifestação da contratada e parecer jurídico antes da decisão.');
  return out;
}

/* -------------------------------- memória ------------------------------- */

function memoria({ p, diag, tAntes, tDepois, fatorPreco, saldo, deltaDireto, deltaCredito, liquido, limiteRs, superaMaterialidade, red, o }) {
  const brl = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 });
  const pc = (v) => `${(Number(v) * 100).toFixed(3).replace('.', ',')}%`;
  const out = [];

  out.push({
    tipo: 'pct', etapa: 'T original (equação da proposta)',
    formula: 'Σ tributos sobre a receita no regime da proposta',
    substituicao: diag.composicaoAntes.componentes.map((c) => `${c.nome} ${c.aliquota.toFixed(2)}%`).join(' + '),
    resultado: tAntes / 100
  });
  out.push({
    tipo: 'pct', etapa: 'T no novo regime',
    formula: 'CBS efetiva + IBS + ISS residual + CPRB',
    substituicao: diag.composicaoDepois.componentes.map((c) => `${c.nome} ${c.aliquota.toFixed(4)}%`).join(' + '),
    resultado: tDepois / 100
  });
  out.push({
    tipo: 'pct', etapa: 'Fator de recomposição do preço',
    formula: '(1 − T_antes) ÷ (1 − T_depois) − 1',
    substituicao: `(${(1 - tAntes / 100).toFixed(4)} ÷ ${(1 - tDepois / 100).toFixed(4)}) − 1`,
    resultado: fatorPreco
  });
  out.push({
    tipo: 'brl', etapa: 'Efeito direto sobre o saldo',
    formula: 'saldo × fator de recomposição',
    substituicao: `${brl(saldo)} × ${pc(fatorPreco)}`,
    resultado: deltaDireto
  });
  out.push({
    tipo: 'brl', etapa: 'Ganho de crédito sobre o saldo',
    formula: 'saldo × insumos% × (alíquota de crédito depois − antes)',
    substituicao: `${brl(saldo)} × ${diag.entrada.insumosPct}% × (${diag.camadas.credito.aliquotaDepois.toFixed(2)}% − ${diag.camadas.credito.aliquotaAntes.toFixed(2)}%)`,
    resultado: deltaCredito
  });
  out.push({
    tipo: 'brl', etapa: 'Efeito líquido (pleito)',
    formula: o.deduzirCredito ? 'efeito direto − ganho de crédito' : 'efeito direto (sem dedução de crédito)',
    substituicao: o.deduzirCredito ? `${brl(deltaDireto)} − ${brl(deltaCredito)}` : 'dedução desligada',
    resultado: liquido
  });
  out.push({
    tipo: 'brl', etapa: 'Materialidade aplicada',
    formula: `maior valor entre ${p.materialidadePct}% do saldo e o piso do órgão`,
    substituicao: `${pc(p.materialidadePct / 100)} de ${brl(saldo)} = ${brl(saldo * p.materialidadePct / 100)} · piso ${brl(p.materialidadeValor)}`,
    resultado: limiteRs
  });
  out.push({
    tipo: 'fator', etapa: 'Teste de materialidade',
    formula: '|efeito líquido| ≥ materialidade',
    substituicao: `${brl(Math.abs(liquido))} ≥ ${brl(limiteRs)}`,
    resultado: superaMaterialidade ? 1 : 0
  });
  out.push({
    tipo: 'pct', etapa: 'CBS efetiva aplicada',
    formula: red.aplica ? 'CBS padrão × (1 − redutor)' : 'CBS padrão (sem redutor)',
    substituicao: red.aplica
      ? `${p.cbsPadrao.toFixed(2)}% × (1 − ${p.redutorPublico.toFixed(2)}%)`
      : `${p.cbsPadrao.toFixed(2)}%`,
    resultado: red.aplica ? (p.cbsPadrao * (1 - p.redutorPublico / 100)) / 100 : p.cbsPadrao / 100
  });

  return out;
}

module.exports = { verificar, TRILHAS, CLASSES, PROVAS, DEFAULTS, escolherTrilha, avaliarRedutor, destinacao };
