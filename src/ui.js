/* =========================================================================
   SimulaTrib — Interface
   ========================================================================= */

(function () {
  'use strict';

  const { brl, brl2, pct, pct2 } = Engine;

  /* ------------------------------- estado ------------------------------- */
  const PADRAO = {
    tipo: 'unica', nome: '', setor: 'comercio', uf: 'SP', iss: 0.04,
    faturamento: 350000, folhaPct: 0.20, comprasPct: 0.35, despesasPct: 0.15,
    ano: 2026, cbs: 0.087, ibs: 0.177, reducao: null, seletivo: 0,
    simplesModo: 'credito', escalaMax: 4000000
  };

  let state = { ...PADRAO };
  let sim = null;
  let tabAtiva = 'panorama';
  let memoriaRegime = 'simples';
  const sujo = { panorama: true, comparativo: true, reforma: true, memoria: true, plano: true };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const CORES = {
    irpj: '#0B5D45', csll: '#1F7A8C', cofins: '#2C5C86', pis: '#6C9BC4',
    cpp: '#D9A02B', icms: '#8A6FB0', iss: '#B0577A', ipi: '#9AA39D'
  };
  const COR_IVA = '#C4573F';
  const NOMES = {
    irpj: 'IRPJ', csll: 'CSLL', cofins: 'COFINS', pis: 'PIS',
    cpp: 'CPP / INSS', icms: 'ICMS', iss: 'ISS', ipi: 'IPI'
  };
  const REGIME_COR = { simples: 'var(--brand)', presumido: 'var(--info)', real: 'var(--accent)' };
  const REGIME_COR_HEX = { simples: '#0B5D45', presumido: '#2C5C86', real: '#E0A82E' };

  const compact = (v) => {
    const a = Math.abs(v);
    if (a >= 1e6) return 'R$ ' + (v / 1e6).toFixed(1).replace('.', ',') + ' mi';
    if (a >= 1e3) return 'R$ ' + Math.round(v / 1e3) + ' mil';
    return 'R$ ' + Math.round(v);
  };

  /* ------------------------------- cálculo ------------------------------- */
  function recalcular() {
    sim = Engine.simular(state);
    for (const k in sujo) sujo[k] = true;
    render();
  }

  function render() {
    renderHero();
    renderAtiva();
    renderMbar();
  }

  function renderAtiva() {
    if (!sujo[tabAtiva]) return;
    const map = {
      panorama: renderPanorama, comparativo: renderComparativo,
      reforma: renderReforma, memoria: renderMemoria, plano: renderPlano
    };
    map[tabAtiva]();
    sujo[tabAtiva] = false;
  }

  /* -------------------------------- hero -------------------------------- */
  function renderHero() {
    const m = sim.reforma.melhor;
    const s2 = sim.reforma.segundo;
    const pior = [...sim.reforma.lista].sort((a, b) => b.total - a.total)[0];
    const delta = s2.total - m.total;
    const deltaPct = pior.total > 0 ? (pior.total - m.total) / pior.total : 0;

    let sub;
    if (m.regime === 'simples') {
      const s = sim.base.simples;
      sub = `${s.anexoNome} · ${s.anexoDesc} · ${s.faixaIndice + 1}ª faixa de receita`;
    } else if (m.regime === 'presumido') {
      sub = `Presunção de ${pct(sim.base.presumido.presuncaoIRPJ, 0)} sobre a receita · apuração trimestral`;
    } else {
      sub = `Tributação sobre o lucro real de ${brl(Math.max(0, sim.base.real.lucro))} por ano`;
    }

    const anoInfo = DATA.CRONOGRAMA[sim.input.ano];

    $('hero').innerHTML = `
      <div class="hero-top">
        <span class="eyebrow">${sim.input.nome ? esc(sim.input.nome) + ' · ' : ''}Regime mais econômico</span>
        <span class="hero-year">◷ ${sim.input.ano} · ${anoInfo.rotulo}</span>
      </div>
      <div class="hero-grid">
        <div>
          <h1>${esc(m.nome)}<span class="win">.</span></h1>
          <p class="hero-sub">${sub}</p>
        </div>
        <div class="hero-figure">
          <div class="label">Carga tributária anual</div>
          <div class="big">${brl(m.total)}</div>
          ${delta > 1
            ? `<span class="delta">↓ ${brl(delta)} vs ${esc(s2.nome)}</span>`
            : `<span class="delta">Empate técnico com ${esc(s2.nome)}</span>`}
        </div>
      </div>
      <div class="hero-stats">
        <div class="hero-stat">
          <div class="k">ALÍQUOTA EFETIVA</div>
          <div class="v">${pct(m.efetiva)}</div>
        </div>
        <div class="hero-stat">
          <div class="k">ECONOMIA 2026–2033</div>
          <div class="v">${brl(sim.economiaCincoAnos)}</div>
        </div>
        <div class="hero-stat">
          <div class="k">RECEITA ANUAL</div>
          <div class="v">${compact(sim.r12)}</div>
        </div>
        <div class="hero-stat">
          <div class="k">MARGEM OPERACIONAL</div>
          <div class="v">${pct(sim.margemBruta)}</div>
        </div>
      </div>
      <div class="hero-note">
        <div class="k">O QUE ISSO SIGNIFICA</div>
        <p>Neste cenário o ${esc(m.nome)} paga <b>${pct(deltaPct)} menos</b> que o regime mais caro
        (${esc(pior.nome)}, ${brl(pior.total)}/ano). São <b>${brl(delta / 12)}</b> de economia por mês.</p>
      </div>`;
  }

  /* ------------------------------ panorama ------------------------------ */
  function componentes(r) {
    if (r.regime === 'simples') {
      return [
        { k: 'DAS unificado', v: r.das },
        r.cppFora ? { k: 'CPP fora do DAS', v: r.cppFora } : null,
        { k: 'IBS + CBS por fora', v: r.iva },
        r.seletivo ? { k: 'Imposto Seletivo', v: r.seletivo } : null
      ].filter(Boolean);
    }
    return [
      { k: 'IRPJ', v: r.irpj.total },
      { k: 'CSLL', v: r.csll },
      { k: 'PIS / COFINS', v: r.pisCofins },
      { k: 'ICMS / ISS', v: r.icms + r.iss },
      { k: 'CPP / INSS', v: r.cpp },
      { k: 'IBS + CBS', v: r.iva },
      r.seletivo ? { k: 'Imposto Seletivo', v: r.seletivo } : null
    ].filter((x) => x && x.v > 1);
  }

  function renderPanorama() {
    const lista = sim.reforma.lista;
    const max = Math.max(...lista.map((r) => r.total), 1);
    const melhor = sim.reforma.melhor;

    const cards = lista.map((r) => {
      const best = r === melhor;
      const comp = componentes(r).sort((a, b) => b.v - a.v).slice(0, 3);
      const off = r.regime === 'simples' && !sim.base.simples.elegivel;
      return `
      <article class="regime ${best ? 'best' : ''} ${off ? 'off' : ''}">
        <div class="regime-top">
          <span class="regime-name">${esc(r.nome)}</span>
          ${off
            ? '<span class="regime-tag neutral">fora do limite</span>'
            : best
              ? '<span class="regime-tag">melhor opção</span>'
              : `<span class="regime-tag neutral">+${brl(r.total - melhor.total)}</span>`}
        </div>
        <div class="regime-value">${brl(r.total)}</div>
        <div class="regime-cap">por ano · ${pct(r.efetiva)} de alíquota efetiva</div>
        <div class="regime-bar"><i class="${best ? '' : 'alt'}" style="width:${Math.max(4, (r.total / max) * 100).toFixed(1)}%"></i></div>
        <div class="regime-meta">
          <span>por mês</span>
          <b>${brl(r.total / 12)}</b>
        </div>
        <div class="regime-break">
          ${comp.map((c) => `<div><span>${c.k}</span><b>${brl(c.v)}</b></div>`).join('')}
        </div>
      </article>`;
    }).join('');

    $('view-panorama').innerHTML = `
      <div class="card">
        <div class="card-head">
          <div>
            <h3>Comparativo por regime</h3>
            <p>Carga total do exercício ${sim.input.ano}, com a transição da reforma aplicada${sim.input.simplesModo === 'credito' ? ' · Simples modelado com DAS reduzido' : ' · Simples modelado com DAS integral'}.</p>
          </div>
        </div>
        <div class="regimes">${cards}</div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>Alertas do cenário</h3>
            <p>Pontos que mudam a decisão antes de qualquer número.</p>
          </div>
        </div>
        <div class="alerts">
          ${sim.alertas.map((a) => `
            <div class="alert ${a.nivel}">
              <span class="ic">${a.icone}</span>
              <div><b>${esc(a.titulo)}</b><p>${esc(a.texto)}</p></div>
            </div>`).join('')}
        </div>
      </div>

      ${blocoComposicao()}
      ${blocoLeitura()}`;
  }

  function blocoComposicao() {
    const r = sim.reforma.melhor;
    let itens;

    if (r.regime === 'simples') {
      const s = sim.base.simples;
      itens = Object.keys(s.reparticao).map((k) => ({
        k, nome: NOMES[k] || k, v: s.dasAnual * s.reparticao[k], cor: CORES[k] || '#999'
      }));
      if (r.iva > 0) itens.push({ k: 'iva', nome: 'IBS + CBS fora', v: r.iva, cor: COR_IVA });
      if (r.cppFora > 0) itens.push({ k: 'cppf', nome: 'CPP fora do DAS', v: r.cppFora, cor: CORES.cpp });
    } else {
      itens = [
        { k: 'irpj', nome: 'IRPJ', v: r.irpj.total, cor: CORES.irpj },
        { k: 'csll', nome: 'CSLL', v: r.csll, cor: CORES.csll },
        { k: 'pc', nome: 'PIS / COFINS', v: r.pisCofins, cor: CORES.cofins },
        { k: 'icms', nome: 'ICMS / ISS', v: r.icms + r.iss, cor: CORES.icms },
        { k: 'cpp', nome: 'CPP / INSS', v: r.cpp, cor: CORES.cpp },
        { k: 'iva', nome: 'IBS + CBS', v: r.iva, cor: COR_IVA }
      ];
    }
    itens = itens.filter((i) => i.v > 1);
    const total = itens.reduce((a, b) => a + b.v, 0) || 1;

    return `
      <div class="card">
        <div class="card-head">
          <div>
            <h3>Para onde vai o dinheiro</h3>
            <p>Composição da carga de ${esc(r.nome)} em ${sim.input.ano} — ${brl(total)} no ano.</p>
          </div>
        </div>
        <div class="comp-bar">
          ${itens.map((i) => {
            const w = (i.v / total) * 100;
            return `<span style="width:${w.toFixed(2)}%;background:${i.cor}" title="${i.nome}: ${brl(i.v)}">${w > 9 ? pct(i.v / total, 0) : ''}</span>`;
          }).join('')}
        </div>
        <div class="comp-legend">
          ${itens.map((i) => `
            <div><span class="dot" style="background:${i.cor}"></span>${i.nome}<b>${brl(i.v)}</b></div>`).join('')}
        </div>
      </div>`;
  }

  function blocoLeitura() {
    const m = sim.reforma.melhor;
    const itens = [
      ['A alíquota efetiva é o número que importa', 'Ela é a carga total dividida pela receita. É diferente da alíquota nominal da tabela — no Simples, a nominal só serve para chegar na efetiva.'],
      ['Compare carga, não "imposto"', 'O Simples parece caro porque o DAS já embute INSS patronal. Nos outros regimes a CPP é paga à parte. Aqui tudo está somado, para a comparação ser justa.'],
      ['A reforma muda o vencedor', 'Com crédito amplo de IBS/CBS, empresas de margem alta e muito insumo tendem a migrar para o regime regular. Veja a aba Reforma.']
    ];
    return `
      <div class="card">
        <div class="card-head">
          <div><h3>Como ler este resultado</h3><p>Três coisas que costumam ser mal interpretadas.</p></div>
        </div>
        <div class="plan">
          ${itens.map(([t, d], i) => `
            <div class="plan-item">
              <span class="num">${i + 1}</span>
              <div><b>${t}</b><p>${d}</p></div>
            </div>`).join('')}
        </div>
      </div>`;
  }

  /* ----------------------------- comparativo ----------------------------- */
  function renderComparativo() {
    const L = sim.reforma.lista;
    const iBest = L.indexOf(sim.reforma.melhor);
    const linha = (rot, fn, destaque = false) => `
      <tr>
        <td>${rot}</td>
        ${L.map((r, i) => `<td class="${destaque && i === iBest ? 'colbest' : ''}">${fn(r)}</td>`).join('')}
      </tr>`;

    const max = Math.max(...L.map((r) => r.total), 1);

    const ponto = sim.pontoVirada;

    const matrizHTML = `
      <div class="matrix">
        <div></div>
        ${sim.matriz.margens.map((m) => `<div class="mh">${pct(m, 0)}</div>`).join('')}
        ${sim.matriz.linhas.map((l) => `
          <div class="ml">${l.faturamento >= 1e6 ? (l.faturamento / 1e6).toFixed(1).replace('.', ',') + ' mi' : Math.round(l.faturamento / 1000) + ' mil'}</div>
          ${l.celulas.map((c) => `
            <div class="mcell ${c.regime}" title="${compact(l.faturamento)}/mês · margem ${pct(c.margem, 0)} · ${brl(c.total)}/ano">
              ${c.regime === 'simples' ? 'Simples' : c.regime === 'presumido' ? 'Presum.' : 'Real'}
              <span class="e">${pct(c.efetiva, 0)}</span>
            </div>`).join('')}
        `).join('')}
      </div>`;

    $('view-comparativo').innerHTML = `
      <div class="card">
        <div class="card-head">
          <div>
            <h3>Abertura por tributo</h3>
            <p>Cada coluna é um regime no exercício ${sim.input.ano}. Valores anuais.</p>
          </div>
        </div>
        <div class="tbl-wrap">
          <table class="tbl">
            <thead><tr><th>Rubrica</th>${L.map((r) => `<th>${esc(r.nome)}</th>`).join('')}</tr></thead>
            <tbody>
              ${linha('Receita bruta', () => brl(sim.r12))}
              ${linha('IRPJ', (r) => (r.regime === 'simples' ? '—' : brl(r.irpj.total)))}
              ${linha('CSLL', (r) => (r.regime === 'simples' ? '—' : brl(r.csll)))}
              ${linha('PIS / COFINS', (r) => (r.regime === 'simples' ? '—' : brl(r.pisCofins)))}
              ${linha('ICMS / ISS', (r) => (r.regime === 'simples' ? 'no DAS' : brl(r.icms + r.iss)))}
              ${linha('CPP / INSS', (r) => (r.regime === 'simples' ? (r.cppFora ? brl(r.cppFora) : 'no DAS') : brl(r.cpp)))}
              ${linha('IBS + CBS', (r) => brl(r.iva))}
              ${sim.reforma.seletivo > 0 ? linha('Imposto Seletivo', (r) => brl(r.seletivo)) : ''}
              ${linha('DAS unificado', (r) => (r.regime === 'simples' ? brl(r.das) : '—'))}
              ${linha('<b>Total</b>', (r) => `<b>${brl(r.total)}</b>`, true)}
              ${linha('Alíquota efetiva', (r) => pct(r.efetiva))}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div><h3>Carga anual lado a lado</h3><p>Quanto maior a barra, mais caro o regime.</p></div>
        </div>
        <div class="chart-bars">
          ${L.map((r) => `
            <div class="chart-row">
              <span class="lbl"><span class="dot" style="background:${REGIME_COR[r.regime]}"></span>${esc(r.nome)}</span>
              <div class="track"><div class="fill ${r === sim.reforma.melhor ? '' : 'alt'}" style="width:${Math.max(3, (r.total / max) * 100).toFixed(1)}%"></div></div>
              <span class="num">${brl(r.total)}</span>
            </div>`).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>Ponto de virada</h3>
            <p>Onde a decisão deixa de ser óbvia.</p>
          </div>
        </div>
        ${ponto ? `
          <p style="font-size:13.5px;line-height:1.6;color:var(--ink-2);margin-bottom:10px">
            Com a estrutura de custos atual, a partir de
            <b style="font-family:var(--mono);color:var(--ink);font-size:15px">${brl(ponto.faturamento)}/mês</b>
            o <b>${esc(ponto.para === 'simples' ? 'Simples Nacional' : ponto.para === 'presumido' ? 'Lucro Presumido' : 'Lucro Real')}</b>
            passa a ser mais barato que o
            <b>${esc(ponto.de === 'simples' ? 'Simples Nacional' : ponto.de === 'presumido' ? 'Lucro Presumido' : 'Lucro Real')}</b>.
          </p>
          <div class="formula">Receita de equilíbrio ≈ ${brl(ponto.faturamento)} / mês &nbsp;·&nbsp; ${brl(ponto.faturamento * 12)} / ano</div>
        ` : `
          <p style="font-size:13.5px;line-height:1.6;color:var(--ink-2)">
            Não existe cruzamento entre os dois melhores regimes na faixa de R$ 10 mil a R$ 8 milhões por mês.
            Ou seja: a estrutura de custos é tão específica que a ordem não se inverte com o tamanho — só com a mudança de perfil.
          </p>`}
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>Mapa de decisão</h3>
            <p>Regime vencedor para cada combinação de faturamento e margem. A célula mostra a alíquota efetiva.</p>
          </div>
        </div>
        ${matrizHTML}
        <div class="mlegend">
          <span><span class="dot" style="background:#0B5D45"></span>Simples Nacional</span>
          <span><span class="dot" style="background:#2C5C86"></span>Lucro Presumido</span>
          <span><span class="dot" style="background:#E0A82E"></span>Lucro Real</span>
        </div>
        <p style="font-size:11px;color:var(--ink-3);margin-top:10px;line-height:1.45">
          A coluna mostra a margem operacional e a linha, o faturamento mensal. O Simples sai do mapa acima de
          R$ 400 mil por mês (limite de R$ 4,8 milhões por ano).
        </p>
      </div>`;
  }

  /* -------------------------------- reforma -------------------------------- */
  function renderReforma() {
    const ano = sim.input.ano;
    const pa = sim.reforma.params;
    const proj = sim.projecao;
    const atual = proj.find((p) => p.ano === ano);
    const final = proj[proj.length - 1];
    const inicial = proj[0];

    const linhas = proj.map((p) => {
      const cr = DATA.CRONOGRAMA[p.ano];
      return `
        <tr class="${p.ano === ano ? 'year-active' : ''} ${p.melhor === 'simples' ? 'best' : ''}">
          <td>${p.ano}</td>
          <td>${pct(cr.cbs)}</td>
          <td>${pct(cr.ibsShare * sim.input.ibs)}</td>
          <td>${pct(cr.icmsIss, 0)}</td>
          <td>${brl(p.simples)}</td>
          <td>${brl(p.presumido)}</td>
          <td>${brl(p.real)}</td>
          <td>${p.melhor === 'simples' ? 'Simples' : p.melhor === 'presumido' ? 'Presumido' : 'Real'}</td>
        </tr>`;
    }).join('');

    const varSimples = inicial.simples > 0 ? (final.simples - inicial.simples) / inicial.simples : 0;

    $('view-reforma').innerHTML = `
      <div class="card">
        <div class="card-head">
          <div>
            <h3>Linha do tempo da transição</h3>
            <p>Oito anos para trocar cinco tributos por dois. Clique no seletor de exercício para simular outro ano.</p>
          </div>
        </div>
        <div class="timeline">
          ${DATA.ANOS.map((a) => {
            const cr = DATA.CRONOGRAMA[a];
            return `<div class="tl-item ${a === ano ? 'active' : ''}">
              <span class="dotp"></span>
              <div class="yr">${a}</div>
              <div class="ds">${cr.fase}</div>
            </div>`;
          }).join('')}
        </div>
        <div class="formula" style="margin-top:14px;white-space:normal">
          ${ano}: CBS ${pct(pa.cbs)} + IBS ${pct(pa.ibs)} = <b>${pct(pa.iva)}</b> de IVA dual.
          ICMS/ISS ainda em ${pct(pa.icmsIss, 0)} do valor original${pa.pisCofins > 0 ? ' · PIS/COFINS ainda integrais' : ' · PIS/COFINS extintos'}.
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div><h3>Carga ano a ano</h3><p>Como cada regime evolui até o sistema definitivo de 2033.</p></div>
        </div>
        ${chartProjecao(proj, ano)}
        <div class="proj-legend">
          <span><span class="dot" style="background:#0B5D45"></span>Simples Nacional</span>
          <span><span class="dot" style="background:#2C5C86"></span>Lucro Presumido</span>
          <span><span class="dot" style="background:#E0A82E"></span>Lucro Real</span>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div><h3>Tabela de transição</h3><p>Alíquotas efetivas e carga anual projetada.</p></div>
        </div>
        <div class="tbl-wrap">
          <table class="tbl">
            <thead><tr><th>Ano</th><th>CBS</th><th>IBS</th><th>ICMS/ISS</th><th>Simples</th><th>Presumido</th><th>Real</th><th>Vence</th></tr></thead>
            <tbody>${linhas}</tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div><h3>O que a reforma faz com o seu caso</h3><p>Impacto entre 2026 e o sistema definitivo.</p></div>
        </div>
        <div class="alerts">
          <div class="alert ${varSimples > 0 ? 'atencao' : 'ok'}">
            <span class="ic">${varSimples > 0 ? '📈' : '📉'}</span>
            <div>
              <b>Simples Nacional: ${varSimples > 0 ? '+' : ''}${pct(varSimples)} de 2026 para 2033</b>
              <p>De ${brl(inicial.simples)} para ${brl(final.simples)} por ano. O DAS continua existindo, mas o IBS/CBS entra por fora — é o efeito mais discutido da LC 214. No exercício ${ano}, a carga é de ${brl(atual.simples)}.</p>
            </div>
          </div>
          <div class="alert info">
            <span class="ic">🔁</span>
            <div>
              <b>Crédito amplo muda a lógica</b>
              <p>No sistema atual, ICMS e ISS são crédito apenas para mercadorias e alguns serviços. Com IBS/CBS, o crédito alcança praticamente todo insumo. Quanto mais insumo, mais o regime regular se aproxima do Simples.</p>
            </div>
          </div>
          <div class="alert info">
            <span class="ic">🧭</span>
            <div>
              <b>Regime vencedor em 2033: ${final.melhor === 'simples' ? 'Simples Nacional' : final.melhor === 'presumido' ? 'Lucro Presumido' : 'Lucro Real'}</b>
              <p>Carga projetada de ${brl(final[final.melhor])} por ano, alíquota efetiva de ${pct(final.efetivaMelhor)}. A decisão de hoje precisa considerar esse destino, não só o ano corrente.</p>
            </div>
          </div>
        </div>
      </div>`;
  }

  function chartProjecao(proj, anoAtivo) {
    const W = 720, H = 290;
    const M = { l: 56, r: 16, t: 18, b: 34 };
    const max = Math.max(...proj.flatMap((p) => [p.simples, p.presumido, p.real]), 1);
    const bruto = max / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(bruto)));
    const norm = bruto / mag;
    const passo = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
    const niceMax = Math.ceil(max / passo) * passo;
    const x = (i) => M.l + (i * (W - M.l - M.r)) / (proj.length - 1);
    const y = (v) => H - M.b - (v / niceMax) * (H - M.t - M.b);

    const ticks = [];
    for (let v = 0; v <= niceMax + 1; v += passo) ticks.push(v);
    const series = [
      { k: 'simples', cor: '#0B5D45' },
      { k: 'presumido', cor: '#2C5C86' },
      { k: 'real', cor: '#E0A82E' }
    ];

    const idxAtivo = proj.findIndex((p) => p.ano === anoAtivo);

    return `
      <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Projeção da carga tributária de 2026 a 2033">
        ${ticks.map((t) => `
          <line class="grid-line" x1="${M.l}" y1="${y(t)}" x2="${W - M.r}" y2="${y(t)}"/>
          <text x="${M.l - 8}" y="${y(t) + 3.5}" text-anchor="end">${compact(t).replace('R$ ', '')}</text>
        `).join('')}
        ${idxAtivo >= 0 ? `<rect x="${Math.max(M.l, x(idxAtivo) - 22)}" y="${M.t}" width="${Math.min(44, W - M.r - Math.max(M.l, x(idxAtivo) - 22))}" height="${H - M.t - M.b}" fill="var(--brand)" opacity="0.06" rx="6"/>` : ''}
        ${series.map((s) => {
          const d = proj.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p[s.k]).toFixed(1)}`).join(' ');
          return `<path class="series" d="${d}" stroke="${s.cor}"/>`;
        }).join('')}
        ${series.map((s) => proj.map((p, i) => `
          <circle class="pt" cx="${x(i).toFixed(1)}" cy="${y(p[s.k]).toFixed(1)}" r="${i === idxAtivo ? 4 : 2.6}" fill="${s.cor}"/>
        `).join('')).join('')}
        ${proj.map((p, i) => `<text x="${x(i).toFixed(1)}" y="${H - 12}" text-anchor="middle" ${p.ano === anoAtivo ? 'style="fill:var(--brand);font-weight:700"' : ''}>${p.ano}</text>`).join('')}
        <line class="axis-line" x1="${M.l}" y1="${H - M.b}" x2="${W - M.r}" y2="${H - M.b}"/>
      </svg>`;
  }

  /* -------------------------------- memória -------------------------------- */
  function renderMemoria() {
    const opts = [
      ['simples', 'Simples Nacional'],
      ['presumido', 'Lucro Presumido'],
      ['real', 'Lucro Real']
    ];

    $('view-memoria').innerHTML = `
      <div class="card">
        <div class="card-head">
          <div>
            <h3>Memória de cálculo</h3>
            <p>Linha por linha, com a fórmula e a base legal. É aqui que o número deixa de ser caixa-preta.</p>
          </div>
        </div>
        <div class="seg seg-3" id="segMemoria" role="group" aria-label="Escolher regime">
          ${opts.map(([v, l]) => `<button class="seg-btn" type="button" data-v="${v}" aria-pressed="${memoriaRegime === v}">${l}</button>`).join('')}
        </div>
      </div>
      <div id="memoriaCorpo">${ledgerHTML(memoriaRegime)}</div>
      <div class="card">
        <div class="card-head">
          <div><h3>Exportar</h3><p>Leve a memória para a planilha ou para o contador.</p></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-primary no-print" type="button" id="csvBtn">Baixar CSV</button>
          <button class="btn btn-ghost no-print" type="button" id="printBtn">Imprimir / PDF</button>
          <button class="btn btn-ghost no-print" type="button" id="copyBtn">Copiar resumo</button>
        </div>
      </div>`;
  }

  function ledgerHTML(regime) {
    const b = sim.base[regime];
    const r = sim.reforma.lista.find((x) => x.regime === regime);
    const row = (q, a, sub = '', cls = '') => `
      <div class="ledger-row ${cls}">
        <div class="q">${q}${sub ? `<small>${sub}</small>` : ''}</div>
        <div class="a">${a}</div>
      </div>`;

    let corpo = '';

    if (regime === 'simples') {
      corpo = `
        <div class="ledger-head">
          <span>${esc(b.anexoNome)} — ${esc(b.anexoDesc)}</span>
          <span class="badge-anexo">${b.faixaIndice + 1}ª faixa</span>
        </div>
        ${row('Receita bruta dos últimos 12 meses (RBT12)', brl(b.detalhe.rbt12), 'Faturamento mensal × 12')}
        ${row('Folha de pagamento dos 12 meses', brl(b.folha12), 'Base do Fator R e da CPP')}
        ${DATA.SETORES[sim.input.setor].fatorR
          ? row('Fator R = folha ÷ receita', pct(b.fatorR), b.fatorR >= 0.28 ? '≥ 28% → Anexo III' : '< 28% → Anexo V')
          : ''}
        ${row('Anexo aplicável', b.anexoNome, b.anexoDesc)}
        ${row('Alíquota nominal da faixa', pct(b.faixaNominal), `Parcela a deduzir: ${brl(b.parcelaDeduzir)}`)}
        <div class="formula">efetiva = (RBT12 × nominal − PD) ÷ RBT12<br>= (${brl(b.detalhe.rbt12)} × ${pct(b.faixaNominal)} − ${brl(b.parcelaDeduzir)}) ÷ ${brl(b.detalhe.rbt12)} = <b>${pct(b.efetiva)}</b></div>
        ${row('DAS anual', brl(b.dasAnual), `Equivalente a ${brl(b.dasMensal)} por mês`)}
        ${b.cppFora > 0 ? row('CPP recolhida fora do DAS', brl(b.cppFora), 'Anexo IV não inclui a contribuição previdenciária') : ''}
        ${row('<b>Total anual</b>', `<b>${brl(b.total)}</b>`, '', 'total')}
        ${row('Alíquota efetiva total', pct(b.efetivaTotal), 'Inclui CPP quando recolhida fora do DAS')}
        ${row('Base legal', 'LC 123/2006, art. 18 e Anexos I a V', 'Resolução CGSN 140/2018', 'legal')}`;
    }

    if (regime === 'presumido') {
      const p = b;
      corpo = `
        <div class="ledger-head">
          <span>Lucro Presumido — apuração trimestral</span>
          <span class="badge-anexo">${pct(p.presuncaoIRPJ, 0)} IRPJ</span>
        </div>
        ${row('Receita bruta anual', brl(sim.r12))}
        ${row('Base presumida do IRPJ', brl(p.baseIRPJ), `Receita × ${pct(p.presuncaoIRPJ, 0)} de presunção`)}
        ${row('IRPJ 15%', brl(p.irpj.normal))}
        ${row('Adicional de 10%', brl(p.irpj.adicional), `Sobre o que excede ${brl(240000)} por ano`)}
        ${row('CSLL 9%', brl(p.csll), `Base presumida de ${pct(p.presuncaoCSLL, 0)} = ${brl(p.baseCSLL)}`)}
        ${row('PIS/COFINS cumulativo', brl(p.pisCofins), '3,65% sobre a receita, sem crédito')}
        ${p.icms > 0 ? row('ICMS', brl(p.icms), `Débito ${brl(p.icmsDebito)} − crédito ${brl(p.icmsCredito)}`) : ''}
        ${p.iss > 0 ? row('ISS', brl(p.iss), `${pct(sim.input.iss)} sobre a receita`): ''}
        ${row('CPP / INSS patronal', brl(p.cpp), `27,8% sobre a folha de ${brl(p.folha12)}`)}
        <div class="formula">Total = IRPJ + CSLL + PIS/COFINS + ICMS/ISS + CPP<br>= ${brl(p.irpj.total)} + ${brl(p.csll)} + ${brl(p.pisCofins)} + ${brl(p.icms + p.iss)} + ${brl(p.cpp)}</div>
        ${row('<b>Total anual</b>', `<b>${brl(p.total)}</b>`, '', 'total')}
        ${row('Alíquota efetiva', pct(p.efetiva), '', 'total')}
        ${row('Base legal', 'Lei 9.249/1995 · Lei 9.718/1998', 'Presunções do art. 15 da Lei 9.249/1995', 'legal')}`;
    }

    if (regime === 'real') {
      const p = b;
      corpo = `
        <div class="ledger-head">
          <span>Lucro Real — apuração sobre o resultado</span>
          <span class="badge-anexo">${pct(p.margemLiquida)} margem</span>
        </div>
        ${row('Receita bruta anual', brl(sim.r12))}
        ${row('(−) Compras e insumos', '− ' + brl(p.compras12), `${pct(sim.input.comprasPct, 0)} da receita`)}
        ${row('(−) Folha de pagamento', '− ' + brl(p.folha12), `${pct(sim.input.folhaPct, 0)} da receita`)}
        ${row('(−) CPP sobre a folha', '− ' + brl(p.cpp), '27,8% — despesa dedutível')}
        ${row('(−) Outras despesas', '− ' + brl(sim.r12 * sim.input.despesasPct), `${pct(sim.input.despesasPct, 0)} da receita`)}
        ${row('= Lucro real antes do IRPJ', brl(p.lucro), p.prejuizo ? 'Prejuízo: IRPJ e CSLL zerados' : 'Base efetiva de tributação')}
        ${row('IRPJ 15%', brl(p.irpj.normal))}
        ${row('Adicional de 10%', brl(p.irpj.adicional))}
        ${row('CSLL 9%', brl(p.csll))}
        <div class="formula">PIS/COFINS não cumulativo = receita × 9,25% − insumos × 9,25%<br>= ${brl(p.pisCofinsDebito)} − ${brl(p.pisCofinsCredito)} = <b>${brl(p.pisCofins)}</b></div>
        ${p.icms > 0 ? row('ICMS', brl(p.icms), `Débito ${brl(p.icmsDebito)} − crédito ${brl(p.icmsCredito)}`) : ''}
        ${p.iss > 0 ? row('ISS', brl(p.iss), `${pct(sim.input.iss)} sobre a receita`) : ''}
        ${row('CPP / INSS patronal', brl(p.cpp))}
        ${row('<b>Total anual</b>', `<b>${brl(p.total)}</b>`, '', 'total')}
        ${row('Alíquota efetiva', pct(p.efetiva), '', 'total')}
        ${row('Base legal', 'Lei 9.430/1996 · Lei 9.065/1995', 'Lucro real, adicional de 10% e CSLL', 'legal')}`;
    }

    const ajuste = `
      <div class="ledger" style="margin-top:12px">
        <div class="ledger-head">
          <span>Ajuste da reforma — ${sim.input.ano}</span>
          <span class="badge-anexo">LC 214/2025</span>
        </div>
        ${row('CBS no ano', pct(sim.reforma.params.cbs), 'Substitui PIS/COFINS')}
        ${row('IBS no ano', pct(sim.reforma.params.ibs), `Fração de ${pct(sim.input.ibs)} da alíquota cheia`)}
        ${row('Tratamento setorial', sim.input.reducao > 0 ? `Redução de ${pct(sim.input.reducao, 0)}` : 'Alíquota cheia', DATA.SETORES[sim.input.setor].label)}
        ${r.regime === 'simples'
          ? row('DAS ajustado', brl(r.das),
              sim.input.simplesModo === 'fora'
                ? 'DAS mantido integralmente neste modelo'
                : (sim.reforma.params.pisCofins === 1 && sim.reforma.params.icmsIss === 1
                    ? 'Nenhuma parcela substituída neste exercício'
                    : 'Sem PIS/COFINS e sem ICMS/ISS na proporção da transição'))
          : ''}
        ${row('Débito de IBS + CBS', brl(r.debitoIva), `Receita × ${pct(sim.reforma.params.iva)} × (1 − redução)`)}
        ${row('(−) Crédito sobre insumos', '− ' + brl(r.creditoIva), r.creditoIva > 0 ? 'Crédito amplo sobre compras' : 'Modelo sem crédito')}
        ${row('Carga líquida de IVA', brl(r.iva))}
        ${row('<b>Total no exercício</b>', `<b>${brl(r.total)}</b>`, '', 'total')}
        ${row('Alíquota efetiva', pct(r.efetiva), '', 'total')}
      </div>`;

    return `<div class="card">${corpo}</div>${ajuste}`;
  }

  /* --------------------------------- plano --------------------------------- */
  function renderPlano() {
    const m = sim.reforma.melhor;
    const pior = [...sim.reforma.lista].sort((a, b) => b.total - a.total)[0];
    const final = sim.projecao[sim.projecao.length - 1];

    const usaFatorR = DATA.SETORES[sim.input.setor].fatorR;
    const acoes = [
      usaFatorR
        ? ['Confirmar o Fator R', `Seu Fator R está em ${pct(sim.base.simples.fatorR)}. Se ele cruzar 28%, o Simples muda de anexo. Vale revisar a folha antes de fechar o ano.`]
        : ['Conferir o sublimite de ICMS', `A partir de ${brl(3600000)} de receita anual o ICMS sai do DAS e passa a ser apurado à parte. Se você está perto disso, o comparativo muda de figura.`],
      ['Travar a receita dos 12 meses', 'O Simples é calculado pela receita acumulada, não pela do mês. Um pico em dezembro muda a faixa do ano inteiro.'],
      ['Mapear o crédito de IBS/CBS', 'Liste os insumos que hoje não geram crédito de PIS/COFINS. Eles passam a gerar crédito em 2027 — e isso pode inverter a decisão.'],
      ['Simular a migração em 2027', `A CBS cheia entra em 2027. Rode este cenário com o exercício de 2027 antes de decidir continuar no Simples.`],
      ['Preparar o split payment', 'A LC 214 prevê recolhimento no momento do pagamento. Isso muda o fluxo de caixa, não a alíquota — mas muda muito a operação.'],
      ['Documentar a decisão', 'Guarde esta memória de cálculo com a data. Se a fiscalização questionar a opção, o critério técnico é a sua defesa.']
    ];

    $('view-plano').innerHTML = `
      <div class="card">
        <div class="card-head">
          <div>
            <h3>Plano de ação</h3>
            <p>Seis movimentos, na ordem em que costumam importar.</p>
          </div>
        </div>
        <div class="plan">
          ${acoes.map(([t, d], i) => `
            <div class="plan-item">
              <span class="num">${i + 1}</span>
              <div><b>${t}</b><p>${d}</p></div>
            </div>`).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div><h3>Resumo executivo</h3><p>O parágrafo que você leva para a reunião.</p></div>
        </div>
        <p style="font-size:13.5px;line-height:1.65;color:var(--ink-2)">
          Para ${sim.input.nome ? `<b>${esc(sim.input.nome)}</b>` : 'a empresa'}, com faturamento de
          <b>${brl(sim.input.faturamento)}/mês</b> (${brl(sim.r12)}/ano) no setor de
          ${DATA.SETORES[sim.input.setor].label.toLowerCase()} em ${sim.input.uf}, o regime mais econômico em
          <b>${sim.input.ano}</b> é o <b>${esc(m.nome)}</b>, com carga estimada de
          <b>${brl(m.total)}/ano</b> (${pct(m.efetiva)} da receita) — ${brl(sim.reforma.segundo.total - m.total)} a menos
          que o ${esc(sim.reforma.segundo.nome)} e ${brl(pior.total - m.total)} a menos que o ${esc(pior.nome)}.
          Na projeção para 2033, o vencedor passa a ser o
          <b>${final.melhor === 'simples' ? 'Simples Nacional' : final.melhor === 'presumido' ? 'Lucro Presumido' : 'Lucro Real'}</b>,
          com ${brl(final[final.melhor])}/ano. Somando os oito anos, a escolha correta vale
          <b>${brl(sim.economiaCincoAnos)}</b>.
        </p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px" class="no-print">
          <button class="btn btn-primary" type="button" id="printBtn2">Gerar PDF</button>
          <button class="btn btn-ghost" type="button" id="csvBtn2">Baixar CSV</button>
          <button class="btn btn-ghost" type="button" id="shareBtn2">Copiar link</button>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div><h3>Perguntas para o contador</h3><p>O simulador dá a direção. A validação é dele.</p></div>
        </div>
        <ul style="display:grid;gap:8px;font-size:12.5px;color:var(--ink-2);line-height:1.5">
          <li>• A folha considerada aqui bate com a base do Fator R (pró-labore incluído)?</li>
          <li>• Há receita de exportação ou venda para fora do estado que muda o ICMS?</li>
          <li>• A empresa tem benefício estadual que deixaria de existir em 2033?</li>
          <li>• O ISS praticado no município é o que está neste cenário?</li>
          <li>• Existe prejuízo fiscal acumulado que tornaria o Lucro Real mais atraente?</li>
          <li>• O enquadramento no Simples ainda é possível no ano que vem?</li>
        </ul>
      </div>

      <div class="card">
        <div class="card-head">
          <div><h3>Limites deste simulador</h3><p>O que ele não faz — e você precisa saber.</p></div>
        </div>
        <ul style="display:grid;gap:7px;font-size:12px;color:var(--ink-3);line-height:1.5">
          <li>• Não apura ICMS-ST, DIFAL, IPI monofásico nem substituição tributária.</li>
          <li>• Não trata regimes específicos da LC 214 (combustíveis, financeiro, imobiliário).</li>
          <li>• Não considera prejuízo fiscal acumulado, LALUR nem JCP.</li>
          <li>• Usa alíquotas de referência; as definitivas serão fixadas pelo Senado.</li>
          <li>• Não substitui apuração oficial, guia de recolhimento nem parecer contábil.</li>
        </ul>
      </div>`;
  }

  /* --------------------------------- barra --------------------------------- */
  function renderMbar() {
    const m = sim.reforma.melhor;
    $('mbarVal').textContent = brl(m.total) + ' · ' + pct(m.efetiva);
    const ps = $('panelSum');
    if (ps) ps.textContent = m.nome.split(' ')[0] + ' · ' + brl(m.total);
  }

  /* -------------------------------- gráficos -------------------------------- */

  /* ------------------------------- interação ------------------------------- */
  function preencherControles() {
    $('setores').innerHTML = Object.entries(DATA.SETORES).map(([k, s]) => `
      <button class="sector" type="button" data-setor="${k}" aria-pressed="${state.setor === k}">
        <span class="emo">${s.emoji}</span>${s.label}
      </button>`).join('');

    $('uf').innerHTML = Object.entries(DATA.UFS).map(([k, u]) =>
      `<option value="${k}">${k} — ${u.nome}</option>`).join('');

    $('ano').innerHTML = DATA.ANOS.map((a) =>
      `<option value="${a}">${DATA.CRONOGRAMA[a].curto}</option>`).join('');

    $('reducao').innerHTML =
      `<option value="">Automático (pelo setor)</option>` +
      DATA.REDUCOES.map((r) => `<option value="${r.valor}">${r.label}</option>`).join('');
  }

  function syncControles() {
    document.querySelectorAll('#segTipo .seg-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === state.tipo)));
    document.querySelectorAll('#segModo .seg-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === state.simplesModo)));
    document.querySelectorAll('#setores .sector').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.setor === state.setor)));
    $('nome').value = state.nome;
    $('uf').value = state.uf;
    $('iss').value = String(state.iss);
    $('ano').value = String(state.ano);
    $('cbs').value = (state.cbs * 100).toFixed(1);
    $('ibs').value = (state.ibs * 100).toFixed(1);
    $('reducao').value = state.reducao === null ? '' : String(state.reducao);
    $('seletivo').value = (state.seletivo * 100).toFixed(1);

    $('faturamento').value = state.faturamento;
    $('folhaPct').value = Math.round(state.folhaPct * 100);
    $('comprasPct').value = Math.round(state.comprasPct * 100);
    $('despesasPct').value = Math.round(state.despesasPct * 100);
    $('fatVal').value = state.faturamento.toLocaleString('pt-BR');

    atualizarRotulos();
  }

  /* Marcas da régua recalculadas conforme a escala escolhida. */
  function marcasDaRegua(max) {
    const fmtMarca = (v) => {
      if (v >= 1e6) return (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + ' mi';
      if (v >= 1e3) return Math.round(v / 1e3) + 'k';
      return String(v);
    };
    const marcas = [0.0025, 0.25, 0.5, 0.75, 1].map((f) => Math.max(10000, Math.round(max * f / 10000) * 10000));
    marcas[0] = 10000;
    return marcas.map(fmtMarca);
  }

  function atualizarRotulos() {
    const margem = 1 - state.folhaPct - state.comprasPct - state.despesasPct;
    $('folhaVal').textContent = pct(state.folhaPct, 0);
    $('comprasVal').textContent = pct(state.comprasPct, 0);
    $('despesasVal').textContent = pct(state.despesasPct, 0);
    $('margemVal').textContent = pct(margem);
    $('margemVal').style.color = margem < 0 ? 'var(--danger)' : '';
    $('fatAnual').textContent = 'Receita anual: ' + brl(state.faturamento * 12) +
      ' · mensal equivalente: ' + brl(state.faturamento);

    const anualEl = $('fatAnualVal');
    if (anualEl && document.activeElement !== anualEl) {
      anualEl.value = (state.faturamento * 12).toLocaleString('pt-BR');
    }
    const mensalEl = $('fatVal');
    if (mensalEl && document.activeElement !== mensalEl) {
      mensalEl.value = state.faturamento.toLocaleString('pt-BR');
    }

    const r = $('faturamento');
    r.max = state.escalaMax;
    r.step = state.escalaMax <= 4000000 ? 10000 : 100000;
    r.value = Math.min(state.escalaMax, state.faturamento);

    const ruler = $('fatRuler');
    if (ruler) {
      const marcas = marcasDaRegua(state.escalaMax);
      if (ruler.children.length === marcas.length) {
        marcas.forEach((m, i) => { ruler.children[i].textContent = m; });
      } else {
        ruler.innerHTML = marcas.map((m) => `<span>${m}</span>`).join('');
      }
    }

    document.querySelectorAll('#segEscala .seg-btn').forEach((b) => {
      b.setAttribute('aria-pressed', String(Number(b.dataset.v) === state.escalaMax));
    });

    const p = ((Math.min(state.escalaMax, state.faturamento) - r.min) / (r.max - r.min)) * 100;
    r.style.setProperty('--fill', p + '%');
    ['folhaPct', 'comprasPct', 'despesasPct'].forEach((id) => {
      const el = $(id);
      el.style.setProperty('--fill', ((el.value - el.min) / (el.max - el.min)) * 100 + '%');
    });

    $('modoHint').textContent = state.simplesModo === 'credito'
      ? 'DAS sem as parcelas substituídas + IBS/CBS por fora, com crédito sobre insumos. Cenário neutro.'
      : 'DAS integral + IBS/CBS por fora, sem crédito sobre insumos. Cenário conservador.';
  }

  function lerFaturamento(txt) {
    const n = parseInt(String(txt).replace(/[^\d]/g, ''), 10);
    return Number.isFinite(n) ? n : state.faturamento;
  }

  /* ------------------------------- eventos ------------------------------- */
  function ligarEventos() {
    const painel = document.querySelector('.panel');

    painel.addEventListener('input', (e) => {
      const t = e.target;
      switch (t.id) {
        case 'nome': state.nome = t.value; break;
        case 'uf': state.uf = t.value; state.icms = DATA.UFS[t.value].icms; break;
        case 'iss': state.iss = parseFloat(t.value); break;
        case 'ano': state.ano = parseInt(t.value, 10); break;
        case 'cbs': state.cbs = (parseFloat(t.value) || 0) / 100; break;
        case 'ibs': state.ibs = (parseFloat(t.value) || 0) / 100; break;
        case 'reducao': state.reducao = t.value === '' ? null : parseFloat(t.value); break;
        case 'seletivo': state.seletivo = (parseFloat(t.value) || 0) / 100; break;
        case 'faturamento': state.faturamento = parseInt(t.value, 10); $('fatVal').value = state.faturamento.toLocaleString('pt-BR'); break;
        case 'fatVal': {
          const v = lerFaturamento(t.value);
          state.faturamento = Math.min(1000000000, Math.max(1000, v));
          $('faturamento').value = Math.min(state.escalaMax, state.faturamento);
          break;
        }
        case 'fatAnualVal': {
          const v = lerFaturamento(t.value);
          state.faturamento = Math.min(1000000000, Math.max(1000, Math.round(v / 12)));
          $('faturamento').value = Math.min(state.escalaMax, state.faturamento);
          break;
        }
        case 'folhaPct': state.folhaPct = parseInt(t.value, 10) / 100; break;
        case 'comprasPct': state.comprasPct = parseInt(t.value, 10) / 100; break;
        case 'despesasPct': state.despesasPct = parseInt(t.value, 10) / 100; break;
        default: return;
      }
      atualizarRotulos();
      agendar();
    });

    painel.addEventListener('blur', (e) => {
      if (e.target.id === 'fatVal') {
        $('fatVal').value = state.faturamento.toLocaleString('pt-BR');
        $('faturamento').value = Math.min(state.escalaMax, state.faturamento);
        atualizarRotulos();
      }
      if (e.target.id === 'fatAnualVal') {
        $('fatAnualVal').value = (state.faturamento * 12).toLocaleString('pt-BR');
        atualizarRotulos();
      }
    }, true);

    painel.addEventListener('click', (e) => {
      const setor = e.target.closest('[data-setor]');
      if (setor) {
        state.setor = setor.dataset.setor;
        state.reducao = null;
        document.querySelectorAll('#setores .sector').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.setor === state.setor)));
        $('reducao').value = '';
        agendar(true);
        return;
      }
      const seg = e.target.closest('.seg-btn');
      if (seg) {
        const grupo = seg.parentElement.id;
        if (grupo === 'segTipo') state.tipo = seg.dataset.v;
        if (grupo === 'segModo') state.simplesModo = seg.dataset.v;
        if (grupo === 'segEscala') {
          state.escalaMax = Number(seg.dataset.v);
          document.querySelectorAll('#segEscala .seg-btn').forEach((b) => b.setAttribute('aria-pressed', String(b === seg)));
          atualizarRotulos();
          agendar(true);
          return;
        }
        syncControles();
        agendar(true);
      }
    });

    document.querySelectorAll('.tab').forEach((b) => {
      b.addEventListener('click', () => {
        tabAtiva = b.dataset.tab;
        document.querySelectorAll('.tab').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
        document.querySelectorAll('.view').forEach((v) => v.classList.add('hidden'));
        $('view-' + tabAtiva).classList.remove('hidden');
        renderAtiva();
        if (window.innerWidth < 900) {
          $('hero').scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });

    $('view-memoria').addEventListener('click', (e) => {
      const seg = e.target.closest('#segMemoria .seg-btn');
      if (seg) {
        memoriaRegime = seg.dataset.v;
        document.querySelectorAll('#segMemoria .seg-btn').forEach((b) => b.setAttribute('aria-pressed', String(b === seg)));
        $('memoriaCorpo').innerHTML = ledgerHTML(memoriaRegime);
      }
      if (e.target.id === 'csvBtn') exportarCSV();
      if (e.target.id === 'printBtn') imprimir();
      if (e.target.id === 'copyBtn') copiarResumo();
    });

    $('view-plano').addEventListener('click', (e) => {
      if (e.target.id === 'printBtn2') imprimir();
      if (e.target.id === 'csvBtn2') exportarCSV();
      if (e.target.id === 'shareBtn2') compartilhar();
    });

    $('pdfBtn').addEventListener('click', imprimir);
    $('shareBtn').addEventListener('click', compartilhar);
    $('resetBtn').addEventListener('click', () => {
      state = { ...PADRAO };
      memoriaRegime = 'simples';
      syncControles();
      recalcular();
      toast('Parâmetros restaurados');
    });

    $('themeBtn').addEventListener('click', () => {
      const atual = document.documentElement.getAttribute('data-theme');
      const novo = atual === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', novo);
      try { localStorage.setItem('simulatrib:tema', novo); } catch (_) {}
    });

    $('glossaryBtn').addEventListener('click', () => abrirGlossario());
    $('modalClose').addEventListener('click', fecharModal);
    $('modal').addEventListener('click', (e) => { if (e.target.id === 'modal') fecharModal(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharModal(); });

    $('mbarBtn').addEventListener('click', () => {
      $('hero').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    $('panelToggle').addEventListener('click', () => {
      const p = document.querySelector('.panel');
      const colapsado = p.classList.toggle('collapsed');
      $('panelToggle').setAttribute('aria-expanded', String(!colapsado));
      $('panelToggle').querySelector('span').textContent = colapsado ? 'Editar' : 'Ocultar';
      if (!colapsado) p.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  /* ------------------------------- utilidades ------------------------------- */
  let frame = null;
  function agendar(estrutural) {
    if (estrutural) { sujo.panorama = sujo.comparativo = sujo.reforma = sujo.memoria = sujo.plano = true; }
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      sim = Engine.simular(state);
      render();
    });
  }

  function prepararImpressao() {
    const agora = new Date();
    $('rhSub').textContent = (sim.input.nome || 'Cenário sem identificação') + ' · ' +
      DATA.SETORES[sim.input.setor].label + ' · ' + sim.input.uf;
    $('rhMeta').innerHTML = 'Exercício ' + sim.input.ano + '<br>' +
      agora.toLocaleDateString('pt-BR') + ' às ' +
      agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    renderPanorama();
    renderComparativo();
    renderReforma();
    renderMemoria();
    renderPlano();
  }

  function imprimir() {
    prepararImpressao();
    setTimeout(() => window.print(), 60);
  }

  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._t);
    t._t = setTimeout(() => t.classList.remove('show'), 2400);
  }

  function abrirGlossario() {
    $('modalTitle').textContent = 'Glossário tributário';
    $('modalBody').innerHTML = `
      <dl class="gloss">
        <div><dt>Simples Nacional</dt><dd>Regime unificado para empresas com receita anual de até R$ 4,8 milhões. Um único documento (DAS) recolhe IRPJ, CSLL, PIS, COFINS, CPP, ICMS e ISS.</dd></div>
        <div><dt>Alíquota efetiva</dt><dd>É a carga real: total de tributos dividido pela receita. No Simples, sai da fórmula (RBT12 × nominal − parcela a deduzir) ÷ RBT12.</dd></div>
        <div><dt>RBT12</dt><dd>Receita bruta acumulada nos 12 meses anteriores. Define a faixa do Simples — não é o faturamento do mês.</dd></div>
        <div><dt>Fator R</dt><dd>Folha de pagamento dos 12 meses dividida pela receita dos 12 meses. Acima de 28%, o serviço cai no Anexo III (mais barato); abaixo, no Anexo V.</dd></div>
        <div><dt>Lucro Presumido</dt><dd>O imposto é calculado sobre uma margem fixada em lei (8% a 32% da receita), independentemente do lucro real.</dd></div>
        <div><dt>Lucro Real</dt><dd>O imposto incide sobre o lucro efetivo. Permite compensar prejuízo e tomar crédito amplo de PIS/COFINS.</dd></div>
        <div><dt>CPP</dt><dd>Contribuição Previdenciária Patronal: 20% sobre a folha, mais RAT e terceiros. No Simples dos Anexos I, II, III e V ela está dentro do DAS.</dd></div>
        <div><dt>IVA dual</dt><dd>O modelo da reforma: CBS (federal) + IBS (estadual e municipal), com crédito amplo e não cumulatividade plena.</dd></div>
        <div><dt>IBS</dt><dd>Imposto sobre Bens e Serviços. Substitui ICMS e ISS a partir de 2029, com transição até 2033.</dd></div>
        <div><dt>CBS</dt><dd>Contribuição sobre Bens e Serviços. Substitui PIS, COFINS e IPI, com alíquota cheia a partir de 2027.</dd></div>
        <div><dt>Imposto Seletivo</dt><dd>O "imposto do pecado": incide sobre bens e serviços prejudiciais à saúde ou ao meio ambiente.</dd></div>
        <div><dt>Split payment</dt><dd>Mecanismo da LC 214 em que o IBS/CBS é retido e recolhido no momento do pagamento, e não na apuração.</dd></div>
      </dl>`;
    $('modal').classList.add('open');
  }

  function fecharModal() { $('modal').classList.remove('open'); }

  function exportarCSV() {
    const L = sim.reforma.lista;
    const linhas = [
      ['SimulaTrib — Simulador Tributário (LC 214/2025)'],
      ['Gerado em', new Date().toLocaleString('pt-BR')],
      [],
      ['Empresa', sim.input.nome || '—'],
      ['Setor', DATA.SETORES[sim.input.setor].label],
      ['UF', sim.input.uf],
      ['Faturamento mensal', sim.input.faturamento],
      ['Receita anual', sim.r12],
      ['Folha (% receita)', pct(sim.input.folhaPct)],
      ['Compras (% receita)', pct(sim.input.comprasPct)],
      ['Despesas (% receita)', pct(sim.input.despesasPct)],
      ['Exercício', sim.input.ano],
      [],
      ['Rubrica', ...L.map((r) => r.nome)],
      ['IRPJ', ...L.map((r) => (r.regime === 'simples' ? 0 : r.irpj.total))],
      ['CSLL', ...L.map((r) => (r.regime === 'simples' ? 0 : r.csll))],
      ['PIS/COFINS', ...L.map((r) => (r.regime === 'simples' ? 0 : r.pisCofins))],
      ['ICMS/ISS', ...L.map((r) => (r.regime === 'simples' ? 0 : r.icms + r.iss))],
      ['CPP', ...L.map((r) => (r.regime === 'simples' ? r.cppFora : r.cpp))],
      ['IBS/CBS', ...L.map((r) => r.iva)],
      ['DAS', ...L.map((r) => (r.regime === 'simples' ? r.das : 0))],
      ['TOTAL', ...L.map((r) => r.total)],
      ['Alíquota efetiva', ...L.map((r) => pct(r.efetiva))],
      [],
      ['Projeção'],
      ['Ano', 'Simples', 'Presumido', 'Real', 'Vencedor'],
      ...sim.projecao.map((p) => [p.ano, p.simples, p.presumido, p.real, p.melhor])
    ];

    const csv = '\uFEFF' + linhas.map((l) =>
      l.map((c) => {
        const s = String(c == null ? '' : c);
        return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(';')).join('\r\n');

    baixar(csv, 'simulatrib-' + (sim.input.nome || 'cenario').replace(/[^\w]+/g, '-').toLowerCase() + '.csv', 'text/csv;charset=utf-8');
    toast('CSV gerado');
  }

  function baixar(conteudo, nome, tipo) {
    const blob = new Blob([conteudo], { type: tipo });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = nome;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function copiarResumo() {
    const m = sim.reforma.melhor;
    const txt = `SimulaTrib — ${sim.input.ano}
${sim.input.nome || 'Cenário'} · ${DATA.SETORES[sim.input.setor].label} · ${sim.input.uf}
Faturamento: ${brl(sim.input.faturamento)}/mês (${brl(sim.r12)}/ano)
Melhor regime: ${m.nome} — ${brl(m.total)}/ano (${pct(m.efetiva)})
Alternativas: ${sim.reforma.lista.filter(r => r !== m).map(r => `${r.nome} ${brl(r.total)}`).join(' · ')}
Economia vs 2º lugar: ${brl(sim.reforma.segundo.total - m.total)}/ano`;
    navigator.clipboard.writeText(txt).then(() => toast('Resumo copiado'), () => toast('Não foi possível copiar'));
  }

  function compartilhar() {
    const dados = btoa(encodeURIComponent(JSON.stringify(state)));
    const url = location.origin + location.pathname + '#s=' + dados;
    navigator.clipboard.writeText(url).then(
      () => toast('Link do cenário copiado'),
      () => toast('Copie da barra de endereços')
    );
  }

  function lerAbaDaURL() {
    const m = /(?:^|[#&])t=([a-z]+)/.exec(location.hash);
    const validas = ['panorama', 'comparativo', 'reforma', 'memoria', 'plano'];
    if (m && validas.includes(m[1])) tabAtiva = m[1];
  }

  function carregarDaURL() {
    const partes = location.hash.replace(/^#/, '').split('&');
    const alvo = partes.find((p) => p.startsWith('s='));
    if (!alvo) return false;
    try {
      const obj = JSON.parse(decodeURIComponent(atob(alvo.slice(2))));
      state = { ...PADRAO, ...obj };
      return true;
    } catch (_) { return false; }
  }

  /* --------------------------------- boot --------------------------------- */
  function init() {
    try {
      const tema = localStorage.getItem('simulatrib:tema');
      if (tema) document.documentElement.setAttribute('data-theme', tema);
    } catch (_) {}

    if (window.innerWidth <= 900) {
      document.querySelector('.panel').classList.add('collapsed');
      $('panelToggle').setAttribute('aria-expanded', 'false');
      $('panelToggle').querySelector('span').textContent = 'Editar';
    }
    preencherControles();
    carregarDaURL();
    lerAbaDaURL();
    syncControles();
    ligarEventos();
    document.querySelectorAll('.tab').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.tab === tabAtiva)));
    document.querySelectorAll('.view').forEach((v) => v.classList.add('hidden'));
    $('view-' + tabAtiva).classList.remove('hidden');
    sim = Engine.simular(state);
    render();

    // persistência local
    window.addEventListener('beforeunload', () => {
      try { localStorage.setItem('simulatrib:estado', JSON.stringify(state)); } catch (_) {}
    });
  }

  window.addEventListener('beforeprint', prepararImpressao);

  document.addEventListener('DOMContentLoaded', init);
})();
