# PLANO — SimulaTrib Contratos (v3)

> Documento vivo. Estado real, decisões e como retomar em outra sessão.
> Última atualização: **17/12/2026 — 02:50**.

---

## 0. RODADA 5 — redesign "SaaS clara" + revisão completa (CONCLUÍDA)

> Pedido: reanalisar o projeto inteiro, corrigir bugs, elevar ao nível final e
> adaptar o design geral do app à estética de referência (painel SaaS claro:
> sidebar branca com ícones, cartões arredondados, acento azul, pills de status).
> Progresso registrado em tempo real nesta seção.

### Metas da rodada

| # | Meta | Critério de aceite | Status |
|---|---|---|---|
| R1 | Auditoria do código (motor, API, UI) | Achados catalogados com gravidade | ✅ |
| R2 | Correções de backend | Rotas e sessão endurecidas; painel com série anual e pendências corretas | ✅ |
| R3 | Sistema de design v4 (`autos.css`) | Tokens, componentes e impressão reescritos | ✅ |
| R4 | Shell: sidebar + topbar + busca global + drawer mobile | Navegação completa, busca funcionando, 390px sem overflow | ✅ |
| R5 | Painel redesenhado | KPIs, gráfico da carteira, vereditos, gauge de instrução, tabela | ✅ |
| R6 | Login e telas de acervo redesenhados | Contratos, empresas, parâmetros, usuários, auditoria, guia | ✅ |
| R7 | Capa, abas e 15 folhas do contrato | Novo cromo aplicado; BDI, curva S e tornado legíveis | ✅ |
| R8 | Correções funcionais de UI | `Recalcular` persiste; institutos por contrato; medições via cronograma | ✅ |
| R9 | QA e documentação | Teste de UI automatizado; capturas 1440/390; docs atualizados | ✅ |

### Diário da rodada 5

| Hora | Evento |
|---|---|
| 01:15 | Leitura de `PLANO-SISTEMA.md`, `direction-approved.md`, `README.md`, `polish-log.md`; 128 testes do motor conferidos |
| 01:20 | Auditoria estática de `lib/` e `public/` — achados registrados na seção 7.1 |
| 01:35 | Backend: escopo da auditoria, cookies tolerantes, hash seguro, `no-cache` + cabeçalhos, painel com `serie` e pendências separadas, medições lidas dos autos |
| 01:55 | `autos.css` reescrito do zero em tokens "SaaS clara" (v4) — shell, cartões, KPIs, pills, tabelas, gráficos, login, responsivo, impressão |
| 02:10 | `nucleo.js` reescrito: sidebar com ícones, topbar com busca global (Ctrl K), drawer mobile, painel com gráfico de linha e gauge, login e telas de acervo |
| 02:25 | `contrato.js`, `institutos.js` e `saida.js`: capa com KPIs, divisorias em pílula, folhas no novo cromo, tornado com eixo/zero, curva S com área |
| 02:35 | Correções funcionais de UI: premissas do `Recalcular` persistidas, institutos por contrato, repactuação sem resultado precoce, medições via cronograma, glossário normalizado, carimbos próprios |
| 02:45 | QA visual: 30+ capturas 1440/390 revisadas; ajustes de faixa de abas, régua do BDI, grade de KPIs no celular, e-mail na topbar |
| 02:50 | `tools/ui-check.js` criado e rodado: **24/24 verificações** passaram (rotas, 15 abas em 2 contratos, fluxos e mobile) |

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

## 7. O que foi corrigido

### 7.1 Rodada 4 — repaginação "autos do processo"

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

### 7.2 Rodada 5 — redesign "SaaS clara" + revisão completa

**Backend e sessão**

| # | Achado | Gravidade | Correção |
|---|---|---|---|
| 1 | `/api/auditoria` devolvia a trilha global para a contratada (vazamento de escopo) | **Alta** | Quem não vê tudo recebe só a auditoria dos contratos do seu escopo; `limite` com piso de 1 |
| 2 | Cookie com `%` inválido derrubava a requisição em `decodeURIComponent` | Média | Decodificação tolerante, mantendo o valor bruto em caso de erro |
| 3 | `timingSafeEqual` lançava exceção com hash corrompido no banco | Média | Confere comprimento antes de comparar; hash inválido devolve `false` |
| 4 | JS/CSS servidos com `Cache-Control` de 1 h escondiam correções | Média | `no-cache` para `.html/.js/.css/.json` + `nosniff`, `Referrer-Policy`, `X-Frame-Options` |
| 5 | Painel sem série anual; pendências de instrução e de prova somadas | Média | `/api/painel` devolve `serie` 2026–2033, `pleitoBruto`, `credito`, `pendProva`, `pendInstrucao`; `anoRef` limitado a 2026–2033 |
| 6 | Medições presumiam prova `declarada` e ignoravam o cronograma importado | **Alta** | Prova padrão lida dos autos (`provaDoContrato`); distribuição pelo cronograma quando existe; avisos comparam com o saldo declarado |

**Interface e fluxos**

| # | Achado | Gravidade | Correção |
|---|---|---|---|
| 7 | `Recalcular` da verificação/revisão fazia POST e o `rotear()` seguinte descartava as premissas | **Alta** | Premissas persistidas em `CONTRATO.opcoes[id]` e enviadas na URL do prontuário; o exercício acompanha o marco de corte |
| 8 | Resultado de reajuste, repactuação e aditivo era global e vazava entre contratos | **Alta** | Estado por contrato em `INSTITUTOS.estado[id]`, com os valores digitados preservados no formulário |
| 9 | Repactuação mostrava resultado 0,00% ao abrir e alerta contraditório sobre dedicação exclusiva | Média | Resultado só aparece depois de calcular; elegibilidade avaliada pelo tipo do objeto |
| 10 | Carimbo de reajuste/repactuação/aditivo usava rótulo de veredito ("Revisão de ofício para menos") | Média | `NUCLEO.carimbo` aceita rótulo próprio; classe neutra `info` para resultado conforme |
| 11 | `Guia e glossário` caía em "Não foi possível abrir esta folha" (`glossario` é dicionário, não lista) | **Bloqueante** | `glossarioLista()` normaliza `{t,d,ex}` → `{termo,definicao,exemplo}` e é usado também na busca global |
| 12 | Faixa de abas cortava "Pareceres" em 1440 px, sem pista de rolagem | Média | Faixa quebra em duas linhas no desktop e volta a rolar no celular |
| 13 | Régua do BDI: rótulo de valor invadia o subtítulo da seção | Média | Respiro de 96 px no topo da régua |
| 14 | Tornado: cor do eixo misto trocava no meio da barra; sem eixo nem marca da base | Média | Eixo ± com zero no centro, cor cortada exatamente no zero, marca do pleito na base e legenda |
| 15 | Capa e folhas usavam markup antigo e fechavam `</main>` sobrando após o novo shell | **Bloqueante** | Capa com KPIs e divisorias com ícones; layout fechado com `</div></div>` |
| 16 | Topbar repetia nome e papel ("Administrador do órgão" duas vezes) | Baixa | Mostra o e-mail quando nome e papel coincidem |
| 17 | Cartão do guia na lateral: círculo decorativo sobre o título | Baixa | Opacidade reduzida e título acima da decoração |
| 18 | Medições não indicavam a distribuição usada; processo exibia chaves cruas (`especial`, `menos`) | Baixa | Subtítulo informa a distribuição; métricas com nomes legíveis |
| 19 | `tests/ui.test.py` (v2) quebrado desde a repaginação | Média | Substituído por `tools/ui-check.js` (CDP, zero dependências): 24 verificações de rotas, abas, fluxos e mobile |

---

## 8. Pendências, em ordem

1. **Planilha analítica do contrato-exemplo.** A folha "Composição analítica"
   abre vazia e é ela que permite separar material, mão de obra e equipamento
   para estimar crédito por item. Semear com coeficientes e preços.
2. **Pleito item a item.** Hoje o percentual incide sobre o valor global. Com a
   analítica importada dá para recalcular preço unitário por serviço — que é
   como o órgão examina.
3. **Alertas de prazo.** Art. 376: pleitear na vigência e antes da prorrogação.

> Resolvidos na rodada 5: tornado com eixo e linha de zero (item 3 anterior) e
> teste de interface automatizado (item 4 anterior — `tools/ui-check.js`).

---

## 9. Como retomar em outra sessão

1. `cd sistema && node tests/core.test.js` — se os 128 passarem, o motor está
   são e qualquer problema é de interface ou de dados.
2. `node server.js` e abrir `http://localhost:4173`.
3. Ler `direction-approved.md` (Registros 3, 4 e 5) antes de mexer em desenho:
   a direção vigente é "SaaS clara" — autos do processo em mesa de trabalho moderna.
4. Para QA de interação: `node tools/ui-check.js` (com o servidor no ar) —
   24 verificações de rotas, abas, fluxos e mobile.
   Para QA visual: `node tools/shoot.js "<url>" saida.png 1440 1000 <email> <senha>`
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
