'use strict';
/* =========================================================================
   Contrato — a capa do processo e as folhas de instrução
   -------------------------------------------------------------------------
   A capa responde "que contrato é este e em que pé está". As folhas de
   instrução (dados, planilha, BDI, cronograma, curva ABC, memória) são a
   prova que sustenta o número. Nenhuma delas conclui nada: quem conclui é a
   verificação, nos institutos.
   ========================================================================= */

const CONTRATO = window.CONTRATO = {};

const GRUPOS_ABA = [
  { id: 'instrucao', rotulo: 'Instrução' },
  { id: 'institutos', rotulo: 'Institutos' },
  { id: 'saida', rotulo: 'Saída' }
];

NUCLEO.aba = function (chave, def) {
  NUCLEO.abas[chave] = def;
};

/* ------------------------------- abrir ---------------------------------- */

CONTRATO.opcoes = CONTRATO.opcoes || {};

CONTRATO.abrir = async function (id, aba) {
  if (!id) return NUCLEO.views.contratos();
  const op = CONTRATO.opcoes[String(id)] || {};
  const qs = new URLSearchParams();
  if (op.anoRef) qs.set('anoRef', op.anoRef);
  if (op.prova) qs.set('prova', op.prova);
  if (op.marco) qs.set('marco', op.marco);
  const q = qs.toString();
  const autos = await NUCLEO.api('GET', `/api/contratos/${id}/autos${q ? '?' + q : ''}`);
  CONTRATO.atual = { id, autos };

  const capa = CONTRATO.capa(autos, aba);
  const divisorias = CONTRATO.divisorias(id, aba, autos);
  const def = NUCLEO.abas[aba] || NUCLEO.abas.dados;
  const conteudo = await def.render({ id, autos, aba });

  return `${NUCLEO.cabecalho('#/contratos')}
    <main class="conteudo" id="conteudo">
      ${capa}
      ${divisorias}
      <div id="folha-aba">${conteudo}</div>
    </main>
  </div></div>`;
};

/* -------------------------------- capa ---------------------------------- */

CONTRATO.capa = function (a, aba) {
  const c = a.capa;
  const v = a.verificacao.veredito;
  const p = a.verificacao.pleito;
  const pend = a.instrucao.pendencias;
  const reg = NUCLEO.estado.meta.regimes.find((r) => r.id === c.regime) || {};
  const tipo = NUCLEO.estado.meta.tipos.find((t) => t.id === c.tipo) || {};
  const valorSelo = `${p.valor >= 0 ? '+' : ''}${NUCLEO.fmt.brl(p.valor, 0)}`;
  /* Na folha de verificação o carimbo já aparece na conclusão (seção 01).
     Repetir na capa seria carimbar duas vezes o mesmo parecer. */
  const carimboCapa = aba === 'verificacao' ? ''
    : `<div>${NUCLEO.carimbo(v.chave, valorSelo, `${NUCLEO.fmt.pct(p.percentual, 2)} do saldo`)}</div>`;
  const kpi = NUCLEO.kpi || (() => '');

  const kpis = [
    kpi({
      rotulo: 'Saldo a executar', icone: 'carteira', cor: '',
      valor: NUCLEO.fmt.brlCurto(c.saldo),
      pill: `<span class="pill azul">${c.mesesRestantes} meses</span>`,
      nota: c.saldoDeclarado ? 'saldo declarado' : 'rateado pelo prazo'
    }),
    kpi({
      rotulo: 'Valor atual', icone: 'documento', cor: 'roxa',
      valor: NUCLEO.fmt.brlCurto(c.valorAtual),
      pill: `<span class="pill">inicial ${NUCLEO.fmt.brlCurto(c.valorInicial)}</span>`
    }),
    kpi({
      rotulo: 'Trilha jurídica', icone: 'verificacao', cor: 'verde',
      valor: NUCLEO.esc(a.verificacao.trilha.nome.replace('Trilha ', '')),
      pill: `<span class="pill azul">${NUCLEO.esc(a.verificacao.trilha.chave === 'especial' ? 'arts. 373–377 da LC 214' : a.verificacao.trilha.chave === 'geral' ? 'art. 134 da Lei 14.133' : a.verificacao.trilha.chave === 'precificado' ? 'impacto precificado' : 'falta a data da proposta')}</span>`
    }),
    kpi({
      rotulo: 'Instrução', icone: 'lista', cor: pend.length ? 'ambar' : 'verde',
      valor: pend.length ? `${pend.length} pendência${pend.length > 1 ? 's' : ''}` : 'completa',
      pill: `<span class="pill ${pend.length ? 'ambar' : 'verde'}">${a.instrucao.documentos.length} documento(s)</span>`
    })
  ].join('');

  return `<section class="capa">
    <div class="capa-topo">
      <div style="min-width:0;flex:1 1 420px">
        <nav class="capa-miga" aria-label="Trilha de navegação">
          <a href="#/contratos">Contratos</a><span>/</span><span>${NUCLEO.esc(c.orgao || 'Órgão contratante')}</span>
        </nav>
        <h1 class="capa-titulo">${NUCLEO.esc(c.nome)}</h1>
        <div class="capa-tags">
          <span class="capa-num">${NUCLEO.esc(c.numero || 'sem número')}</span>
          <span class="pequeno mudo">${NUCLEO.esc(c.processo || 'processo não informado')}</span>
          ${NUCLEO.selo(tipo.nome || c.tipo || '—')}
          ${NUCLEO.selo(reg.nome || c.regime || 'regime não informado')}
          ${c.numero && /EXEMPLO/i.test(c.numero) ? NUCLEO.selo('exemplo fictício', 'alerta') : ''}
        </div>
      </div>
      <div class="capa-acoes">
        ${carimboCapa}
      </div>
    </div>
    <div class="kpis capa-kpis">${kpis}</div>
  </section>`;
};

/* ----------------------------- divisórias ------------------------------- */

const ICONE_ABA = {
  dados: 'documento', planilha: 'planilha', bdi: 'grafico', cronograma: 'calendario', abc: 'lista', memoria: 'processo',
  verificacao: 'verificacao', revisao: 'revisao', reajuste: 'reajuste', repactuacao: 'repactuacao', aditivo: 'aditivo',
  parecer: 'parecer', medicoes: 'medicoes', cenarios: 'cenarios', processo: 'processo'
};

CONTRATO.divisorias = function (id, atual, a) {
  const grupos = GRUPOS_ABA.map((g) => {
    const abas = Object.entries(NUCLEO.abas).filter(([, d]) => d.grupo === g.id);
    if (!abas.length) return '';
    return `<div class="div-grupo" role="group" aria-label="${g.rotulo}">
      ${abas.map(([chave, def]) => {
        let ponto = '';
        if (chave === 'verificacao') ponto = `<span class="div-aba-ponto ${a.verificacao.veredito.chave}"></span>`;
        const ico = NUCLEO.ic ? NUCLEO.ic(ICONE_ABA[chave] || 'documento', 14) : '';
        return `<a class="div-aba" role="tab" aria-selected="${chave === atual}" href="#/contrato/${id}/${chave}">${ico}<span>${NUCLEO.esc(def.rotulo)}</span>${ponto}</a>`;
      }).join('')}
    </div>`;
  }).join('');

  return `<div class="divisorias" role="tablist" aria-label="Folhas do processo">${grupos}</div>`;
};

/* -------------------------- folha: dados -------------------------------- */

NUCLEO.aba('dados', {
  rotulo: 'Dados', grupo: 'instrucao',
  render: async ({ id, autos }) => {
    const c = autos.capa;
    const docs = autos.instrucao.documentos;
    const pend = autos.instrucao.pendencias;
    const pode = NUCLEO.podeEditar();

    const linhasDocs = docs.map((d) => [
      `<span class="forte pequeno">${NUCLEO.esc(d.nome)}</span>${d.referencia ? `<div class="mini mudo">${NUCLEO.esc(d.referencia)}</div>` : ''}`,
      `<span class="pequeno">${NUCLEO.esc(d.tipo)}</span>`,
      `<span class="pequeno mudo">${NUCLEO.esc(d.observacao || '—')}</span>`,
      `<span>${d.conferido ? NUCLEO.selo('conferido') : NUCLEO.selo('a conferir', 'alerta')}</span>`,
      pode ? `<span class="quebra">
        <button class="btn btn-claro btn-pequeno" data-conferir-doc="${d.id}" data-valor="${d.conferido ? 0 : 1}">${d.conferido ? 'Desmarcar' : 'Conferir'}</button>
        <button class="btn btn-perigo btn-pequeno" data-excluir-doc="${d.id}">Excluir</button></span>` : ''
    ]);

    return NUCLEO.folha(`
      ${NUCLEO.secao('01', 'Identificação', `
        <div class="grade grade-2" style="gap:0 34px">
          ${NUCLEO.ficha([
            ['Contrato', NUCLEO.esc(c.numero || '—')],
            ['Processo', NUCLEO.esc(c.processo || '—')],
            ['Órgão', NUCLEO.esc(c.orgao || '—')],
            ['Unidade', NUCLEO.esc(c.unidade || '—')],
            ['Objeto', NUCLEO.esc(c.objeto || '—')],
            ['Município de execução', NUCLEO.esc(c.municipios || c.municipio || '—') + (c.uf ? '/' + NUCLEO.esc(c.uf) : '')],
            ['Esfera do contratante', NUCLEO.esc(c.esfera || '—')]
          ])}
          ${NUCLEO.ficha([
            ['Contratada', NUCLEO.esc(c.contratada || '—')],
            ['CNPJ', NUCLEO.esc(c.cnpj || '—')],
            ['Regime tributário', NUCLEO.esc(c.regimeNome || '—')],
            ['Fiscal', NUCLEO.esc(c.fiscal || '—')],
            ['Gestor', NUCLEO.esc(c.gestor || '—')],
            ['Vigência', `${NUCLEO.fmt.data(c.dataInicio)} → ${NUCLEO.fmt.data(c.dataFim)}`],
            ['Proposta · assinatura', `${NUCLEO.fmt.data(c.dataProposta)} · ${NUCLEO.fmt.data(c.dataAssinatura)}`]
          ])}
        </div>
        <div class="btn-grupo mt">${pode ? '<button class="btn btn-claro btn-pequeno" data-editar-contrato="1">Editar dados do contrato</button>' : ''}
          <a class="btn btn-fantasma btn-pequeno" href="#/contrato/${id}/verificacao">Ir à verificação</a></div>
      `)}

      ${NUCLEO.secao('02', 'O que falta instruir', `
        ${pend.length ? pend.map((p) => `<div class="pendencia">
            <span class="pendencia-tipo">${NUCLEO.esc(p.tipo)}</span>
            <div><div class="forte pequeno">${NUCLEO.esc(p.rotulo)}</div>
            <div class="mini mudo">${NUCLEO.esc(p.porque)}</div></div>
          </div>`).join('')
          : NUCLEO.avisoLinha('Nenhuma pendência essencial registrada. A instrução está completa para este exercício.', 'ok', '✓')}
      `, { sub: 'Falta de dado não é negativa de direito: é lista de juntada.' })}

      ${NUCLEO.secao('03', 'Documentos juntados', `
        ${docs.length ? NUCLEO.tabela(
          [{ rotulo: 'Documento' }, { rotulo: 'Tipo' }, { rotulo: 'Observação' }, { rotulo: 'Conferência' }, { rotulo: '' }],
          linhasDocs, { ficha: true, fina: true }
        ) : NUCLEO.vazio('Nenhum documento juntado', 'Contrato, edital, proposta, BDI, matriz de riscos e aditivos entram aqui, com conferência campo a campo.')}
        ${pode ? `<div class="mt"><button class="btn btn-claro btn-pequeno" data-novo-doc="1">Juntar documento</button></div>` : ''}
      `, { sub: 'O sistema registra o que foi juntado e o que já foi conferido. O binário fica no processo oficial.' })}

      ${NUCLEO.secao('04', 'Trilha de auditoria', `
        ${autos.instrucao.auditoria.length ? `<ul class="lista-limpa">
          ${autos.instrucao.auditoria.map((x) => `<li><span class="mono mini mudo">${NUCLEO.fmt.dataHora(x.criadoEm)}</span> · <span class="pequeno">${NUCLEO.esc(x.usuario)}</span> · <span class="pequeno">${NUCLEO.esc(x.acao)}</span> · <span class="pequeno mudo">${NUCLEO.esc(x.detalhe || '')}</span></li>`).join('')}
        </ul>` : NUCLEO.vazio('Sem registros', 'A trilha começa na primeira alteração.')}
      `)}
    `);
  }
});

/* ------------------------ folha: planilha ------------------------------- */

NUCLEO.aba('planilha', {
  rotulo: 'Planilha', grupo: 'instrucao',
  render: async ({ id, autos }) => {
    const sint = autos.planilhas.sintetico;
    const ana = autos.planilhas.analitico;
    const r = autos.instrucao.planilhas;
    const pode = NUCLEO.podeEditar();

    const linhasSint = sint ? sint.itens.map((i) => {
      const recuo = (i.nivel - 1) * 14;
      return [
        `<span class="mono pequeno">${NUCLEO.esc(i.item)}</span>`,
        `<span style="padding-left:${recuo}px;display:inline-block">${NUCLEO.esc(i.descricao)}${i.temFilhos ? ' <span class="mini fraco">(grupo)</span>' : ''}</span>`,
        `<span class="mini mono mudo">${NUCLEO.esc(i.codigo || '')}</span>`,
        `<span class="pequeno">${NUCLEO.esc(i.unidade || '')}</span>`,
        `<span class="mono">${i.quantidade ? NUCLEO.fmt.num(i.quantidade, 2) : '—'}</span>`,
        `<span class="mono">${i.preco_unitario ? NUCLEO.fmt.brl(i.preco_unitario) : '—'}</span>`,
        `<span class="mono">${NUCLEO.fmt.brl(i.total)}</span>`
      ];
    }) : [];

    const linhasAna = ana ? ana.itens.slice(0, 60).map((i) => [
      `<span class="mono pequeno">${NUCLEO.esc(i.item)}</span>`,
      `<span class="pequeno">${NUCLEO.esc(i.descricao)}</span>`,
      `<span class="mono">${NUCLEO.fmt.num(i.coeficiente, 4)}</span>`,
      `<span class="mono">${NUCLEO.fmt.brl(i.preco_unitario)}</span>`,
      `<span class="mono">${NUCLEO.fmt.brl(i.total)}</span>`
    ]) : [];

    return NUCLEO.folha(`
      ${NUCLEO.secao('01', 'Resumo do orçamento', `
        ${NUCLEO.metricas([
          { rotulo: 'Sintética', valor: r.temSintetico ? NUCLEO.fmt.brlCurto(r.totalSintetico) : '—', nota: r.temSintetico ? `${r.itensSintetico} linhas` : 'não importada' },
          { rotulo: 'Analítica', valor: r.temAnalitico ? NUCLEO.fmt.brlCurto(r.totalAnalitico) : '—', nota: r.temAnalitico ? `${r.itensAnalitico} insumos` : 'não importada' },
          { rotulo: 'Cronograma', valor: r.temCronograma ? `${r.cronogramaMeses} meses` : '—', nota: r.temCronograma ? 'curva S disponível' : 'não importado' },
          { rotulo: 'Etapas', valor: String(r.etapas.length), nota: 'primeiro nível' }
        ])}
        ${r.temSintetico && r.totalSintetico && autos.capa.valorAtual && Math.abs(r.totalSintetico - autos.capa.valorAtual) / autos.capa.valorAtual > 0.01
          ? `<div class="mt">${NUCLEO.avisoLinha(`O total da planilha (${NUCLEO.fmt.brl(r.totalSintetico)}) difere do valor atual do contrato (${NUCLEO.fmt.brl(autos.capa.valorAtual)}) em mais de 1%. Confira se há aditivo, reajuste ou supressão não refletida.`, 'alerta', '!')}</div>` : ''}
      `)}

      ${NUCLEO.secao('02', 'Orçamento sintético', sint ? NUCLEO.tabela(
        [{ rotulo: 'Item' }, { rotulo: 'Descrição' }, { rotulo: 'Código' }, { rotulo: 'Un.' }, { rotulo: 'Qtd', num: true }, { rotulo: 'Unitário', num: true }, { rotulo: 'Total', num: true }],
        [...linhasSint, { destaque: true, celulas: ['', 'Total da planilha', '', '', '', '', `<span class="mono">${NUCLEO.fmt.brl(r.totalSintetico)}</span>`] }],
        { ficha: true, fina: true }
      ) : NUCLEO.vazio('Sintética não importada', 'Cole do Excel (com cabeçalho) ou envie o CSV. A hierarquia 1 → 1.1 → 1.1.1 é reconhecida.'), { sub: [sint && sint.delimitador ? `separador: ${NUCLEO.esc(sint.delimitador)}` : '', sint && sint.avisos && sint.avisos.length ? sint.avisos.map(NUCLEO.esc).join(' · ') : ''].filter(Boolean).join(' · ') })}

      ${NUCLEO.secao('03', 'Composição analítica', ana ? NUCLEO.tabela(
        [{ rotulo: 'Item' }, { rotulo: 'Insumo' }, { rotulo: 'Coef.', num: true }, { rotulo: 'Unitário', num: true }, { rotulo: 'Total', num: true }],
        linhasAna, { ficha: true, fina: true }
      ) + (ana.itens.length > 60 ? `<div class="mini mudo mt">Exibindo 60 de ${ana.itens.length} linhas. A curva ABC de insumos usa todas.</div>` : '')
        : NUCLEO.vazio('Analítica não importada', 'A composição analítica é o que permite separar material, mão de obra e equipamento — e estimar o crédito por item.'))}

      ${pode ? NUCLEO.secao('04', 'Importar planilha', `
        <div class="grade grade-2">
          ${NUCLEO.campo({ nome: 'tipo-planilha', rotulo: 'Tipo', tipo: 'select', opcoes: [
            { valor: 'sintetico', rotulo: 'Sintética' }, { valor: 'analitico', rotulo: 'Analítica' }, { valor: 'cronograma', rotulo: 'Cronograma físico-financeiro' }
          ] })}
          ${NUCLEO.campo({ nome: 'nome-planilha', rotulo: 'Nome (opcional)' })}
        </div>
        ${NUCLEO.campo({ nome: 'conteudo-planilha', rotulo: 'Colar do Excel ou CSV', tipo: 'textarea', linhas: 6, dica: 'Cole com o cabeçalho. Separador por tabulação, ponto e vírgula ou vírgula é detectado automaticamente.', ajuda: { t: 'Formato esperado', d: 'Sintética: Item, Código, Descrição, Unidade, Quantidade, Preço, Total. Analítica: mesma ordem com Coeficiente no lugar da quantidade. Cronograma: Etapa na primeira coluna e um mês por coluna seguinte.', ex: '1;12345;Canteiro de obras;m²;120;85,00;10.200,00' } })}
        <button class="btn" data-importar-planilha="${id}">Importar</button>
        <div class="mini mudo mt">Uma importação nova passa a valer para os cálculos; a anterior continua no histórico do contrato.</div>
      `) : ''}
    `);
  }
});

/* --------------------------- folha: BDI --------------------------------- */

NUCLEO.aba('bdi', {
  rotulo: 'BDI', grupo: 'instrucao',
  render: async ({ autos }) => {
    const b = autos.bdi;
    const prem = b.premissas;
    const proposta = b.proposta.bdi;
    const bruto = b.novoRegime.bdiCustoBruto;
    const liquido = b.novoRegime.bdiCustoLiquido;
    const tcu = b.cenarios.find((c) => c.id === '2027-sem-redutor');

    /* A escala nasce dos três valores, não de uma faixa fixa: com 15–40 fixo,
       um contrato cujos BDIs ficam entre 18% e 24% empurra todas as marcas
       para o canto e os rótulos se sobrepõem. */
    const valores = [proposta, bruto, liquido].filter((v) => Number.isFinite(v));
    const menor = Math.min(...valores);
    const maior = Math.max(...valores);
    const passo = (maior - menor) > 18 ? 10 : 5;
    const escalaMin = Math.floor((menor - 2) / passo) * passo;
    let escalaMax = Math.ceil((maior + 2) / passo) * passo;
    if (escalaMax - escalaMin < passo * 2) escalaMax = escalaMin + passo * 2;
    const pos = (v) => Math.max(0, Math.min(100, ((v - escalaMin) / (escalaMax - escalaMin)) * 100));
    const marcas = [];
    for (let v = escalaMin; v <= escalaMax; v += passo) marcas.push(v);

    return NUCLEO.folha(`
      ${NUCLEO.secao('01', 'Composição do BDI', `
        <div class="grade grade-2" style="gap:0 34px">
          ${NUCLEO.ficha([
            ['AC · administração central', NUCLEO.fmt.pctp(prem.ac)],
            ['S · seguros', NUCLEO.fmt.pctp(prem.s)],
            ['R · riscos', NUCLEO.fmt.pctp(prem.r)],
            ['G · garantias', NUCLEO.fmt.pctp(prem.g)]
          ])}
          ${NUCLEO.ficha([
            ['DF · despesas financeiras', NUCLEO.fmt.pctp(prem.df)],
            ['L · lucro', NUCLEO.fmt.pctp(prem.l)],
            ['Bloco (1+AC+S+R+G)(1+DF)(1+L)', NUCLEO.fmt.fator((1 + prem.ac / 100 + prem.s / 100 + prem.r / 100 + prem.g / 100) * (1 + prem.df / 100) * (1 + prem.l / 100))],
            ['I · tributos da proposta', b.proposta.tributos ? NUCLEO.fmt.pctp(b.proposta.tributos, 4) : 'não discriminado']
          ])}
        </div>
        ${NUCLEO.explica('BDI', 'É o multiplicador aplicado ao custo direto. A parcela I é o que a reforma move: sai PIS/COFINS e o ISS parcial, entra CBS e IBS. Trocar a alíquota cheia no denominador mantendo o custo bruto conta o tributo duas vezes.', 'AC 3,80 + S 0,32 + R 0,50 + G 0,47; DF 1,11; L 6,16; I 8,65 → BDI 23,48%.')}
      `)}

      ${NUCLEO.secao('02', 'Régua comparativa', `
        <div class="regua">
          <div class="regua-trilho">
            ${marcas.map((v) => `<span class="regua-marca ${v % 10 === 0 ? 'longa' : ''}" style="left:${pos(v)}%"></span>
              <span class="regua-rotulo" style="left:${pos(v)}%">${v}%</span>`).join('')}
            ${proposta != null ? `<span class="regua-barra clara" style="left:${pos(proposta)}%;width:2px"></span>
              <span class="regua-valor" style="left:${pos(proposta)}%">${NUCLEO.fmt.pctp(proposta)}</span>` : ''}
            <span class="regua-barra" style="left:${pos(bruto)}%;width:2px"></span>
            <span class="regua-valor" style="left:${pos(bruto)}%;bottom:44px">${NUCLEO.fmt.pctp(bruto)}</span>
            <span class="regua-barra" style="left:${pos(liquido)}%;width:2px;background:var(--menos)"></span>
            <span class="regua-valor" style="left:${pos(liquido)}%;bottom:58px;color:var(--menos)">${NUCLEO.fmt.pctp(liquido)}</span>
          </div>
          <div class="regua-legenda">
            <span><i class="clara"></i>BDI da proposta ${proposta != null ? NUCLEO.fmt.pctp(proposta) : '—'}</span>
            <span><i></i>Custo bruto com I efetivo ${NUCLEO.fmt.pctp(bruto)}</span>
            <span><i style="background:var(--menos)"></i>Custo líquido de créditos ${NUCLEO.fmt.pctp(liquido)}</span>
          </div>
        </div>
      `, { sub: 'Os dois métodos do roteiro, na mesma escala do BDI original.' })}

      ${NUCLEO.secao('03', 'Os dois métodos, declarados', `
        ${NUCLEO.tabela(
          [{ rotulo: 'Método' }, { rotulo: 'Custo direto' }, { rotulo: 'Parcela I', num: true }, { rotulo: 'BDI', num: true }, { rotulo: 'Preço sobre 100', num: true }],
          [
            ['(a) custo líquido de tributos recuperáveis', `100 × ${NUCLEO.fmt.fator(b.novoRegime.fatorCustoLiquido)} = ${NUCLEO.fmt.num(100 * b.novoRegime.fatorCustoLiquido)}`, NUCLEO.fmt.pctp(b.novoRegime.iss), NUCLEO.fmt.pctp(liquido), NUCLEO.fmt.brl(100 * b.novoRegime.fatorCustoLiquido * (1 + liquido / 100))],
            ['(b) custo bruto com I líquido de créditos', '100', NUCLEO.fmt.pctp(b.novoRegime.iLiquido), NUCLEO.fmt.pctp(bruto), NUCLEO.fmt.brl(100 * (1 + bruto / 100))],
            ['referência: CBS 10,40 sem redutor', '100', NUCLEO.fmt.pctp(15.5), tcu ? NUCLEO.fmt.pctp(tcu.bdiPct) : '—', tcu ? NUCLEO.fmt.brl(100 * (1 + tcu.bdiPct / 100)) : '—']
          ], { ficha: true, fina: true })}
        ${b.alertas.map((x) => `<div class="mt">${NUCLEO.avisoLinha(NUCLEO.esc(x), 'alerta', '!')}</div>`).join('')}
      `, { sub: 'Método (a) desconta o crédito do custo; método (b) desconta do I. Com a mesma base, os dois chegam ao mesmo preço — é a conferência cruzada.' })}

      ${NUCLEO.secao('04', 'Crédito e carga efetiva', `
        ${NUCLEO.metricas([
          { rotulo: 'CBS efetiva', valor: NUCLEO.fmt.pctp(b.novoRegime.cbs, 4), nota: 'com redutor quando aplicável' },
          { rotulo: 'IBS', valor: NUCLEO.fmt.pctp(b.novoRegime.ibs, 4), nota: 'fase de teste' },
          { rotulo: 'Crédito estimado', valor: NUCLEO.fmt.pctp(b.novoRegime.credito, 3), nota: 'sobre insumos' },
          { rotulo: 'I líquido', valor: NUCLEO.fmt.pctp(b.novoRegime.iLiquido, 4), nota: 'CBS + IBS + ISS − crédito' }
        ])}
      `)}
    `);
  }
});

/* ------------------------- folha: cronograma ---------------------------- */

NUCLEO.aba('cronograma', {
  rotulo: 'Cronograma', grupo: 'instrucao',
  render: async ({ id, autos }) => {
    const cron = autos.planilhas.cronograma;
    const pode = NUCLEO.podeEditar();

    if (!cron || !cron.linhas || !cron.linhas.length) {
      return NUCLEO.folha(NUCLEO.secao('01', 'Cronograma físico-financeiro',
        NUCLEO.vazio('Cronograma não importado', 'Sem ele, as medições são rateadas linearmente. Com ele, cada competência recebe o avanço físico previsto.')
        + (pode ? `<div class="mt">${NUCLEO.campo({ nome: 'conteudo-cron', rotulo: 'Colar cronograma', tipo: 'textarea', linhas: 5, dica: 'Primeira coluna: etapa. Demais colunas: um mês por coluna.' })}
          <button class="btn" data-importar-cronograma="${id}">Importar cronograma</button></div>` : '')
      ));
    }

    const totaisMes = cron.meses.map((_, j) => cron.linhas.reduce((s, l) => s + (l.valores[j] || 0), 0));
    const total = cron.total || totaisMes.reduce((a, b) => a + b, 0) || 1;

    let acumulado = 0;
    const acumulados = totaisMes.map((v) => { acumulado += v; return acumulado / total; });

    const largura = 1000;
    const altura = 214;
    const mEsq = 44, mDir = 12, mTopo = 10, mBase = 30;
    const x0 = mEsq, x1 = largura - mDir, y0 = mTopo, y1 = altura - mBase;
    const px = (i) => x0 + (acumulados.length > 1 ? i / (acumulados.length - 1) : 0) * (x1 - x0);
    const py = (v) => y1 - v * (y1 - y0);
    const pontos = acumulados.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(' ');

    /* Grade horizontal de 25 em 25: sem ela a curva é uma linha solta num
       retângulo vazio e não se lê a proporção do desembolso. */
    const grades = [0, 0.25, 0.5, 0.75, 1].map((v) => {
      const y = py(v).toFixed(1);
      return `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="var(--line)" stroke-width="1" stroke-dasharray="${v === 0 ? '' : '3 4'}"/>
        <text x="${x0 - 8}" y="${Number(y) + 4}" text-anchor="end" font-family="monospace" font-size="11" fill="var(--ink-4)">${Math.round(v * 100)}%</text>`;
    }).join('');

    const rotulosMes = cron.meses.map((m, i) =>
      `<text x="${px(i).toFixed(1)}" y="${altura - 8}" text-anchor="middle" font-family="monospace" font-size="10.5" fill="var(--ink-4)">${NUCLEO.esc(String(m).replace(/^\d{4}-/, ''))}</text>`
    ).join('');
    const area = `${x0},${y1} ${pontos} ${x1},${y1}`;

    const linhas = cron.linhas.map((l) => [
      `<span class="pequeno">${NUCLEO.esc(l.rotulo)}</span>`,
      ...l.valores.map((v) => `<span class="mono mini">${v ? NUCLEO.fmt.num(v, 0) : '·'}</span>`),
      `<span class="mono pequeno">${NUCLEO.fmt.brl(l.total)}</span>`
    ]);

    return NUCLEO.folha(`
      ${NUCLEO.secao('01', 'Curva S do desembolso previsto', `
        <svg viewBox="0 0 ${largura} ${altura}" style="width:100%;height:auto;display:block" role="img" aria-label="Curva S do cronograma">
          <defs>
            <linearGradient id="gradCurvaS" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#3d63f5" stop-opacity="0.20"/>
              <stop offset="100%" stop-color="#3d63f5" stop-opacity="0"/>
            </linearGradient>
          </defs>
          ${grades}
          <polygon points="${area}" fill="url(#gradCurvaS)"/>
          ${rotulosMes}
          <polyline points="${pontos}" fill="none" stroke="var(--brand)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
          ${acumulados.map((v, i) => `<circle cx="${px(i).toFixed(1)}" cy="${py(v).toFixed(1)}" r="${i === acumulados.length - 1 ? 4 : 2.6}" fill="#fff" stroke="var(--brand)" stroke-width="2"/>`).join('')}
        </svg>
        <div class="mini mudo mt">${cron.meses.length} competências · total ${NUCLEO.fmt.brl(total)}</div>
      `)}

      ${NUCLEO.secao('02', 'Distribuição por etapa e mês', NUCLEO.tabela(
        [{ rotulo: 'Etapa' }, ...cron.meses.map((m) => ({ rotulo: m, num: true })), { rotulo: 'Total', num: true }],
        linhas, { fina: true, compacta: true }
      ), { sub: 'Rola horizontalmente. Cada célula é o valor previsto para a competência.' })}
    `);
  }
});

/* ---------------------------- folha: ABC -------------------------------- */

NUCLEO.aba('abc', {
  rotulo: 'Curva ABC', grupo: 'instrucao',
  render: async ({ autos }) => {
    const r = autos.instrucao.planilhas;
    const servicos = r.curvaServicos || [];
    const insumos = r.curvaInsumos || [];

    const bloco = (titulo, lista, nota, numero) => {
      if (!lista.length) return NUCLEO.secao(numero, titulo, NUCLEO.vazio('Sem dados', nota));
      const topo = lista.slice(0, 25);
      const classeA = lista.filter((i) => i.classe === 'A');
      return NUCLEO.secao(numero, titulo, `
        ${NUCLEO.tabela(
          [{ rotulo: 'Classe' }, { rotulo: 'Item' }, { rotulo: 'Valor', num: true }, { rotulo: 'Part.', num: true }, { rotulo: 'Acum.', num: true }],
          topo.map((i) => [
            NUCLEO.etiqueta(i.classe === 'A' ? 'mais' : i.classe === 'B' ? 'inconclusivo' : 'sem', i.classe),
            `<span class="pequeno">${NUCLEO.esc(i.descricao)}</span>`,
            `<span class="mono">${NUCLEO.fmt.brl(i.total)}</span>`,
            `<span class="mono">${NUCLEO.fmt.pct(i.participacao, 1)}</span>`,
            `<span class="mono">${NUCLEO.fmt.pct(i.acumulado, 1)}</span>`
          ]), { ficha: true, fina: true, compacta: true }
        )}
        <div class="mini mudo mt">Classe A: ${classeA.length} item(ns) com ${NUCLEO.fmt.pct(classeA.reduce((s, i) => s + i.participacao, 0), 1)} do valor.</div>
      `, { sub: nota });
    };

    return NUCLEO.folha(`
      ${bloco('Curva ABC de serviços', servicos, 'É por aqui que se escolhe onde o impacto tributário realmente pesa.', '01')}
      ${bloco('Curva ABC de insumos', insumos, 'Insumos concentrados em poucos códigos são os que decidem o potencial de crédito.', '02')}
    `);
  }
});

/* --------------------------- folha: memória ----------------------------- */

NUCLEO.aba('memoria', {
  rotulo: 'Memória', grupo: 'instrucao',
  render: async ({ id, autos }) => {
    const v = autos.verificacao;
    const linhas = v.memoria.map((m) => [
      `<span class="pequeno forte">${NUCLEO.esc(m.etapa)}</span>`,
      `<span class="mono mini">${NUCLEO.esc(m.formula)}</span>`,
      `<span class="mono mini mudo">${NUCLEO.esc(m.substituicao)}</span>`,
      `<span class="mono">${m.tipo === 'pct' ? NUCLEO.fmt.pct(m.resultado, 3) : m.tipo === 'fator' ? NUCLEO.fmt.fator(m.resultado) : NUCLEO.fmt.brl(m.resultado)}</span>`
    ]);

    return NUCLEO.folha(`
      ${NUCLEO.secao('01', 'Memória de cálculo', NUCLEO.tabela(
        [{ rotulo: 'Etapa' }, { rotulo: 'Fórmula' }, { rotulo: 'Substituição' }, { rotulo: 'Resultado', num: true }],
        linhas, { ficha: true, fina: true }
      ), { sub: `Exercício ${v.entrada.anoRef} · parâmetros versão ${v.entrada.paramsVersao} · marco ${NUCLEO.esc(v.entrada.marco)}` })}

      ${NUCLEO.secao('02', 'Parâmetros aplicados', `
        ${NUCLEO.tabela(
          [{ rotulo: 'Parâmetro' }, { rotulo: 'Valor', num: true }, { rotulo: 'Norma' }, { rotulo: 'Vigência' }],
          [
            ['CBS alíquota-padrão', NUCLEO.fmt.pctp(v.parametros.cbsPadrao, 4), 'LC 214/2025, art. 347', '2027–2028'],
            ['CBS de referência', NUCLEO.fmt.pctp(v.parametros.cbsReferencia, 4), 'RS 61/2026, art. 1º', '2027'],
            ['Redutor das compras públicas', NUCLEO.fmt.pctp(v.parametros.redutor, 4), 'RS 61/2026, art. 2º', '2027'],
            ['IBS fase de teste', NUCLEO.fmt.pctp(v.parametros.ibsTeste, 4), 'EC 132/2023, ADCT art. 130', '2026–2028'],
            ['Aproveitamento de crédito', NUCLEO.fmt.pctp(v.parametros.aproveitamento, 2), 'LC 214/2025, arts. 45–57', '2027']
          ], { fina: true, ficha: true })}
        <div class="btn-grupo mt">
          <a class="btn btn-claro btn-pequeno" href="#/parametros">Ver catálogo completo</a>
          <button class="btn btn-claro btn-pequeno" data-exportar-memoria="${id}">Exportar CSV</button>
        </div>
      `, { sub: 'Cada linha tem norma e vigência: é o que faz o número sobreviver à conferência.' })}
    `);
  }
});

/* --------------------------- novo contrato ------------------------------ */

CONTRATO.novo = async function () {
  const empresas = await NUCLEO.api('GET', '/api/empresas');
  const m = NUCLEO.estado.meta;

  document.getElementById('app').innerHTML = NUCLEO.shell('#/contratos', `
    <div class="mb"><div class="rotulo">Cadastro</div><h1 class="serif" style="font-size:27px;margin-top:4px">Novo contrato</h1>
    <p class="pequeno mudo" style="max-width:70ch;margin-top:8px">Preencha o que o contrato diz. O que faltar vira pendência de instrução — e a verificação avisa antes de concluir.</p></div>
    <form class="folha" id="form-contrato">
      ${NUCLEO.secao('01', 'Identificação', `
        <div class="grade grade-2">
          ${NUCLEO.campo({ nome: 'nome', rotulo: 'Objeto resumido', dica: 'Uma linha que identifique o contrato no painel.', ajuda: { t: 'Objeto resumido', d: 'É o título que aparece no registro e no parecer. Não precisa ser o objeto completo do edital.', ex: 'Reforma do bloco de salas de aula — Escola Normal Superior' } })}
          ${NUCLEO.campo({ nome: 'numero', rotulo: 'Número do contrato', placeholder: 'CT 018/2025' })}
          ${NUCLEO.campo({ nome: 'processo', rotulo: 'Processo administrativo', placeholder: 'PROC. 2024/000123' })}
          ${NUCLEO.campo({ nome: 'orgao', rotulo: 'Órgão contratante', valor: 'Universidade do Estado do Amazonas' })}
          ${NUCLEO.campo({ nome: 'unidade', rotulo: 'Unidade', valor: 'Prefeitura Universitária' })}
          ${NUCLEO.campo({ nome: 'fiscal', rotulo: 'Fiscal do contrato' })}
          ${NUCLEO.campo({ nome: 'gestor', rotulo: 'Gestor do contrato' })}
        </div>
        ${NUCLEO.campo({ nome: 'objeto', rotulo: 'Objeto completo', tipo: 'textarea', linhas: 2 })}
      `)}

      ${NUCLEO.secao('02', 'Partes e regime', `
        <div class="grade grade-2">
          ${NUCLEO.campo({ nome: 'empresaId', rotulo: 'Contratada', tipo: 'select', opcoes: [{ valor: '', rotulo: '— selecione —' }, ...empresas.map((e) => ({ valor: e.id, rotulo: e.razaoSocial }))], ajuda: { t: 'Contratada', d: 'A empresa define o regime tributário da equação original. Se ela não estiver cadastrada, cadastre em Empresas antes.', ex: 'Construtora Rio Negro Ltda · Lucro Presumido' } })}
          ${NUCLEO.campo({ nome: 'esfera', rotulo: 'Esfera do contratante', tipo: 'select', valor: 'autarquia', opcoes: m.esferas.map((e) => ({ valor: e.id, rotulo: e.nome })), ajuda: { t: 'Esfera', d: 'Define o direito ao redutor das compras públicas. Administração direta, autarquias e fundações têm; empresa estatal e comprador privado não.', ex: 'Autarquia estadual → redutor de 39,70% aplicável em 2027.' } })}
          ${NUCLEO.campo({ nome: 'tipo', rotulo: 'Tipo de objeto', tipo: 'select', opcoes: m.tipos.map((t) => ({ valor: t.id, rotulo: t.nome })) })}
          ${NUCLEO.campo({ nome: 'regimeExecucao', rotulo: 'Regime de execução', tipo: 'select', opcoes: m.regimesExecucao.map((r) => ({ valor: r.id, rotulo: r.nome })) })}
          ${NUCLEO.campo({ nome: 'municipio', rotulo: 'Município de execução', valor: 'Manaus' })}
          ${NUCLEO.campo({ nome: 'uf', rotulo: 'UF', valor: 'AM', maxlength: 2 })}
          ${NUCLEO.campo({ nome: 'iss', rotulo: 'ISS do município (%)', tipo: 'number', passo: '0.01', valor: 5, ajuda: { t: 'ISS', d: 'Alíquota municipal sobre serviços, de 2% a 5%, conforme o local da prestação. É o tributo que o IBS substitui gradualmente a partir de 2029.', ex: 'Manaus: 5% sobre serviços de engenharia.' } })}
          ${NUCLEO.campo({ nome: 'insumosPct', rotulo: 'Insumos (% da receita)', tipo: 'number', passo: '0.01', valor: 45, dica: 'Base do crédito de CBS/IBS.' })}
        </div>
      `)}

      ${NUCLEO.secao('03', 'Datas e valores', `
        <div class="grade grade-3">
          ${NUCLEO.campo({ nome: 'dataProposta', rotulo: 'Data da proposta', tipo: 'date', ajuda: { t: 'Data da proposta', d: 'É o marco da equação original. Proposta anterior a 16/01/2025 abre a trilha especial dos arts. 373 a 377 da LC 214/2025.', ex: '20/11/2024 → trilha especial, decisão em 90 dias.' } })}
          ${NUCLEO.campo({ nome: 'dataAssinatura', rotulo: 'Data de assinatura', tipo: 'date' })}
          ${NUCLEO.campo({ nome: 'dataInicio', rotulo: 'Início da vigência', tipo: 'date' })}
          ${NUCLEO.campo({ nome: 'dataFim', rotulo: 'Fim da vigência', tipo: 'date' })}
          ${NUCLEO.campo({ nome: 'valorInicial', rotulo: 'Valor inicial (R$)', tipo: 'number', passo: '0.01' })}
          ${NUCLEO.campo({ nome: 'valorAtual', rotulo: 'Valor atual (R$)', tipo: 'number', passo: '0.01', ajuda: { t: 'Valor atual', d: 'Valor do contrato hoje, com aditivos e reajustes já formalizados. É a base do efeito financeiro.', ex: 'R$ 1.850.000,00' } })}
          ${NUCLEO.campo({ nome: 'saldo', rotulo: 'Saldo a executar (R$)', tipo: 'number', passo: '0.01', dica: 'Opcional. Em branco, o sistema rateia pelo prazo restante.' })}
        </div>
      `)}

      ${NUCLEO.secao('04', 'BDI e risco', `
        <div class="grade grade-4">
          ${NUCLEO.campo({ nome: 'ac', rotulo: 'AC %', tipo: 'number', passo: '0.01', valor: 3.8 })}
          ${NUCLEO.campo({ nome: 's', rotulo: 'S %', tipo: 'number', passo: '0.01', valor: 0.32 })}
          ${NUCLEO.campo({ nome: 'r', rotulo: 'R %', tipo: 'number', passo: '0.01', valor: 0.5 })}
          ${NUCLEO.campo({ nome: 'g', rotulo: 'G %', tipo: 'number', passo: '0.01', valor: 0.47 })}
          ${NUCLEO.campo({ nome: 'df', rotulo: 'DF %', tipo: 'number', passo: '0.01', valor: 1.11 })}
          ${NUCLEO.campo({ nome: 'l', rotulo: 'L %', tipo: 'number', passo: '0.01', valor: 6.16 })}
          ${NUCLEO.campo({ nome: 'iProposta', rotulo: 'I da proposta %', tipo: 'number', passo: '0.01', valor: 8.65, dica: 'PIS + COFINS + ISS da proposta.' })}
          ${NUCLEO.campo({ nome: 'riscoTributario', rotulo: 'Risco tributário', tipo: 'select', opcoes: [
            { valor: 'contratada', rotulo: 'Atribuído à contratada' },
            { valor: 'administracao', rotulo: 'Atribuído à Administração' },
            { valor: 'compartilhado', rotulo: 'Compartilhado' }
          ], ajuda: { t: 'Matriz de riscos', d: 'O art. 374 da LC 214/2025 manda considerar a alocação do risco tributário — mas não afasta o direito quando o impacto é comprovado. O sistema registra e pondera, não descarta.', ex: 'Risco da contratada: exige prova mais robusta, não negativa automática.' } })}
        </div>
        ${NUCLEO.campo({ nome: 'indiceReajuste', rotulo: 'Índice de reajuste do edital', tipo: 'select', opcoes: [{ valor: '', rotulo: '— não previsto —' }, ...NUCLEO.estado.meta.indices.map((i) => ({ valor: i.id, rotulo: i.nome }))] })}
        ${NUCLEO.campo({ nome: 'dataBaseReajuste', rotulo: 'Data-base do reajuste', tipo: 'date', dica: 'Vinculada à data do orçamento estimado.' })}
      `)}

      <div class="btn-grupo mt-g">
        <button class="btn" type="submit">Cadastrar contrato</button>
        <a class="btn btn-claro" href="#/contratos">Cancelar</a>
      </div>
    </form>
  `);

  document.getElementById('form-contrato').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const premissas = { ac: Number(f.get('ac')), s: Number(f.get('s')), r: Number(f.get('r')), g: Number(f.get('g')), df: Number(f.get('df')), l: Number(f.get('l')) };
    const corpo = {
      nome: f.get('nome'), numero: f.get('numero'), processo: f.get('processo'),
      orgao: f.get('orgao'), unidade: f.get('unidade'), fiscal: f.get('fiscal'), gestor: f.get('gestor'),
      objeto: f.get('objeto'), empresaId: f.get('empresaId') || null,
      esfera: f.get('esfera'), tipo: f.get('tipo'), regimeExecucao: f.get('regimeExecucao'),
      municipio: f.get('municipio'), uf: f.get('uf'), iss: f.get('iss'), insumosPct: f.get('insumosPct'),
      dataProposta: f.get('dataProposta') || null, dataAssinatura: f.get('dataAssinatura') || null,
      dataInicio: f.get('dataInicio') || null, dataFim: f.get('dataFim') || null,
      valorInicial: f.get('valorInicial') || 0, valorAtual: f.get('valorAtual') || 0,
      saldo: f.get('saldo') || null, riscoTributario: f.get('riscoTributario'),
      indiceReajuste: f.get('indiceReajuste') || null, dataBaseReajuste: f.get('dataBaseReajuste') || null,
      premissas,
      bdiProposta: { ...premissas, tributos: Number(f.get('iProposta')) }
    };
    try {
      const r = await NUCLEO.api('POST', '/api/contratos', corpo);
      NUCLEO.avisar('Contrato cadastrado.');
      NUCLEO.ir(`#/contrato/${r.id}/dados`);
    } catch (e) { NUCLEO.avisar(e.message, true); }
  });
};

/* ------------------------- formulário de edição ------------------------- */

CONTRATO.editar = function (autos) {
  const c = autos.contrato;
  const m = NUCLEO.estado.meta;
  const alvo = document.getElementById('folha-aba');

  const div = document.createElement('div');
  div.innerHTML = `<form class="folha" id="form-editar" style="margin-top:18px">
    <div class="rotulo mb">Editar contrato</div>
    <div class="grade grade-2">
      ${NUCLEO.campo({ nome: 'nome', rotulo: 'Objeto resumido', valor: c.nome })}
      ${NUCLEO.campo({ nome: 'numero', rotulo: 'Número', valor: c.numero })}
      ${NUCLEO.campo({ nome: 'processo', rotulo: 'Processo', valor: c.processo })}
      ${NUCLEO.campo({ nome: 'orgao', rotulo: 'Órgão', valor: c.orgao })}
      ${NUCLEO.campo({ nome: 'unidade', rotulo: 'Unidade', valor: c.unidade })}
      ${NUCLEO.campo({ nome: 'fiscal', rotulo: 'Fiscal', valor: c.fiscal })}
      ${NUCLEO.campo({ nome: 'gestor', rotulo: 'Gestor', valor: c.gestor })}
      ${NUCLEO.campo({ nome: 'esfera', rotulo: 'Esfera', tipo: 'select', valor: c.esfera, opcoes: m.esferas.map((x) => ({ valor: x.id, rotulo: x.nome })) })}
      ${NUCLEO.campo({ nome: 'tipo', rotulo: 'Tipo de objeto', tipo: 'select', valor: c.tipo, opcoes: m.tipos.map((x) => ({ valor: x.id, rotulo: x.nome })) })}
      ${NUCLEO.campo({ nome: 'municipio', rotulo: 'Município', valor: c.municipio })}
      ${NUCLEO.campo({ nome: 'uf', rotulo: 'UF', valor: c.uf, maxlength: 2 })}
      ${NUCLEO.campo({ nome: 'iss', rotulo: 'ISS %', tipo: 'number', passo: '0.01', valor: c.iss })}
      ${NUCLEO.campo({ nome: 'insumosPct', rotulo: 'Insumos %', tipo: 'number', passo: '0.01', valor: c.insumosPct })}
      ${NUCLEO.campo({ nome: 'dataProposta', rotulo: 'Data da proposta', tipo: 'date', valor: c.dataProposta })}
      ${NUCLEO.campo({ nome: 'dataAssinatura', rotulo: 'Assinatura', tipo: 'date', valor: c.dataAssinatura })}
      ${NUCLEO.campo({ nome: 'dataInicio', rotulo: 'Início', tipo: 'date', valor: c.dataInicio })}
      ${NUCLEO.campo({ nome: 'dataFim', rotulo: 'Fim', tipo: 'date', valor: c.dataFim })}
      ${NUCLEO.campo({ nome: 'valorInicial', rotulo: 'Valor inicial', tipo: 'number', passo: '0.01', valor: c.valorInicial })}
      ${NUCLEO.campo({ nome: 'valorAtual', rotulo: 'Valor atual', tipo: 'number', passo: '0.01', valor: c.valorAtual })}
      ${NUCLEO.campo({ nome: 'saldo', rotulo: 'Saldo declarado', tipo: 'number', passo: '0.01', valor: c.saldo })}
      ${NUCLEO.campo({ nome: 'aditivosAnteriores', rotulo: 'Aditivos anteriores (R$)', tipo: 'number', passo: '0.01', valor: c.aditivosAnteriores })}
      ${NUCLEO.campo({ nome: 'riscoTributario', rotulo: 'Risco tributário', tipo: 'select', valor: c.riscoTributario, opcoes: [
        { valor: 'contratada', rotulo: 'Contratada' }, { valor: 'administracao', rotulo: 'Administração' }, { valor: 'compartilhado', rotulo: 'Compartilhado' }] })}
      ${NUCLEO.campo({ nome: 'indiceReajuste', rotulo: 'Índice de reajuste', tipo: 'select', valor: c.indiceReajuste || '', opcoes: [{ valor: '', rotulo: '—' }, ...m.indices.map((x) => ({ valor: x.id, rotulo: x.nome }))] })}
      ${NUCLEO.campo({ nome: 'dataBaseReajuste', rotulo: 'Data-base', tipo: 'date', valor: c.dataBaseReajuste })}
    </div>
    <div class="grade grade-2 mt">
      ${NUCLEO.campo({ nome: 'reformaEdificio', rotulo: 'É reforma de edifício ou equipamento', tipo: 'checkbox', valor: c.reformaEdificio, dica: 'Libera o limite de 50% para acréscimo (art. 125).' })}
      ${NUCLEO.campo({ nome: 'deducaoExclusiva', rotulo: 'Serviço com dedicação exclusiva de mão de obra', tipo: 'checkbox', valor: c.deducaoExclusiva, dica: 'Requisito da repactuação (art. 135).' })}
    </div>
    ${NUCLEO.campo({ nome: 'objeto', rotulo: 'Objeto completo', tipo: 'textarea', linhas: 2, valor: c.objeto })}
    <div class="btn-grupo mt">
      <button class="btn" type="submit">Salvar</button>
      <button class="btn btn-claro" type="button" data-acao="cancelar">Cancelar</button>
    </div>
  </form>`;

  const form = div.firstElementChild;
  alvo.appendChild(form);
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  form.querySelector('[data-acao="cancelar"]').addEventListener('click', () => form.remove());
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = new FormData(form);
    const corpo = { ...c, empresaId: c.empresaId };
    for (const [k, v] of f.entries()) corpo[k] = v;
    corpo.reformaEdificio = f.get('reformaEdificio') === 'on';
    corpo.deducaoExclusiva = f.get('deducaoExclusiva') === 'on';
    try {
      await NUCLEO.api('PUT', `/api/contratos/${c.id}`, corpo);
      NUCLEO.avisar('Contrato atualizado.');
      NUCLEO.rotear();
    } catch (err) { NUCLEO.avisar(err.message, true); }
  });
};

/* ---------------------------- eventos da folha -------------------------- */

document.addEventListener('click', async (ev) => {
  const t = ev.target.closest('[data-editar-contrato]');
  if (t && CONTRATO.atual) return CONTRATO.editar(CONTRATO.atual.autos);

  const imp = ev.target.closest('[data-importar-planilha]');
  if (imp) {
    const tipo = document.querySelector('[name="tipo-planilha"]').value;
    const conteudo = document.querySelector('[name="conteudo-planilha"]').value;
    const nome = document.querySelector('[name="nome-planilha"]').value;
    try {
      const r = await NUCLEO.api('POST', `/api/contratos/${imp.dataset.importarPlanilha}/planilhas`, { tipo, conteudo, nome });
      NUCLEO.avisar(`${r.linhas} linha(s) importada(s) · total ${NUCLEO.fmt.brl(r.total)}`);
      NUCLEO.rotear();
    } catch (e) { NUCLEO.avisar(e.message, true); }
    return;
  }

  const impc = ev.target.closest('[data-importar-cronograma]');
  if (impc) {
    const conteudo = document.querySelector('[name="conteudo-cron"]').value;
    try {
      const r = await NUCLEO.api('POST', `/api/contratos/${impc.dataset.importarCronograma}/planilhas`, { tipo: 'cronograma', conteudo });
      NUCLEO.avisar(`Cronograma importado: ${r.linhas} etapa(s).`);
      NUCLEO.rotear();
    } catch (e) { NUCLEO.avisar(e.message, true); }
    return;
  }

  const conf = ev.target.closest('[data-conferir-doc]');
  if (conf) {
    try {
      await NUCLEO.api('PUT', `/api/documentos/${conf.dataset.conferirDoc}`, { conferido: conf.dataset.valor === '1' });
      NUCLEO.rotear();
    } catch (e) { NUCLEO.avisar(e.message, true); }
    return;
  }

  const exc = ev.target.closest('[data-excluir-doc]');
  if (exc) {
    if (!confirm('Excluir este documento dos autos?')) return;
    try { await NUCLEO.api('DELETE', `/api/documentos/${exc.dataset.excluirDoc}`); NUCLEO.rotear(); }
    catch (e) { NUCLEO.avisar(e.message, true); }
    return;
  }

  const novo = ev.target.closest('[data-novo-doc]');
  if (novo && CONTRATO.atual) {
    const alvo = document.getElementById('folha-aba');
    const div = document.createElement('div');
    div.innerHTML = `<form class="folha" id="form-doc" style="margin-top:18px">
      <div class="rotulo mb">Juntar documento</div>
      <div class="grade grade-2">
        ${NUCLEO.campo({ nome: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: [
          { valor: 'contrato', rotulo: 'Contrato assinado' }, { valor: 'edital', rotulo: 'Edital e termo de referência' },
          { valor: 'proposta', rotulo: 'Proposta vencedora' }, { valor: 'bdi', rotulo: 'Planilha de BDI' },
          { valor: 'matriz', rotulo: 'Matriz de riscos' }, { valor: 'aditivo', rotulo: 'Aditivo' },
          { valor: 'medicao', rotulo: 'Boletim de medição' }, { valor: 'outro', rotulo: 'Outro' }] })}
        ${NUCLEO.campo({ nome: 'nome', rotulo: 'Nome do documento' })}
        ${NUCLEO.campo({ nome: 'referencia', rotulo: 'Referência (anexo, folha)' })}
        ${NUCLEO.campo({ nome: 'conferido', rotulo: 'Já conferido campo a campo', tipo: 'checkbox' })}
      </div>
      ${NUCLEO.campo({ nome: 'observacao', rotulo: 'Observação', tipo: 'textarea', linhas: 2 })}
      <div class="btn-grupo mt"><button class="btn" type="submit">Juntar</button>
      <button class="btn btn-claro" type="button" data-acao="cancelar">Cancelar</button></div>
    </form>`;
    const form = div.firstElementChild;
    alvo.appendChild(form);
    form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    form.querySelector('[data-acao="cancelar"]').addEventListener('click', () => form.remove());
    form.addEventListener('submit', async (ev2) => {
      ev2.preventDefault();
      const f = new FormData(form);
      try {
        await NUCLEO.api('POST', `/api/contratos/${CONTRATO.atual.id}/documentos`, {
          tipo: f.get('tipo'), nome: f.get('nome'), referencia: f.get('referencia'),
          observacao: f.get('observacao'), conferido: f.get('conferido') === 'on'
        });
        NUCLEO.avisar('Documento juntado aos autos.');
        NUCLEO.rotear();
      } catch (e) { NUCLEO.avisar(e.message, true); }
    });
    return;
  }

  const exp = ev.target.closest('[data-exportar-memoria]');
  if (exp && CONTRATO.atual) {
    const v = CONTRATO.atual.autos.verificacao;
    const linhas = [['Etapa', 'Formula', 'Substituicao', 'Resultado']]
      .concat(v.memoria.map((m) => [m.etapa, m.formula, m.substituicao, String(m.resultado)]));
    const csv = linhas.map((l) => l.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `memoria-${(CONTRATO.atual.autos.capa.numero || 'contrato').replace(/[^\w]+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
});
