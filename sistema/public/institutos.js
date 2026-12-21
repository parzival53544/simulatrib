'use strict';
/* =========================================================================
   Institutos — verificação, revisão, reajuste, repactuação e aditivo
   -------------------------------------------------------------------------
   Cada folha declara fato gerador, base legal, dados, cálculo, resultado e
   conclusão — na ordem em que o processo é instruído. Nenhuma delas mistura
   institutos: reajuste não prova desequilíbrio, repactuação não se aplica a
   obra comum, aditivo não consome limite que não é dele.

   Estado: tudo o que é digitado ou calculado fica guardado POR CONTRATO
   (INSTITUTOS.estado[id]) e as premissas da verificação vivem em
   CONTRATO.opcoes[id], para que trocar de aba ou de contrato não perca o
   que o operador acabou de informar.
   ========================================================================= */

const INSTITUTOS = window.INSTITUTOS = {};

INSTITUTOS.estado = INSTITUTOS.estado || {};

function est(id) {
  const k = String(id);
  if (!INSTITUTOS.estado[k]) INSTITUTOS.estado[k] = {};
  return INSTITUTOS.estado[k];
}

function guardar(id, tipo, dados, r) {
  est(id)[tipo] = { dados: dados || {}, r: r || null, calculado: true };
}

function foiCalculado(id, tipo) {
  const e = est(id)[tipo];
  return !!(e && e.calculado);
}

function resultado(id, tipo) {
  const e = est(id)[tipo];
  return e ? e.r : null;
}

function dadosDe(id, tipo) {
  const e = est(id)[tipo];
  return e ? e.dados || {} : {};
}

/* ------------------------- utilidades de folha -------------------------- */

function controlesVerificacao(v, id, tipo) {
  const prova = v.creditos.prova;
  const excecoes = (v.redutor.excecoes || []);
  const meta = NUCLEO.estado.meta;

  return `<div class="grade grade-3" style="gap:0 22px;align-items:end">
    ${NUCLEO.campo({ nome: 'anoRef', rotulo: 'Exercício de referência', tipo: 'select',
      valor: v.entrada.anoRef,
      opcoes: [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033].map((a) => ({ valor: a, rotulo: String(a) })),
      ajuda: { t: 'Exercício', d: 'A transição não é uma alíquota: é um calendário. Cada exercício tem CBS, IBS e ISS residual próprios.', ex: '2027: CBS 10,40 + IBS 0,10 + ISS 5,00.' } })}
    ${NUCLEO.campo({ nome: 'prova', rotulo: 'Prova da carga efetiva', tipo: 'select', valor: prova,
      opcoes: meta.provas.map((p) => ({ valor: p.chave, rotulo: p.nome })),
      ajuda: { t: 'Prova de créditos', d: 'Sem demonstração da carga efetiva e dos créditos, o sistema responde "inconclusivo" em vez de estimar. É a regra do roteiro: nunca inventar valor.', ex: 'Ausente → inconclusivo por falta de prova.' } })}
    ${NUCLEO.campo({ nome: 'marco', rotulo: 'Marco de corte', tipo: 'month', valor: v.entrada.marco,
      ajuda: { t: 'Marco', d: 'Só o que será executado a partir daqui entra na conta. Medição já faturada não se reabre por simulação.', ex: '2027-01 → saldo a executar a partir de janeiro de 2027.' } })}
  </div>
  <div class="quebra" style="margin:6px 0 14px">
    <button class="btn btn-pequeno" data-recalcular="${id}" data-tipo="${tipo}">Recalcular</button>
    <span class="mini mudo" style="align-self:center">Redutor afastado por: ${excecoes.length ? NUCLEO.esc(excecoes.join('; ')) : 'nenhuma exceção ativa'}</span>
  </div>`;
}

function blocoTrilha(v) {
  return `<div class="tarja ${v.trilha.chave === 'especial' ? 'tarja-mais' : v.trilha.chave === 'precificado' ? 'tarja-inconclusivo' : ''}" style="padding:12px 14px 12px 14px">
    <div class="rotulo">${NUCLEO.esc(v.trilha.nome)}</div>
    <p class="pequeno" style="margin:6px 0 8px">${NUCLEO.esc(v.trilha.motivo)} ${NUCLEO.esc(v.trilha.resumo)}</p>
    <ul class="lista-marcada">${v.trilha.base.map((b) => `<li class="mini">${NUCLEO.esc(b)}</li>`).join('')}</ul>
    <div class="mini mudo" style="margin-top:8px">${NUCLEO.esc(v.trilha.prazo)}</div>
  </div>`;
}

function blocoPlanos(v) {
  return NUCLEO.tabela(
    [{ rotulo: 'Plano' }, { rotulo: 'Valor', num: true }, { rotulo: 'Tratamento' }],
    [
      ['Direto — preço', `<span class="mono">${NUCLEO.fmt.brl(v.planos.direto.valor)}</span>`, 'Recomposição do T no BDI sobre o saldo. É o que altera o preço.'],
      ['Crédito de CBS/IBS', `<span class="mono">${NUCLEO.fmt.brl(-v.creditos.deltaSaldo)}</span>`, 'Deduzido do efeito direto quando há prova documental.'],
      ['Indireto — insumos', `<span class="mono">${NUCLEO.fmt.brl(v.planos.indireto.valor)}</span>`, 'Trilha separada: imprevisão e matriz de riscos. Nunca somado ao direto.'],
      ['Destinação', '<span class="mono">R$ 0,00</span>', 'Não altera preço. Importa ao ente que arrecada (arts. 372 e 473).']
    ], { ficha: true, fina: true });
}

function blocoConclusao(v, id, tipo) {
  return `
    <div class="veredito-texto">
      <h2>${NUCLEO.esc(v.veredito.titulo)}</h2>
      <p>${NUCLEO.esc(v.veredito.resumo)}</p>
      ${v.veredito.motivo ? `<p class="pequeno mudo">${NUCLEO.esc(v.veredito.motivo)}</p>` : ''}
      <p class="pequeno"><b>O que fazer:</b> ${NUCLEO.esc(v.veredito.acao)}</p>
      ${v.veredito.faltando ? `<div class="mt">${v.veredito.faltando.map((f) => NUCLEO.avisoLinha(NUCLEO.esc(f), 'alerta', 'falta')).join('')}</div>` : ''}
    </div>`;
}

function acoesParecer(id, tipo, rotulo) {
  return `<div class="btn-grupo">
    <button class="btn" data-parecer="${id}" data-tipo="${tipo}" data-formato="docx">Parecer em Word</button>
    <button class="btn btn-claro" data-parecer="${id}" data-tipo="${tipo}" data-formato="pdf">Parecer em PDF</button>
    <a class="btn btn-fantasma" href="#/contrato/${id}/parecer">Ver pareceres emitidos</a>
  </div>`;
}

/* --------------------------- verificação -------------------------------- */

NUCLEO.aba('verificacao', {
  rotulo: 'Verificação', grupo: 'institutos',
  render: async ({ id, autos }) => {
    const v = autos.verificacao;
    const c = autos.capa;

    return NUCLEO.folha(`
      ${NUCLEO.secao('01', 'Conclusão', `
        <div class="veredito-bloco">
          ${blocoConclusao(v, id, 'verificacao')}
          <div>${NUCLEO.carimbo(v.veredito.chave, `${v.pleito.valor >= 0 ? '+' : ''}${NUCLEO.fmt.brl(v.pleito.valor, 0)}`, `${NUCLEO.fmt.pct(v.pleito.percentual, 2)} do saldo`)}</div>
        </div>
        <div class="metricas" style="margin-top:22px">
          <div><div class="num-rotulo">T original</div><div class="num-medio">${NUCLEO.fmt.pctp(v.carga.tAntes, 4)}</div><div class="mini mudo">equação da proposta</div></div>
          <div><div class="num-rotulo">T no novo regime</div><div class="num-medio">${NUCLEO.fmt.pctp(v.carga.tDepois, 4)}</div><div class="mini mudo">${NUCLEO.esc(c.regimeNome || '')}</div></div>
          <div><div class="num-rotulo">Fator de preço</div><div class="num-medio ${fmt2(v.carga.fatorPreco)}">${NUCLEO.fmt.pct(v.carga.fatorPreco, 3)}</div><div class="mini mudo">(1−T antes) ÷ (1−T depois)</div></div>
          <div><div class="num-rotulo">Efeito líquido</div><div class="num-medio ${fmt2(v.pleito.percentual)}">${NUCLEO.fmt.brl(v.pleito.valor)}</div><div class="mini mudo">sobre saldo de ${NUCLEO.fmt.brlCurto(v.entrada.saldo)}</div></div>
        </div>
        ${NUCLEO.explica('Por que não se compara alíquota', 'Comparar PIS/COFINS de 3,65% com CBS de 10,40% é o erro que o sistema existe para impedir. O que importa é a carga efetiva sobre a receita, depois dos créditos, sobre o saldo que ainda será executado.', 'T de 8,65% para 15,50% não significa +6,85% de preço: o fator é (1−0,0865)/(1−0,1550) − 1 = +8,11%.')}
      `)}

      ${NUCLEO.secao('02', 'Trilha jurídica', blocoTrilha(v), { sub: 'A data decide o procedimento; o cálculo decide o mérito. Nenhum dos dois basta sozinho.' })}

      ${NUCLEO.secao('03', 'Os três planos, separados', `
        ${blocoPlanos(v)}
        ${NUCLEO.explica('Três planos que não se somam', 'O efeito direto muda o preço. O indireto muda o custo dos insumos e vai para a trilha da imprevisão. A destinação diz quem recebe a arrecadação e não altera o preço. Somar os três é o erro que infla pleito.', 'Direto R$ 17.050 − crédito R$ 22.302 = −R$ 5.253. Indireto e destinação ficam fora desse número.')}
      `)}

      ${NUCLEO.secao('04', 'Redutor e crédito', `
        <div class="grade grade-2" style="gap:0 34px">
          ${NUCLEO.ficha([
            ['Ente contratante', NUCLEO.esc(v.redutor.esferaNome)],
            ['Tem direito ao redutor', v.redutor.temDireito ? 'sim' : 'não'],
            ['Redutor aplicado', v.redutor.aplica ? `${NUCLEO.fmt.pctp(v.redutor.redutorPct, 2)}` : 'não aplicado'],
            ['CBS cheia → reduzida', `${NUCLEO.fmt.pctp(v.redutor.cbsCheia, 4)} → ${NUCLEO.fmt.pctp(v.redutor.cbsReduzida, 4)}`]
          ])}
          ${NUCLEO.ficha([
            ['Motivo', NUCLEO.esc(v.redutor.motivo)],
            ['Alíquota de crédito antes', NUCLEO.fmt.pctp(v.creditos.aliquotaAntes, 4)],
            ['Alíquota de crédito depois', NUCLEO.fmt.pctp(v.creditos.aliquotaDepois, 4)],
            ['Aproveitamento declarado', NUCLEO.fmt.pctp(v.creditos.aproveitamento, 2)]
          ])}
        </div>
        ${NUCLEO.explica('Redutor das compras públicas', 'Administração direta, autarquias e fundações compram com CBS reduzida. Empresa estatal e comprador privado não. Há exceções legais — compra presencial com dispensa, fornecedor do Simples/MEI e operação com alíquota uniforme.', '10,40% × (1 − 39,70%) = 6,2712%. A leitura sobre 10,50% daria 6,33% — premissa a confirmar.')}
      `)}

      ${NUCLEO.secao('05', 'Premissas do cálculo', `
        ${controlesVerificacao(v, id, 'verificacao')}
        ${NUCLEO.ficha([
          ['Materialidade aplicada', `${NUCLEO.fmt.brl(v.materialidade.limiteRs)} — ${NUCLEO.esc(v.materialidade.criterio)}`],
          ['Supera materialidade', v.materialidade.supera ? 'sim' : 'não'],
          ['Parâmetros', `versão ${v.entrada.paramsVersao} · exercício ${v.entrada.anoRef}`],
          ['Saldo', `${NUCLEO.fmt.brl(v.entrada.saldo)} ${v.entrada.saldoDeclarado ? '(declarado)' : `(rateado: ${v.entrada.mesesRestantes} de ${v.entrada.prazoMeses} meses)`}`]
        ])}
      `, { sub: 'Materialidade organiza a triagem; não extingue direito. Abaixo dela, o sistema diz "sem desequilíbrio neste exercício" — não "sem direito".' })}

      ${NUCLEO.secao('06', 'Pendências de instrução', `
        ${v.pendencias.length ? `<ul class="lista-limpa">${v.pendencias.map((p) => `<li>${NUCLEO.esc(p)}</li>`).join('')}</ul>`
          : NUCLEO.avisoLinha('Nenhuma pendência registrada para concluir esta verificação.', 'ok', '✓')}
      `)}

      ${NUCLEO.secao('07', 'Emitir', `
        ${acoesParecer(id, 'verificacao')}
        <div class="mini mudo mt">O parecer sai com identificação, trilha, premissas, memória de cálculo, resultado, limites e campos de assinatura. É minuta técnica de apoio, não parecer jurídico.</div>
      `)}
    `);
  }
});

function fmt2(v) { return Number(v) > 0 ? 'positivo' : Number(v) < 0 ? 'negativo' : ''; }

/* ----------------------------- revisão ---------------------------------- */

NUCLEO.aba('revisao', {
  rotulo: 'Revisão', grupo: 'institutos',
  render: async ({ id, autos }) => {
    const v = autos.verificacao;
    const d = dadosDe(id, 'revisao');

    return NUCLEO.folha(`
      ${NUCLEO.secao('01', 'Fato gerador', `
        <p class="pequeno">A revisão exige fato superveniente que altere a equação original. Na reforma do consumo, o fato é a alteração da carga tributária efetiva — comprovada, não presumida pela alíquota nominal.</p>
        <div class="grade grade-2">
          ${NUCLEO.campo({ nome: 'fatoGerador', rotulo: 'Fato gerador', tipo: 'textarea', linhas: 2,
            valor: d.fatoGerador || 'Alteração da carga tributária efetiva pela entrada em vigor da CBS em 01/01/2027, com extinção de PIS/COFINS e IBS em fase de teste.',
            ajuda: { t: 'Fato gerador', d: 'Descreva o acontecimento e sua data. É o que a Administração examina primeiro: sem fato, não há revisão — há reajuste ou nada.', ex: 'Entrada em vigor da CBS em 01/01/2027, com extinção de PIS/COFINS.' } })}
          ${NUCLEO.campo({ nome: 'dataFato', rotulo: 'Data do fato', tipo: 'date', valor: d.dataFato || '2027-01-01',
            ajuda: { t: 'Data do fato', d: 'Marco a partir do qual o novo regime se aplica. Só o saldo executado depois dele entra na conta.', ex: '01/01/2027' } })}
        </div>
        <div class="mt">
          ${NUCLEO.avisoLinha('Base legal: CF art. 37, XXI; Lei 14.133/2021, art. 124, II, "d" e art. 134; LC 214/2025, arts. 373 a 377 quando a proposta é anterior a 16/01/2025.', '', 'base')}
          ${NUCLEO.avisoLinha('Trilha aplicável neste contrato: ' + NUCLEO.esc(v.trilha.nome) + ' — ' + NUCLEO.esc(v.trilha.motivo), 'alerta', 'trilha')}
        </div>
      `)}

      ${NUCLEO.secao('02', 'Cálculo da revisão', `
        <div class="veredito-bloco">
          ${blocoConclusao(v, id, 'revisao')}
          <div>${NUCLEO.carimbo(v.veredito.chave, `${v.pleito.valor >= 0 ? '+' : ''}${NUCLEO.fmt.brl(v.pleito.valor, 0)}`, `${NUCLEO.fmt.pct(v.pleito.percentual, 2)} do saldo`)}</div>
        </div>
        <div class="mt">${blocoPlanos(v)}</div>
      `)}

      ${NUCLEO.secao('03', 'Premissas e prova', `
        ${controlesVerificacao(v, id, 'revisao')}
        ${NUCLEO.ficha([
          ['Prova da carga efetiva', NUCLEO.esc(v.creditos.provaNome)],
          ['O que a prova precisa mostrar', NUCLEO.esc(v.creditos.provaObs)],
          ['Crédito deduzido do pleito', `${NUCLEO.fmt.brl(v.creditos.deltaSaldo)} ${v.pleito.deduziu ? '(deduzido)' : '(não deduzido)'}`],
          ['Materialidade', NUCLEO.fmt.brl(v.materialidade.limiteRs)]
        ])}
      `)}

      ${NUCLEO.secao('04', 'Contraditório e prazos', `
        <ul class="lista-marcada">
          <li class="pequeno">${NUCLEO.esc(v.trilha.prazo)}</li>
          <li class="pequeno">Na revisão para menos, a manifestação da contratada é obrigatória antes da decisão (art. 375 da LC 214/2025, na trilha especial).</li>
          <li class="pequeno">Indeferimento também exige fundamentação numérica, não apenas formal.</li>
          <li class="pequeno">Pedido deve ser formulado na vigência e antes de eventual prorrogação, quando a trilha for a especial.</li>
        </ul>
      `)}

      ${NUCLEO.secao('05', 'Emitir parecer de revisão', acoesParecer(id, 'revisao'))}
    `);
  }
});

/* ----------------------------- reajuste --------------------------------- */

NUCLEO.aba('reajuste', {
  rotulo: 'Reajuste', grupo: 'institutos',
  render: async ({ id, autos }) => {
    const c = autos.contrato;
    const indices = NUCLEO.estado.meta.indices;
    const r = resultado(id, 'reajuste');
    const d = dadosDe(id, 'reajuste');
    const atual = {
      indice: d.indice || c.indiceReajuste || 'incc',
      dataBase: d.dataBase || c.dataBaseReajuste || c.dataProposta,
      dataReajuste: d.dataReajuste || '2027-01-01',
      indiceBase: d.indiceBase != null ? d.indiceBase : 100,
      indiceAtual: d.indiceAtual != null ? d.indiceAtual : 108,
      valorBase: d.valorBase != null ? d.valorBase : autos.capa.saldo
    };

    const form = `<div class="grade grade-3">
      ${NUCLEO.campo({ nome: 'indice', rotulo: 'Índice pactuado', tipo: 'select', valor: atual.indice,
        opcoes: indices.map((i) => ({ valor: i.id, rotulo: i.nome })),
        ajuda: { t: 'Índice', d: 'O edital define o índice e a data-base. Sem índice pactuado, não há reajuste — há revisão.', ex: 'INCC-DI para obras; IPCA para despesas em geral.' } })}
      ${NUCLEO.campo({ nome: 'dataBase', rotulo: 'Data-base', tipo: 'date', valor: atual.dataBase,
        ajuda: { t: 'Data-base', d: 'Vinculada à data do orçamento estimado. É dela que corre o prazo de doze meses.', ex: 'Orçamento de 01/10/2024 → primeiro reajuste em 01/10/2025.' } })}
      ${NUCLEO.campo({ nome: 'dataReajuste', rotulo: 'Data do reajuste', tipo: 'date', valor: atual.dataReajuste })}
      ${NUCLEO.campo({ nome: 'indiceBase', rotulo: 'Número-índice na data-base', tipo: 'number', passo: '0.0001', valor: atual.indiceBase,
        ajuda: { t: 'Número-índice', d: 'O valor do índice na data-base e na data do reajuste. Não é a variação percentual: é o número publicado.', ex: 'INCC 100 em 10/2024 e 108 em 10/2026.' } })}
      ${NUCLEO.campo({ nome: 'indiceAtual', rotulo: 'Número-índice atual', tipo: 'number', passo: '0.0001', valor: atual.indiceAtual })}
      ${NUCLEO.campo({ nome: 'valorBase', rotulo: 'Valor a reajustar (R$)', tipo: 'number', passo: '0.01', valor: atual.valorBase,
        ajuda: { t: 'Valor a reajustar', d: 'Em regra, o saldo ainda não executado. Reajustar medição já paga é erro de conta.', ex: 'Saldo de R$ 555.303,93' } })}
    </div>
    <div class="btn-grupo">
      <button class="btn" data-calcular-reajuste="${id}">Calcular reajuste</button>
      <button class="btn btn-claro" data-parecer="${id}" data-tipo="reajuste" data-formato="docx">Parecer em Word</button>
      <button class="btn btn-claro" data-parecer="${id}" data-tipo="reajuste" data-formato="pdf">Parecer em PDF</button>
    </div>`;

    const resultadoBloco = r ? `
      ${NUCLEO.secao('02', 'Resultado', `
        <div class="veredito-bloco">
          <div class="veredito-texto">
            <h2>${r.aplicavel ? `Reajuste de ${NUCLEO.fmt.pct(r.deltaPct, 2)}` : 'Reajuste não aplicável'}</h2>
            <p>${NUCLEO.esc(r.conclusao)}</p>
            <p class="pequeno mudo">Intervalo de ${r.meses} meses desde a data-base; mínimo de ${r.periodicidade} meses (Lei 10.192/2001, art. 2º).</p>
          </div>
          <div>${NUCLEO.carimbo(r.aplicavel ? 'info' : 'inconclusivo', NUCLEO.fmt.brl(r.novoValor, 0), r.aplicavel ? `+${NUCLEO.fmt.brl(r.delta, 0)}` : 'sem efeito', r.aplicavel ? 'Reajuste aplicável' : 'Reajuste não aplicável')}</div>
        </div>
        <div class="metricas" style="margin-top:20px">
          <div><div class="num-rotulo">Valor base</div><div class="num-medio">${NUCLEO.fmt.brl(r.valorBase)}</div></div>
          <div><div class="num-rotulo">Fator</div><div class="num-medio">${NUCLEO.fmt.fator(r.fator)}</div></div>
          <div><div class="num-rotulo">Novo valor</div><div class="num-medio">${NUCLEO.fmt.brl(r.novoValor)}</div></div>
          <div><div class="num-rotulo">Efeito</div><div class="num-medio">${NUCLEO.fmt.brl(r.delta)}</div></div>
        </div>
        ${r.alertas.length ? `<div class="mt">${r.alertas.map((a) => NUCLEO.avisoLinha(NUCLEO.esc(a), 'alerta', '!')).join('')}</div>` : ''}
      `)}
      ${NUCLEO.secao('03', 'Memória e base legal', `
        ${NUCLEO.tabela([{ rotulo: 'Etapa' }, { rotulo: 'Fórmula' }, { rotulo: 'Substituição' }, { rotulo: 'Resultado', num: true }],
          r.memoria.map((m) => [NUCLEO.esc(m.etapa), `<span class="mono mini">${NUCLEO.esc(m.formula)}</span>`, `<span class="mono mini mudo">${NUCLEO.esc(m.substituicao)}</span>`, `<span class="mono">${m.tipo === 'pct' ? NUCLEO.fmt.pct(m.resultado, 3) : m.tipo === 'fator' ? NUCLEO.fmt.fator(m.resultado) : NUCLEO.fmt.brl(m.resultado)}</span>`]),
          { fina: true, ficha: true })}
        <ul class="lista-marcada mt">${r.base.map((b) => `<li class="mini">${NUCLEO.esc(b.norma)} — ${NUCLEO.esc(b.uso)}</li>`).join('')}</ul>
        <div class="mini mudo mt">Formalização por apostilamento (art. 136, I), dispensada a celebração de termo aditivo.</div>
      `)}` : '';

    return NUCLEO.folha(`
      ${NUCLEO.secao('01', 'Dados do reajuste', form, {
        sub: 'Reajuste não exige prova de desequilíbrio: é aplicação automática do índice pactuado sobre as parcelas futuras.'
      })}
      ${resultadoBloco}
    `);
  }
});

/* ---------------------------- repactuação ------------------------------- */

NUCLEO.aba('repactuacao', {
  rotulo: 'Repactuação', grupo: 'institutos',
  render: async ({ id, autos }) => {
    const c = autos.contrato;
    const r = resultado(id, 'repactuacao');
    const d = dadosDe(id, 'repactuacao');
    const tipoSel = d.tipoObjeto || c.tipo;
    const elegivel = tipoSel === 'servico_continuado';

    const form = `<div class="grade grade-3">
      ${NUCLEO.campo({ nome: 'tipoObjeto', rotulo: 'Enquadramento do objeto', tipo: 'select', valor: d.tipoObjeto || c.tipo,
        opcoes: NUCLEO.estado.meta.tiposObjeto.map((t) => ({ valor: t.id, rotulo: t.nome })),
        ajuda: { t: 'Enquadramento', d: 'Repactuação só cabe em serviço continuado com dedicação exclusiva ou predominância de mão de obra. Em obra comum, o caminho é reajuste ou revisão.', ex: 'Limpeza urbana com dedicação exclusiva → cabe. Reforma de escola → não cabe.' } })}
      ${NUCLEO.campo({ nome: 'dataBaseRep', rotulo: 'Data-base da categoria (CCT)', tipo: 'date', valor: d.dataBaseRep || c.dataBaseReajuste })}
      ${NUCLEO.campo({ nome: 'dataRep', rotulo: 'Data do pedido', tipo: 'date', valor: d.dataRep || '2027-01-01' })}
    </div>
    ${!elegivel ? NUCLEO.avisoLinha('O contrato não está marcado como serviço com dedicação exclusiva de mão de obra. Se for o caso, marque em Dados → editar contrato; se não for, use reajuste ou revisão.', 'alerta', '!') : ''}
    ${r && r.itens && r.itens.length ? `
      <div class="mt"><div class="rotulo mb">Itens da planilha de custos</div>
      ${NUCLEO.tabela([{ rotulo: 'Item' }, { rotulo: 'Valor', num: true }, { rotulo: 'Variação CCT %' }, { rotulo: 'Elegível' }, { rotulo: 'Efeito', num: true }],
        r.itens.map((i, k) => [
          `<span class="pequeno">${NUCLEO.esc(i.descricao)}</span>`,
          `<span class="mono">${NUCLEO.fmt.brl(i.valor)}</span>`,
          `<input class="campo-entrada mono" style="width:90px" type="number" step="0.01" value="${i.variacaoPct}" data-item-rep="${k}">`,
          `<input type="checkbox" data-item-elegivel="${k}" ${i.elegivel ? 'checked' : ''} style="width:16px;height:16px;accent-color:#3d63f5">`,
          `<span class="mono">${NUCLEO.fmt.brl(i.efeito)}</span>`
        ]), { fina: true })}</div>` : ''}
    <div class="btn-grupo mt">
      <button class="btn" data-calcular-repactuacao="${id}">Calcular repactuação</button>
      <button class="btn btn-claro" data-parecer="${id}" data-tipo="repactuacao" data-formato="docx">Parecer em Word</button>
      <button class="btn btn-claro" data-parecer="${id}" data-tipo="repactuacao" data-formato="pdf">Parecer em PDF</button>
    </div>`;

    const resultadoBloco = r && foiCalculado(id, 'repactuacao') ? `
      ${NUCLEO.secao('02', 'Resultado', `
        <div class="veredito-bloco">
          <div class="veredito-texto">
            <h2>${r.aplicavel ? `Repactuação de ${NUCLEO.fmt.pct(r.deltaPct, 2)}` : 'Repactuação não aplicável'}</h2>
            <p>${NUCLEO.esc(r.conclusao)}</p>
            <p class="pequeno mudo">${NUCLEO.esc(r.retro)}</p>
          </div>
          <div>${NUCLEO.carimbo(r.aplicavel ? 'info' : 'inconclusivo', NUCLEO.fmt.brl(r.totalNovo, 0), r.aplicavel ? `+${NUCLEO.fmt.brl(r.totalEfeito, 0)}` : 'sem efeito', r.aplicavel ? 'Repactuação aplicável' : 'Repactuação não aplicável')}</div>
        </div>
        ${r.alertas.length ? `<div class="mt">${r.alertas.map((a) => NUCLEO.avisoLinha(NUCLEO.esc(a), 'alerta', '!')).join('')}</div>` : ''}
      `)}
      ${NUCLEO.secao('03', 'Memória e base legal', `
        ${NUCLEO.tabela([{ rotulo: 'Etapa' }, { rotulo: 'Fórmula' }, { rotulo: 'Substituição' }, { rotulo: 'Resultado', num: true }],
          r.memoria.map((m) => [NUCLEO.esc(m.etapa), `<span class="mono mini">${NUCLEO.esc(m.formula)}</span>`, `<span class="mono mini mudo">${NUCLEO.esc(m.substituicao)}</span>`, `<span class="mono">${m.tipo === 'pct' ? NUCLEO.fmt.pct(m.resultado, 3) : NUCLEO.fmt.brl(m.resultado)}</span>`]),
          { fina: true, ficha: true })}
        <ul class="lista-marcada mt">${r.base.map((b) => `<li class="mini">${NUCLEO.esc(b.norma)} — ${NUCLEO.esc(b.uso)}</li>`).join('')}</ul>
      `)}` : '';

    return NUCLEO.folha(`
      ${NUCLEO.secao('01', 'Dados da repactuação', form, {
        sub: 'Recomposição analítica item a item, vinculada à data-base da categoria. Retroage à data-base.'
      })}
      ${resultadoBloco}
    `);
  }
});

/* ------------------------------- aditivo -------------------------------- */

NUCLEO.aba('aditivo', {
  rotulo: 'Aditivo', grupo: 'institutos',
  render: async ({ id, autos }) => {
    const c = autos.contrato;
    const r = resultado(id, 'aditivo');
    const d = dadosDe(id, 'aditivo');

    const form = `<div class="grade grade-3">
      ${NUCLEO.campo({ nome: 'tipoAditivo', rotulo: 'Tipo de alteração', tipo: 'select', valor: d.tipoAditivo,
        opcoes: NUCLEO.estado.meta.tiposAditivo.map((t) => ({ valor: t.id, rotulo: t.nome })),
        ajuda: { t: 'Tipo de aditivo', d: 'Acréscimo e supressão consomem o limite de 25% (50% em reforma de edifício). Alteração qualitativa e prorrogação não consomem, mas exigem justificativa.', ex: 'Acréscimo de 12% em obra nova → consome 12 dos 25 pontos.' } })}
      ${NUCLEO.campo({ nome: 'valorAditivo', rotulo: 'Valor do aditivo (R$)', tipo: 'number', passo: '0.01', valor: d.valorAditivo != null ? d.valorAditivo : 0 })}
      ${NUCLEO.campo({ nome: 'valorInicialAtualizado', rotulo: 'Valor inicial atualizado (R$)', tipo: 'number', passo: '0.01', valor: d.valorInicialAtualizado != null ? d.valorInicialAtualizado : c.valorInicial,
        ajuda: { t: 'Base do limite', d: 'O limite é medido sobre o valor inicial atualizado — não sobre o saldo nem sobre o valor já aditivado. Confundir a base é o erro que estoura o teto sem ninguém perceber.', ex: 'Contrato de R$ 1.000.000 → limite de R$ 250.000, mesmo que o saldo seja R$ 400.000.' } })}
      ${NUCLEO.campo({ nome: 'aditivosAnteriores', rotulo: 'Aditivos anteriores (R$)', tipo: 'number', passo: '0.01', valor: d.aditivosAnteriores != null ? d.aditivosAnteriores : c.aditivosAnteriores })}
      ${NUCLEO.campo({ nome: 'reformaEdificio', rotulo: 'Reforma de edifício ou equipamento', tipo: 'checkbox', valor: d.reformaEdificio != null ? d.reformaEdificio : c.reformaEdificio, dica: 'Libera 50% para acréscimo (art. 125).' })}
    </div>
    <div class="btn-grupo">
      <button class="btn" data-calcular-aditivo="${id}">Verificar limite</button>
      <button class="btn btn-claro" data-parecer="${id}" data-tipo="aditivo" data-formato="docx">Parecer em Word</button>
      <button class="btn btn-claro" data-parecer="${id}" data-tipo="aditivo" data-formato="pdf">Parecer em PDF</button>
    </div>`;

    const resultadoBloco = r ? `
      ${NUCLEO.secao('02', 'Limite legal', `
        <div class="veredito-bloco">
          <div class="veredito-texto">
            <h2>${r.bloqueado ? 'Aditivo não pode ser formalizado' : `Aditivo de ${NUCLEO.fmt.pct(r.pctDepois, 2)} acumulado`}</h2>
            <p>${NUCLEO.esc(r.conclusao)}</p>
            <p class="pequeno mudo">Limite aplicável: ${NUCLEO.fmt.pctp(r.limite, 0)} sobre o valor inicial atualizado.</p>
          </div>
          <div>${NUCLEO.carimbo(r.bloqueado ? 'mais' : 'info', NUCLEO.fmt.pct(r.pctDepois, 2), r.bloqueado ? 'acima do limite' : `de ${r.limite}%`, r.bloqueado ? 'Aditivo acima do limite' : 'Aditivo dentro do limite')}</div>
        </div>
        <div class="metricas" style="margin-top:20px">
          <div><div class="num-rotulo">Base do limite</div><div class="num-medio">${NUCLEO.fmt.brlCurto(r.valorInicialAtualizado)}</div></div>
          <div><div class="num-rotulo">Limite em reais</div><div class="num-medio">${NUCLEO.fmt.brlCurto(r.limiteRs)}</div></div>
          <div><div class="num-rotulo">Acumulado</div><div class="num-medio">${NUCLEO.fmt.brlCurto(r.acumuladoDepois)}</div></div>
          <div><div class="num-rotulo">Disponível antes</div><div class="num-medio">${NUCLEO.fmt.brlCurto(r.disponivel)}</div></div>
        </div>
        ${r.impedimentos.length ? `<div class="mt">${r.impedimentos.map((x) => NUCLEO.avisoLinha(NUCLEO.esc(x), 'erro', '✕')).join('')}</div>` : ''}
        ${r.alertas.length ? `<div class="mt">${r.alertas.map((x) => NUCLEO.avisoLinha(NUCLEO.esc(x), 'alerta', '!')).join('')}</div>` : ''}
      `)}
      ${NUCLEO.secao('03', 'Memória e base legal', `
        ${NUCLEO.tabela([{ rotulo: 'Etapa' }, { rotulo: 'Fórmula' }, { rotulo: 'Substituição' }, { rotulo: 'Resultado', num: true }],
          r.memoria.map((m) => [NUCLEO.esc(m.etapa), `<span class="mono mini">${NUCLEO.esc(m.formula)}</span>`, `<span class="mono mini mudo">${NUCLEO.esc(m.substituicao)}</span>`, `<span class="mono">${m.tipo === 'pct' ? NUCLEO.fmt.pct(m.resultado, 3) : NUCLEO.fmt.brl(m.resultado)}</span>`]),
          { fina: true, ficha: true })}
        <ul class="lista-marcada mt">${r.base.map((b) => `<li class="mini">${NUCLEO.esc(b.norma)} — ${NUCLEO.esc(b.uso)}</li>`).join('')}</ul>
      `)}` : '';

    return NUCLEO.folha(`
      ${NUCLEO.secao('01', 'Dados do aditivo', form, { sub: 'O limite é travado no cálculo: acréscimo acima do teto é nulo, e o sistema avisa antes de o gestor assinar.' })}
      ${resultadoBloco}
    `);
  }
});

/* ------------------------------- parecer -------------------------------- */

NUCLEO.aba('parecer', {
  rotulo: 'Pareceres', grupo: 'saida',
  render: async ({ id, autos }) => {
    const emitidos = autos.instrucao.pareceres || [];
    const tipos = NUCLEO.estado.meta.institutos;

    return NUCLEO.folha(`
      ${NUCLEO.secao('01', 'Emitir documento', `
        <p class="pequeno" style="max-width:70ch">O parecer é montado a partir dos dados desta análise: identificação das partes, objeto, fato gerador e base legal, premissas com versão dos parâmetros, memória resumida, resultado, limites e campos de assinatura. Sai em .docx e .pdf com o mesmo conteúdo.</p>
        <div class="grade grade-2 mt">
          ${tipos.filter((t) => t.id !== 'verificacao').map((t) => `
            <div class="mini-card" style="padding:16px 18px">
              <div class="forte pequeno">${NUCLEO.esc(t.rotulo)}</div>
              <div class="mini mudo" style="margin:4px 0 12px">${NUCLEO.esc(t.base)}</div>
              <div class="btn-grupo">
                <button class="btn btn-claro btn-pequeno" data-parecer="${id}" data-tipo="${t.id}" data-formato="docx">Word</button>
                <button class="btn btn-claro btn-pequeno" data-parecer="${id}" data-tipo="${t.id}" data-formato="pdf">PDF</button>
              </div>
            </div>`).join('')}
        </div>
        <div class="mt">${NUCLEO.avisoLinha('Documento é minuta técnica de apoio: não substitui parecer jurídico, apuração fiscal nem decisão da autoridade competente.', 'alerta', '!')}</div>
      `)}

      ${NUCLEO.secao('02', 'Emitidos neste contrato', `
        ${emitidos.length ? NUCLEO.tabela(
          [{ rotulo: 'Documento' }, { rotulo: 'Tipo' }, { rotulo: 'Emitido em' }],
          emitidos.map((p) => [NUCLEO.esc(p.titulo), `<span class="pequeno">${NUCLEO.esc(p.tipo)}</span>`, `<span class="mono pequeno">${NUCLEO.fmt.dataHora(p.criadoEm)}</span>`]),
          { fina: true, ficha: true }
        ) : NUCLEO.vazio('Nenhum parecer emitido', 'Cada emissão fica registrada na trilha de auditoria, com tipo, data e autor.')}
      `, { sub: 'O registro da emissão é o que sustenta a juntada aos autos.' })}
    `);
  }
});

/* ------------------------------ ações ----------------------------------- */

async function baixarParecer(id, tipo, formato, extras) {
  NUCLEO.avisar('Gerando documento…');
  const r = await fetch(`/api/contratos/${id}/parecer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ tipo, formato, ...(extras || {}) })
  });
  if (!r.ok) {
    const t = await r.text();
    let msg = 'Falha ao gerar o documento.';
    try { msg = JSON.parse(t).erro || msg; } catch { /* mantém */ }
    throw new Error(msg);
  }
  const blob = await r.blob();
  const disp = r.headers.get('Content-Disposition') || '';
  const nome = (disp.match(/filename="([^"]+)"/) || [])[1] || `parecer.${formato}`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  a.click();
  URL.revokeObjectURL(a.href);
  NUCLEO.avisar('Documento gerado.');
}

function valoresDaAba() {
  const v = {};
  document.querySelectorAll('#folha-aba [name]').forEach((el) => {
    if (el.type === 'checkbox') v[el.name] = el.checked;
    else v[el.name] = el.value;
  });
  return v;
}

/* Premissas usadas na verificação/revisão deste contrato — vão para a URL
   do prontuário e para o parecer, para que tela e documento contem a mesma
   história. */
function opcoesContrato(id) {
  const o = (CONTRATO.opcoes && CONTRATO.opcoes[String(id)]) || {};
  return { ...o };
}

function salvarOpcoes(id, v) {
  if (!CONTRATO.opcoes) CONTRATO.opcoes = {};
  CONTRATO.opcoes[String(id)] = {
    anoRef: Number(v.anoRef) || 2027,
    prova: v.prova || undefined,
    marco: v.marco || undefined
  };
}

document.addEventListener('click', async (ev) => {
  const par = ev.target.closest('[data-parecer]');
  if (par) {
    const id = par.dataset.parecer;
    const tipo = par.dataset.tipo;
    const extras = { opcoes: opcoesContrato(id) };
    if (tipo === 'revisao') {
      const v = valoresDaAba();
      if (v.fatoGerador) extras.fatoGerador = v.fatoGerador;
      if (v.dataFato) extras.dataFato = v.dataFato;
    }
    if (tipo === 'reajuste') {
      const e = est(id).reajuste;
      if (e && e.dados) extras.opcoes = { ...extras.opcoes, ...e.dados };
    }
    if (tipo === 'repactuacao') {
      const e = est(id).repactuacao;
      if (e && e.dados) extras.opcoes = { ...extras.opcoes, ...e.dados };
      if (e && e.r && e.r.itens) extras.opcoes = { ...extras.opcoes, itens: e.r.itens };
    }
    if (tipo === 'aditivo') {
      const e = est(id).aditivo;
      if (e && e.dados) extras.opcoes = { ...extras.opcoes, ...e.dados };
    }
    try { await baixarParecer(id, tipo, par.dataset.formato, extras); }
    catch (e) { NUCLEO.avisar(e.message, true); }
    return;
  }

  /* Recalcular verificação/revisão: persiste as premissas escolhidas e
     recarrega o prontuário com elas. Antes, o POST era descartado no
     rotear() seguinte e o formulário voltava aos valores padrão. */
  const rec = ev.target.closest('[data-recalcular]');
  if (rec) {
    const id = rec.dataset.recalcular;
    const v = valoresDaAba();
    salvarOpcoes(id, v);
    NUCLEO.avisar('Premissas aplicadas ao cálculo.');
    NUCLEO.rotear();
    return;
  }

  const cr = ev.target.closest('[data-calcular-reajuste]');
  if (cr) {
    const id = cr.dataset.calcularReajuste;
    const v = valoresDaAba();
    const dados = {
      indice: v.indice, dataBase: v.dataBase, dataReajuste: v.dataReajuste,
      indiceBase: Number(v.indiceBase), indiceAtual: Number(v.indiceAtual), valorBase: Number(v.valorBase)
    };
    try {
      const r = await NUCLEO.api('POST', `/api/contratos/${id}/reajuste`, { opcoes: dados });
      guardar(id, 'reajuste', dados, r);
      NUCLEO.rotear();
    } catch (e) { NUCLEO.avisar(e.message, true); }
    return;
  }

  const cp = ev.target.closest('[data-calcular-repactuacao]');
  if (cp) {
    const id = cp.dataset.calcularRepactuacao;
    const v = valoresDaAba();
    const itens = [];
    document.querySelectorAll('[data-item-rep]').forEach((el) => {
      const k = Number(el.dataset.itemRep);
      itens[k] = { variacaoPct: Number(el.value) };
    });
    document.querySelectorAll('[data-item-elegivel]').forEach((el) => {
      const k = Number(el.dataset.itemElegivel);
      itens[k] = { ...(itens[k] || {}), elegivel: el.checked };
    });
    const anterior = resultado(id, 'repactuacao');
    const base = (anterior && anterior.itens) || [];
    const dados = { tipoObjeto: v.tipoObjeto, dataBase: v.dataBaseRep, dataRepactuacao: v.dataRep };
    try {
      const r = await NUCLEO.api('POST', `/api/contratos/${id}/repactuacao`, {
        opcoes: {
          tipoObjeto: dados.tipoObjeto, dataBase: dados.dataBase, dataRepactuacao: dados.dataRepactuacao,
          itens: base.map((i, k) => ({
            descricao: i.descricao, grupo: i.grupo, valor: i.valor,
            variacaoPct: itens[k] && itens[k].variacaoPct != null ? itens[k].variacaoPct : i.variacaoPct,
            elegivel: itens[k] && itens[k].elegivel != null ? itens[k].elegivel : i.elegivel
          }))
        }
      });
      guardar(id, 'repactuacao', dados, r);
      NUCLEO.rotear();
    } catch (e) { NUCLEO.avisar(e.message, true); }
    return;
  }

  const ca = ev.target.closest('[data-calcular-aditivo]');
  if (ca) {
    const id = ca.dataset.calcularAditivo;
    const v = valoresDaAba();
    const dados = {
      tipoAditivo: v.tipoAditivo, valorAditivo: Number(v.valorAditivo),
      valorInicialAtualizado: Number(v.valorInicialAtualizado),
      aditivosAnteriores: Number(v.aditivosAnteriores),
      reformaEdificio: !!v.reformaEdificio
    };
    try {
      const r = await NUCLEO.api('POST', `/api/contratos/${id}/aditivo`, {
        opcoes: {
          tipo: dados.tipoAditivo, valor: dados.valorAditivo,
          valorInicialAtualizado: dados.valorInicialAtualizado,
          aditivosAnteriores: dados.aditivosAnteriores,
          reformaEdificio: dados.reformaEdificio
        }
      });
      guardar(id, 'aditivo', dados, r);
      NUCLEO.rotear();
    } catch (e) { NUCLEO.avisar(e.message, true); }
  }
});

/* Ao abrir repactuação pela primeira vez neste contrato, carrega os itens
   da planilha de custos para o formulário. */
const renderOriginal = NUCLEO.abas.repactuacao.render;
NUCLEO.abas.repactuacao.render = async function (ctx) {
  if (!resultado(ctx.id, 'repactuacao')) {
    try {
      const r = await NUCLEO.api('GET', `/api/contratos/${ctx.id}/repactuacao`);
      const e = est(ctx.id);
      e.repactuacao = { dados: e.repactuacao ? e.repactuacao.dados || {} : {}, r, calculado: false };
    } catch { /* segue sem itens */ }
  }
  return renderOriginal(ctx);
};
