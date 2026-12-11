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
