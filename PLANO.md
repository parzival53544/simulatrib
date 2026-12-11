# 🎯 PLANO DE METAS E PROGRESSO — SimulaTrib (LC 214/2025)

> Documento vivo. Cada meta tem critério de aceite objetivo. Progresso consolidado no fim do arquivo.
> Última atualização: **11/12/2026 — 11:10**

---

## 🧭 Visão do produto

Um **simulador tributário paramétrico** que abre direto no navegador (desktop e mobile, sem instalação, sem servidor), capaz de responder em tempo real:

1. **Qual regime paga menos** hoje — Simples Nacional, Lucro Presumido ou Lucro Real.
2. **Quanto custa** cada regime, com alíquota efetiva e composição do tributo.
3. **Como isso muda** com a Reforma Tributária (LC 214/2025) ano a ano, de 2026 a 2033.
4. **Por quê** — memória de cálculo auditável, com base legal em cada linha.

Referência visual: vídeo `video.mp4` (simulador em HTML, cartões pastel, comparativo por regime).
Decisão de produto: **mesma espinha dorsal, execução muito superior** — mais regimes, projeção temporal, análise de sensibilidade, memória de cálculo real, exportação e responsividade de verdade.

---

## 📐 Princípios não negociáveis

| # | Princípio | Critério de aceite |
|---|---|---|
| P1 | **Didático antes de bonito** | Toda tela responde "o que é isso?" sem precisar de manual. Jargão tem tooltip. |
| P2 | **Paramétrico de verdade** | Nenhum número mágico escondido: alíquotas, presunções, UF e ISS são editáveis. |
| P3 | **Auditável** | Memória de cálculo mostra fórmula + valores substituídos + base legal. |
| P4 | **Honesto** | Premissas e limitações declaradas na interface. Nada de número inventado. |
| P5 | **Mobile-first real** | 375px sem scroll horizontal, alvos ≥44px, texto ≥16px. |
| P6 | **Zero dependência externa** | Um arquivo, funciona offline, duplo clique e abre. |

---

## 🗺️ Metas

### M1 — Fundação e arquitetura
- [x] Ler o vídeo de referência e extrair o fluxo de telas
- [x] Instalar a skill `huashu-design` (github.com/alchaincyf/huashu-design)
- [x] Definir arquitetura: motor de cálculo isolado da interface
- [x] Estrutura de pastas (`src/` + build para arquivo único)
- **Aceite:** motor puro, testável, sem DOM. ✅

### M2 — Motor tributário (pré-reforma)
- [x] Simples Nacional: Anexos I, II, III, IV e V com 6 faixas cada
- [x] Alíquota efetiva pela fórmula `(RBT12 × nominal − PD) ÷ RBT12`
- [x] Fator R (folha 12m ÷ receita 12m ≥ 28%) → Anexo III vs V
- [x] Repartição do DAS por tributo (normalizada)
- [x] Lucro Presumido: presunções por setor, IRPJ + adicional 10%, CSLL, PIS/COFINS cumulativo, ICMS/ISS
- [x] Lucro Real: base efetiva, IRPJ + adicional, CSLL, PIS/COFINS não cumulativo com crédito
- [x] CPP patronal (20% + RAT + terceiros) para comparação justa
- **Aceite:** números conferem com cálculo manual em 3 cenários de teste. ✅

### M3 — Motor da Reforma (LC 214/2025)
- [x] Cronograma de transição 2026 → 2033 (CBS, IBS, extinção de PIS/COFINS/ICMS/ISS)
- [x] IVA dual com crédito amplo (débito − crédito sobre insumos)
- [x] Reduções setoriais (cheia / −30% / −60% / zero)
- [x] Imposto Seletivo parametrizável
- [x] Simples na reforma: dois modelos (IBS/CBS por fora × migração para o regime regular)
- [x] Projeção ano a ano e regime vencedor em cada ano
- **Aceite:** 2026 mostra CBS 0,9% + IBS 0,1% convivendo com os tributos antigos. ✅

### M4 — Recursos analíticos
- [x] Comparativo por regime com alíquota efetiva e barra proporcional
- [x] Ponto de virada (a partir de quanto o 2º colocado ganha)
- [x] Matriz de sensibilidade faturamento × margem (mapa de calor de regime)
- [x] Gráfico de projeção 2026–2033
- [x] Alertas inteligentes (limite do Simples, sublimite, fator R, ISS mínimo, margem negativa)
- **Aceite:** todo gráfico é SVG/CSS puro, sem biblioteca. ✅

### M5 — Interface e design
- [x] Sistema de design com tokens (claro + escuro)
- [x] Layout 2 colunas no desktop, coluna única no mobile
- [x] Motivo visual assinatura: "régua fiscal" (faixas do Simples como escala do slider)
- [x] Estados de foco, hover, carregando e vazio
- [x] Acessibilidade: contraste ≥4.5:1, `aria-live` nos resultados, navegação por teclado
- **Aceite:** validado em 1440px e 375px. ✅

### M6 — Entregáveis
- [x] `index.html` único, autossuficiente, offline
- [x] Exportar PDF (impressão com folha de estilo própria)
- [x] Exportar CSV (Excel)
- [x] Link compartilhável com o cenário embutido na URL
- [x] `PLANO.md` (este arquivo) e `README.md`
- **Aceite:** abrir por duplo clique funciona 100%. ✅

### M7 — Validação
- [x] Teste de regressão numérico do motor (script `tests/engine.test.js`)
- [x] Verificação visual desktop + mobile
- [x] Lint de design da skill (sem vermelho)
- **Aceite:** todos os testes passam. ✅

---

## 🧮 Premissas declaradas (transparência)

| Item | Valor usado | Observação |
|---|---|---|
| Alíquota de referência CBS | 8,70% | Redutível na interface |
| Alíquota de referência IBS | 17,70% | Redutível na interface |
| Total de referência | 26,40% | Arredondamento do IVA dual de referência |
| CBS em 2026 | 0,90% | Fase de teste, convive com PIS/COFINS |
| IBS em 2026–2028 | 0,10% | Fase de teste |
| Ramp-up do IBS | 2029: 10% · 2030: 20% · 2031: 30% · 2032: 40% · 2033: 100% | EC 132/2023, art. 130 |
| ICMS/ISS remanescente | 2029: 90% · 2030: 80% · 2031: 70% · 2032: 60% · 2033: 0% | Redução proporcional |
| PIS/COFINS | Extintos a partir de 2027 | Substituídos pela CBS |
| CPP (patronal) | 20% + RAT 2% + terceiros 5,8% = 27,8% | Simplificação; setores desonerados mudam |
| Presunção serviços | 32% IRPJ / 32% CSLL | Serviços em geral |
| Presunção comércio/indústria | 8% IRPJ / 12% CSLL | Regra geral |
| ISS | 2% a 5%, padrão 4% | Definido pelo município |
| ICMS interno | Tabela por UF (editável) | Referência 2026 |

> ⚠️ **Aviso permanente na interface:** estimativa de planejamento. Não substitui apuração oficial nem parecer contábil.

---

## 📊 Progresso

| Meta | Status | % |
|---|---|---|
| M1 Fundação | ✅ Concluída | 100% |
| M2 Motor pré-reforma | ✅ Concluída | 100% |
| M3 Motor reforma | ✅ Concluída | 100% |
| M4 Analíticos | ✅ Concluída | 100% |
| M5 Interface | ✅ Concluída | 100% |
| M6 Entregáveis | ✅ Concluída | 100% |
| M7 Validação | ✅ Concluída | 100% |

**Progresso geral: 100%** (7 de 7 metas) · 70 testes automatizados passando

---

## 🧾 Diário de decisões

| Hora | Decisão | Motivo |
|---|---|---|
| 09:35 | Arquivo único em vez de multi-arquivo | Portabilidade: e-mail, WhatsApp, pendrive, duplo clique. O `src/` existe para manutenção; o `build.py` junta tudo |
| 09:36 | Vanilla JS, sem framework | Peso e tempo de abertura; nenhum CDN para quebrar offline |
| 09:38 | 4 visões de resultado em vez de uma página corrida | O vídeo de referência empilha tudo; abas deixam cada pergunta com sua própria tela |
| 09:40 | CPP incluído na comparação | Sem isso o Simples parece artificialmente caro (o DAS já embute a previdenciária) |
| 09:42 | Matriz de sensibilidade | O número absoluto importa menos que a fronteira entre regimes |
| 09:45 | Tema escuro opcional | Uso noturno; contraste validado nos dois temas |
| 10:05 | Simples na reforma com dois modelos expostos | A LC 214 ainda depende de regulamentação; esconder a incerteza seria desonesto |
| 10:20 | Padrão = "DAS reduzido" | O modelo "DAS integral + IVA cheio" quase dobra a carga e distorce a leitura; fica como cenário conservador |
| 10:40 | Painel colapsável no mobile | Resultado precisa aparecer antes de 1.200 px de rolagem |
| 11:00 | Relatório impresso em A4 com cabeçalho próprio | O PDF é o que sai da sala de reunião |

---

## 🐞 Achados e correções

| # | Achado | Gravidade | Correção |
|---|---|---|---|
| 1 | Simples aparecia como vencedor mesmo acima do limite de R$ 4,8 mi | Alta | Ranking, matriz e herói passaram a considerar só regimes elegíveis |
| 2 | Nome do modelo ("+ crédito") vazava para o título do herói | Média | Campo `modelo` separado do `nome` |
| 3 | Linha "Total" da tabela inteira destacada, como se houvesse empate | Média | Destaque migrou para a célula da coluna vencedora |
| 4 | Eixo do gráfico com marcas quebradas (375 mil, 1,1 mi) | Baixa | Passo recalculado em 1 / 2 / 2,5 / 5 × 10ⁿ |
| 5 | Parágrafo da matriz vazando para a aba Reforma | Baixa | Trecho duplicado removido |
| 6 | CPP e IBS/CBS com cores quase iguais no gráfico de composição | Média | Paleta refeita com seis matizes distintos |
| 7 | PDF com páginas em branco | Alta | `animation: none` na impressão (o `fill-mode: both` congelava a opacidade em 0) |
| 8 | Quebra de página errada no PDF | Alta | Container trocado de flex para block na impressão |
| 9 | Cinco abas não cabiam em 390 px | Média | Abas compactadas, selo de ano oculto no mobile |
| 10 | Contraste baixo do selo "+R$" no tema escuro | Baixa | Cor do texto elevada de `ink-3` para `ink-2` |

---

## ✅ Validação final

```
node tests/engine.test.js   →  42 passaram, 0 falharam
python tests/ui.test.py     →  28 passaram, 0 falharam
PDF gerado                  →  10 páginas, sem página em branco
Overflow horizontal         →  0 px em 390 e em 1440
Erros de console            →  nenhum
```

---

## 🚧 Fora de escopo (consciente)

- Apuração oficial, guias, SEFAZ, eSocial
- Regimes específicos da LC 214 (combustíveis, financeiro, imobiliário, bares)
- Simples Nacional com múltiplos estabelecimentos por dentro do DAS
- ICMS-ST, DIFAL, benefícios estaduais
- Lucro Real com prejuízo fiscal acumulado e ajustes de LALUR
