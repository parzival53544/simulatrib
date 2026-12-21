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

## Rodada 5 — "SaaS clara" (desktop 1440 e mobile 390)

**As três piores coisas encontradas nas capturas:**

1. **"Guia e glossário" caía em "Não foi possível abrir esta folha"** — o
   glossário chega da API como dicionário `{ chave: {t, d, ex} }` e a tela o
   tratava como lista. A busca global tinha o mesmo defeito.
   Correção: `glossarioLista()` normaliza a estrutura nos dois lugares.
2. **A faixa de 15 abas cortava "Pareceres" em 1440 px** sem nenhuma pista de
   que rolava. Correção: a faixa quebra em duas linhas no desktop e volta a rolar
   na horizontal abaixo de 640 px.
3. **A régua comparativa do BDI tinha o rótulo de valor invadindo o subtítulo**
   da seção ("18,73%" sobre "Os dois métodos do roteiro…"). Correção: respiro de
   96 px no topo da régua.

**Outras correções nascidas da revisão visual:**

4. Tornado de cenários: a faixa do eixo misto trocava de cor no meio da barra, e
   não no zero; faltavam eixo com escala, marca do pleito na base e legenda.
   Agora o corte da cor é calculado na posição exata do zero.
5. Capa do contrato e folhas usavam markup antigo e fechavam `</main>` sobrando
   depois do novo shell — corrigido junto com o redesenho da capa em KPIs.
6. Topbar repetia "Administrador do órgão" em nome e papel; agora mostra o
   e-mail quando coincidem.
7. No celular, os quatro KPIs empilhavam um por tela; passaram a duas colunas
   (uma coluna só abaixo de 400 px).
8. A equação do BDI na capa do login quebrava linha no meio do badge; corpo
   reduzido e badge sem quebra em telas estreitas.
9. Medições não informavam a distribuição usada; agora dizem "pelo cronograma
   físico-financeiro" ou "linear (sem cronograma importado)".
10. Folha de processo exibia chaves cruas (`especial`, `menos`); viraram nomes
    legíveis.

**Fluxos conferidos por `tools/ui-check.js` (24/24):**

```
Rotas de acervo (7)              painel, contratos, empresas, parâmetros, usuários, auditoria, guia
Abas do contrato (2 × 15)        contrato 1 e contrato-exemplo 5, com aba marcada e sem overflow
Recalcular                       persiste ano/marco/prova e sobrevive a sair e voltar
Reajuste / aditivo               resultado exibido, formulário preservado, sem vazamento entre contratos
Busca global                     encontra contrato por nome
Mobile 390                       painel e contrato sem overflow; gaveta abre e fecha
Console                          nenhum erro após o login
```

## Estado final (rodada 5)

```
Testes de motor         128 (inalterados)
Verificações de UI      24 de 24 (tools/ui-check.js)
Capturas revisadas      20 — login, painel, acervo, 15 abas, mobile 390
Rolagem horizontal      0 px em 1440 e em 390
Carimbos por tela       1
BDI conferido           23,48 / 33,49 / 27,27 — exatos
Crédito conferido       3,5407 por 100 de custo bruto
Parecer                 .docx e .pdf, gerados sem dependência
```

## O que continua feio, e não é bug

- A curva S é quase reta neste exemplo — é o dado, não o desenho.
- A folha "Composição analítica" abre vazia: falta semear a analítica do exemplo.
- Contratos sem cronograma importado caem no rateio linear — é a regra, e a tela
  agora declara qual distribuição usou.
