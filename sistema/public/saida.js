'use strict';
/* =========================================================================
   Saída — medições, cenários e o processo administrativo
   -------------------------------------------------------------------------
   A medição é onde o número vira nota fiscal. O cenário é onde o gestor vê
   o que ainda pode mudar. O processo é onde tudo se junta e vira decisão.
   ========================================================================= */

const SAIDA = window.SAIDA = {};

/* ------------------------------ medições -------------------------------- */

NUCLEO.aba('medicoes', {
  rotulo: 'Medições', grupo: 'saida',
  render: async ({ id, autos }) => {
    const v = autos.verificacao;
    const cron = autos.planilhas && autos.planilhas.cronograma;
    const temCron = !!(cron && cron.linhas && cron.linhas.length);
    /* Com cronograma físico-financeiro importado, cada competência recebe o
       avanço previsto — não o rateio linear. Sem ele, o rateio linear. */
    const q = `anoRef=${v.entrada.anoRef}&marco=${v.entrada.marco}&prova=${v.creditos.prova}${temCron ? '&distribuicao=cronograma' : ''}`;
    let m;
    try {
      m = await NUCLEO.api('GET', `/api/contratos/${id}/medicoes?${q}`);
    } catch (e) {
      return NUCLEO.folha(NUCLEO.vazio('Não foi possível calcular as medições', e.message));
    }
    SAIDA.medicoes = m;

    const linhas = m.meses.map((x) => [
      `<span class="mono pequeno">${NUCLEO.fmt.competencia(x.competencia)}</span>`,
      `<span class="mono">${NUCLEO.fmt.pct(x.fisico, 1)}</span>`,
      `<span class="mono">${NUCLEO.fmt.brl(x.base)}</span>`,
      `<span class="mono ${x.reajustado ? 'positivo' : ''}">${NUCLEO.fmt.brl(x.valor)}</span>`,
      `<span class="mono mini">${NUCLEO.fmt.brl(x.cbs)}</span>`,
      `<span class="mono mini">${NUCLEO.fmt.brl(x.ibs)}</span>`,
      `<span class="mono mini">${NUCLEO.fmt.brl(x.iss)}</span>`,
      `<span class="mono">${NUCLEO.fmt.brl(x.liquido)}</span>`
    ]);

    const porAno = m.porAno.map((a) => [
      `<span class="mono">${a.ano}</span>`,
      `<span class="mono">${a.meses}</span>`,
      `<span class="mono">${NUCLEO.fmt.brl(a.valor)}</span>`,
      `<span class="mono">${NUCLEO.fmt.brl(a.tributos)}</span>`,
      `<span class="mono">${NUCLEO.fmt.pctp(a.t, 2)}</span>`
    ]);

    return NUCLEO.folha(`
      ${NUCLEO.secao('01', 'Resumo do contrato', `
        ${NUCLEO.metricas([
          { rotulo: 'Valor em vigor', valor: NUCLEO.fmt.brlCurto(m.resumo.valorAtual), nota: 'sem recomposição' },
          { rotulo: 'Valor recomposto', valor: NUCLEO.fmt.brlCurto(m.resumo.valorNovo), nota: 'com o efeito líquido' },
          { rotulo: 'Efeito', valor: NUCLEO.fmt.brlCurto(m.resumo.efeito), nota: NUCLEO.fmt.pct(m.resumo.efeitoPct, 2), classe: fmtSinal(m.resumo.efeito) },
          { rotulo: 'Tributos destacados', valor: NUCLEO.fmt.brlCurto(m.resumo.tributosTotais), nota: 'no período simulado' }
        ])}
        ${NUCLEO.explica('Tributo destacado não é tributo somado', 'A nota destaca CBS, IBS e ISS que já estão dentro do preço. Somar o destaque ao valor da medição é dupla contagem — e é o erro mais comum na conferência de nota fiscal de serviço.', 'Medição de R$ 46.275,33 com CBS 6,2712% → destaque de R$ 2.901,93, não acréscimo.')}
      `)}

      ${NUCLEO.secao('02', 'Medições por competência', NUCLEO.tabela(
        [{ rotulo: 'Competência' }, { rotulo: '% físico', num: true }, { rotulo: 'Base', num: true }, { rotulo: 'Valor', num: true },
         { rotulo: 'CBS', num: true }, { rotulo: 'IBS', num: true }, { rotulo: 'ISS', num: true }, { rotulo: 'Líquido', num: true }],
        linhas, { fina: true, compacta: true }
      ), { sub: `${m.meses.length} competências · marco ${NUCLEO.fmt.competencia(m.parametros.marco)} · distribuição ${m.parametros.distribuicao === 'cronograma' ? 'pelo cronograma físico-financeiro' : 'linear (sem cronograma importado)'}` })}

      ${NUCLEO.secao('03', 'Resumo por exercício (empenho)', NUCLEO.tabela(
        [{ rotulo: 'Exercício' }, { rotulo: 'Meses', num: true }, { rotulo: 'Valor', num: true }, { rotulo: 'Tributos', num: true }, { rotulo: 'T', num: true }],
        porAno, { fina: true, ficha: true }
      ))}

      ${m.avisos && m.avisos.length ? NUCLEO.secao('04', 'Avisos', m.avisos.map((a) => NUCLEO.avisoLinha(NUCLEO.esc(a), 'alerta', '!')).join('')) : ''}

      <div class="btn-grupo mt">
        <button class="btn btn-claro" data-exportar-medicoes="${id}">Exportar medições em CSV</button>
        <a class="btn btn-fantasma" href="#/contrato/${id}/verificacao">Rever a verificação</a>
      </div>
    `);
  }
});

function fmtSinal(v) { return Number(v) > 0 ? 'positivo' : Number(v) < 0 ? 'negativo' : ''; }

/* ------------------------------ cenários -------------------------------- */

NUCLEO.aba('cenarios', {
  rotulo: 'Cenários', grupo: 'saida',
  render: async ({ autos }) => {
    const c = autos.cenarios;
    const maxAmplitude = Math.max(...c.eixos.map((e) => e.amplitude), 1);
    const pos = (val) => Math.max(0, Math.min(100, 50 + (val / maxAmplitude) * 50));

    const topo = `<div class="tornado-topo">
      <div></div>
      <div class="tornado-eixo">
        <span style="left:0%">−${NUCLEO.fmt.brlCurto(maxAmplitude)}</span>
        <span style="left:50%">0</span>
        <span style="left:100%">+${NUCLEO.fmt.brlCurto(maxAmplitude)}</span>
      </div>
      <div style="text-align:right">Amplitude</div>
    </div>`;

    const tornado = c.eixos.map((e) => {
      const minP = Math.min(e.min.pleito, e.max.pleito);
      const maxP = Math.max(e.min.pleito, e.max.pleito);
      const a = pos(minP);
      const b = pos(maxP);
      const left = Math.min(a, b);
      const largura = Math.max(1.5, Math.abs(b - a));
      const classe = maxP <= 0 ? 'neg' : minP >= 0 ? 'pos' : 'mista';
      const base = pos(c.base.pleito);
      /* No eixo misto a cor troca exatamente no zero — não no meio da faixa. */
      const corte = largura > 0 ? Math.max(0, Math.min(100, ((50 - left) / largura) * 100)) : 50;
      const estiloFaixa = classe === 'mista'
        ? `left:${left.toFixed(2)}%;width:${largura.toFixed(2)}%;background:linear-gradient(90deg,var(--green) 0 ${corte.toFixed(1)}%,var(--red) ${corte.toFixed(1)}% 100%)`
        : `left:${left.toFixed(2)}%;width:${largura.toFixed(2)}%`;
      const direcao = minP < 0 && maxP > 0 ? 'cruza o zero' : maxP <= 0 ? 'para menos' : 'para mais';
      return `<div class="tornado-linha">
        <div class="tornado-nome">${NUCLEO.esc(e.nome)}<small>${direcao} · ${NUCLEO.esc(String(e.min.valor))} → ${NUCLEO.esc(String(e.max.valor))}${e.unidade === '%' ? '%' : ''}</small></div>
        <div class="tornado-trilho" title="${NUCLEO.attr(`${NUCLEO.fmt.brl(minP)} a ${NUCLEO.fmt.brl(maxP)}`)}">
          <span class="tornado-zero" style="left:50%"></span>
          <span class="tornado-faixa ${classe}" style="${estiloFaixa}"></span>
          <span class="tornado-ponto" style="left:${base.toFixed(2)}%" title="Pleito na base"></span>
        </div>
        <div class="mono pequeno" style="text-align:right">${NUCLEO.fmt.brlCurto(e.amplitude)}</div>
      </div>`;
    }).join('');

    const serie = (autos.verificacao.serie || []).map((s) => [
      `<span class="mono">${s.ano}</span>`,
      `<span class="mono">${NUCLEO.fmt.pctp(s.t, 2)}</span>`,
      `<span class="mono">${NUCLEO.fmt.pctp(s.bdi, 2)}</span>`,
      `<span class="mono ${fmtSinal(s.impactoPct)}">${NUCLEO.fmt.pct(s.impactoPct, 2)}</span>`,
      `<span class="mono">${NUCLEO.fmt.brl(s.impactoRs)}</span>`
    ]);

    return NUCLEO.folha(`
      ${NUCLEO.secao('01', 'O que mais move o resultado', `
        <p class="pequeno" style="max-width:72ch">Cada eixo varia um parâmetro mantendo os outros. A barra mostra a amplitude do efeito líquido sobre o saldo — do pior ao melhor ponto do eixo. A linha escura marca o pleito na base.</p>
        <div class="tornado mt">${topo}${tornado}</div>
        <div class="mini mudo mt">Faixa verde: efeito para menos (redução de preço). Faixa vermelha: efeito para mais (acréscimo).</div>
      `, { sub: `Base: ${NUCLEO.fmt.brl(c.base.pleito)} (${NUCLEO.fmt.pct(c.base.pct, 2)}) sobre saldo de ${NUCLEO.fmt.brl(c.base.saldo)}` })}

      ${NUCLEO.secao('02', 'Série da transição 2026–2033', NUCLEO.tabela(
        [{ rotulo: 'Exercício' }, { rotulo: 'T', num: true }, { rotulo: 'BDI', num: true }, { rotulo: 'Impacto no preço', num: true }, { rotulo: 'Impacto em R$', num: true }],
        serie, { fina: true, ficha: true }
      ), { sub: 'Mesmo contrato, mesma planilha: só o calendário da reforma muda.' })}

      ${NUCLEO.secao('03', 'Cenário de provisão', `
        <div class="grade grade-2" style="gap:0 34px">
          ${NUCLEO.ficha([
            ['Cenário TCU (out/2026)', 'CBS 11,30% com redutor de 44,20%'],
            ['Efeito líquido', NUCLEO.fmt.brl(c.provisaoTcu.pleitoRs)],
            ['Percentual do saldo', NUCLEO.fmt.pct(c.provisaoTcu.pleitoPct, 2)],
            ['Cenário em vigor (RS 61/2026)', 'CBS 10,40% com redutor de 39,70%']
          ])}
          ${NUCLEO.ficha([
            ['Diferença para o cenário em vigor', NUCLEO.fmt.brl(c.provisaoTcu.pleitoRs - c.base.pleito)],
            ['Uso recomendado', 'Provisão contábil e dimensionamento de risco'],
            ['Limite', 'Referencial superado pela RS 61/2026 — não é o número a pagar']
          ])}
        </div>
        ${NUCLEO.avisoLinha(NUCLEO.esc(c.provisaoTcu.nota), 'alerta', '!')}
      `)}
    `);
  }
});

/* ------------------------------- processo -------------------------------- */

NUCLEO.aba('processo', {
  rotulo: 'Processo', grupo: 'saida',
  render: async ({ id, autos }) => {
    const v = autos.verificacao;
    const c = autos.capa;
    /* Duas listas distintas, que o operador precisa ver juntas:
       - instrução: peças do dossiê que faltam (dados e documentos);
       - conclusão: o que falta para o veredito sair de "inconclusivo".
       Somar as duas é o que responde "o que eu junto agora?". */
    const deInstrucao = (autos.instrucao.pendencias || []).map((p) => ({ rotulo: p.rotulo, porque: p.porque }));
    const deConclusao = (v.pendencias || []).map((p) => ({
      rotulo: String(p), porque: 'exigido para sair de "inconclusivo" e fechar a verificação'
    }));
    const pendencias = [...deInstrucao, ...deConclusao];
    const docs = autos.instrucao.documentos;
    const temProposta = !!c.dataProposta;
    const especial = v.trilha.chave === 'especial';

    const etapa = (titulo, texto, estado, nota) => `<div class="pendencia">
      <span class="pendencia-tipo">${NUCLEO.esc(estado)}</span>
      <div><div class="forte pequeno">${NUCLEO.esc(titulo)}</div>
        <div class="mini mudo">${NUCLEO.esc(texto)}</div>
        ${nota ? `<div class="mini fraco" style="margin-top:2px">${NUCLEO.esc(nota)}</div>` : ''}</div>
    </div>`;

    const passos = [
      etapa('1. Autuação e inventário',
        'Contrato, processo, objeto, saldo, data da proposta, regime da contratada e fiscal responsável.',
        temProposta && c.processo ? 'feito' : 'pendente',
        temProposta ? '' : 'Sem a data da proposta não há trilha.'),
      etapa('2. Triagem por materialidade e risco',
        'Maior saldo, fim de vigência próximo, maior potencial de creditamento, sistemática anterior de PIS/COFINS.',
        'feito', `Materialidade aplicada: ${NUCLEO.fmt.brl(v.materialidade.limiteRs)}.`),
      etapa('3. Instrução padronizada',
        'Nota técnica única do órgão com premissas do exercício, base do redutor, ISS do município e método de BDI.',
        docs.some((d) => d.tipo === 'edital') ? 'feito' : 'pendente',
        'A nota técnica evita que cada fiscal adote premissa diferente.'),
      etapa('4. Reconstrução da equação original',
        'Proposta, BDI detalhado, planilha, regime tributário pressuposto e créditos então aproveitáveis.',
        c.dataProposta && autos.bdi.proposta.detalhado ? 'feito' : 'pendente',
        autos.bdi.proposta.detalhado ? '' : 'BDI da proposta sem a parcela I discriminada.'),
      etapa('5. Classificação da trilha',
        v.trilha.nome, v.trilha.chave === 'indefinida' ? 'pendente' : 'feito', v.trilha.motivo),
      etapa('6. Cálculo sobre o saldo futuro',
        'Mesmos quantitativos e condições, só sobre o que será executado a partir da vigência da alteração.',
        v.entrada.saldo > 0 ? 'feito' : 'pendente',
        `Saldo considerado: ${NUCLEO.fmt.brl(v.entrada.saldo)}.`),
      etapa('7. Contraditório e decisão motivada',
        especial
          ? 'Manifestação da contratada e decisão em 90 dias, prorrogável uma vez por igual período (art. 376).'
          : 'Contraditório do procedimento do órgão e decisão com fundamentação numérica.',
        v.materialidade.supera ? 'em curso' : 'não aplicável',
        v.materialidade.supera ? 'A variação supera a materialidade: cabe manifestação antes da decisão.' : 'Variação abaixo da materialidade.'),
      etapa('8. Formalização',
        'Termo aditivo ou apostilamento, com novo valor, planilha, cronograma e regra para as medições seguintes.',
        'pendente', 'Sem formalização, a medição continua sendo paga pelo valor antigo.'),
      etapa('9. Execução e controle',
        'Fiscal confere medição × cronograma × saldo; financeiro confere nota, retenções e split payment.',
        'pendente', ''),
      etapa('10. Preparação das licitações seguintes',
        'Edital com premissa tributária padronizada, BDI detalhado exigido e cláusula de reequilíbrio até 2033.',
        'pendente', '')
    ];

    const prazo = especial ? `Decisão em até 90 dias do protocolo, prorrogável uma vez (art. 376).` : 'Sem prazo legal específico; aplicar o prazo do procedimento do órgão.';

    return NUCLEO.folha(`
      ${NUCLEO.secao('01', 'Situação do procedimento', `
        ${NUCLEO.metricas([
          { rotulo: 'Trilha', valor: NUCLEO.esc(v.trilha.nome.replace('Trilha ', '')), nota: 'aplicável a este contrato' },
          { rotulo: 'Conclusão', valor: NUCLEO.esc(v.veredito.chave.charAt(0).toUpperCase() + v.veredito.chave.slice(1)), nota: v.veredito.titulo },
          { rotulo: 'Pendências', valor: String(pendencias.length), nota: `${deInstrucao.length} de instrução · ${deConclusao.length} de prova` },
          { rotulo: 'Prazo', valor: especial ? '90 dias' : '—', nota: especial ? 'prorrogável uma vez' : 'sem prazo legal próprio' }
        ])}
        <div class="mt">${NUCLEO.avisoLinha(NUCLEO.esc(prazo), especial ? 'alerta' : '', 'prazo')}</div>
      `)}

      ${NUCLEO.secao('02', 'Passo a passo da instrução', passos.join(''), {
        sub: 'Dez passos, na ordem em que o processo anda. O que está pendente não impede o cálculo — impede a decisão.'
      })}

      ${NUCLEO.secao('03', 'O que falta juntar', `
        ${pendencias.length ? `<ul class="lista-limpa">${pendencias.map((p) => `<li><span class="forte pequeno">${NUCLEO.esc(p.rotulo)}</span> — <span class="mini mudo">${NUCLEO.esc(p.porque)}</span></li>`).join('')}</ul>`
          : NUCLEO.avisoLinha('Instrução completa para este exercício.', 'ok', '✓')}
      `)}

      ${NUCLEO.secao('04', 'Documentos e pareceres', `
        ${NUCLEO.tabela(
          [{ rotulo: 'Peça' }, { rotulo: 'Situação' }],
          [
            ['Contrato assinado', docs.some((d) => d.tipo === 'contrato') ? 'juntado' : 'falta'],
            ['Edital e termo de referência', docs.some((d) => d.tipo === 'edital') ? 'juntado' : 'falta'],
            ['Proposta vencedora e BDI', docs.some((d) => d.tipo === 'proposta' || d.tipo === 'bdi') ? 'juntado' : 'falta'],
            ['Matriz de riscos', docs.some((d) => d.tipo === 'matriz') ? 'juntado' : 'falta'],
            ['Parecer técnico', (autos.instrucao.pareceres || []).length ? `${autos.instrucao.pareceres.length} emitido(s)` : 'não emitido'],
            ['Manifestação da contratada', 'a juntar após o contraditório'],
            ['Parecer jurídico', 'quando houver divergência de trilha'],
            ['Termo aditivo ou apostilamento', 'após a decisão']
          ], { fina: true, ficha: true })}
        <div class="btn-grupo mt">
          <a class="btn btn-claro" href="#/contrato/${id}/parecer">Emitir parecer</a>
          <a class="btn btn-fantasma" href="#/guia">Ver roteiro completo</a>
        </div>
      `)}
    `);
  }
});

/* ------------------------------ exportações ----------------------------- */

document.addEventListener('click', (ev) => {
  const exp = ev.target.closest('[data-exportar-medicoes]');
  if (!exp || !SAIDA.medicoes) return;
  const m = SAIDA.medicoes;
  const linhas = [['Competencia', 'Fisico %', 'Base', 'Valor', 'CBS', 'IBS', 'ISS', 'PIS/COFINS', 'Retencoes', 'Liquido']]
    .concat(m.meses.map((x) => [
      x.competencia, String((x.fisico * 100).toFixed(2)).replace('.', ','), x.base, x.valor,
      x.cbs, x.ibs, x.iss, x.pisCofins, x.retencoes, x.liquido
    ]));
  const csv = linhas.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'medicoes.csv';
  a.click();
  URL.revokeObjectURL(a.href);
  NUCLEO.avisar('Medições exportadas.');
});
