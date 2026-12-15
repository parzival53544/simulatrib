'use strict';
/* =========================================================================
   Roteiro de instrução na UEA — Universidade do Estado do Amazonas
   -------------------------------------------------------------------------
   Lista de passos, com base legal, para a Administração conduzir (e o
   contratado provocar) a revisão de preços por efeito da reforma tributária.

   Observação de escopo: os nomes das unidades são referência funcional.
   Confirme o organograma e o sistema de processos vigentes na UEA.
   ========================================================================= */

const FASES = [
  {
    id: 'f1',
    nome: 'Fase 1 · Diagnóstico e autuação',
    resumo: 'Descobrir quais contratos são afetados e abrir o processo certo, com objeto definido.',
    dias: '5 a 10 dias'
  },
  {
    id: 'f2',
    nome: 'Fase 2 · Instrução técnica do pleito',
    resumo: 'Produzir a memória de cálculo que comprova a repercussão do novo tributo sobre o preço.',
    dias: '15 a 30 dias'
  },
  {
    id: 'f3',
    nome: 'Fase 3 · Análise jurídica e orçamentária',
    resumo: 'Parecer jurídico, enquadramento legal e verificação do impacto fiscal.',
    dias: '10 a 20 dias'
  },
  {
    id: 'f4',
    nome: 'Fase 4 · Decisão e formalização',
    resumo: 'Autoridade competente decide, lavra-se o termo aditivo e publica-se no PNCP.',
    dias: '5 a 15 dias'
  },
  {
    id: 'f5',
    nome: 'Fase 5 · Execução, medição e nota fiscal',
    resumo: 'Novo preço unitário nas medições, destaque de CBS/IBS na NF e split payment.',
    dias: 'a partir de 01/2027'
  },
  {
    id: 'f6',
    nome: 'Fase 6 · Governança e próximas contratações',
    resumo: 'Blindar editais futuros e manter o BDI de referência atualizado.',
    dias: 'contínuo'
  }
];

const PASSOS = [
  /* ------------------------------- Fase 1 ------------------------------- */
  {
    n: 1,
    fase: 'f1',
    titulo: 'Levantar os contratos vigentes com execução após 01/01/2027',
    quem: 'Departamento de Contratos (ou setor equivalente)',
    prazo: 'Imediato',
    oque: [
      'Extrair do sistema de contratos todos os ajustes com vigência que atravesse 2027.',
      'Classificar por tipo de objeto, regime de execução, esfera do comprador e data da proposta.',
      'Separar os contratos com proposta anterior a 20/12/2023 (EC 132/2023) dos demais — o enquadramento jurídico muda.'
    ],
    base: [
      { n: 'EC 132/2023', d: 'Marco temporal da reforma; referência para aferir previsibilidade na data da proposta.' },
      { n: 'LC 214/2025', d: 'CBS integral a partir de 01/01/2027 e extinção de PIS/COFINS.' }
    ],
    entrega: 'Planilha de contratos afetados, com valor atual, saldo a executar e data da proposta.',
    risco: 'Contrato com proposta posterior à EC 132 pode ser tratado como álea previsível — a força do pleito cai bastante.',
    ajuda: 'alea'
  },
  {
    n: 2,
    fase: 'f1',
    titulo: 'Autuar processo administrativo com objeto específico',
    quem: 'Protocolo / PROADM',
    prazo: 'Até 5 dias após o levantamento',
    oque: [
      'Abrir processo com objeto: "Revisão de preços por alteração de tributos — reforma tributária (EC 132/2023 e LC 214/2025)".',
      'Não misturar com repactuação, reajuste por índice nem prorrogação: são institutos distintos e prazos distintos.',
      'Anexar a planilha de contratos afetados como documento inaugural.'
    ],
    base: [
      { n: 'Lei 14.133/2021, art. 135', d: 'Preços serão alterados, para mais ou para menos, se houver criação, alteração ou extinção de tributos após a proposta, com comprovada repercussão.' }
    ],
    entrega: 'Número de processo e equipe responsável designada.',
    risco: 'Processo sem objeto claro costuma voltar da Procuradoria — perde-se de 30 a 60 dias.',
    ajuda: 'reequilibrio'
  },
  {
    n: 3,
    fase: 'f1',
    titulo: 'Verificar a cláusula de reajuste e o aniversário do contrato',
    quem: 'Departamento de Contratos',
    prazo: 'Junto com o passo 2',
    oque: [
      'Localizar a cláusula de reajuste/repactuação e o índice pactuado.',
      'Verificar se o efeito tributário cabe na próxima repactuação — se couber, o caminho é a repactuação, não o reequilíbrio.',
      'Registrar a data limite: o pleito deve ser formulado durante a vigência e antes de eventual prorrogação.'
    ],
    base: [
      { n: 'Lei 14.133/2021, art. 92, §3º', d: 'Todo contrato deve ter cláusula com índice de reajustamento de preço.' },
      { n: 'Lei 14.133/2021, art. 107', d: 'Prorrogação sucessiva de serviços e fornecimentos contínuos — atenção ao momento do pleito.' }
    ],
    entrega: 'Nota técnica de enquadramento: reajuste, repactuação ou revisão por fato tributário.',
    risco: 'Pleito formulado depois da prorrogação tende a ser negado: a Administração entende que o contratado assumiu o risco ao prorrogar.',
    ajuda: 'repactuacao'
  },
  {
    n: 4,
    fase: 'f1',
    titulo: 'Identificar o regime tributário de cada contratada',
    quem: 'Departamento de Contratos + contratada',
    prazo: 'Até 10 dias',
    oque: [
      'Solicitar declaração de regime (Presumido, Real ou Simples) e comprovante de opção.',
      'Para o Simples, o modelo de cálculo é próprio: não se aplica a fórmula padrão de BDI.',
      'Registrar o percentual de insumos da proposta — é o que define o tamanho do crédito de CBS.'
    ],
    base: [
      { n: 'LC 123/2006', d: 'Regime do Simples Nacional e suas particularidades.' },
      { n: 'LC 214/2025', d: 'CBS não cumulativa alcança todos os regimes regulares.' }
    ],
    entrega: 'Ficha tributária por contrato, assinada pela contratada.',
    risco: 'Sem o regime declarado, o cálculo de T fica arbitrado e o pleito é impugnável.',
    ajuda: 'presumido'
  },
  {
    n: 5,
    fase: 'f1',
    titulo: 'Fixar a data de referência do pleito',
    quem: 'Departamento de Contratos',
    prazo: 'Até 10 dias',
    oque: [
      'Definir se o efeito é contado da publicação da LC 214/2025 ou da vigência da CBS (01/01/2027).',
      'Adotar, como padrão da UEA, a data de vigência do tributo — é a mais defensável e a mais fácil de auditar.',
      'Registrar a escolha na nota técnica, com justificativa.'
    ],
    base: [
      { n: 'Lei 14.133/2021, art. 135', d: '"Após a data da apresentação da proposta" — a referência é a proposta, não a assinatura.' }
    ],
    entrega: 'Definição formal da data-base do reequilíbrio.',
    risco: 'Contratos diferentes com datas-base diferentes sem critério escrito geram questionamento do controle externo.',
    ajuda: 'materialidade'
  },

  /* ------------------------------- Fase 2 ------------------------------- */
  {
    n: 6,
    fase: 'f2',
    titulo: 'Recompor o BDI pela fórmula do TCU',
    quem: 'Engenharia / Orçamento',
    prazo: '15 dias',
    oque: [
      'Aplicar BDI = [(1+AC+S+R+G)(1+DF)(1+L)] / (1−T) − 1, com as premissas declaradas uma a uma.',
      'Calcular o BDI de origem (T de 8,65%) e o BDI novo (T de 2027, com ou sem redutor).',
      'Conferir cada premissa contra as faixas do Acórdão 2.622/2013 antes de fechar o número.'
    ],
    base: [
      { n: 'TCU — Acórdão 2.622/2013-Plenário', d: 'Fórmula e faixas de AC, S, R, G, DF e L.' }
    ],
    entrega: 'Memória de cálculo do BDI, com premissa, faixa e justificativa por linha.',
    risco: 'Premissa fora da faixa do TCU (por exemplo G de 0,30%) derruba a credibilidade de todo o cálculo.',
    ajuda: 'bdi'
  },
  {
    n: 7,
    fase: 'f2',
    titulo: 'Calcular o T antes e depois por contrato',
    quem: 'Engenharia / Orçamento',
    prazo: '15 dias',
    oque: [
      'T antes: PIS + COFINS + ISS + CPRB (2026).',
      'T depois: CBS (10,40% ou 6,27% com redutor) + IBS (fase de teste) + ISS residual.',
      'Aplicar o redutor de 39,70% apenas quando o comprador for administração direta, autarquia ou fundação.'
    ],
    base: [
      { n: 'Resolução do Senado 61/2026', d: 'CBS de referência 10,50%, alíquota-padrão 10,40%, redutor de 39,70% → 6,27%.' },
      { n: 'EC 132/2023, art. 130 do ADCT', d: 'Cronograma de transição 2026–2033.' }
    ],
    entrega: 'Quadro comparativo de T por contrato e por exercício.',
    risco: 'Aplicar o redutor em contrato com estatal ou empresa privada superestima o pleito e o invalida.',
    ajuda: 'esfera'
  },
  {
    n: 8,
    fase: 'f2',
    titulo: 'Demonstrar a repercussão sobre o preço',
    quem: 'Engenharia / Orçamento',
    prazo: '20 dias',
    oque: [
      'Converter a variação de T em variação de preço: Δ = (1−T_antes)/(1−T_depois) − 1.',
      'Multiplicar pela base contratual (valor anualizado, valor total ou valor mensal — declarar qual).',
      'Apresentar o resultado em percentual e em reais, com o saldo a executar destacado.'
    ],
    base: [
      { n: 'Lei 14.133/2021, art. 135', d: 'Exige "comprovada repercussão sobre os preços contratados".' }
    ],
    entrega: 'Memória de cálculo com fórmula, substituição e resultado linha a linha.',
    risco: 'Pleito sem memória de cálculo é indeferido por falta de motivação — não por mérito.',
    ajuda: 't'
  },
  {
    n: 9,
    fase: 'f2',
    titulo: 'Deduzir o ganho de crédito de CBS sobre insumos',
    quem: 'Engenharia / Orçamento',
    prazo: '20 dias',
    oque: [
      'Calcular o crédito antes (PIS/COFINS conforme o regime) e depois (CBS não cumulativa).',
      'Multiplicar pela participação de insumos da proposta e pelo percentual de aproveitamento real.',
      'Subtrair do impacto bruto. Se o crédito superar a alta, o pleito é negativo — e aí não há pleito: há risco de revisão.'
    ],
    base: [
      { n: 'LC 214/2025', d: 'Não cumulatividade ampla da CBS, inclusive para o Lucro Presumido.' }
    ],
    entrega: 'Demonstrativo de crédito e pleito líquido.',
    risco: 'Pedir o impacto bruto sem deduzir o crédito é o erro mais comum — e o mais fácil de a Administração desfazer.',
    ajuda: 'credito'
  },
  {
    n: 10,
    fase: 'f2',
    titulo: 'Registrar o efeito de caixa do split payment separadamente',
    quem: 'Engenharia / Orçamento + Financeiro',
    prazo: '20 dias',
    oque: [
      'Calcular o custo financeiro do tributo retido no ato do pagamento (taxa mensal × prazo).',
      'Não incluir esse valor no pleito de reequilíbrio — não há previsão legal para tanto.',
      'Levar o número para o DF das próximas propostas e para a negociação de prazo de pagamento.'
    ],
    base: [
      { n: 'LC 214/2025', d: 'Split payment: segregação do tributo no momento do pagamento.' },
      { n: 'Lei 14.133/2021, art. 135', d: 'A alteração de preços alcança tributos, não custo financeiro.' }
    ],
    entrega: 'Nota de efeito de caixa, em documento apartado.',
    risco: 'Misturar efeito de caixa com reequilíbrio contamina o pleito e dá à Administração um argumento para negar tudo.',
    ajuda: 'split'
  },

  /* ------------------------------- Fase 3 ------------------------------- */
  {
    n: 11,
    fase: 'f3',
    titulo: 'Parecer da Procuradoria Jurídica',
    quem: 'Procuradoria Jurídica (PROJUR)',
    prazo: '10 a 20 dias',
    oque: [
      'Submeter o processo com toda a instrução técnica para parecer.',
      'Pedir manifestação expressa sobre: (i) enquadramento no art. 135 ou no art. 124, II, "d"; (ii) previsibilidade; (iii) forma de formalização.',
      'Se o parecer apontar álea previsível, avaliar se a tese do art. 135 se sustenta sozinha — ela é objetiva e dispensa discussão de imprevisibilidade.'
    ],
    base: [
      { n: 'Lei 14.133/2021, art. 135', d: 'Base objetiva: criação, alteração ou extinção de tributos após a proposta.' },
      { n: 'Lei 14.133/2021, art. 124, II, "d"', d: 'Base subsidiária: álea econômica extraordinária e extracontratual.' }
    ],
    entrega: 'Parecer jurídico com conclusão sobre cabimento e forma.',
    risco: 'Parecer genérico ("opinativo") não sustenta a decisão da autoridade competente.',
    ajuda: 'reequilibrio'
  },
  {
    n: 12,
    fase: 'f3',
    titulo: 'Verificar impacto orçamentário e financeiro',
    quem: 'Pró-Reitoria de Planejamento (PROPLAN)',
    prazo: '10 dias',
    oque: [
      'Quantificar o acréscimo por exercício e confrontar com a dotação disponível.',
      'Emitir declaração de adequação orçamentária e de compatibilidade com a LOA e o PPA.',
      'Se a despesa for continuada, avaliar o impacto nos exercícios seguintes.'
    ],
    base: [
      { n: 'LC 101/2000 (LRF), arts. 16 e 17', d: 'Impacto orçamentário-financeiro e despesa de caráter continuado.' },
      { n: 'Lei 4.320/1964', d: 'Classificação e execução da despesa pública.' }
    ],
    entrega: 'Declaração de disponibilidade orçamentária por exercício.',
    risco: 'Aditivo sem cobertura orçamentária é nulo e responsabiliza o gestor.',
    ajuda: 'pleito'
  },
  {
    n: 13,
    fase: 'f3',
    titulo: 'Conferir os limites de alteração contratual',
    quem: 'Departamento de Contratos',
    prazo: '5 dias',
    oque: [
      'Registrar que reequilíbrio não é acréscimo de objeto e não consome os limites de 25%/50%.',
      'Ainda assim, somar o efeito ao histórico de aditivos para transparência.',
      'Verificar se o valor global permanece compatível com a proposta vencedora e com o orçamento de referência.'
    ],
    base: [
      { n: 'Lei 14.133/2021, art. 125', d: 'Limites de acréscimo e supressão (25% e 50% para reforma).' }
    ],
    entrega: 'Quadro de aditivos acumulados por contrato.',
    risco: 'Confundir reequilíbrio com acréscimo leva a negativa indevida — ou a apontamento por extrapolação de limite.',
    ajuda: 'aditivo'
  },
  {
    n: 14,
    fase: 'f3',
    titulo: 'Conferir o tratamento da Zona Franca de Manaus',
    quem: 'Engenharia / Orçamento + PROJUR',
    prazo: '10 dias',
    oque: [
      'Identificar insumos adquiridos de fornecedores do Polo Industrial de Manaus.',
      'Verificar o crédito aplicável nessas aquisições no regime próprio da ZFM.',
      'Ajustar o cálculo de crédito quando o insumo vier da ZFM — o aproveitamento não é idêntico ao de fornecedor de fora.'
    ],
    base: [
      { n: 'LC 214/2025', d: 'Regime específico da Zona Franca de Manaus preservado, com regras próprias de crédito.' },
      { n: 'EC 132/2023', d: 'Manutenção dos incentivos da ZFM no novo sistema.' }
    ],
    entrega: 'Nota sobre insumos da ZFM no cálculo do crédito.',
    risco: 'Ignorar a ZFM distorce o crédito em contratos amazonenses — para mais ou para menos.',
    ajuda: 'zfm'
  },

  /* ------------------------------- Fase 4 ------------------------------- */
  {
    n: 15,
    fase: 'f4',
    titulo: 'Decisão fundamentada da autoridade competente',
    quem: 'Reitoria (ou autoridade delegada)',
    prazo: '5 a 10 dias',
    oque: [
      'Decidir de forma expressa: deferimento total, parcial ou indeferimento, com motivação.',
      'Se parcial, explicitar o que foi afastado (por exemplo, o efeito de caixa) e por quê.',
      'Determinar a lavratura do termo aditivo.'
    ],
    base: [
      { n: 'Lei 14.133/2021, art. 124, II, "d"', d: 'Alteração por acordo entre as partes, com justificativa.' },
      { n: 'Lei 9.784/1999', d: 'Dever de motivação do ato administrativo.' }
    ],
    entrega: 'Despacho decisório assinado.',
    risco: 'Decisão sem motivação é anulável e reinicia o processo do zero.',
    ajuda: 'materialidade'
  },
  {
    n: 16,
    fase: 'f4',
    titulo: 'Lavrar termo aditivo com novo preço unitário',
    quem: 'Departamento de Contratos',
    prazo: '5 dias após a decisão',
    oque: [
      'Registrar o novo preço unitário e a data de eficácia.',
      'Anexar a memória de cálculo como anexo do aditivo — é o que protege a UEA na auditoria.',
      'Definir expressamente se o efeito alcança medições já executadas e não pagas.'
    ],
    base: [
      { n: 'Lei 14.133/2021, art. 124', d: 'Forma de alteração contratual por acordo.' },
      { n: 'Lei 14.133/2021, art. 136', d: 'Apostilamento só para registros que não alteram o contrato — reequilíbrio exige aditivo.' }
    ],
    entrega: 'Termo aditivo assinado com anexos.',
    risco: 'Reequilíbrio por simples apostila é vício formal grave.',
    ajuda: 'aditivo'
  },
  {
    n: 17,
    fase: 'f4',
    titulo: 'Publicar no PNCP e dar transparência',
    quem: 'Departamento de Contratos',
    prazo: 'Até 10 dias úteis',
    oque: [
      'Divulgar o aditivo no Portal Nacional de Contratações Públicas.',
      'Atualizar o portal de transparência da UEA.',
      'Arquivar o comprovante de publicação no processo.'
    ],
    base: [
      { n: 'Lei 14.133/2021, art. 174', d: 'Divulgação no PNCP é condição de eficácia do contrato e dos aditivos.' }
    ],
    entrega: 'Comprovante de publicação.',
    risco: 'Aditivo não publicado não produz efeitos regulares e trava pagamentos.',
    ajuda: 'pncp'
  },
  {
    n: 18,
    fase: 'f4',
    titulo: 'Atualizar o sistema de contratos e os empenhos',
    quem: 'Departamento de Contratos + Financeiro',
    prazo: '5 dias',
    oque: [
      'Lançar o novo valor global e o novo cronograma de desembolso.',
      'Ajustar empenhos e a previsão de pagamento por exercício.',
      'Refletir o novo valor no painel de contratos e na prestação de contas.'
    ],
    base: [
      { n: 'Lei 4.320/1964', d: 'Execução e controle da despesa.' }
    ],
    entrega: 'Sistema atualizado e empenhos reforçados.',
    risco: 'Sistema desatualizado gera medição paga com valor antigo — e glosa depois.',
    ajuda: 'valorAtual'
  },

  /* ------------------------------- Fase 5 ------------------------------- */
  {
    n: 19,
    fase: 'f5',
    titulo: 'Reemitir a planilha orçamentária e o cronograma',
    quem: 'Engenharia / Fiscalização',
    prazo: 'Antes da primeira medição de 2027',
    oque: [
      'Aplicar o novo preço unitário na planilha sintética.',
      'Refazer o cronograma físico-financeiro com os novos valores por competência.',
      'Reemitir a curva ABC — a ordem dos itens não muda, mas os valores sim.'
    ],
    base: [
      { n: 'Lei 14.133/2021, art. 117', d: 'Dever de acompanhamento e fiscalização da execução.' }
    ],
    entrega: 'Planilha e cronograma revisados, anexados ao aditivo.',
    risco: 'Medir com planilha antiga e aditivo novo cria divergência entre nota fiscal e contrato.',
    ajuda: 'cronograma'
  },
  {
    n: 20,
    fase: 'f5',
    titulo: 'Ajustar o boletim de medição',
    quem: 'Fiscalização do contrato',
    prazo: 'Mensal',
    oque: [
      'Medir o avanço físico e aplicar o preço unitário vigente na competência.',
      'Conferir se a competência é anterior ou posterior ao marco do reequilíbrio.',
      'Registrar no boletim o fundamento do preço aplicado (aditivo e data).'
    ],
    base: [
      { n: 'Lei 14.133/2021, art. 117', d: 'Fiscalização técnica e registro da execução.' }
    ],
    entrega: 'Boletim de medição assinado pelo fiscal.',
    risco: 'Boletim sem referência ao aditivo é glosado na auditoria.',
    ajuda: 'medicao'
  },
  {
    n: 21,
    fase: 'f5',
    titulo: 'Emitir a nota fiscal com CBS e IBS destacados',
    quem: 'Contratada (com conferência da UEA)',
    prazo: 'Mensal, a partir de 01/2027',
    oque: [
      'Destacar CBS e IBS no campo próprio do documento fiscal eletrônico.',
      'Manter o ISS conforme a alíquota residual do ano (a partir de 2029 ela cai ano a ano).',
      'Conferir se o valor da NF é igual ao do boletim de medição — a diferença mais comum é arredondamento de preço unitário.'
    ],
    base: [
      { n: 'LC 214/2025', d: 'Campo próprio para IBS/CBS no documento fiscal.' },
      { n: 'LC 116/2003', d: 'ISS sobre serviços, na competência municipal.' }
    ],
    entrega: 'NF-e conferida e atestada.',
    risco: 'NF sem destaque de CBS/IBS é rejeitada pelo fisco e trava o pagamento.',
    ajuda: 'cbs'
  },
  {
    n: 22,
    fase: 'f5',
    titulo: 'Operar o split payment e as retenções',
    quem: 'Financeiro',
    prazo: 'A partir de 01/2027',
    oque: [
      'Adequar o fluxo de pagamento à segregação automática do tributo.',
      'Manter as retenções de contribuições nos casos de cessão de mão de obra.',
      'Recalcular o fluxo de caixa da UEA: o valor líquido pago ao contratado muda de composição.'
    ],
    base: [
      { n: 'LC 214/2025', d: 'Split payment.' },
      { n: 'IN RFB 1.234/2012', d: 'Retenção de contribuições sobre cessão de mão de obra e empreitada.' }
    ],
    entrega: 'Fluxo de pagamento ajustado e testado.',
    risco: 'Sem ajuste no fluxo, o pagamento falha na primeira competência de 2027.',
    ajuda: 'split'
  },

  /* ------------------------------- Fase 6 ------------------------------- */
  {
    n: 23,
    fase: 'f6',
    titulo: 'Atualizar o BDI de referência das novas licitações',
    quem: 'Engenharia / Orçamento',
    prazo: 'Contínuo',
    oque: [
      'Adotar BDI de referência com T de 2027 (27,27% com redutor) nos orçamentos-base.',
      'Revisar as premissas AC, S, R, G, DF e L contra a realidade da UEA e as faixas do TCU.',
      'Registrar a memória do BDI no processo de cada licitação.'
    ],
    base: [
      { n: 'TCU — Acórdão 2.622/2013-Plenário', d: 'Fórmula e faixas do BDI.' },
      { n: 'Lei 14.133/2021, art. 18', d: 'Fase preparatória com orçamento estimado detalhado.' }
    ],
    entrega: 'Tabela de BDI de referência vigente.',
    risco: 'Edital com BDI antigo produz proposta inexequível e reforma de preço já no primeiro ano.',
    ajuda: 'bdi'
  },
  {
    n: 24,
    fase: 'f6',
    titulo: 'Incluir cláusula de revisão tributária nos novos contratos',
    quem: 'Departamento de Contratos + PROJUR',
    prazo: 'Contínuo',
    oque: [
      'Prever expressamente a revisão de preços por alteração de tributos, com o rito e os documentos exigidos.',
      'Definir a data-base e a forma de comprovação (memória de cálculo, declaração de regime).',
      'Evitar cláusula que transfira ao contratado o risco de toda e qualquer alteração tributária — tende a ser considerada abusiva.'
    ],
    base: [
      { n: 'Lei 14.133/2021, art. 92', d: 'Cláusulas necessárias do contrato.' },
      { n: 'Lei 14.133/2021, art. 135', d: 'Revisão por alteração de tributos.' }
    ],
    entrega: 'Minuta padrão de cláusula aprovada pela Procuradoria.',
    risco: 'Cláusula de risco integral afasta a aplicação do art. 135 e gera litígio.',
    ajuda: 'reequilibrio'
  },
  {
    n: 25,
    fase: 'f6',
    titulo: 'Capacitar a comissão e os fiscais de contrato',
    quem: 'PROADM + Escola de Governo',
    prazo: 'Contínuo',
    oque: [
      'Treinar fiscais para reconhecer o que é reajuste, repactuação e reequilíbrio.',
      'Treinar a conferência de NF com CBS/IBS destacados.',
      'Distribuir este roteiro como anexo de norma interna.'
    ],
    base: [
      { n: 'Lei 14.133/2021, art. 117', d: 'Fiscalização por servidor designado.' }
    ],
    entrega: 'Registro de capacitação e norma interna publicada.',
    risco: 'Fiscal sem treinamento atesta NF errada — o erro só aparece na auditoria.',
    ajuda: 'medicao'
  },
  {
    n: 26,
    fase: 'f6',
    titulo: 'Monitorar a regulamentação e o contencioso do IBS',
    quem: 'PROJUR + Engenharia',
    prazo: 'Contínuo',
    oque: [
      'Acompanhar a regulamentação do CGIBS e a transição dos créditos acumulados de ICMS.',
      'Reavaliar o pleito se a alíquota de referência ou o redutor mudarem.',
      'Guardar o histórico de decisões para uniformizar o entendimento na UEA.'
    ],
    base: [
      { n: 'LC 227/2026', d: 'CGIBS, contencioso administrativo do IBS e transição de créditos.' },
      { n: 'Resolução do Senado 61/2026', d: 'Alíquotas de referência e redutor — podem ser revistos anualmente.' }
    ],
    entrega: 'Boletim trimestral de acompanhamento.',
    risco: 'Decisões contraditórias entre unidades da mesma universidade enfraquecem todos os pleitos.',
    ajuda: 'ibs'
  }
];

/** Agrupa os passos por fase, preservando a ordem. */
function porFase() {
  return FASES.map((f) => ({
    ...f,
    passos: PASSOS.filter((p) => p.fase === f.id)
  }));
}

module.exports = { FASES, PASSOS, porFase };
