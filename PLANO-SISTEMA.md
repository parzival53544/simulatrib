# PLANO — SimulaTrib Contratos (v3)

> Documento vivo. Estado real, decisões e como retomar em outra sessão.
> Última atualização: **14/12/2026 — madrugada**.

---

## 1. O que o produto é hoje

Um sistema multiusuário de **instrução de processo** para verificar reequilíbrio
econômico-financeiro em contratos de obras e serviços de engenharia da
administração pública, sob a EC 132/2023, a LC 214/2025 e a Lei 14.133/2021.

A pergunta que ele responde:

> **Este contrato precisa de reequilíbrio por causa da reforma — de quanto, em
> que direção, e com que prova nos autos?**

Não é planilha de cálculo com tela em volta. É um prontuário: o fiscal entra,
escolhe o instituto, instrui, e sai com parecer em `.docx` e `.pdf`.

Três produtos no repositório:

| Produto | Onde | Estado |
|---|---|---|
| **v3 — sistema de contratos** | `sistema/` | é o produto ativo |
| v1 — simulador de regimes | `index.html` (raiz) | congelado, ainda funciona |
| v2 — sistema anterior | removido; sobrevive em `PLANO.md` | histórico |

---

## 2. Como rodar

```bash
cd sistema
node server.js          # http://localhost:4173
node tests/core.test.js # 128 testes do motor
```

Sem `npm install`. Zero dependência: Node 22 puro, `node:sqlite`, SPA em JS
vanilla. Se `data/simulatrib.db` não existir, o banco é semeado na primeira
subida.

**Perfis semeados** (senha no padrão `Papel@2026`):

| E-mail | Papel | Pode |
|---|---|---|
| `admin@simulatrib.com.br` | admin | tudo, inclusive parâmetros |
| `gestor@simulatrib.com.br` | gestor | acervo inteiro, edita |
| `orcamentista@simulatrib.com.br` | orçamentista | planilha e BDI |
| `juridico@simulatrib.com.br` | jurídico | lê e opina |
| `contador@simulatrib.com.br` | contabilidade | lê |
| `controle@simulatrib.com.br` | controle interno | lê tudo |
| `contratada@simulatrib.com.br` | contratada | só o próprio contrato |

---

## 3. Arquitetura

```
sistema/
  server.js              HTTP + estáticos + API (sem framework)
  lib/
    db.js                schema, migrações, seeds, auditoria
    auth.js              7 papéis, escopo, cookie de sessão
    api.js               todas as rotas /api/*
    docx.js pdf.js zip.js  geração binária sem dependência
  core/
    parametros.js        catálogo versionado de alíquotas e premissas
    bdi.js               fórmula do TCU
    tax.js               carga efetiva (T) e crédito
    rebalance.js         diagnóstico em camadas
    verificacao.js       veredito em 4 classes + materialidade
    reajuste.js repactuacao.js aditivo.js
    autos.js             monta o prontuário (o "dossiê" de cada contrato)
    planilha.js medicoes.js parecer.js
  public/
    index.html           carrega 4 módulos JS
    autos.css            ~775 linhas, 10 seções numeradas
    nucleo.js            cromo, componentes, rotas, telas de acervo
    contrato.js          capa, divisórias e as folhas de instrução
    institutos.js        as 5 folhas de instituto + parecer
    saida.js             medições, cenários, processo
  tools/shoot.js         QA visual: screenshot via DevTools do Chrome
  tests/core.test.js     128 testes
```

**Regra de composição:** os módulos registram abas em `NUCLEO.abas`; o núcleo
não conhece o conteúdo delas. Componentes de cromo (`folha`, `secao`,
`carimbo`, `tabela`, `ficha`, `metricas`, `campo`, `selo`, `etiqueta`) são
exportados em `NUCLEO.*` — sem essa ponte, cada módulo reimplementa o cromo.

---

## 4. Estado por módulo

### Motor de cálculo — completo

| Módulo | Estado | Observação |
|---|---|---|
| BDI (TCU 2.622/2013) | ✅ | 23,48 / 33,49 / 27,27 conferem na terceira casa |
| Carga efetiva (T) | ✅ | CBS 10,5 cheia → 6,2712 com redutor de 39,70% |
| Crédito | ✅ | 60% da base bruta × 6,2712/106,2712 = 3,54 por 100 |
| Verificação | ✅ | 4 classes; prova ausente ⇒ inconclusivo |
| Reajuste | ✅ | 100 → 108 = fator 1,08 exato |
| Repactuação | ✅ | por custo, com enquadramento |
| Aditivo | ✅ | 25% passa, 25,01% bloqueia, 50% só em reforma |
| Parecer `.docx` / `.pdf` | ✅ | gerados sem dependência, verificados byte a byte |

### Interface — completa

| Folha | Estado |
|---|---|
| Login | ✅ |
| Painel (livro de registro) | ✅ |
| Contratos / Empresas / Parâmetros / Usuários / Guia / Auditoria | ✅ |
| Capa do contrato + 15 folhas | ✅ |
| Medições, Cenários, Processo | ✅ |
| Mobile 390 px | ✅ sem rolagem horizontal |

### Conteúdo de demonstração — parcial

| Item | Estado |
|---|---|
| Contrato-exemplo UEA (`EXEMPLO FICTÍCIO 001/2026`) | ✅ capa, 4 documentos, planilha sintética, cronograma |
| 4 contratos de demonstração com vereditos variados | ✅ mais, menos, sem, inconclusivo |
| Documentos de crédito com 3 estados de prova | ✅ conferido / a conferir / ausente |
| **Planilha analítica do exemplo** | ❌ **falta** — é o próximo item de conteúdo |

---

## 5. Números que não podem mudar

Se algum destes quebrar, o motor regrediu. Todos estão em
`tests/core.test.js`.

| Caso | Valor |
|---|---|
| BDI atual (T = 8,65%) | 23,48% |
| BDI 2027 sem redutor (T = 15,50%) | 33,49% |
| BDI 2027 com redutor (T = 11,3712%) | 27,27% |
| Crédito 60% da base bruta | 3,5407 por 100 |
| Reajuste 100 → 108 | +8,00%, fator 1,08 |
| Aditivo 25% de 1.850.000 | 462.500 exatos, não bloqueia |
| Aditivo 25,01% | bloqueia |

---

## 6. Decisões que não se reabrem sem motivo

| Decisão | Motivo |
|---|---|
| **O crédito incide sobre a CBS cheia, não sobre a reduzida** | A contratada compra insumo pagando CBS cheia e vende ao órgão com CBS reduzida. É esse descompasso que pode gerar ganho de crédito maior que a alta de preço — e fundamentar revisão para menos. Igualar as duas alíquotas apaga o fenômeno e quebra dois testes |
| **Prova ausente ⇒ inconclusivo** | O sistema não estima o que não pode provar. O número indicativo aparece, mas o veredito não conclui |
| **Três planos nunca somados** | Direto muda o preço; indireto vai para a imprevisão; destinação não muda preço. Somar infla pleito |
| **Parâmetro editado gera versão nova** | Nunca sobrescreve. A memória de cálculo aponta a versão usada |
| **Um carimbo por página** | Dois carimbos iguais na mesma tela viram ruído |
| **Zero dependência** | `npm install` em máquina de cliente é o principal motivo de sistema não subir |

---

## 7. O que foi corrigido nesta rodada

| # | Achado | Gravidade | Correção |
|---|---|---|---|
| 1 | Componentes de cromo não exportados em `NUCLEO.*` — toda folha de contrato caía em "Não foi possível abrir esta folha" | **Bloqueante** | Exportadas as 15 peças usadas pelos módulos |
| 2 | `contrato.js` tinha cópia própria do cabeçalho, que divergiu (nome duplicado) | Média | Cabeçalho extraído para `NUCLEO.cabecalho` e reusado |
| 3 | Carimbo repetido na capa e na conclusão | Média | Suprimido na capa apenas na folha de verificação |
| 4 | 15 folhas estouravam a faixa de abas | Média | Padding e corpo reduzidos; faixa rola com sombra na borda |
| 5 | Régua comparativa com escala fixa 15–40% amontoava 3 BDIs no canto, com rótulo invadindo o subtítulo | Média | Escala derivada dos dados + respiro de 34 px no topo |
| 6 | Rótulos de veredito quebravam em 4 linhas na coluna de 96 px | Média | Rótulo curto para coluna estreita + coluna de 118 px |
| 7 | Cabeçalho e navegação se sobrepunham abaixo de ~430 px | Alta | Marca não encolhe, navegação rola, `--num-grande` reduz |
| 8 | "R$ 11,86 mi" quebrava no meio no celular | Média | Uma coluna por figura abaixo de 480 px |
| 9 | Formato de moeda misturava `4,9 mi`, `−46.307` e `R$ −5.253` | Baixa | Sempre duas casas, sinal sempre antes do símbolo |
| 10 | Contrato encerrado aparecia como "inconclusivo por falta de prova" | Média | Saldo zero tem veredito próprio, antes do teste de prova |
| 11 | Painel dizia "Pendências 0" com veredito inconclusivo por falta de prova | Média | Pendências separadas em *de instrução* e *de prova* |
| 12 | Planilha, cronograma, curva ABC e medições abriam vazias no exemplo | Média | Semeados 7 itens (total exato 1.850.000) e 6 competências (total exato 555.303,93) |

---

## 8. Pendências, em ordem

1. **Planilha analítica do contrato-exemplo.** A folha "Composição analítica"
   abre vazia e é ela que permite separar material, mão de obra e equipamento
   para estimar crédito por item. Semear com coeficientes e preços.
2. **Pleito item a item.** Hoje o percentual incide sobre o valor global. Com a
   analítica importada dá para recalcular preço unitário por serviço — que é
   como o órgão examina.
3. **Tornado de cenários com eixo e linha de zero.** Hoje as barras mostram
   amplitude sem escala visível.
4. **Teste de interface automatizado.** O `python tests/ui.test.py` da v2 não
   sobreviveu à repaginação. `tools/shoot.js` cobre o visual, não a interação.
5. **Alertas de prazo.** Art. 376: pleitear na vigência e antes da prorrogação.

---

## 9. Como retomar em outra sessão

1. `cd sistema && node tests/core.test.js` — se os 128 passarem, o motor está
   são e qualquer problema é de interface ou de dados.
2. `node server.js` e abrir `http://localhost:4173`.
3. Ler `direction-approved.md` (Registros 3 e 4) antes de mexer em desenho: a
   direção é "autos do processo" e está fechada.
4. Para QA visual: `node tools/shoot.js "<url>" saida.png 1440 1000 <email> <senha>`
   — usa o Chrome já instalado, sem baixar navegador.
5. Se for mexer em banco: apagar `data/simulatrib.db*` força a semeadura limpa.

**Armadilha conhecida:** o servidor guarda `lib/` e `core/` em memória. Mudança
em `public/` recarrega no navegador; mudança em `core/` ou `lib/` exige
reiniciar o processo.

---

## 10. Fora de escopo (consciente)

- Apuração oficial, guias, SEFAZ, eSocial
- Assinatura digital e tramitação no processo eletrônico
- Regimes específicos da LC 214 (combustíveis, financeiro, imobiliário)
- ICMS-ST, DIFAL, benefícios estaduais, Zona Franca
- Custo unitário automático por SINAPI/SICRO
- Trilha de auditoria imutável (hoje há registro de auditoria, não cadeia)
