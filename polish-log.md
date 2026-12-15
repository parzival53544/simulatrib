# polish-log.md — rodadas de revisão

Registro do que foi visto nas capturas e do que foi corrigido. Duas rodadas no desktop, duas no mobile e uma no PDF impresso.

---

## Rodada 1 — desktop 1440

**As três piores coisas:**

1. **O herói dizia "Simples + crédito."** — o nome do modelo vazou para o título principal. Nome de regime é "Simples Nacional"; modelo é detalhe.
2. **A linha "Total" da tabela ficava inteira verde**, como se os três regimes empatassem. Destaque deve marcar uma coluna, não uma linha.
3. **O Simples aparecia como vencedor mesmo com receita de R$ 16,8 mi/ano**, acima do limite legal. O ranking não filtrava regime inelegível.

**Correções:** nome do regime separado do modelo (`modelo` como campo próprio); destaque migrado para a célula da coluna vencedora; ranking e matriz passaram a considerar só regimes elegíveis, com selo "fora do limite" no card.

---

## Rodada 2 — desktop 1440

**As três piores coisas:**

1. **Eixo do gráfico de projeção com marcas feias** (375 mil, 750 mil, 1,1 mi) por causa de um passo calculado às cegas.
2. **Um parágrafo da matriz aparecia na aba Reforma** — a substituição de texto pegou dois blocos iguais em telas diferentes.
3. **CPP e IBS/CBS com cores quase idênticas** no gráfico de composição, impossíveis de distinguir.

**Correções:** passo do eixo recalculado em 1/2/2,5/5 × 10ⁿ; parágrafo duplicado removido; paleta refeita com seis matizes distintos (CSLL virou teal, IBS/CBS virou terracota).

---

## Rodada 3 — mobile 390

**As três piores coisas:**

1. **Cinco abas não cabiam** — "Memória" e "Plano" ficavam cortadas.
2. **Painel de parâmetros ocupava a primeira tela inteira**, empurrando o resultado para 1.200 px de rolagem.
3. **Texto de apoio a 12,5 px** no herói, abaixo do mínimo confortável no celular.

**Correções:** abas compactadas (11,5 px, selo de ano oculto); painel colapsável com resumo do resultado no cabeçalho e botão "Editar"; texto do herói reorganizado em bloco próprio com 13 px.

**Diagnóstico extra:** o overflow horizontal que aparecia nas capturas não era CSS — era o Chrome travando a janela em ~485 px. A validação passou a ser feita dentro de um iframe de 390 px exatos.

---

## Rodada 4 — PDF impresso (10 páginas)

**As três piores coisas:**

1. **Páginas em branco.** A animação de entrada das views usava `animation-fill-mode: both`; na impressão o navegador não roda animação e o estado inicial (opacity 0) prevalecia. Conteúdo existia, mas invisível.
2. **Quebras de página erradas** por causa de `display: flex` no container — a fragmentação de flex no Chrome gera páginas vazias.
3. **Sem cabeçalho de relatório** — o PDF não identificava empresa, setor nem data.

**Correções:** `animation: none !important; opacity: 1 !important` na impressão; container convertido para `display: block`; cabeçalho de relatório com empresa, setor, UF, exercício e data/hora, preenchido antes de imprimir.

---

## Estado final

- 42 testes de motor e 28 de interface passando
- Sem erros de console em desktop e mobile
- Sem rolagem horizontal em 390 px e 1440 px
- PDF com 10 páginas, sem página em branco
- Contraste verificado nos temas claro e escuro

---

# Rodada v2 — sistema de contratos (13/12/2026)

Ferramenta: captura por Playwright em 1440×940 e 390×844, nove telas.

## Rodada 1 — o que mais doía

1. **Barras de comparação invisíveis** no painel e no BDI. A trilha aparecia, o preenchimento não. Causa: `.bar-fill` era `<span>` inline dentro de um `span` — `height: 100%` não se aplica a elemento inline. Correção: `display: block` na trilha e no preenchimento.
2. **Painel do gestor vazio.** As quatro telas de contrato pertenciam ao admin e o escopo era admin-only. Um gestor logado via carteira zerada — o pior primeiro contato possível. Correção: admin e gestor enxergam o acervo.
3. **Cenários de BDI mostrando "T = 0,00%".** O cliente recebia o objeto de tributos e formatava como número. Correção: o servidor passou a mandar a soma.

## Rodada 2 — depois de corrigir

1. **Tabela de contratos com nomes quebrando em três linhas** no desktop. Correção: largura mínima na primeira coluna, células numéricas sem quebra, coluna de empresa oculta abaixo de 1240 px, e veredito com rótulo curto ("Pleito viável" em vez de "Reequilíbrio favorável ao contratado").
2. **Mobile: tabela de seis colunas espremida** com a coluna de veredito cortada e números truncados ("−0,9"). Primeira tentativa com `table-layout: fixed` piorou. Correção real: a tabela vira lista de cartões por CSS grid — nome e metadados na primeira linha, valor à esquerda e selo à direita na segunda.
3. **Menu inferior com rótulos colidindo** ("Simulador BDI" sobre "Empresas"). Correção: rótulo curto alternativo no mobile, itens com `flex: 1 1 0`, elipse.

## Rodada 3 — a última

1. **Memória de cálculo exibindo "103,750%"** na primeira linha (o fator 1,0375 formatado como percentual). Correção: cada etapa passou a declarar seu tipo — fator, percentual ou moeda.
2. **Eixo do gráfico com passos quebrados** (24% / 18% / 11% / 5%). Correção: passo calculado em 1 / 2 / 2,5 / 5 × 10ⁿ.
3. **Premissa G = 0,30% sinalizada como "fora da faixa" do próprio TCU.** Uma premissa declarada não pode nascer em desacordo com a norma que a fundamenta. Correção: redistribuído para AC 2,40 + S 0,40 + R 0,55 + G 0,40 = 3,75%, mantendo o BDI de 23,48% intacto.

## Estado final

```
Rolagem horizontal      0 px em 1440 e em 390
Erros de console        nenhum (o 401 do /api/me no primeiro acesso é esperado)
Contraste de texto      ≥ 4,5:1 nos dois temas
Alvos de toque          ≥ 44 px no menu inferior
BDI conferido           23,48 / 33,49 / 27,27 — exatos
```

---

# Rodada v3 — repaginação "autos do processo" (14/12/2026)

Ferramenta: `tools/shoot.js` — Chrome headless via DevTools Protocol, com login
por cookie. Capturas em 1440×1000, 1440×1600 e 390×844. Nove folhas revisadas.

## Rodada 1 — a tela não abria

1. **"Não foi possível abrir esta folha — `NUCLEO.selo is not a function`".**
   Toda folha de contrato caía no estado de erro. Causa: os quinze componentes de
   cromo (`folha`, `secao`, `carimbo`, `tabela`, `ficha`, `metricas`, `campo`,
   `vazio`, `avisoLinha`, `selo`, `etiqueta`, `avisar`, `explica`, `shell`) eram
   funções locais do núcleo e nunca foram exportadas em `NUCLEO.*` — os módulos
   separados não as alcançavam. O estado de erro, ao menos, funcionou: mostrou a
   mensagem dentro do cromo em vez de tela branca.
2. **Cabeçalho com o nome duplicado** ("Administrador do órgão" duas vezes).
   `contrato.js` tinha uma cópia própria do cabeçalho, que divergiu do original.
   Correção: extraído para `NUCLEO.cabecalho` e reusado nos dois lugares.

## Rodada 2 — desktop

1. **Carimbo duplicado** na capa e na conclusão da verificação. Correção: na
   folha de verificação o carimbo só aparece na conclusão; nas demais, na capa.
2. **Quinze folhas estourando a faixa de abas** ("Cená…" cortado). Correção:
   padding 13→10 px, corpo 13→12,5 px; a faixa rola com sombra na borda direita.
3. **Régua comparativa com três BDIs amontoados** no canto esquerdo e rótulo
   invadindo o subtítulo. Causa dupla: escala fixa de 15–40% e rótulos a 44/58 px
   acima de um trilho de 34 px. Correção: escala derivada do menor e do maior
   valor, e 34 px de respiro no topo.
4. **Formato de moeda misturado**: `R$ 4,9 mi`, `−R$ 46.307`, `R$ −5.253` na
   mesma tabela. Correção: sempre duas casas, sinal sempre antes do símbolo.
5. **Rótulos de veredito em quatro linhas** na coluna de 96 px. Correção: rótulo
   curto para coluna estreita e coluna de 118 px.

## Rodada 3 — mobile 390

1. **Marca e navegação sobrepostas** ("Simula**Painel**Contrato"). Abaixo de
   ~430 px o cabeçalho não cabia. Correção: a marca não encolhe, a navegação rola
   na horizontal, `--num-grande` reduz.
2. **"R$ 11,86 mi" quebrando no meio** nas quatro figuras do painel. Correção:
   abaixo de 480 px, uma figura por linha.

## Rodada 4 — coerência de conteúdo

1. **Contrato encerrado aparecia como "inconclusivo por falta de prova".**
   Correção: saldo zero tem veredito próprio, avaliado antes do teste de prova.
2. **Painel dizia "Pendências 0" com veredito inconclusivo por falta de prova.**
   Correção: as pendências passaram a ser separadas em *de instrução* e *de prova*,
   e a folha de processo mostra as duas.
3. **Quatro folhas abrindo vazias no contrato-exemplo.** Correção: semeados sete
   itens de planilha (total exato 1.850.000,00) e seis competências de cronograma
   (total exato 555.303,93), passando pelos mesmos parsers da importação.

## Estado final

```
Testes de motor         128 (eram 106)
Folhas conferidas       9 de 15 em captura
Rolagem horizontal      0 px em 1440 e em 390
Carimbos por tela       1
BDI conferido           23,48 / 33,49 / 27,27 — exatos
Crédito conferido       3,5407 por 100 de custo bruto
Parecer                 .docx 58 KB e .pdf 22 KB, gerados e abertos
```

## O que continua feio, e não é bug

- A curva S é quase reta neste exemplo — é o dado, não o desenho.
- O tornado de cenários não tem eixo nem linha de zero; as barras mostram
  amplitude sem escala visível.
- A folha "Composição analítica" abre vazia: falta semear a analítica do exemplo.
