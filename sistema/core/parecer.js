'use strict';
/* =========================================================================
   Parecer técnico — modelo único de documento para os quatro institutos
   -------------------------------------------------------------------------
   Um só modelo de blocos alimenta os dois renderizadores (DOCX e PDF), para
   que o conteúdo nunca divirja entre formatos.

   Estrutura fixa, na ordem em que o processo é instruído:
     1 identificação · 2 objeto · 3 fato gerador e base legal
     4 dados e premissas · 5 memória de cálculo · 6 resultado
     7 limites e premissas a confirmar · 8 conclusão · 9 assinaturas
   ========================================================================= */

const BRL = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const PCT = (v, casas = 2) => `${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`;
const DATA = (iso) => {
  if (!iso) return '—';
  const d = new Date(String(iso).slice(0, 10) + 'T12:00:00Z');
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
};
const HOJE = () => new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

const ROTULO_TIPO = {
  revisao: 'Revisão de preços (reequilíbrio econômico-financeiro)',
  reajuste: 'Reajuste de preços por índice',
  repactuacao: 'Repactuação por variação de custos',
  aditivo: 'Termo aditivo contratual',
  verificacao: 'Verificação de reequilíbrio econômico-financeiro'
};

/* ------------------------------- helpers -------------------------------- */

function tabelaMemoria(memoria = []) {
  const fmt = (m) => {
    if (typeof m.resultado !== 'number') return '—';
    if (m.tipo === 'fator') return Number(m.resultado).toLocaleString('pt-BR', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
    if (m.tipo === 'pct') return PCT(m.resultado * 100, 3);
    return BRL(m.resultado);
  };
  return {
    tipo: 'tabela',
    colunas: [
      { rotulo: 'Etapa', largura: 2.1 },
      { rotulo: 'Fórmula', largura: 2.6 },
      { rotulo: 'Substituição', largura: 3.2 },
      { rotulo: 'Resultado', largura: 1.5, alinhamento: 'direita', mono: true }
    ],
    linhas: memoria.map((m) => [m.etapa, m.formula, m.substituicao, fmt(m)])
  };
}

function identificacao(contrato, empresa) {
  const linhas = [
    ['Contrato', contrato.numero || contrato.nome || '—'],
    ['Objeto resumido', contrato.nome || '—'],
    ['Órgão contratante', contrato.orgao || '—'],
    ['Ente e esfera', `${contrato.municipio || '—'}${contrato.uf ? '/' + contrato.uf : ''} · ${contrato.esfera || '—'}`],
    ['Contratada', empresa && empresa.razaoSocial ? empresa.razaoSocial : '—'],
    ['CNPJ', (empresa && empresa.cnpj) || '—'],
    ['Regime tributário', (empresa && empresa.regime) || '—'],
    ['Data da proposta', DATA(contrato.dataProposta)],
    ['Assinatura', DATA(contrato.dataAssinatura)],
    ['Vigência', `${DATA(contrato.dataInicio)} a ${DATA(contrato.dataFim)}`],
    ['Valor inicial', BRL(contrato.valorInicial)],
    ['Valor atual', BRL(contrato.valorAtual)]
  ];
  return {
    tipo: 'tabela',
    colunas: [{ rotulo: 'Campo', largura: 1.6 }, { rotulo: 'Conteúdo', largura: 4 }],
    linhas
  };
}

function blocoPremissas(versaoParams, extra = []) {
  return {
    tipo: 'lista',
    itens: [
      `Parâmetros tributários na versão ${versaoParams || 1}, com norma, artigo e vigência registrados na tabela de parâmetros do sistema.`,
      'Cálculo sobre o saldo a executar a partir da vigência da alteração. Medição já faturada não é reaberta por simulação.',
      'Tributos destacados na nota não são acrescidos ao preço: o preço da medição já os embute.',
      ...extra
    ]
  };
}

function limitesFixos() {
  return {
    tipo: 'lista',
    itens: [
      'Ferramenta de apoio à instrução: não substitui parecer jurídico, apuração fiscal nem decisão da autoridade competente.',
      'Alíquotas e redutores de 2028 em diante ainda dependem de fixação anual; o sistema os trata como cenário.',
      'A base exata do redutor (10,40% ou 10,50%) é premissa a confirmar na regulamentação.',
      'O referencial definitivo do TCU para BDI de obras e a adequação de SINAPI/SICRO ao custo líquido de tributos recuperáveis estão em discussão.',
      'Regras de crédito, nota fiscal e split payment na operação concreta devem ser confirmadas com a contabilidade.'
    ]
  };
}

/* -------------------------------- modelos -------------------------------- */

function parecerVerificacao({ contrato, empresa, analise, meta = {} }) {
  const v = analise.veredito;
  const blocos = [
    { tipo: 'titulo', texto: 'Verificação de reequilíbrio econômico-financeiro' },
    { tipo: 'subtitulo', texto: `${contrato.nome || 'Contrato'} · ${contrato.numero || 'sem número'} · exercício ${analise.entrada.anoRef} · emitido em ${HOJE()}` },

    { tipo: 'secao', numero: 1, texto: 'Identificação' },
    identificacao(contrato, empresa),

    { tipo: 'secao', numero: 2, texto: 'Objeto' },
    { tipo: 'paragrafo', texto: contrato.objeto || contrato.nome || 'Objeto não descrito nos autos.' },

    { tipo: 'secao', numero: 3, texto: 'Trilha jurídica e fundamento' },
    { tipo: 'paragrafo', texto: `Trilha aplicável: ${analise.trilha.nome}. ${analise.trilha.motivo}` },
    { tipo: 'paragrafo', texto: analise.trilha.resumo },
    { tipo: 'lista', itens: analise.trilha.base },
    { tipo: 'paragrafo', texto: `Prazo: ${analise.trilha.prazo}` },

    { tipo: 'secao', numero: 4, texto: 'Dados e premissas' },
    {
      tipo: 'tabela',
      colunas: [{ rotulo: 'Premissa', largura: 2.2 }, { rotulo: 'Valor', largura: 1.4, alinhamento: 'direita', mono: true }],
      linhas: [
        ['Saldo a executar a partir de ' + analise.entrada.marco, BRL(analise.entrada.saldo)],
        ['Regime da contratada', analise.entrada.regimeNome],
        ['ISS aplicado', PCT(analise.entrada.iss)],
        ['Insumos (% da receita)', PCT(analise.entrada.insumosPct, 0)],
        ['Redutor das compras públicas', analise.redutor.aplica ? `Aplicado — ${PCT(analise.redutor.redutorPct)}` : 'Não aplicado'],
        ['T original (proposta)', PCT(analise.carga.tAntes, 4)],
        ['T no novo regime', PCT(analise.carga.tDepois, 4)],
        ['BDI original', PCT(analise.carga.bdiAntes)],
        ['BDI recomposto', PCT(analise.carga.bdiDepois)],
        ['Prova de créditos', analise.creditos.provaNome],
        ['Materialidade aplicada', BRL(analise.materialidade.limiteRs)]
      ]
    },
    blocoPremissas(analise.entrada.paramsVersao),

    { tipo: 'secao', numero: 5, texto: 'Memória de cálculo' },
    tabelaMemoria(analise.memoria),

    { tipo: 'secao', numero: 6, texto: 'Resultado' },
    {
      tipo: 'destaque',
      texto: `${v.titulo}. ${v.motivo || v.resumo} Efeito líquido de ${BRL(analise.pleito.valor)} (${PCT(analise.pleito.percentual * 100, 3)} do saldo).`
    },
    { tipo: 'paragrafo', texto: v.acao },
    {
      tipo: 'tabela',
      colunas: [
        { rotulo: 'Plano', largura: 1.4 },
        { rotulo: 'Valor', largura: 1.4, alinhamento: 'direita', mono: true },
        { rotulo: 'Tratamento', largura: 3 }
      ],
      linhas: [
        ['Direto (preço)', BRL(analise.planos.direto.valor), 'Altera o preço do contrato. É o que se pede ou se revisa.'],
        ['Crédito de CBS/IBS', BRL(-analise.pleitosCredito ?? -analise.creditos.deltaSaldo), 'Deduzido do efeito direto quando há prova.'],
        ['Indireto (insumos)', BRL(analise.planos.indireto.valor), 'Trilha separada: imprevisão e matriz de riscos. Nunca somado ao direto.'],
        ['Destinação', 'R$ 0,00', 'Não altera preço. Importa ao ente que arrecada (arts. 372 e 473).']
      ]
    },

    { tipo: 'secao', numero: 7, texto: 'Limites e premissas a confirmar' },
    limitesFixos(),

    { tipo: 'secao', numero: 8, texto: 'Conclusão' },
    { tipo: 'paragrafo', texto: `${v.titulo}. ${v.resumo}` },
    analise.pendencias && analise.pendencias.length
      ? { tipo: 'numerada', itens: ['Pendências de instrução: ' + analise.pendencias.join('; ') + '.'] }
      : { tipo: 'paragrafo', texto: 'Não há pendência de instrução registrada nesta análise.' },
    { tipo: 'pequeno', texto: `Emitido por ${meta.usuario || 'operador do sistema'} em ${HOJE()}. Documento gerado a partir dos dados lançados no SimulaContrato Engenharia — versão de parâmetros ${analise.entrada.paramsVersao}.` },
    { tipo: 'assinatura', nomes: ['Fiscal do contrato', 'Gestor do contrato'] }
  ];
  return { titulo: 'Verificação de reequilíbrio', blocos };
}

function parecerRevisao({ contrato, empresa, analise, meta = {} }) {
  const blocos = [
    { tipo: 'titulo', texto: 'Parecer técnico de revisão de preços' },
    { tipo: 'subtitulo', texto: `${contrato.nome || 'Contrato'} · ${contrato.numero || 'sem número'} · ${ROTULO_TIPO.revisao} · emitido em ${HOJE()}` },

    { tipo: 'secao', numero: 1, texto: 'Identificação' },
    identificacao(contrato, empresa),

    { tipo: 'secao', numero: 2, texto: 'Objeto' },
    { tipo: 'paragrafo', texto: contrato.objeto || contrato.nome || 'Objeto não descrito nos autos.' },

    { tipo: 'secao', numero: 3, texto: 'Fato gerador e base legal' },
    { tipo: 'paragrafo', texto: `Fato gerador: ${analise.fatoGerador || 'alteração da carga tributária pela reforma do consumo (EC 132/2023 e LC 214/2025)'}, ocorrido em ${DATA(analise.dataFato) || 'data a confirmar'}.` },
    { tipo: 'lista', itens: (analise.base || []).map((b) => `${b.norma} — ${b.uso}`) },

    { tipo: 'secao', numero: 4, texto: 'Dados e premissas' },
    {
      tipo: 'tabela',
      colunas: [{ rotulo: 'Premissa', largura: 2.2 }, { rotulo: 'Valor', largura: 1.4, alinhamento: 'direita', mono: true }],
      linhas: [
        ['Saldo a executar', BRL(analise.entrada.saldo)],
        ['Regime da contratada', analise.entrada.regimeNome],
        ['T antes', PCT(analise.carga.tAntes, 4)],
        ['T depois', PCT(analise.carga.tDepois, 4)],
        ['Variação do preço', PCT(analise.carga.fatorPreco * 100, 3)],
        ['Efeito direto', BRL(analise.planos.direto.valor)],
        ['Crédito deduzido', BRL(analise.creditos.deltaSaldo)],
        ['Efeito líquido', BRL(analise.pleito.valor)],
        ['Materialidade', BRL(analise.materialidade.limiteRs)]
      ]
    },
    blocoPremissas(analise.entrada.paramsVersao),

    { tipo: 'secao', numero: 5, texto: 'Memória de cálculo' },
    tabelaMemoria(analise.memoria),

    { tipo: 'secao', numero: 6, texto: 'Resultado' },
    { tipo: 'destaque', texto: `${analise.veredito.titulo}. ${analise.veredito.motivo || ''}` },
    { tipo: 'paragrafo', texto: `Efeito líquido de ${BRL(analise.pleito.valor)} sobre o saldo de ${BRL(analise.entrada.saldo)}, correspondente a ${PCT(analise.pleito.percentual * 100, 3)}.` },

    { tipo: 'secao', numero: 7, texto: 'Contraditório e prazos' },
    { tipo: 'lista', itens: [
      analise.trilha.prazo,
      'Na revisão para menos, a manifestação da contratada é obrigatória antes da decisão (art. 375 da LC 214/2025, na trilha especial).',
      'Indeferimento também exige fundamentação numérica, não apenas formal.'
    ] },

    { tipo: 'secao', numero: 8, texto: 'Limites e premissas a confirmar' },
    limitesFixos(),

    { tipo: 'secao', numero: 9, texto: 'Conclusão' },
    { tipo: 'paragrafo', texto: `${analise.veredito.titulo} — ${analise.veredito.acao}` },
    { tipo: 'pequeno', texto: `Emitido por ${meta.usuario || 'operador do sistema'} em ${HOJE()} · parâmetros versão ${analise.entrada.paramsVersao}.` },
    { tipo: 'assinatura', nomes: ['Fiscal do contrato', 'Gestor do contrato', 'Autoridade competente'] }
  ];
  return { titulo: 'Parecer de revisão', blocos };
}

function parecerReajuste({ contrato, empresa, analise, meta = {} }) {
  const a = analise;
  const blocos = [
    { tipo: 'titulo', texto: 'Parecer técnico de reajuste de preços' },
    { tipo: 'subtitulo', texto: `${contrato.nome || 'Contrato'} · ${contrato.numero || 'sem número'} · índice ${a.indice} · emitido em ${HOJE()}` },

    { tipo: 'secao', numero: 1, texto: 'Identificação' },
    identificacao(contrato, empresa),

    { tipo: 'secao', numero: 2, texto: 'Objeto' },
    { tipo: 'paragrafo', texto: contrato.objeto || contrato.nome || 'Objeto não descrito nos autos.' },

    { tipo: 'secao', numero: 3, texto: 'Fato gerador e base legal' },
    { tipo: 'paragrafo', texto: 'Fato gerador: decurso do prazo de doze meses da data-base e aplicação do índice pactuado no edital. O reajuste não exige prova de desequilíbrio — é aplicação automática da cláusula contratual.' },
    { tipo: 'lista', itens: (a.base || []).map((b) => `${b.norma} — ${b.uso}`) },

    { tipo: 'secao', numero: 4, texto: 'Dados e premissas' },
    {
      tipo: 'tabela',
      colunas: [{ rotulo: 'Premissa', largura: 2.2 }, { rotulo: 'Valor', largura: 1.4, alinhamento: 'direita', mono: true }],
      linhas: [
        ['Índice', a.indice],
        ['Data-base', DATA(a.dataBase)],
        ['Data do reajuste', DATA(a.dataReajuste)],
        ['Intervalo', `${a.meses} meses (mínimo ${a.periodicidade})`],
        ['Número-índice na data-base', String(a.indiceBase).replace('.', ',')],
        ['Número-índice atual', String(a.indiceAtual).replace('.', ',')],
        ['Valor a reajustar', BRL(a.valorBase)]
      ]
    },

    { tipo: 'secao', numero: 5, texto: 'Memória de cálculo' },
    tabelaMemoria(a.memoria),

    { tipo: 'secao', numero: 6, texto: 'Resultado' },
    { tipo: 'destaque', texto: `${a.conclusao} ${a.aplicavel ? `Novo valor: ${BRL(a.novoValor)}.` : ''}` },
    { tipo: 'paragrafo', texto: 'Formalização por apostilamento (art. 136, I, da Lei nº 14.133/2021), dispensada a celebração de termo aditivo.' },
    a.alertas && a.alertas.length ? { tipo: 'lista', itens: a.alertas } : { tipo: 'espaco', linhas: 1 },

    { tipo: 'secao', numero: 7, texto: 'Limites e premissas a confirmar' },
    limitesFixos(),

    { tipo: 'secao', numero: 8, texto: 'Conclusão' },
    { tipo: 'paragrafo', texto: a.aplicavel ? a.conclusao : `${a.conclusao} ${a.alertas.join(' ')}` },
    { tipo: 'pequeno', texto: `Emitido por ${meta.usuario || 'operador do sistema'} em ${HOJE()}.` },
    { tipo: 'assinatura', nomes: ['Fiscal do contrato', 'Gestor do contrato'] }
  ];
  return { titulo: 'Parecer de reajuste', blocos };
}

function parecerRepactuacao({ contrato, empresa, analise, meta = {} }) {
  const a = analise;
  const blocos = [
    { tipo: 'titulo', texto: 'Parecer técnico de repactuação' },
    { tipo: 'subtitulo', texto: `${contrato.nome || 'Contrato'} · ${contrato.numero || 'sem número'} · data-base ${DATA(a.dataBase)} · emitido em ${HOJE()}` },

    { tipo: 'secao', numero: 1, texto: 'Identificação' },
    identificacao(contrato, empresa),

    { tipo: 'secao', numero: 2, texto: 'Objeto e enquadramento' },
    { tipo: 'paragrafo', texto: contrato.objeto || contrato.nome || 'Objeto não descrito nos autos.' },
    { tipo: 'paragrafo', texto: `Enquadramento: ${a.tipoObjetoNome}. ${a.aplicavel ? 'Há dedicação exclusiva ou predominância de mão de obra, o que autoriza a repactuação.' : 'Não há dedicação exclusiva ou predominância de mão de obra — a repactuação em regra não se aplica.'}` },
    { tipo: 'lista', itens: (a.base || []).map((b) => `${b.norma} — ${b.uso}`) },

    { tipo: 'secao', numero: 3, texto: 'Planilha de custos e variação' },
    {
      tipo: 'tabela',
      colunas: [
        { rotulo: 'Item', largura: 2.6 },
        { rotulo: 'Valor', largura: 1.3, alinhamento: 'direita', mono: true },
        { rotulo: 'Variação', largura: 1.1, alinhamento: 'direita', mono: true },
        { rotulo: 'Efeito', largura: 1.3, alinhamento: 'direita', mono: true }
      ],
      linhas: a.itens.length
        ? a.itens.map((i) => [i.descricao + (i.elegivel ? '' : ' (não elegível)'), BRL(i.valor), PCT(i.variacaoPct), BRL(i.efeito)])
        : [['Nenhum item informado', '—', '—', '—']]
    },

    { tipo: 'secao', numero: 4, texto: 'Memória de cálculo' },
    tabelaMemoria(a.memoria),

    { tipo: 'secao', numero: 5, texto: 'Resultado' },
    { tipo: 'destaque', texto: `${a.conclusao} ${a.retro}` },
    {
      tipo: 'tabela',
      colunas: [{ rotulo: 'Descrição', largura: 2 }, { rotulo: 'Valor', largura: 1.4, alinhamento: 'direita', mono: true }],
      linhas: [
        ['Planilha atual', BRL(a.totalBase)],
        ['Efeito da repactuação', BRL(a.totalEfeito)],
        ['Planilha repactuada', BRL(a.totalNovo)]
      ]
    },
    a.alertas.length ? { tipo: 'lista', itens: a.alertas } : { tipo: 'espaco', linhas: 1 },

    { tipo: 'secao', numero: 6, texto: 'Limites e premissas a confirmar' },
    limitesFixos(),

    { tipo: 'secao', numero: 7, texto: 'Conclusão' },
    { tipo: 'paragrafo', texto: a.conclusao },
    { tipo: 'pequeno', texto: `Emitido por ${meta.usuario || 'operador do sistema'} em ${HOJE()}.` },
    { tipo: 'assinatura', nomes: ['Fiscal do contrato', 'Gestor do contrato'] }
  ];
  return { titulo: 'Parecer de repactuação', blocos };
}

function parecerAditivo({ contrato, empresa, analise, meta = {} }) {
  const a = analise;
  const blocos = [
    { tipo: 'titulo', texto: 'Parecer técnico de termo aditivo' },
    { tipo: 'subtitulo', texto: `${contrato.nome || 'Contrato'} · ${contrato.numero || 'sem número'} · ${a.tipoNome} · emitido em ${HOJE()}` },

    { tipo: 'secao', numero: 1, texto: 'Identificação' },
    identificacao(contrato, empresa),

    { tipo: 'secao', numero: 2, texto: 'Objeto' },
    { tipo: 'paragrafo', texto: contrato.objeto || contrato.nome || 'Objeto não descrito nos autos.' },

    { tipo: 'secao', numero: 3, texto: 'Fato gerador e base legal' },
    { tipo: 'paragrafo', texto: `Alteração pretendida: ${a.tipoNome.toLowerCase()}, no valor de ${BRL(a.valor)}.` },
    { tipo: 'lista', itens: (a.base || []).map((b) => `${b.norma} — ${b.uso}`) },

    { tipo: 'secao', numero: 4, texto: 'Limite legal' },
    {
      tipo: 'tabela',
      colunas: [{ rotulo: 'Componente', largura: 2.4 }, { rotulo: 'Valor', largura: 1.5, alinhamento: 'direita', mono: true }],
      linhas: [
        ['Valor inicial atualizado (base do limite)', BRL(a.valorInicialAtualizado)],
        ['Aditivos anteriores acumulados', BRL(a.aditivosAnteriores)],
        ['Novo aditivo', BRL(a.valor)],
        ['Acumulado com o novo aditivo', BRL(a.acumuladoDepois)],
        ['Percentual acumulado', PCT(a.pctDepois * 100, 3)],
        ['Limite aplicável', `${PCT(a.limite, 0)} — ${BRL(a.limiteRs)}`],
        ['Saldo disponível antes do aditivo', BRL(a.disponivel)]
      ]
    },
    { tipo: 'pequeno', texto: 'O limite é medido sobre o valor inicial atualizado do contrato — não sobre o saldo nem sobre o valor já aditivado.' },

    { tipo: 'secao', numero: 5, texto: 'Memória de cálculo' },
    tabelaMemoria(a.memoria),

    { tipo: 'secao', numero: 6, texto: 'Resultado' },
    { tipo: 'destaque', texto: `${a.conclusao}` },
    a.impedimentos.length ? { tipo: 'lista', itens: a.impedimentos } : { tipo: 'espaco', linhas: 1 },
    a.alertas.length ? { tipo: 'lista', itens: a.alertas } : { tipo: 'espaco', linhas: 1 },

    { tipo: 'secao', numero: 7, texto: 'Limites e premissas a confirmar' },
    limitesFixos(),

    { tipo: 'secao', numero: 8, texto: 'Conclusão' },
    { tipo: 'paragrafo', texto: a.bloqueado
      ? 'Aditivo não pode ser formalizado nos termos propostos. Ajustar o objeto ou o quantitativo antes de submeter à autoridade.'
      : 'Aditivo apto a formalização por termo aditivo, com publicação e juntada aos autos.' },
    { tipo: 'pequeno', texto: `Emitido por ${meta.usuario || 'operador do sistema'} em ${HOJE()}.` },
    { tipo: 'assinatura', nomes: ['Fiscal do contrato', 'Gestor do contrato', 'Autoridade competente'] }
  ];
  return { titulo: 'Parecer de aditivo', blocos };
}

/* -------------------------------- fachada ------------------------------- */

function montar({ tipo, contrato = {}, empresa = {}, analise = {}, meta = {} }) {
  let r;
  if (tipo === 'reajuste') r = parecerReajuste({ contrato, empresa, analise, meta });
  else if (tipo === 'repactuacao') r = parecerRepactuacao({ contrato, empresa, analise, meta });
  else if (tipo === 'aditivo') r = parecerAditivo({ contrato, empresa, analise, meta });
  else if (tipo === 'revisao') r = parecerRevisao({ contrato, empresa, analise, meta });
  else r = parecerVerificacao({ contrato, empresa, analise, meta });

  const numero = String(contrato.numero || contrato.id || 'contrato').replace(/[^\w\-]+/g, '-');
  return {
    titulo: r.titulo,
    blocos: r.blocos,
    nomeArquivo: `${r.titulo.toLowerCase().replace(/\s+/g, '-')}-${numero}`,
    tipo
  };
}

module.exports = { montar, ROTULO_TIPO, BRL, PCT, DATA };
