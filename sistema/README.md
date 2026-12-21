# SimulaTrib · Contratos

Sistema multiusuário de **instrução de processo** para verificar reequilíbrio
econômico-financeiro em contratos de obras e serviços de engenharia da
administração pública, sob a EC 132/2023, a LC 214/2025 e a Lei 14.133/2021.

Não é um painel de leitura. É um prontuário: o fiscal entra, escolhe o instituto,
instrui, e sai com parecer em `.docx` e `.pdf`.

Node puro. **Zero dependências.** SQLite embutido.

---

## Subir

```bash
cd sistema
node server.js
```

Abre em `http://localhost:4173`.

Requisito: Node 22.5 ou superior (usa `node:sqlite`). Não precisa de `npm install`.
Se `data/simulatrib.db` não existir, o banco é semeado na primeira subida.

---

## Perfis de acesso

| Papel | E-mail | Senha | Pode |
|---|---|---|---|
| Admin | `admin@simulatrib.com.br` | `Admin@2026` | tudo, inclusive parâmetros |
| Gestor | `gestor@simulatrib.com.br` | `Gestor@2026` | acervo inteiro, edita |
| Orçamentista | `orcamentista@simulatrib.com.br` | `Orcamento@2026` | planilha e BDI |
| Jurídico | `juridico@simulatrib.com.br` | `Juridico@2026` | lê e opina |
| Contabilidade | `contador@simulatrib.com.br` | `Contabil@2026` | lê |
| Controle interno | `controle@simulatrib.com.br` | `Controle@2026` | lê tudo |
| Contratada | `contratada@simulatrib.com.br` | `Contratada@2026` | só o próprio contrato |

Troque as senhas antes de colocar em produção.

---

## Os cinco institutos

Cada um tem folha própria, base legal própria e cálculo próprio. Nenhum é
sinônimo do outro, e o sistema não deixa confundir.

| Instituto | Quando | Base |
|---|---|---|
| **Verificação** | A reforma muda a carga efetiva do contrato | LC 214/2025, arts. 373–377 (trilha especial) ou Lei 14.133, art. 134 |
| **Revisão** | Há fato gerador novo ou álea não previsível | Lei 14.133, art. 124, II, "d" |
| **Reajuste** | Índice de preço, por periodicidade | Lei 14.133, art. 25, § 7º |
| **Repactuação** | Custo de mão de obra ou insumo, por demonstração | Lei 14.133, arts. 135 e 136 |
| **Aditivo** | Acréscimo ou supressão de objeto | Lei 14.133, arts. 125 a 127 |

O **veredito** da verificação tem quatro classes — `mais`, `menos`, `sem`,
`inconclusivo` — e nunca conclui sem prova nos autos: se falta o documento de
crédito, o resultado é `inconclusivo`, ainda que o número indicativo apareça.

---

## O que ele faz

### Por contrato — 15 folhas

**Instrução** — dados, planilha, BDI, cronograma, curva ABC, memória de cálculo.

**Institutos** — verificação, revisão, reajuste, repactuação, aditivo, pareceres.

**Saída** — medições, cenários, processo.

- **Planilha orçamentária** — importa sintética, analítica e cronograma colando do
  Excel ou enviando `.csv`. Monta hierarquia, curva ABC de serviços e insumos,
  resumo por etapa e memória da importação.
- **BDI pela fórmula do TCU**, com composição, régua comparativa e os dois métodos
  do roteiro declarados lado a lado.
- **Medições e nota fiscal** — valor de cada competência, CBS/IBS/ISS destacados,
  líquido a receber, resumo por exercício e CSV.
- **Cenários** — tornado de sensibilidade e série 2026–2033.
- **Processo** — situação, dez passos da instrução e o que falta juntar.
- **Parecer** em `.docx` e `.pdf`, gerado sem dependência externa.

### Acervo
- **Empresas** — CNPJ validado nos dígitos e sem duplicidade; razão social
  normalizada; exclusão bloqueada quando há contrato vinculado.
- **Parâmetros** — catálogo versionado: cada alíquota com norma, artigo,
  exercício, versão e autor. Editar cria versão nova, nunca sobrescreve.
- **Guia** — glossário pesquisável.
- **Auditoria** — registro de quem fez o quê, quando.

---

## Como a conta é feita

```
BDI = { [(1 + AC + S + R + G) × (1 + DF) × (1 + L)] / (1 − T) } − 1
```

Com custo constante, `preço = custo × (1 + BDI)`. Logo a variação de preço é:

```
Δpreço% = (1 − T_antes) / (1 − T_depois) − 1
```

As duas contas dão o mesmo número — é a conferência cruzada que a tela mostra.

| Cenário | T | BDI |
|---|---|---|
| Atual: PIS 0,65 + COFINS 3,00 + ISS 5,00 | 8,65% | 23,48% |
| 2027 sem redutor: CBS 10,50 + ISS 5,00 | 15,50% | 33,49% |
| 2027 com redutor: CBS 6,2712 + IBS 0,10 + ISS 5,00 | 11,37% | 27,27% |

**Crédito.** Sai da base bruta, por dentro: 60% × 6,2712 / 106,2712 = **3,54 por
100** de custo bruto. Multiplicar a alíquota "por fora" daria 3,76 e está errado.

**A assimetria que importa.** A contratada compra insumo pagando CBS **cheia** e
vende ao órgão com CBS **reduzida**. O crédito pode superar a alta de preço — e é
isso que fundamenta a revisão para menos. O sistema não iguala as duas alíquotas
de propósito.

---

## Estrutura

```
sistema/
  server.js              HTTP + estáticos + API, sem dependência
  lib/db.js              esquema SQLite, migrações, seeds, auditoria
  lib/auth.js            7 papéis, escopo, cookie de sessão
  lib/api.js             rotas /api/*
  lib/docx.js pdf.js zip.js   geração binária sem dependência
  core/parametros.js     catálogo versionado de alíquotas e premissas
  core/bdi.js            fórmula do TCU e cenários
  core/tax.js            carga efetiva (T) e crédito
  core/rebalance.js      diagnóstico em camadas
  core/verificacao.js    veredito em 4 classes + materialidade
  core/reajuste.js repactuacao.js aditivo.js
  core/autos.js          monta o prontuário de cada contrato
  core/planilha.js medicoes.js parecer.js
  public/
    index.html           carrega 4 módulos
    autos.css            sistema visual "SaaS clara" (v4) — tokens, shell, componentes
    nucleo.js            cromo (sidebar, topbar, busca Ctrl K), gráficos, rotas, acervo
    contrato.js          capa, divisórias, folhas de instrução
    institutos.js        as 5 folhas de instituto + parecer
    saida.js             medições, cenários, processo
    simulador.html       simulador de regimes da v1, embutido
  tools/shoot.js         QA visual: screenshot via DevTools do Chrome
  tools/ui-check.js      QA de interação: 24 verificações de rotas, abas, fluxos e mobile
  tests/core.test.js     128 testes de regressão
  tests/fixtures/        planilhas de exemplo
  data/simulatrib.db     banco (criado no primeiro start)
```

---

## Testes

```bash
node tests/core.test.js    # 128 testes do motor (não precisa do servidor)

# com o servidor no ar (http://127.0.0.1:4173):
node tools/ui-check.js     # 24 verificações de interface via Chrome DevTools
```

O `ui-check.js` percorre as rotas de acervo, abre as 15 abas de dois contratos,
testa o `Recalcular` persistente, o reajuste e o aditivo por contrato, a busca
global, a gaveta mobile em 390 px e ausência de erros de console.

O visual se confere com `tools/shoot.js`, que usa o Chrome já instalado:

```bash
node tools/shoot.js "http://127.0.0.1:4173/#/painel" painel.png 1440 1000 admin@simulatrib.com.br "Admin@2026"
```

---

## Limites

- Não apura tributo, não emite guia, não conversa com SEFAZ nem eSocial.
- Não cobre regimes específicos da LC 214 (combustíveis, financeiro, imobiliário, bares).
- Simples Nacional tem tratamento próprio e o sistema apenas alerta.
- A planilha não busca preço em SINAPI/SICRO: o preço unitário vem da importada.
- O roteiro é checklist de apoio — não substitui a tramitação no processo oficial.
- A alíquota-padrão de 10,40% e o redutor de 39,70% são premissas editáveis,
  com base na RS 61/2026. Ver `PESQUISA.md`.

> **Não substitui** parecer contábil, apuração oficial nem análise jurídica do pleito.
