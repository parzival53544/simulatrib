# Simulador tributário de contratos de engenharia e obras — análise, prompt mestre e roteiro UEA

Preparado em 13/12/2026 (America/Manaus), a partir do pedido do Freitas das 19h54 e da inspeção somente leitura de https://simulatrib.onrender.com/ feita entre 20h17 e 20h21 do mesmo dia. Sem login e sem envio de dados ao site.

## 1. O que o SimulaTrib é — e o que ele não é

O SimulaTrib é um **comparador paramétrico de regimes da empresa** (Simples Nacional × Lucro Presumido × Lucro Real) com projeção da reforma 2026–2033. Entradas manuais: setor, UF, ISS genérico (2% a 5%), faturamento mensal e percentuais de folha, compras/insumos e outras despesas. Saídas: abas Panorama, Comparativo, Reforma 2027+, Memória e Plano, com PDF e link de compartilhamento. Padrões vistos: CBS 8,7% + IBS 17,7% editáveis, exercício inicial 2026 (teste), e o próprio rodapé avisa que é estimativa de planejamento, sem substituir apuração oficial nem parecer contábil.

**Não há** login/usuários, importação de planilha ou contrato, BDI, composição de custo unitário, cronograma físico-financeiro, curva ABC, boletim de medição, nota fiscal, retenções, aditivos, matriz de riscos nem análise de reequilíbrio. A memória de cálculo dele é tributária por regime, não memória de quantitativos/custos de engenharia. O tempo é só o exercício fiscal; o valor mensal é média anual/12, não medição.

Conclusão prática: vale reaproveitar a **experiência** (parâmetros à esquerda, abas de resultado, memória auditável, alertas, glossário, exportação), mas o motor precisa ser outro: **por contrato, por item da planilha e por medição**, comparando a equação original da proposta com a carga efetiva no novo regime. Comparar só alíquota nominal (ex.: PIS/Cofins 3,65% × CBS 6,27%) é o erro que o sistema deve impedir.

## 2. Bases que o simulador deve tratar como regra versionada (não como número solto)

- **EC nº 132/2023 e LC nº 214/2025** (com a LC nº 227/2026): IBS/CBS não cumulativos, transição 2026–2033, fato gerador, base de cálculo, créditos, regimes específicos e compras governamentais. Cada parâmetro no sistema guarda: norma, artigo, vigência, data da consulta e versão.
- **2027**: CBS referência 10,5% (Resolução do Senado nº 61/2026, art. 1º), menos 0,1 p.p. do art. 347 da LC 214/2025 = **10,4% padrão**; IBS experimental 0,1%; PIS/Cofins extintos em 01/01/2027; ISS e ICMS ainda integrais em 2027–2028.
- **Redutor das compras públicas**: 39,7% em 2027 (Resolução nº 61/2026, art. 2º) para administração direta, autarquias e fundações públicas, inclusive importações, **ressalvadas as exceções do art. 472, parágrafo único, da LC 214/2025** (entre elas, compra presencial com dispensa de licitação e fornecedor do Simples Nacional/MEI, além de operações com alíquota uniforme nacional). Conta de referência: 10,4% × (1 − 0,397) = **6,2712%**. O sistema deve declarar essa base e sinalizar a leitura alternativa (sobre 10,5% ≈ 6,33%) como premissa a confirmar na regulamentação, nunca escondê-la.
- **Destinação ao ente contratante (arts. 372 e 473 da LC 214/2025; CF, art. 149-C)**: em regra o produto vai ao ente que contratou, zerando alíquotas dos demais e elevando a do ente contratante após o redutor. Mas o art. 372 **não aplica essa destinação à CBS em 2027–2028** (aplica ao IBS desde 2027 e à CBS só a partir de 2033, com fases intermediárias). Para a UEA (autarquia estadual), o simulador não pode simplesmente trocar CBS por IBS estadual em 2027: precisa modelar ano a ano quem recebe o quê, separando **carga do contrato** (o que importa ao preço) de **destinação da arrecadação** (o que importa ao ente).
- **Reequilíbrio — regime especial**: LC 214/2025, arts. 373 a 377. Alcança contratos firmados antes de 16/01/2025 e, no que couber, contratos posteriores cuja **proposta** foi apresentada antes dessa data. Ajuste quando comprovado desequilíbrio pela alteração da **carga tributária efetiva**, considerados créditos da não cumulatividade, possibilidade de repasse, efeitos da transição e benefícios relativos aos tributos extintos — inclusive se a matriz de riscos atribuiu o impacto tributário à contratada (art. 374). Se a carga **diminuir**, a administração revê **de ofício**, ouvida a contratada (art. 375). Procedimento específico e exclusivo, pedido durante a vigência e antes de prorrogação, decisão em **90 dias**, prorrogável uma vez por igual período para instrução suplementar (art. 376). Omissões: legislação de regência do contrato (art. 377).
- **Reequilíbrio — regime geral**: Lei nº 14.133/2021, art. 134 (preços alterados para mais ou para menos se, após a proposta, houver criação/alteração/extinção de tributos ou encargos legais com repercussão comprovada), art. 124, II, “d” (alteração consensual por fato do príncipe/imprevisão) e art. 103, § 5º, II (risco tributário superveniente não é transferido integralmente à contratada). Proposta posterior a 16/01/2025 **não** encerra a análise: se os parâmetros essenciais (alíquotas de referência/redutor) só foram fixados depois da proposta — como ocorreu em 11/12/2026 —, o sistema deve abrir a trilha do art. 134 e exigir prova do impacto, em vez de responder “não cabe” automaticamente.
- **TCU**: Acórdão nº 2.622/2013-Plenário (fórmula e faixas de BDI); Acórdão nº 3.290/2026-Plenário (referenciais provisórios, voltados a serviços terceirizados e **sem abranger o BDI de obras**: carga efetiva, não alíquota nominal; data da proposta como marco da equação original; efeitos diretos × indiretos sobre insumos, estes pela teoria da imprevisão/matriz de riscos; revisão de ofício priorizada por materialidade, saldo, proximidade do fim da vigência, potencial de creditamento e sistemática anterior de PIS/Cofins). O simulador deve rotular cada critério como **norma**, **referencial provisório do TCU** ou **proposta em debate** (ex.: custo líquido de tributos recuperáveis), sem tratar proposta como norma.
- **BDI**: BDI = [(1 + AC + S + R + G) × (1 + DF) × (1 + L) ÷ (1 − I)] − 1. Na transição, o sistema oferece e compara dois métodos declarados: (a) custo direto **líquido** de tributos recuperáveis + BDI sem gross-up cheio do IVA, com IBS/CBS destacados “por fora”; (b) custo bruto + parcela I reduzida à carga efetiva líquida de créditos. Trocar PIS/Cofins por CBS cheia no denominador mantendo custo bruto conta o tributo duas vezes e deve gerar alerta de sobrepreço potencial.

## 3. Prompt mestre (copiar e colar para construir o sistema)

```text
Você é um arquiteto de software e especialista em orçamento de obras públicas,
direito administrativo (Lei nº 14.133/2021) e reforma tributária do consumo
(EC nº 132/2023, LC nº 214/2025, LC nº 227/2026). Construa um sistema web
multiusuário chamado "SimulaContrato Engenharia" para a administração pública
brasileira (referência inicial: Prefeitura Universitária da UEA, autarquia
estadual em Manaus/AM), destinado a verificar, contrato a contrato, se a
reforma tributária exige reequilíbrio econômico-financeiro de contratos de
obras e serviços comuns de engenharia, e a calcular o novo valor do contrato
e o valor de cada medição mensal para emissão da nota fiscal.

PRINCÍPIO CENTRAL (inegociável)
- Nunca conclua por comparação de alíquotas nominais. Compare a CARGA
  TRIBUTÁRIA EFETIVA da equação original da proposta com a carga efetiva no
  novo regime, item a item, considerando créditos aproveitáveis de IBS/CBS
  (e, no regime antigo, créditos de PIS/Cofins quando houver), regime da
  contratada, redutor das compras públicas e suas exceções, ISS do município
  do local da prestação, benefícios extintos e possibilidade de repasse.
- Toda saída traz memória de cálculo reproduzível: entradas, fórmulas,
  parâmetros com norma/artigo/vigência/versão, premissas declaradas e
  alertas. Se faltar dado essencial, responda "inconclusivo — falta X",
  nunca invente valor.
- Separe três planos: (1) efeito direto da carga sobre o contrato;
  (2) efeito indireto sobre preços de insumos (teoria da imprevisão e
  matriz de riscos); (3) destinação da arrecadação ao ente contratante
  (arts. 372/473 da LC 214/2025), que não altera sozinha o preço.

USUÁRIOS E GOVERNANÇA
- Autenticação, perfis e permissões: administrador do órgão; gestor/fiscal de
  contrato (vê e edita só os contratos atribuídos a ele); orçamentista;
  jurídico; contabilidade/financeiro; controle interno (somente leitura e
  trilha de auditoria); contratada (acesso restrito ao próprio contrato,
  para juntar documentos e acompanhar o pedido, sem ver contratos alheios).
- Cada contrato tem dono (usuário responsável), unidade, fiscal, gestor,
  número do processo/contrato, objeto, município(s) de execução, datas de
  proposta, assinatura, vigência, prorrogações e saldo. Trilha de auditoria
  completa: quem alterou parâmetro, premissa ou documento, quando e por quê.
- Parâmetros tributários são tabelas versionadas por exercício (2026–2033),
  editáveis só pelo administrador, com fonte normativa obrigatória. Valores
  iniciais de 2027: CBS referência 10,5%; CBS padrão 10,4% (art. 347);
  IBS 0,1%; redutor compras públicas 39,7% => CBS reduzida 6,2712%, com
  alerta da leitura alternativa ≈6,33% a confirmar; ISS conforme município.
  Nenhuma alíquota futura sem norma é apresentada como certa: vira cenário.

ABAS/MÓDULOS OBRIGATÓRIOS
1) Contrato: upload do contrato, edital/TR, proposta vencedora, BDI ofertado,
   matriz de riscos, aditivos e medições anteriores (PDF/XLSX/CSV/XML), com
   extração assistida e conferência humana campo a campo; datas-chave e
   regime tributário da contratada na proposta e hoje (cumulativo, não
   cumulativo, Simples/MEI e eventual opção pelo regime regular de IBS/CBS).
2) Planilha orçamentária: importação e edição do orçamento sintético e
   analítico (item, código SINAPI/SICRO ou próprio, descrição, unidade,
   quantidade, custo unitário, composição, materiais/mão de obra/equipamentos,
   parcela creditável estimada por item), com validação de totais, itens
   duplicados, unidades e quantidades negativas.
3) BDI: composição completa (AC, S, R, G, DF, L, I discriminado por tributo),
   BDI original da proposta × BDI recalculado pelos dois métodos (custo
   líquido de tributos recuperáveis; custo bruto com I líquido de créditos),
   faixas de referência do Acórdão TCU nº 2.622/2013 e alertas de desvio.
4) Cronograma físico-financeiro: meses, percentuais e valores por etapa/item,
   curva S, saldo executado × a executar e recorte do saldo que atravessa
   01/01/2027 (e cada virada de exercício da transição).
5) Curva ABC de serviços e de insumos: classificação A/B/C por valor,
   participação acumulada e destaque dos itens que concentram o impacto
   tributário e o potencial de crédito.
6) Memória de cálculo: passo a passo auditável de cada número, com fórmulas
   visíveis, parâmetros versionados e exportação em PDF e XLSX (com fórmulas,
   não só valores).
7) Verificação de reequilíbrio: árvore de decisão jurídica (abaixo) +
   quantificação antes/depois por item, por mês e no saldo do contrato;
   conclusão em uma de quatro classes: "reequilíbrio para mais indicado",
   "revisão de ofício para menos indicada", "sem desequilíbrio comprovado"
   ou "inconclusivo por falta de prova", sempre com fundamento e documentos
   faltantes. Materialidade configurável pelo órgão (valor e % do saldo),
   sem transformar materialidade em negativa automática de direito.
8) Medições e notas fiscais: para cada medição mensal futura, valor bruto
   recalculado, tributos destacados (CBS/IBS/ISS conforme o ano e o local),
   retenções aplicáveis separadas do preço (sem dupla contagem), líquido a
   pagar, glosas e campo para número/data da NF; alerta de split payment e
   de divergência entre medição, cronograma e saldo.
9) Cenários e sensibilidade: variação da parcela creditável (ex.: 40/60/80%),
   com/sem redutor, ISS por município, regime da contratada e alíquotas de
   exercícios futuros como cenário; gráfico tornado dos fatores que mais
   movem o resultado.
10) Processo administrativo: checklist de instrução, prazos (inclusive o de
    90 dias do art. 376 da LC 214/2025 quando aplicável), minutas de nota
    técnica, despacho de contraditório e termo aditivo geradas a partir dos
    dados, com campos de assinatura e juntada ao processo.

ÁRVORE DE DECISÃO DO REEQUILÍBRIO (implementar literalmente)
a) Data da proposta anterior a 16/01/2025? Se sim, trilha especial dos
   arts. 373–377 da LC 214/2025. Se não, verificar: os parâmetros essenciais
   de precificação (alíquota de referência/redutor do exercício) já estavam
   fixados na data da proposta? Se não estavam, abrir trilha geral do
   art. 134 da Lei nº 14.133/2021 (e art. 124, II, "d", quando couber),
   exigindo repercussão comprovada. Se já estavam e o edital já padronizava
   a premissa, registrar que o impacto tende a já estar precificado e exigir
   prova em contrário.
b) O redutor das compras públicas se aplica? Checar ente contratante
   (administração direta/autarquia/fundação), exceções do art. 472,
   parágrafo único (presencial com dispensa; Simples/MEI; alíquota uniforme
   nacional) e exercício. Empresa estatal não entra pela regra do redutor.
c) Reconstruir a equação original: regime e alíquotas pressupostos na
   proposta, BDI e sua parcela I, ISS e município, composição
   materiais/mão de obra e créditos então aproveitáveis.
d) Recalcular a mesma prestação (mesmos quantitativos e demais condições)
   no novo regime, só sobre o saldo/execução a partir da vigência da
   alteração, com créditos efetivamente aproveitáveis demonstrados.
e) Diferença de carga efetiva comprovada e material? Para mais: pedido da
   contratada na vigência e antes de prorrogação. Para menos: revisão de
   ofício com contraditório. Efeito indireto em insumos vai para trilha
   separada (imprevisão/matriz de riscos), nunca somado ao efeito direto.
f) Mudança decorrente só de opção voluntária de regime da empresa não gera
   reequilíbrio por si só; registrar e fundamentar.

QUALIDADE, SEGURANÇA E ENTREGA
- Testes automatizados de cálculo com casos dourados (abaixo), testes de
  permissão (usuário não acessa contrato alheio), validação de importações,
  backup, LGPD (minimização, retenção, exportação e exclusão), acessibilidade
  e linguagem simples com glossário. Nenhum dado fiscal sigiloso da empresa é
  exigido além do necessário à prova da carga efetiva do contrato.
- Entregue em etapas: MVP (contrato, planilha, BDI, verificação, memória,
  medição), depois cronograma/ABC/cenários/processo. Em cada etapa, liste
  premissas, limites e o que depende de regulamentação ainda não publicada.
```

### Casos dourados para testar o motor (premissas declaradas, sem depurar créditos)

Com AC+S+R+G = 5,09%, DF = 1,11%, L = 6,16%, custo direto 100 e ISS ilustrativo de 5%: regime cumulativo atual (PIS 0,65% + Cofins 3,00% + ISS 5,00% = I de 8,65%) ⇒ BDI 23,48% e preço 123,48. Ano de 2027 sem redutor (CBS 10,40% + IBS 0,10% + ISS 5,00% = 15,50%) ⇒ BDI 33,49% e preço 133,49 (+8,11%). Ano de 2027 com redutor (CBS ≈6,27% + IBS 0,10% + ISS 5,00% = 11,37%) ⇒ BDI 27,27% e preço 127,27 (+3,07%). Frente ao não cumulativo bruto (I de 14,25%, preço 131,55), o cenário com redutor é mais barato — prova de que **não existe percentual único de reajuste** e de que, depurados os créditos, o sinal pode inverter. O sistema deve reproduzir esses quatro números e, ao ligar a depuração de créditos, mostrar a sensibilidade (ex.: 60% do custo creditável à CBS reduzida gera crédito da ordem de 3,54 por 100 de custo bruto).

## 4. Como instruir os passos na administração da UEA (roteiro)

1. **Inventariar** todos os contratos de obras/serviços de engenharia vigentes e atas que atravessam 01/01/2027: saldo, prazo, data da proposta, regime da contratada, BDI ofertado, município de execução e fiscal responsável. Sem inventário, não há triagem.
2. **Triar por materialidade e risco** (critérios do Acórdão TCU nº 3.290/2026 por analogia fundamentada): maior saldo, fim de vigência próximo (para ajustar ainda na execução), maior potencial de creditamento (intensivo em materiais) e sistemática anterior de PIS/Cofins. Registrar a ordem e o critério; priorizar não é renunciar às revisões menores.
3. **Padronizar a instrução** em nota técnica única da Prefeitura Universitária, com validação jurídica e contábil: premissas de 2027, base do redutor (6,2712% e alerta da leitura alternativa), tratamento do ISS por município, método de BDI adotado e o que ainda depende de regulamentação/referenciais do TCU e dos sistemas de custos (SINAPI/SICRO em adequação).
4. **Reconstruir a equação original** de cada contrato prioritário: proposta, BDI detalhado, planilha, regime tributário pressuposto e créditos. Se a proposta não trouxe planilha tributária, pedir à contratada a demonstração da carga efetiva antes/depois, com documentos — ônus da prova de quem pede; na revisão de ofício, a administração demonstra e ouve a contratada.
5. **Classificar a trilha jurídica**: proposta antes de 16/01/2025 ⇒ arts. 373–377 da LC 214/2025 (procedimento específico, decisão em 90 dias prorrogáveis uma vez); proposta depois, mas antes da fixação das alíquotas em 11/12/2026 ⇒ examinar art. 134 da Lei nº 14.133/2021 com repercussão comprovada; proposta já sob parâmetros fixados e premissa padronizada no edital ⇒ impacto presumivelmente precificado, salvo prova contrária. Nunca decidir só pela data, sem o cálculo da carga efetiva.
6. **Calcular só sobre o futuro**: saldo a executar a partir da vigência da alteração, por item e por medição, separando efeito direto de efeito indireto em insumos. Medição já faturada não se reabre por simulação.
7. **Contraditório e decisão motivada**: minuta com memória de cálculo anexa, manifestação da contratada (obrigatória na revisão de ofício para menos), parecer jurídico quando houver divergência de trilha e decisão dentro do prazo aplicável. Indeferir também exige fundamentação numérica, não só formal.
8. **Formalizar**: termo aditivo (ou apostilamento, conforme o caso e orientação jurídica) com novo valor, novo BDI/planilha, cronograma atualizado e regra para as medições e notas fiscais seguintes, inclusive tributos destacados e retenções, sem dupla contagem.
9. **Executar e controlar**: fiscal confere medição × cronograma × saldo recalculado; financeiro confere NF, retenções e eventual split payment; controle interno acompanha indicadores (pedidos, deferimentos, economia das revisões de ofício, prazo médio de decisão, paralisações por desequilíbrio).
10. **Preparar as licitações de 2027**: edital com premissa tributária padronizada (CBS reduzida, IBS, ISS e município, tratamento de créditos), exigência de BDI detalhado e planilha tributária da proposta, diligência de exequibilidade para premissas divergentes, cláusula de reequilíbrio compatível com os arts. 373–377 e matriz de riscos até 2033. É essa linha de base que evita repetir a disputa de narrativas nos contratos futuros.
11. **Revisar a cada fixação anual** de alíquota de referência/redutor e a cada atualização de referencial do TCU/sistema de custos, com controle de versões dos parâmetros e reaplicação apenas onde a norma mandar.

## 5. Limites honestos

Isto é especificação e roteiro de instrução, não parecer jurídico nem apuração fiscal de empresa alguma. Pontos que o sistema deve manter como **premissas a confirmar**: base exata do redutor sobre a CBS de 10,4% × 10,5%; regulamentação do procedimento em cada ente; referencial definitivo do TCU para BDI de obras; adequação de SINAPI/SICRO ao custo líquido de tributos recuperáveis; regras de crédito e de nota fiscal/split payment na operação concreta; e alíquotas/redutores de 2028 em diante, ainda não fixados. Nenhum contrato concreto foi analisado aqui, porque nenhum foi juntado: a conclusão "precisa ou não de reequilíbrio" só existe por contrato, com proposta, planilha, BDI e prova de créditos.

## Fontes consultadas nesta preparação

- SimulaTrib (inspeção somente leitura em 13/12/2026): https://simulatrib.onrender.com/
- Artigo CBS/BDI já entregue ao Freitas em 12/12/2026 (fonte local): /home/hatch/workspace/artigos-mestrado/tema6-cbs-bdi-obras-servicos-comuns-engenharia.md
- Resolução do Senado nº 61/2026 e redutor: https://noticias.iob.com.br/aliquota-cbs-reforma-tributaria/ e https://www.mapacontabil.com.br/legislacoes/2026/12/11/resolucao-sf-no-61-de-11-12-2026.html
- Reequilíbrio na LC 214/2025, arts. 373–377: https://vagocontabilidade.com.br/reequilibrio-de-contratos-publicos-reforma/ e https://assertif.com.br/contratos-publicos-reequilibrio-jornada-reforma-tributaria/
- Lei nº 14.133/2021, art. 134, e bilateralidade: https://conjur.com.br/conjur-pdf/2002476/
- TCU, Acórdão nº 3.290/2026-Plenário: https://www.mattosfilho.com.br/unico/tcu-reforma-tributaria/ e https://cordeirolima.com.br/reforma-tributaria-e-contratos-publicos-tcu-estabelece-parametros-para-reequilibrio-economico-financeiro/
- Compras governamentais, arts. 372/472/473 da LC 214/2025: https://priorizzilicitacoes.com.br/blog/quem-fica-com-o-ibs-e-a-cbs-da-compra-do-municipio/ e https://www.dfspro.com.br/blog/sap-guepardo-tax-1/compras-governamentais-na-reforma-tributaria-o-redutor-de-aliquota-tem-uma-pegadinha-que-o-sap-nao-resolve-sozinho-80

## 6. Atualização de 13/12/2026 — MVP construído, testes e descobertas

### 6.1 MVP entregue e testado
- Espaço web "Simulador Tributário de Contratos de Engenharia" (slug `simulador-tributario-de-contratos-de-engenharia`), construído a partir deste prompt em 13/12/2026.
- Perfis locais selecionáveis (Fiscal A, Fiscal B, Gestor, Controle interno somente leitura), com isolamento de contratos por perfil. **Descoberta/limite:** autenticação real com login institucional, permissões e LGPD de produção não existem no MVP; perfis locais são demonstração e devem ser substituídos antes de uso institucional com dados reais.
- Abas implementadas: Contrato, Planilha (itens editáveis, sintético e curva ABC), BDI (fórmula do Acórdão TCU nº 2.622/2013, três cenários), Reequilíbrio (carga efetiva, veredito em três estados, trilhas LC 214/2025 arts. 373–377 e Lei nº 14.133/2021 art. 134), Medições/NF (novo valor do contrato e por medição, tributos destacados), Memória de cálculo exportável (.txt/.csv), Processo UEA (roteiro de 11 passos), análise do SimulaTrib e prompt mestre copiável.
- Fora do MVP: upload/extração de contrato e planilha XLSX/PDF, composição analítica completa de insumos, cronograma físico-financeiro com curva S, cenários de sensibilidade avançados, minutas automáticas de nota técnica/aditivo, retenções completas, split payment operacional e alíquotas de 2028 em diante (apenas cenário).

### 6.2 Casos dourados reproduzidos sem divergência
Custo direto 100, AC+S+R+G = 5,09%, DF = 1,11%, L = 6,16%, ISS 5%: atual cumulativo BDI 23,48% / preço 123,48; 2027 sem redutor BDI 33,49% / preço 133,49; 2027 com redutor de 39,7% BDI 27,27% / preço 127,27; não cumulativo bruto BDI 31,55% / preço 131,55. Conferidos por script independente e na aba Testes do espaço.

### 6.3 Correção importante — crédito sobre custo bruto (3,54, não 3,76)
Os 60% creditáveis do exemplo são parcela do **custo bruto, com tributo embutido**. Por isso o crédito de CBS se extrai da base: 60 × 6,2712/106,2712 ≈ **3,54 por 100 de custo bruto** (parcela só da CBS; somando o IBS experimental de 0,1%, ≈3,60). O valor 3,76 (= 60 × 6,2712%) só valeria se os 60 fossem base líquida. Artigo, prompt e motor já usam 3,54; a frase divergente dita na entrega do MVP foi corrigida ao usuário em 13/12/2026. **Regra para o sistema:** declarar sempre se o percentual creditável incide sobre custo bruto ou líquido e extrair o tributo da base bruta, nunca multiplicar alíquota "por fora" sobre base que já contém tributo.

### 6.4 Teste com contrato-exemplo fictício
Contrato-exemplo rotulado "EXEMPLO FICTÍCIO 001/2026" (não é contrato real da UEA): proposta de 20/11/2024 (trilha LC 214/2025 arts. 373–377), saldo de R$ 555.303,93, 7 itens de planilha e 6 medições mensais em 2027. Estado inicial: veredito "inconclusivo por falta de prova de créditos", delta indicativo de −0,16% sobre o saldo. Com prova de créditos marcada como comprovada e materialidade de 0,1%, o veredito passa a "indício a favor da administração". Isolamento por perfil e salvamento no servidor conferidos; auditoria do build aprovada, sem erros de console e sem overflow no celular. Nenhum dado real de contrato foi usado; o usuário enviará modelos reais de contratos e planilhas para o teste definitivo.

### 6.5 Aplicabilidade às novas licitações da UEA (dúvida respondida em 13/12/2026)
Sim, como **ferramenta de apoio ao planejamento**, não como peça oficial do certame: (1) montar o orçamento estimado com a premissa tributária do ano da execução (CBS com redutor, IBS, ISS do município, créditos estimados), sem copiar BDI de licitação antiga; (2) padronizar a premissa tributária no edital para todos os licitantes precificarem na mesma base, exigindo BDI detalhado e planilha tributária da proposta; (3) testar exequibilidade e sobrepreço de premissas divergentes no julgamento; (4) prever cláusula de reequilíbrio e matriz de riscos até 2033; (5) deixar memória de cálculo auditável no processo (ETP/termo de referência). Limites: não substitui SINAPI/SICRO, sistemas oficiais da UEA nem validação jurídica/contábil; não pode virar critério de julgamento fora do edital; parâmetros devem ser atualizados a cada resolução do Senado e regulamentação nova. Caminho institucional: validar com contrato real, registrar premissas no ETP/TR e só então adotar como rotina da Prefeitura Universitária.

## 7. Atualização de 13/12/2026 (noite) — sistema web, paramétrico, desktop e mobile; camada didática

### 7.1 Requisito expresso do usuário
O sistema deve ser **web, paramétrico e responsivo para desktop e mobile**, e o prompt mestre deve ser entregue junto, atualizado. "Paramétrico" significa: nenhum parâmetro tributário ou de cálculo fixo no código; tudo editável, versionado e auditável pelo operador autorizado.

### 7.2 Parâmetros que devem ser editáveis e versionados
- Alíquotas por ano e tributo: CBS, IBS, ISS por município, PIS/Cofins do regime anterior; redutor das compras públicas (39,7% em 2027) e sua base de cálculo (6,2712% × leitura alternativa ≈6,33%), com exceções do art. 472, parágrafo único, da LC 214/2025 ligáveis/desligáveis.
- Componentes do BDI: AC, S, R, G, DF, L e parcela I destrinchada por tributo, por cenário (atual, 2027 sem redutor, 2027 com redutor, anos seguintes como cenário).
- Percentual de aquisições creditáveis por item da planilha, declarando base bruta ou líquida (crédito extraído da base bruta: ex. 60 × 6,2712/106,2712 ≈ 3,54).
- Materialidade mínima do reequilíbrio, data de corte da trilha jurídica (16/01/2025), prazo de decisão (90 dias), regime tributário da contratada e sistemática anterior de PIS/Cofins.
- Cada conjunto de parâmetros guarda: norma de origem, artigo, vigência, data de consulta, versão e autor da alteração; simulação antiga deve ser reproduzível com a versão usada à época.

### 7.3 Responsividade desktop e mobile
- Desktop: abas e tabelas completas (planilha, ABC, medições, memória) sem rolagem horizontal desnecessária.
- Mobile: mesmas funções, sem perda; tabelas viram cartões ou rolagem controlada, campos grandes para toque, conceitos e exemplos-molde recolhíveis.
- Nenhuma função exclusiva de um formato; cálculo idêntico nos dois.

### 7.4 Camada didática e autossuficiente (entregue em 13/12/2026)
Cada item de todas as abas exibe bloco "O que é" (conceito breve) e "Exemplo-molde" de preenchimento/leitura — ex.: AC = rateio da administração central, molde 3,80%; S 0,32%; R 0,50%; G 0,47%; DF 1,11%; L 6,16%. Seção "Guia e glossário" com 69 itens pesquisáveis e passo a passo para operador novo; interruptor no topo oculta as explicações. Valores-molde são do contrato-exemplo fictício e dos casos dourados, com aviso de que não são faixas oficiais e de que o valor válido é o do BDI detalhado da proposta.

### 7.5 Prompt mestre (resumo executável)
"Construa um sistema web multiusuário, paramétrico e responsivo (desktop e mobile) de simulação tributária de contratos de obras e serviços comuns de engenharia da administração pública brasileira, sob a EC 132/2023, a LC 214/2025 e a Lei nº 14.133/2021. Cada fiscal/gestor gerencia apenas seus contratos; controle interno lê todos. Módulos: contrato; planilha orçamentária sintética/analítica com curva ABC de serviços e insumos; BDI pela fórmula do Acórdão TCU nº 2.622/2013 em cenários por ano; cronograma físico-financeiro; verificação de reequilíbrio econômico-financeiro comparando carga tributária efetiva (nunca alíquota nominal), com veredito em três estados e 'inconclusivo' sem prova de créditos, nas trilhas dos arts. 373–377 da LC 214/2025 e do art. 134 da Lei nº 14.133/2021; medições mensais com novo valor do contrato e valores para nota fiscal; memória de cálculo auditável e exportável; roteiro de instrução do processo administrativo. Todos os parâmetros tributários e de cálculo são editáveis, versionados e rastreáveis à norma. Cada campo exibe conceito breve e exemplo-molde, com glossário pesquisável, para operação autossuficiente. Casos de teste obrigatórios: custo 100, AC+S+R+G = 5,09%, DF = 1,11%, L = 6,16%, ISS 5% ⇒ preços 123,48 (atual), 133,49 (2027 sem redutor), 127,27 (2027 com redutor de 39,7%) e 131,55 (não cumulativo bruto); crédito de 60% do custo bruto à CBS reduzida ≈ 3,54. Avisos permanentes: ferramenta de apoio, não parecer jurídico/contábil; premissas a confirmar listadas."

## 8. Atualização de 13/12/2026 (noite) — tipos de reequilíbrio, aditivo e parecer técnico

### 8.1 Requisito expresso do usuário
A plataforma e este prompt passam a comportar, em abas próprias, os tipos de manutenção do equilíbrio econômico-financeiro com base na Lei nº 14.133/2021 e na Constituição Federal: **Revisão**, **Reajuste**, **Repactuação** e **Aditivo contratual**, respeitando todos os dados necessários de cada instituto. Em cada tipo, aba de geração de **parecer técnico final em Word (.docx) e PDF**, com os dados da análise feita na plataforma. Testes obrigatórios. No aditivo, respeitar o percentual máximo legal.

### 8.2 Fundamento constitucional
CF, art. 37, XXI: manutenção das condições efetivas da proposta durante a execução do contrato — é a matriz constitucional do equilíbrio econômico-financeiro que revisão, reajuste e repactuação concretizam, cada um com fato gerador próprio. O sistema nunca mistura os institutos: cada aba declara fato gerador, base legal, marco temporal, índice/prova exigida e efeito sobre o valor.

### 8.3 Aba Revisão (reequilíbrio stricto sensu)
- Base: Lei nº 14.133/2021, art. 124, II, "d" (fato do príncipe, força maior, caso fortuito, fato da administração, interferências imprevistas), art. 134 (criação/alteração/extinção de tributos ou encargos legais com repercussão comprovada) e, para a reforma tributária, LC 214/2025, arts. 373–377.
- Dados: fato superveniente e data, data da proposta, carga efetiva antes/depois, créditos, materialidade, saldo e medições futuras, trilha jurídica aplicável, contraditório e prazo de decisão (90 dias na trilha LC 214).
- Cálculo: delta de carga efetiva sobre o saldo futuro; veredito em três estados; inconclusivo sem prova.

### 8.4 Aba Reajuste
- Base: Lei nº 14.133/2021, art. 25, § 7º (índice de reajustamento previsto no edital, com data-base vinculada à data do orçamento estimado) e art. 92, V (cláusula contratual de reajuste); periodicidade mínima de 1 ano (Lei nº 10.192/2001, art. 2º).
- Dados: índice contratual (ex.: INCC, IPCA, SINAPI setorial), data-base, aniversário, valores do índice na data-base e na data do reajuste, saldo/aplicação sobre parcelas futuras.
- Cálculo: novo valor = valor × (índice atual / índice data-base); memória com série do índice e fonte. Reajuste não exige prova de desequilíbrio: é aplicação automática do índice pactuado, formalizável por apostilamento (art. 136, I).

### 8.5 Aba Repactuação
- Base: Lei nº 14.133/2021, art. 135 (contratos de serviços contínuos com dedicação exclusiva ou predominância de mão de obra), com data-base vinculada ao acordo, convenção ou dissídio coletivo; art. 136, II (apostilamento).
- Dados: CCT/dissídio e data-base, planilha de custos e formação de preços, itens de mão de obra e insumos reajustáveis, demonstração analítica da variação, período de retroatividade à data-base.
- Cálculo: recomposição item a item da planilha de custos; efeito retroativo à data-base da categoria. Em obras/serviços comuns de engenharia sem dedicação exclusiva de mão de obra, a aba deve alertar que repactuação em regra não se aplica e indicar reajuste/revisão.

### 8.6 Aba Aditivo contratual
- Base: Lei nº 14.133/2021, arts. 124–126 e 132 (formalização); limites do art. 125: acréscimos e supressões de até **25% do valor inicial atualizado** do contrato em obras, serviços e compras; até **50%** para acréscimos em reforma de edifício ou de equipamento; supressões acima de 25% só por acordo entre as partes. Preços de itens novos: art. 127 (preços de mercado/preços unitários do contrato com desconto).
- Dados: tipo (acréscimo/supressão/alteração qualitativa/prorrogação), valor inicial atualizado, aditivos anteriores acumulados, itens e quantidades, justificativa técnica, dotação orçamentária, impacto no cronograma e nas medições.
- Cálculo e trava: percentual acumulado sobre o valor inicial atualizado, com alerta impeditivo ao ultrapassar 25% (ou 50% em reforma) e registro de que limite se mede sobre o valor inicial atualizado, não sobre o saldo.

### 8.7 Parecer técnico final em Word e PDF (em cada aba)
Cada tipo gera parecer técnico final baixável em **.docx e PDF**, contendo: identificação do contrato e das partes, objeto, fato gerador e base legal (CF art. 37, XXI; dispositivo da Lei nº 14.133/2021 e, quando for o caso, LC 214/2025), dados e premissas da análise com versão dos parâmetros, memória de cálculo resumida, resultado (novo valor, delta, percentual, efeito por medição), limites e premissas a confirmar, conclusão fundamentada (deferir/indeferir/inconclusivo) e campos de assinatura do fiscal/gestor. O documento é minuta técnica de apoio: não substitui parecer jurídico nem decisão da autoridade competente.

### 8.8 Testes obrigatórios desta atualização
- Revisão: contrato-exemplo fictício mantém veredito e delta já testados (−0,16% indicativo; inconclusivo sem prova de créditos).
- Reajuste: índice de 100 para 108 sobre saldo conhecido ⇒ +8,00% exatos.
- Repactuação: variação de mão de obra aplicada só aos itens elegíveis, com alerta de inaplicabilidade em obra comum sem dedicação exclusiva.
- Aditivo: acréscimo de 25% aprovado no limite; 25,01% bloqueado com alerta; reforma de edifício até 50%; acumulado de aditivos anteriores somado corretamente.
- Parecer: geração .docx e PDF de cada tipo com os dados da análise, conferida a abertura dos arquivos.

---

## 9. Atualização de 14/12/2026 — repaginação entregue e conferida na tela

### 9.1 O que foi entregue

A repaginação "autos do processo" está no ar e conferida por captura de tela em
1440 px e 390 px. São **15 folhas por contrato**, em três grupos:

| Grupo | Folhas |
|---|---|
| Instrução | dados, planilha, BDI, cronograma, curva ABC, memória |
| Institutos | verificação, revisão, reajuste, repactuação, aditivo, pareceres |
| Saída | medições, cenários, processo |

O motor ganhou **128 testes** (eram 106), com os casos dourados desta
especificação fixados por asserção: BDI 23,48 / 33,49 / 27,27; crédito 3,5407
por 100 de custo bruto; reajuste 100→108 = +8,00%; aditivo 25% passa, 25,01%
bloqueia, 50% só em reforma.

### 9.2 Correção de um número desta especificação

O §6.4 registra "delta indicativo de −0,16% sobre o saldo" para o
contrato-exemplo. **O valor correto, com os parâmetros vigentes, é −0,9459%
(−R$ 5.252,71 sobre saldo de R$ 555.303,93).**

A diferença não é erro de motor: o −0,16% foi calculado quando a CBS de
referência estava em outro patamar. Com a referência em **10,50%** — que é a que
reproduz os três BDIs dourados — a alíquota de crédito fica em 8,925% e a
dedução de crédito (R$ 22.302,39) supera o efeito de preço (R$ 17.049,68),
produzindo o líquido negativo. Os três BDIs dourados continuam exatos.

O que permanece válido do §6.4, e agora é comportamento do sistema:

- **Estado inicial: inconclusivo por falta de prova de créditos.** A prova é
  lida dos autos, não presumida: documento de crédito conferido → `comprovada`;
  juntado e não conferido → `declarada`; ausente → `ausente`, e `ausente` sempre
  resulta em `inconclusivo`.
- **O delta indicativo aparece mesmo no inconclusivo.** O sistema mostra o
  número, mas não conclui com ele.
- **Com prova de créditos e materialidade baixa, o veredito passa a "indício a
  favor da administração"** (`menos`) — a dedução de crédito supera a alta de
  preço, e o preço deve cair.

### 9.3 Regra que não se pode violar

A contratada compra insumo pagando CBS **cheia** e vende ao órgão com CBS
**reduzida**. O crédito incide sobre a cheia; o preço, sobre a reduzida. Igualar
as duas alíquotas "para ficar coerente" apaga justamente o fenômeno que
fundamenta a revisão para menos — e quebra dois testes. O código traz o aviso no
lugar exato (`core/rebalance.js`, camada 2).

### 9.4 Pendências de conteúdo

- Planilha **analítica** do contrato-exemplo: a folha abre vazia. É ela que
  permite separar material, mão de obra e equipamento para estimar crédito por
  item.
- Pleito **item a item**: hoje o percentual incide sobre o valor global.
- Tornado de cenários sem eixo e sem linha de zero.
