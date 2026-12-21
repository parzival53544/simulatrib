# SimulaTrib

Dois produtos no mesmo repositório.

| | O que é | Como abrir |
|---|---|---|
| **v1 — Simulador de regimes** | Compara Simples, Presumido e Real, hoje e na transição de 2026 a 2033. Arquivo único, offline. | duplo clique em `index.html` |
| **v3 — Sistema de contratos** | Multiusuário. Instrução de processo de reequilíbrio econômico-financeiro: verificação, revisão, reajuste, repactuação e aditivo, com parecer em `.docx` e `.pdf`. | `cd sistema && node server.js` → `localhost:4173` |

A v3 está documentada em [`sistema/README.md`](sistema/README.md); a direção de
design e as decisões visuais, em [`direction-approved.md`](direction-approved.md);
a pesquisa jurídica que a sustenta, em [`PESQUISA.md`](PESQUISA.md); estado,
pendências e como retomar, em [`PLANO-SISTEMA.md`](PLANO-SISTEMA.md).

> **Se você está retomando o projeto:** leia `PLANO-SISTEMA.md`, seção 9.
> Rode `cd sistema && node tests/core.test.js` — se os 128 passarem, o motor
> está são e qualquer problema é de interface ou de dados. Com o servidor no ar,
> `node tools/ui-check.js` confere a interface (24 verificações via Chrome).

O restante deste arquivo descreve a **v1**.

---

# SimulaTrib · Simulador Tributário (LC 214/2025)

Simulador paramétrico que compara **Simples Nacional, Lucro Presumido e Lucro Real** — hoje e ao longo da transição da Reforma Tributária (EC 132/2023 + LC 214/2025), de 2026 a 2033.

Roda no navegador, no desktop e no celular. **Um único arquivo, sem instalação, sem servidor, sem internet.**

---

## Como abrir

1. Dê **duplo clique** em `index.html`.
2. Ou arraste o arquivo para dentro de qualquer navegador (Chrome, Edge, Firefox, Safari).

Não precisa de Node, Python, servidor local nem conexão. Tudo — motor de cálculo, interface, gráficos e estilos — está dentro do arquivo.

---

## O que ele faz

| Recurso | O que entrega |
|---|---|
| **Comparativo por regime** | Carga anual, alíquota efetiva e composição de cada regime no exercício escolhido |
| **Projeção 2026–2033** | Como a carga evolui ano a ano e qual regime vence em cada ano |
| **Ponto de virada** | A partir de qual faturamento o segundo colocado passa a ganhar |
| **Mapa de decisão** | Matriz faturamento × margem com o regime vencedor em cada célula |
| **Memória de cálculo** | Linha por linha, com fórmula, valores substituídos e base legal |
| **Alertas** | Limite do Simples, sublimite de ICMS/ISS, Fator R na zona de risco, prejuízo, 2026 como ano de teste |
| **Exportação** | PDF (relatório completo de 10 páginas), CSV para Excel e link compartilhável com o cenário embutido |

### Parâmetros ajustáveis

- **Empresa:** estrutura (única ou filiais), razão social, setor (6), estado (ICMS por UF), ISS (2% a 5%)
- **Números:** faturamento mensal, folha, compras/insumos, outras despesas — a margem é derivada
- **Reforma:** exercício (2026–2033), alíquotas de CBS e IBS, tratamento setorial (cheia / −30% / −60% / zero), Imposto Seletivo, modelo do Simples

---

## Como o cálculo funciona

### Simples Nacional

```
alíquota efetiva = (RBT12 × alíquota nominal − parcela a deduzir) ÷ RBT12
```

- Anexos **I** (comércio), **II** (indústria), **III**, **IV** e **V** (serviços), com as seis faixas de cada um
- **Fator R** = folha 12m ÷ receita 12m. Acima de 28%, o serviço migra do Anexo V para o III
- Anexo **IV** não inclui a CPP no DAS — ela é somada à parte, para a comparação ficar justa
- Repartição do DAS por tributo (IRPJ, CSLL, COFINS, PIS, CPP, ICMS/ISS, IPI), normalizada para 100%

### Lucro Presumido

- Presunção de **8% / 12%** (comércio, indústria, construção, saúde) ou **32% / 32%** (serviços, tecnologia)
- IRPJ 15% + adicional de 10% sobre o que excede R$ 240.000/ano
- CSLL 9% sobre a base presumida
- PIS/COFINS cumulativo 3,65%
- ICMS com crédito sobre compras · ISS sobre a receita · CPP 27,8% sobre a folha

### Lucro Real

- Lucro = receita − compras − folha − CPP − outras despesas
- IRPJ 15% + adicional 10% · CSLL 9% · prejuízo zera IRPJ/CSLL
- PIS/COFINS não cumulativo 9,25% com crédito sobre insumos
- ICMS/ISS e CPP como nos demais regimes

### Reforma (LC 214/2025)

| Ano | CBS | IBS | ICMS/ISS restante | PIS/COFINS |
|---|---|---|---|---|
| 2026 | 0,90% | 0,10% | 100% | 100% |
| 2027 | 8,70% | 0,10% | 100% | extinto |
| 2028 | 8,70% | 0,10% | 100% | extinto |
| 2029 | 8,70% | 10% da cheia | 90% | extinto |
| 2030 | 8,70% | 20% | 80% | extinto |
| 2031 | 8,70% | 30% | 70% | extinto |
| 2032 | 8,70% | 40% | 60% | extinto |
| 2033 | 8,70% | 100% (17,7%) | 0% | extinto |

Carga de IVA = `receita × (CBS + IBS) × (1 − redução setorial) − compras × (CBS + IBS) × (1 − redução)`.

**Simples na reforma — dois modelos:**

- **Com crédito (padrão):** o DAS perde as parcelas substituídas na proporção da transição e o IBS/CBS entra por fora, com crédito sobre insumos.
- **Sem crédito:** o DAS é mantido integralmente e o IBS/CBS é somado por fora, sem crédito.

> A LC 214 ainda depende de regulamentação sobre a forma de cobrança do IBS/CBS do optante do Simples. Por isso os dois cenários ficam expostos, em vez de escondidos.

---

## Premissas

| Item | Valor | Observação |
|---|---|---|
| CBS de referência | 8,70% | Editável |
| IBS de referência | 17,70% | Editável |
| CPP | 27,8% | 20% patronal + 2% RAT + 5,8% terceiros |
| Limite do Simples | R$ 4,8 mi/ano | Acima disso o regime é marcado como inelegível |
| Sublimite ICMS/ISS | R$ 3,6 mi/ano | Gera alerta |
| ICMS por UF | Tabela de referência 2026 | Ajustável pela UF escolhida |

---

## Limites

- Não apura ICMS-ST, DIFAL, IPI monofásico nem substituição tributária
- Não cobre regimes específicos da LC 214 (combustíveis, financeiro, imobiliário, bares)
- Não considera prejuízo fiscal acumulado, LALUR nem JCP
- Usa alíquotas de **referência** — as definitivas serão fixadas pelo Senado
- **Não substitui** apuração oficial, guia de recolhimento nem parecer contábil

---

## Estrutura do projeto

```
index.html            ← entregável: arquivo único, autossuficiente
build.py              ← inlina src/ dentro de index.html
PLANO.md              ← metas, progresso e diário de decisões
README.md             ← este arquivo
src/
  data.js             ← tabelas do Simples, presunções, ICMS por UF, cronograma
  engine.js           ← motor de cálculo puro (sem DOM)
  ui.js               ← interface, gráficos SVG, exportação
  app.css             ← sistema de design (claro + escuro + impressão)
  index.tpl.html      ← template com marcadores de injeção
tests/
  engine.test.js      ← 42 testes de regressão numérica (node)
  ui.test.py          ← 28 testes de interface (playwright + Chrome)
```

### Rebuild e testes

```bash
python build.py            # regenera index.html
node tests/engine.test.js  # 42 testes do motor
python tests/ui.test.py    # 28 testes de interface
```

---

## Acessibilidade e compatibilidade

- Contraste de texto ≥ 4,5:1 nos dois temas
- Alvos de toque ≥ 44 px · navegação por teclado · `aria-live` nos resultados
- Tema claro e escuro com preferência salva
- Impressão com folha de estilo própria (A4, quebras de página, cores preservadas)
- Testado em 1440 px e 390 px, sem rolagem horizontal
