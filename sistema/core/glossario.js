'use strict';
/* =========================================================================
   Glossário — fonte única das notas de ajuda ("?") do sistema.
   Cada termo tem título, explicação curta e um exemplo numérico ou prático.
   ========================================================================= */

module.exports = {
  cbs: {
    t: 'CBS — Contribuição sobre Bens e Serviços',
    d: 'Tributo federal que substitui PIS e COFINS a partir de 01/01/2027. É não cumulativo: a empresa desconta o que já foi pago nas etapas anteriores. Nas compras da administração pública há um redutor de 39,70%.',
    ex: 'Alíquota-padrão de 10,40% em 2027. Com o redutor: 10,40% × (1 − 39,70%) = 6,27%.'
  },
  ibs: {
    t: 'IBS — Imposto sobre Bens e Serviços',
    d: 'Tributo subnacional (estados + municípios) que substitui ICMS e ISS. Entra em vigor em 2026 em fase de teste (0,10%) e sobe gradualmente de 2029 a 2033, enquanto ICMS e ISS caem na mesma proporção.',
    ex: 'Em 2029 o IBS ocupa 10% da alíquota de referência e o ISS cai para 90% do valor original.'
  },
  pis: {
    t: 'PIS',
    d: 'Contribuição federal sobre o faturamento (0,65% no regime cumulativo). Extinto em 31/12/2026 e absorvido pela CBS.',
    ex: 'Receita de R$ 1.000.000 → PIS de R$ 6.500 em 2026.'
  },
  cofins: {
    t: 'COFINS',
    d: 'Contribuição federal sobre o faturamento: 3% no cumulativo e 9,25% no não cumulativo (com direito a crédito). Também extinta em 31/12/2026.',
    ex: 'No Lucro Real, 9,25% de COFINS geram crédito sobre insumos; no Presumido, 3% sem crédito.'
  },
  iss: {
    t: 'ISS — Imposto Sobre Serviços',
    d: 'Tributo municipal sobre serviços, hoje entre 2% e 5%. Na transição ele é reduzido ano a ano até desaparecer em 2033, quando o IBS assume por completo.',
    ex: 'ISS de 5% em 2026 → 4,5% em 2029 (IBS em 10%) → 0% em 2033.'
  },
  cprb: {
    t: 'CPRB — Contribuição Previdenciária sobre a Receita Bruta',
    d: 'Regime opcional em que a empresa recolhe sobre o faturamento em vez de 20% sobre a folha. Entra no T do BDI como qualquer tributo sobre a receita.',
    ex: 'CPRB de 4,5% sobre a receita substitui a contribuição patronal de 20% sobre a folha.'
  },
  redutor: {
    t: 'Redutor de compras públicas',
    d: 'A Resolução do Senado 61/2026 fixou em 39,70% o redutor aplicado à CBS nas compras da administração direta, autarquias e fundações. Estatais e compradores privados não têm direito.',
    ex: 'CBS cheia 10,40% → 6,27% para uma prefeitura; 10,40% para uma empresa estatal.'
  },
  insumo: {
    t: 'Insumo',
    d: 'Todo bem ou serviço consumido na execução do contrato que gera direito a crédito: cimento, aço, areia, combustível, locação de equipamento, transporte. O percentual informado é quanto da receita é gasto em insumos.',
    ex: 'Obra com 45% de insumos: de cada R$ 100 faturados, R$ 45 são compras que geram crédito de CBS.'
  },
  bdi: {
    t: 'BDI — Benefícios e Despesas Indiretas',
    d: 'Percentual que cobre o que não está na composição do serviço: administração central, riscos, garantias, despesas financeiras, lucro e tributos. No setor público segue a fórmula do Acórdão 2.622/2013 do TCU.',
    ex: 'Custo direto de R$ 1.000.000 com BDI de 23,48% → preço de R$ 1.234.800.'
  },
  ac: {
    t: 'AC — Administração Central',
    d: 'Rateio da estrutura da empresa (escritório, engenheiros, RH, contabilidade) alocado a cada obra. Faixa usual do TCU: 1,5% a 4,0%.',
    ex: 'AC de 2,40%: em uma obra de R$ 1 milhão, R$ 24 mil cobrem a estrutura da sede.'
  },
  s: {
    t: 'S — Seguros',
    d: 'Seguro de obra, de responsabilidade civil e de equipamentos. Faixa usual: 0,3% a 0,8%.',
    ex: 'S de 0,40% sobre R$ 1 milhão = R$ 4 mil de prêmio embutido no preço.'
  },
  r: {
    t: 'R — Riscos',
    d: 'Provisão para imprevistos de execução que não configuram álea extraordinária. Faixa usual: 0,4% a 1,5%.',
    ex: 'R de 0,55% cobre pequenas quebras de produtividade e retrabalho.'
  },
  g: {
    t: 'G — Garantias',
    d: 'Custo da garantia contratual (seguro-garantia ou fiança) exigida pelo edital, normalmente 5% do valor do contrato. Faixa usual: 0,4% a 0,8%.',
    ex: 'Garantia de 5% ao custo de 8% ao ano → cerca de 0,40% do contrato.'
  },
  df: {
    t: 'DF — Despesas Financeiras',
    d: 'Custo do capital de giro entre desembolsar a execução e receber a medição. Depende da taxa de juros e do prazo de recebimento.',
    ex: 'DF de 1,23% equivale a cerca de 1% ao mês por 1,2 mês de defasagem.'
  },
  l: {
    t: 'L — Lucro',
    d: 'Remuneração do contratado. Faixa usual do TCU para obras: 6% a 10%.',
    ex: 'L de 7,40% sobre o custo indireto corrigido.'
  },
  t: {
    t: 'T — Tributos sobre a receita',
    d: 'Soma das alíquotas que incidem sobre o faturamento e que entram na fórmula do BDI: PIS, COFINS, ISS e CPRB (até 2026); CBS, IBS e ISS (a partir de 2027).',
    ex: 'Hoje: 0,65 + 3,00 + 5,00 = 8,65%. Em 2027 com redutor: 6,27 + 0,10 + 5,00 = 11,37%.'
  },
  split: {
    t: 'Split payment',
    d: 'Mecanismo pelo qual o tributo é segregado e recolhido no momento do pagamento, em vez de a empresa apurar e recolher depois. Reduz a sonegação e antecipa a saída de caixa.',
    ex: 'Medição de R$ 100 mil com T de 11,37%: R$ 11,37 mil saem para o fisco no ato do pagamento, não 30 dias depois.'
  },
  simples: {
    t: 'Simples Nacional',
    d: 'Regime unificado (DAS). Na reforma, o optante pode permanecer com CBS/IBS "por fora" do DAS, com crédito limitado ao valor efetivamente recolhido. A conta de T não se aplica diretamente.',
    ex: 'Empresa do Simples não usa a fórmula padrão de BDI — precisa do modelo específico do regime.'
  },
  presumido: {
    t: 'Lucro Presumido',
    d: 'Regime em que o IRPJ e a CSLL incidem sobre uma base presumida de faturamento. Para PIS/COFINS é cumulativo (sem crédito) até 2026 — mas a CBS, a partir de 2027, é não cumulativa para todos.',
    ex: 'É o regime em que o ganho de crédito de CBS mais surpreende: passa de zero para 6,27% sobre insumos.'
  },
  real: {
    t: 'Lucro Real',
    d: 'Regime de apuração pelo lucro efetivo. Já aproveita PIS/COFINS não cumulativo (9,25%), então o ganho de crédito com a CBS é menor.',
    ex: 'Crédito de 9,25% (PIS/COFINS) cai para 6,27% (CBS com redutor) — a reforma pode piorar o crédito.'
  },
  reequilibrio: {
    t: 'Reequilíbrio econômico-financeiro',
    d: 'Restabelecimento da relação entre encargos e remuneração do contrato quando um fato imprevisível (ou previsível de consequências incalculáveis) altera essa equação. Base: art. 124, II, "d", da Lei 14.133/2021.',
    ex: 'Alta de carga tributária de 2,72 pontos percentuais em contrato assinado antes da reforma.'
  },
  alea: {
    t: 'Álea econômica extraordinária',
    d: 'Risco anormal, externo à vontade das partes e imprevisível na data da proposta. Só a álea extraordinária autoriza reequilíbrio; a ordinária é risco do negócio.',
    ex: 'Proposta feita depois da EC 132/2023 tende a ser tratada como álea previsível — o pleito perde força.'
  },
  medicao: {
    t: 'Medição',
    d: 'Aferição periódica do serviço executado, que serve de base para o pagamento e para a emissão da nota fiscal. Em obras, normalmente mensal.',
    ex: '30% da etapa "pavimentação" concluídos → medição de 30% do valor daquela etapa.'
  },
  cronograma: {
    t: 'Cronograma físico-financeiro',
    d: 'Distribuição do valor do contrato ao longo dos meses, mostrando o avanço físico e o desembolso previsto em cada competência.',
    ex: 'Mês 1: 5% · mês 2: 8% · mês 3: 12%… somando 100% ao fim da vigência.'
  },
  curvaAbc: {
    t: 'Curva ABC',
    d: 'Ordenação dos itens por valor. Classe A: os que somam até 80% do total (poucos itens, muito dinheiro). B: até 95%. C: o restante. Serve para priorizar negociação e controle.',
    ex: 'CBUQ e base de brita costumam ser classe A — 20% dos itens, 80% do custo.'
  },
  sintetica: {
    t: 'Planilha sintética',
    d: 'Orçamento por etapas e serviços, com quantidade, preço unitário e total. É a visão de cima, usada para medir e fiscalizar.',
    ex: '1.1 Canteiro de obras · m² · 150 · R$ 320,50 · R$ 48.075,00'
  },
  analitica: {
    t: 'Planilha analítica (composição)',
    d: 'Detalha cada serviço em insumos: coeficiente de consumo × preço unitário. É o que comprova o custo direto e permite recalcular o BDI.',
    ex: '1 m³ de concreto = 0,35 m³ de areia + 0,30 t de cimento + 0,15 m³ de água.'
  },
  sinapi: {
    t: 'SINAPI',
    d: 'Sistema Nacional de Pesquisa de Custos e Índices da Construção Civil (Caixa/IBGE). Referência oficial de preços para obras públicas federais e muitas estaduais.',
    ex: 'Código 93358 — Canteiro de obras, m², preço mediano por estado.'
  },
  sicro: {
    t: 'SICRO',
    d: 'Sistema de Custos Referenciais de Obras do DNIT, voltado a obras rodoviárias. Também precisa de recomposição de BDI na reforma tributária.',
    ex: 'Composição de base de brita graduada com preço de insumo por região.'
  },
  aditivo: {
    t: 'Termo aditivo',
    d: 'Instrumento que formaliza alteração do contrato. O reequilíbrio econômico-financeiro se formaliza por aditivo; reajuste e repactuação podem ser por apostilamento (art. 136 da Lei 14.133/2021).',
    ex: 'Aditivo de reequilíbrio com novo valor unitário e novo cronograma anexo.'
  },
  repactuacao: {
    t: 'Repactuação',
    d: 'Revisão de preços vinculada a variação de custos comprovada (planilha de custos, acordo/convenção coletiva). Própria de serviços continuados com dedicação exclusiva de mão de obra.',
    ex: 'Novo piso da categoria pela convenção coletiva → repactuação da mão de obra.'
  },
  apostilamento: {
    t: 'Apostilamento',
    d: 'Registro simples de alterações que não mudam a substância do contrato, como reajuste por índice. Não serve para reequilíbrio econômico-financeiro.',
    ex: 'Reajuste anual pelo IPCA registrado por apostilamento, sem aditivo.'
  },
  esfera: {
    t: 'Esfera do comprador',
    d: 'Define se o contrato tem direito ao redutor de 39,70% da CBS. Administração direta, autarquias e fundações (federal, estadual, municipal) têm; estatais e compradores privados não.',
    ex: 'Universidade pública estadual → com redutor. Empresa pública → sem redutor.'
  },
  pleito: {
    t: 'Pleito',
    d: 'Valor que o contratado pede a título de reequilíbrio. Aqui ele é sempre líquido: desconta o ganho de crédito de CBS sobre insumos, porque a Administração vai descontar.',
    ex: 'Impacto bruto de R$ 100 mil − crédito de R$ 130 mil = pleito negativo (revisão devida).'
  },
  credito: {
    t: 'Crédito tributário',
    d: 'Valor do tributo pago nas compras que a empresa desconta do tributo devido na venda. A CBS é não cumulativa ampla: alcança quase todo insumo.',
    ex: 'Compra de R$ 100 mil em insumos com CBS de 6,27% → R$ 6.270 de crédito.'
  },
  naoCumulativo: {
    t: 'Não cumulatividade',
    d: 'Sistema em que o tributo incide em cada etapa, mas a empresa abate o que já foi pago nas etapas anteriores. Evita tributar "em cascata".',
    ex: 'Fornecedor paga CBS, você toma crédito, você paga CBS sobre a sua margem.'
  },
  zfm: {
    t: 'Zona Franca de Manaus',
    d: 'Regime especial preservado pela LC 214/2025, com incentivos próprios e crédito presumido para operações na região. Afeta o custo de insumos comprados de fornecedores do Amazonas.',
    ex: 'Insumo adquirido de indústria do Polo Industrial de Manaus pode ter crédito diferente do fornecedor de fora.'
  },
  pncp: {
    t: 'PNCP',
    d: 'Portal Nacional de Contratações Públicas. Toda alteração contratual, inclusive reequilíbrio, precisa ser divulgada lá (art. 174 da Lei 14.133/2021).',
    ex: 'Aditivo assinado em 10/01 deve aparecer no PNCP para produzir efeitos regulares.'
  },
  materialidade: {
    t: 'Materialidade',
    d: 'Abaixo de 1% do valor de referência o efeito é tratado como marginal: não compensa abrir pleito isolado, é melhor absorver no próximo reajuste.',
    ex: 'Pleito de 0,60% em contrato de R$ 10 milhões = R$ 60 mil — custo de instruir supera o ganho.'
  },
  valorAtual: {
    t: 'Valor atual do contrato',
    d: 'Valor vigente, já incluindo aditivos anteriores. É a base sobre a qual o reequilíbrio é calculado.',
    ex: 'Valor inicial de R$ 12,4 mi + aditivo de R$ 780 mil = R$ 13,18 mi de valor atual.'
  },
  regimeExecucao: {
    t: 'Regime de execução',
    d: 'Forma de contratar a obra: preço unitário (mede-se a quantidade executada), preço global (preço fechado para o todo), integrada, tarefa ou por demanda. Muda o risco de absorver a variação tributária.',
    ex: 'Preço global concentra o risco no contratado; preço unitário permite repassar por medição.'
  }
};
