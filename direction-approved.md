# direction-approved.md

**Projeto:** SimulaTrib — simulador tributário LC 214/2025
**Data:** 11/12/2026

## Registro de decisão

O pedido do usuário foi explícito quanto à direção de design:

> "faça algo bem profissional e didático, com emojis e etc. ... igual do video só que melhorado com suas decisões"

A expressão **"com suas decisões"** delega a escolha de direção visual ao agente. Não houve três direções concorrentes apresentadas porque a escolha foi transferida — o que a skill trata como a única hipótese de dispensa da etapa, registrada aqui pela fala literal do usuário.

## Direção adotada

**"Mesa de trabalho fiscal"** — o simulador se apresenta como um instrumento de apuração, não como uma landing page.

| Elemento | Decisão | Por quê |
|---|---|---|
| Paleta | Papel neutro (#F1F0EB) + verde-receita (#0B5D45) + canário só para destaque | Verde é economia no vocabulário brasileiro; o canário aparece uma vez, no selo de melhor opção |
| Tipografia | Grotesca de sistema para texto, monoespaçada tabular para todo valor monetário | Números alinhados em coluna são o que faz uma tabela fiscal parecer confiável |
| Motivo assinatura | A "régua fiscal": marcas de escala sob os sliders, faixas do Simples como referência | O assunto do produto são faixas e alíquotas; a escala vem daí, não de decoração |
| Herói | Cartão verde escuro com o número da carga anual | O resultado é o produto; ele aparece antes de qualquer explicação |
| Anti-padrão evitado | Sem gradiente roxo, sem ícone em círculo colorido, sem "01/02/03" decorativo | Numeração só existe onde é passo de formulário de verdade |

## Referência de partida

Vídeo `video.mp4` — simulador em HTML, tema claro, cartões pastel, três regimes, memória de cálculo e exportação. A espinha dorsal foi mantida; a execução foi refeita com projeção temporal, matriz de decisão, alertas e relatório impresso.

---

# Registro 2 — v2, sistema de contratos (13/12/2026)

**Pedido:** "continua usando a mesma skill pra fazer o design do sistema."

**Enquadramento na skill.** O item 3 do narrow bridge isenta a etapa de três direções em "iteração dentro do mesmo projeto, com direção já escolhida". É o caso: a v1 tem direção aprovada e registrada acima, e a v2 é o mesmo produto crescendo — login, painel, contratos, BDI. Não há nova marca, novo público nem novo meio. O usuário ainda reforçou explicitamente a continuidade da skill.

**Direção mantida, com duas extensões:**

| Elemento | v1 | v2 | Por quê |
|---|---|---|---|
| Paleta | papel + verde-receita + canário | igual, com verde escuro `#0B3D2E` na navegação e no painel de login | a navegação lateral precisa de um fundo que separe moldura de conteúdo |
| Tipografia | grotesca + monoespaçada tabular | igual | números de contrato em coluna continuam sendo o que dá confiança |
| Motivo assinatura | régua fiscal sob os sliders | régua também na comparação de BDI e no painel de login | o assunto continua sendo escala e alíquota |
| Novo motivo | — | **o veredito como faixa lateral colorida** (verde / vermelho / cinza / canário) | a decisão do contrato é o produto; ela precisa de um código visual de uma olhada |
| Anti-padrão evitado | gradiente roxo, ícone em círculo, 01/02/03 decorativo | igual, e mais: sem dashboard de cartões flutuantes com sombra pesada, sem gráfico de pizza | sistema de trabalho, não landing page |

**Tela por tela, o que mudou de temperatura:**

- **Login** — painel verde escuro com a régua em histograma e os três BDI de referência. A decisão de produto aparece antes do formulário.
- **Painel** — densidade de mesa de trabalho: quatro números, uma tabela, uma comparação. Sem cartão decorativo.
- **Contrato** — o veredito ocupa a largura toda; o resto é prova (memória, composição, riscos, fundamentação). A ordem é a de quem precisa defender o número.
- **BDI** — a régua vira o elemento central, porque a pergunta é comparativa.

**O que foi deliberadamente deixado de fora:** gráfico de rosca, mapa de calor na home, ícones ilustrados, foto de banco de imagens. Nenhum deles ajudaria a decidir se o contrato pede reequilíbrio.

---

# Registro 3 — repaginação completa (13/12/2026, noite)

**Pedido:** "agora vamos repaginar e redesenhar completamente o sistema. prompt-e-roteiro-uea.md tem o novo sistema repaginado. continue usando a mesma skill de design do sistema atual pra fazer as alterações"

**Enquadramento na skill.** Segunda hipótese de dispensa do item 3 do narrow bridge: **iteração dentro do mesmo projeto, com direção já escolhida** — o usuário não só mantém a skill como pede explicitamente que ela continue sendo a mesma. Não há marca nova, público novo nem meio novo. O que muda é a *arquitetura de informação* (14 módulos por contrato em vez de 3) e a *camada didática* (todo campo com "O que é" e "Exemplo-molde"). Isso exige revisão da expressão visual, não do sistema de crença.

**O que o novo escopo obriga a mudar.** Três módulos viraram onze, e cada um gera documento assinável. A tela deixou de ser um painel de leitura e passou a ser um **prontuário**: o fiscal entra, escolhe o instituto (revisão, reajuste, repactuação, aditivo), instrui, e sai com parecer em .docx e .pdf. A interface anterior — barra lateral escura, cartões soltos, abas de três itens — não sustenta essa leitura.

**Direção adotada: "autos do processo".** A metáfora não é decorativa: contrato público se decide em autos, com folhas numeradas, tarjas, carimbos e termo aditivo. A interface passa a se organizar como um processo bem instruído.

| Elemento | Antes (v2) | Agora | Por quê |
|---|---|---|---|
| Estrutura | barra lateral fixa + topo | **cabeçalho institucional fino** + capa do contrato + **duas fileiras de divisórias** (instrução · institutos · saída) | 14 módulos não cabem numa coluna; divisória de processo é a forma que o servidor já sabe ler |
| Cromo | verde escuro `#0B3D2E` | **tinta `#0E1C1A`** com papel `#E9EAE4` | papel mais frio, menos "landing page"; o verde fica reservado ao que é decisão |
| Título | grotesca em tudo | **serifada de documento** só no nome do contrato e nos títulos de parecer; grotesca no resto | contraste de voz: o que é peça do processo fala como peça; o que é ferramenta fala como ferramenta |
| Motivo assinatura | régua fiscal | **tarja de protocolo** (barra de 3 px à esquerda da seção) + **número de folha** na margem | a escala continua existindo, mas agora dentro do documento, onde ela informa |
| Veredito | faixa lateral colorida | **carimbo** com filete duplo, classe em versalete espaçado e o número ao lado | veredito de reequilíbrio é ato administrativo; carimbo é o código visual que ele já tem |
| Números | monoespaçada tabular | igual, e agora **courier também no PDF** | alinhamento de coluna é o que faz tabela de medição parecer confiável |
| Densidade | cartões de 16 px de padding | **folha contínua** com seções separadas por filete, tabela sem zebra | processo não é mosaico de cartões |
| Anti-padrão evitado | gradiente roxo, ícone em círculo, 01/02/03 decorativo | igual, mais: **sem emoji em título, sem ícone ilustrado, sem sombra pesada, sem card flutuante** | — |

**Onde a temperatura sobe.** O carimbo do veredito é o único elemento com contraste alto na tela; a tarja de protocolo é o único com cor saturada em repouso. Todo o resto é papel, filete e tinta. A hierarquia se faz por tipografia e espaço, não por cor.

**Tela por tela.**

- **Login** — capa de processo: identificação do órgão, a equação do BDI em três linhas, o carimbo de "ferramenta de apoio" declarado antes do formulário.
- **Painel** — livro de registro: carteira, vereditos por classe, prazos correndo, o que falta instruir.
- **Contrato** — capa com identidade e carimbo; divisórias; cada aba é uma folha.
- **Parâmetros** — tabela de vigência: cada alíquota com norma, artigo, exercício, versão e autor. É a prova de que nada é número solto.
- **Institutos** — quatro folhas com o mesmo desenho: fato gerador, base legal, dados, cálculo, conclusão, parecer.

**O que ficou de fora:** gráfico de rosca, mapa de calor, ícone ilustrado, foto de banco de imagens, animação de entrada. Nenhum deles instrui processo.

---

# Registro 4 — execução da repaginação (14/12/2026, madrugada)

**Pedido:** o mesmo do Registro 3. Este registro fecha a execução: a direção "autos do processo" saiu do papel e virou interface funcionando.

**Enquadramento na skill.** Continua sendo a hipótese de dispensa do item 3 (iteração no mesmo projeto, direção já escolhida e registrada no Registro 3). Nenhuma direção nova foi proposta; o que houve foi a rodada de polimento do item 6, com correções nascidas da tela real.

**O que a execução revelou e mudou.** A direção se sustentou; cinco decisões precisaram ser tomadas para ela funcionar de verdade:

| Decisão | Por quê |
|---|---|
| **Um carimbo por página** — na capa, exceto na folha de verificação, onde ele fica na conclusão | Carimbar o mesmo parecer duas vezes na mesma tela transforma o selo em ruído. A capa carrega o veredito nas demais folhas; na de verificação, o carimbo pertence ao lugar onde a conclusão é argumentada |
| **Prova de créditos lida dos autos, não presumida** | O veredito passou a depender do que está juntado: documento conferido → comprovada; juntado e não conferido → declarada; ausente → inconclusivo. O sistema deixou de concluir sobre prova que não tem |
| **Saldo zero tem veredito próprio** | Contrato encerrado antes do marco não tem o que recompor. Exigir prova de créditos dele era ruído, não instrução |
| **Quinze folhas em faixa rolável, agrupadas** | A faixa horizontal com três grupos (instrução · institutos · saída) coube em 1440 px depois de apertar padding e corpo; abaixo disso ela rola, com sombra na borda direita sinalizando que há mais |
| **Régua comparativa com escala derivada dos dados** | A faixa fixa de 15–40% empurrava três BDIs de 18–24% para o canto, com rótulos sobrepostos. A escala agora nasce do menor e do maior valor |
| **Cabeçalho único** | A folha do contrato tinha uma cópia própria do cabeçalho, que divergiu do original (nome duplicado). Passou a usar o mesmo componente do resto do sistema |
| **Uma coluna de números no celular** | Quatro figuras em duas colunas quebravam "R$ 11,86 mi" no meio. Abaixo de 480 px cada figura ocupa a linha inteira |

**O que o Registro 3 prometeu e não foi feito:** nada do escopo visual. O que falta é conteúdo, não desenho — a planilha analítica do contrato-exemplo (as outras folhas de planilha já vêm preenchidas).

**Temperatura, conferida na tela.** O carimbo continua sendo o único elemento de contraste alto; a tarja de protocolo, o único com cor saturada em repouso. Nas folhas de instituto, o vermelho e o verde só aparecem no carimbo, nos pontos da faixa de folhas e no sinal dos valores — nunca como fundo.

---

# Registro 5 — redesign "SaaS clara" (17/12/2026)

**Pedido:** reanalisar o projeto inteiro, corrigir bugs e "adaptar o design geral
do app pra um parecido com essa estética aqui" — acompanhado de uma captura de
referência: painel SaaS claro, fundo cinza-azulado, barra lateral branca flutuante
com ícones, cartões brancos arredondados com sombra leve, acento azul, chips de
estatística, pills de status, tabela limpa e busca destacada.

**Enquadramento na skill.** O usuário não pediu três direções: trouxe a
referência visual e delegou a adaptação ("você está livre pra melhorar esse
projeto"). A direção anterior ("autos do processo", Registro 3) permanece como
*conteúdo* — carimbo, tarja, seções numeradas, memória de cálculo —, mas o
*cromo* passa a ser o da referência. É evolução pedida pelo dono do produto, não
troca de marca.

**O que mudou de temperatura:**

| Elemento | Registro 3 (autos) | Registro 5 (SaaS clara) | Por quê |
|---|---|---|---|
| Fundo | papel contínuo `#E9EAE4` | cinza-azulado `#F3F5FA` com cartões brancos | a referência separa moldura e conteúdo por superfície, não por filete |
| Navegação | cabeçalho institucional fino | **sidebar branca flutuante** com ícones, grupos rotulados, item ativo com barra azul e cartão de guia | leitura imediata de onde se está; o guia vira chamada visível |
| Acento | tinta `#0E1C1A` | azul `#3D63F5` (+50/600/700) | ação e navegação com uma cor só; o verde/vermelho continua reservado à decisão |
| Tipografia | serifada no documento | sans Inter em tudo, mono tabular nos números | a referência é ferramenta de trabalho; a hierarquia vem de peso e espaço |
| Cromo das folhas | folha contínua | `.folha` branca arredondada (18 px) com sombra leve | mantém a leitura de documento, agora dentro de um cartão |
| Veredito | carimbo de filete duplo | **carimbo em cartão** colorido (fundo/borda semânticos) + pill de status | mesma semântica, contraste mais claro em tela |
| Cabeçalho do contrato | capa de processo | **capa com KPIs** (saldo, valor, trilha, instrução) e migalha de navegação | responde "que contrato é este e em que pé está" antes da primeira rolagem |
| Busca | ausente | **busca global** (Ctrl K) em contratos, glossário e páginas | a referência destaca a busca; em acervo com dezenas de contratos ela é necessária |
| Anti-padrão evitado | gradiente roxo, ícone em círculo, sombra pesada | gradiente só na capa do login e no cartão do guia; ícones em linha (não em círculo colorido); sombras leves | a referência é sóbria; o acento não vira decoração |

**O que foi preservado do Registro 3:** a ordem do processo (instrução → institutos
→ saída), as 15 folhas, o carimbo único por página, a tarja de base legal, as
seções numeradas 01/02/03, o tom de voz e o motor de cálculo intocado.

**Tela por tela.** Login em duas colunas (capa azul com a equação do BDI + cartão
branco com contas de demonstração); painel com quatro KPIs, gráfico de efeito
líquido 2026–2033, registro por contrato, barras de veredito e gauge de instrução;
contrato com capa em KPIs, abas em pílula e folhas no novo cromo; acervo com pills
de regime e status.

**O que ficou de fora:** tema escuro, gráfico de pizza, animações de entrada,
ícones ilustrados. Nada disso ajuda a decidir.
