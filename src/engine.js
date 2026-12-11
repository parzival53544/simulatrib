/* =========================================================================
   SimulaTrib — Motor de cálculo
   Puro: recebe um objeto de entrada, devolve um objeto de saída. Sem DOM.
   ========================================================================= */

const Engine = (() => {
  'use strict';

  const P = DATA.PARAMS;

  /* ------------------------------ utilidades ------------------------------ */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);

  function faixaDe(anexoKey, rbt12) {
    const faixas = DATA.ANEXOS[anexoKey].faixas;
    for (let i = 0; i < faixas.length; i++) {
      if (rbt12 <= faixas[i][0]) return { indice: i, ...{ limite: faixas[i][0], nominal: faixas[i][1], pd: faixas[i][2] } };
    }
    const last = faixas[faixas.length - 1];
    return { indice: faixas.length - 1, limite: last[0], nominal: last[1], pd: last[2] };
  }

  function reparticaoNormalizada(anexoKey, indice) {
    const raw = DATA.ANEXOS[anexoKey].reparticao[indice] || {};
    const total = Object.values(raw).reduce((a, b) => a + b, 0) || 1;
    const out = {};
    for (const k in raw) out[k] = raw[k] / total;
    return out;
  }

  function resolveAnexo(setorKey, fatorR) {
    const s = DATA.SETORES[setorKey];
    if (s.anexo === 'III' && s.fatorR) return fatorR >= P.fatorRLimite ? 'III' : 'V';
    if (s.anexo === 'V') return fatorR >= P.fatorRLimite ? 'III' : 'V';
    return s.anexo;
  }

  function irpjSobre(base) {
    if (base <= 0) return { normal: 0, adicional: 0, total: 0 };
    const normal = base * P.irpj;
    const adicional = Math.max(0, base - P.limiteAdicionalAnual) * P.adicionalIRPJ;
    return { normal, adicional, total: normal + adicional };
  }

  /* ------------------------------ Simples ------------------------------ */
  function calcularSimples(inp) {
    const s = DATA.SETORES[inp.setor];
    const r12 = inp.faturamento * 12;
    const folha12 = r12 * inp.folhaPct;
    const fatorR = r12 > 0 ? folha12 / r12 : 0;
    const anexoKey = resolveAnexo(inp.setor, fatorR);
    const faixa = faixaDe(anexoKey, r12);
    const elegivel = r12 <= P.limiteSimples;

    // alíquota efetiva = (RBT12 × nominal − PD) / RBT12
    const efetiva = r12 > 0 ? Math.max(0.004, (r12 * faixa.nominal - faixa.pd) / r12) : 0;
    const dasAnual = r12 * efetiva;
    const reparticao = reparticaoNormalizada(anexoKey, faixa.indice);

    // Anexo IV não inclui a CPP no DAS
    const cppFora = anexoKey === 'IV' ? folha12 * P.cpp : 0;

    const tributos = {};
    for (const k in reparticao) tributos[k] = dasAnual * reparticao[k];

    return {
      regime: 'simples',
      nome: 'Simples Nacional',
      elegivel,
      anexoKey,
      anexoNome: DATA.ANEXOS[anexoKey].nome,
      anexoDesc: DATA.ANEXOS[anexoKey].descricao,
      faixaIndice: faixa.indice,
      faixaNominal: faixa.nominal,
      parcelaDeduzir: faixa.pd,
      efetiva,
      dasAnual,
      dasMensal: dasAnual / 12,
      cppFora,
      total: dasAnual + cppFora,
      efetivaTotal: r12 > 0 ? (dasAnual + cppFora) / r12 : 0,
      fatorR,
      folha12,
      reparticao,
      tributos,
      detalhe: {
        rbt12: r12,
        baseCalculo: r12 * faixa.nominal,
        menosPD: faixa.pd
      }
    };
  }

  /* ------------------------------ Presumido ------------------------------ */
  function calcularPresumido(inp) {
    const s = DATA.SETORES[inp.setor];
    const r12 = inp.faturamento * 12;
    const compras12 = r12 * inp.comprasPct;
    const folha12 = r12 * inp.folhaPct;

    const baseIRPJ = r12 * s.presuncaoIRPJ;
    const baseCSLL = r12 * s.presuncaoCSLL;
    const irpj = irpjSobre(baseIRPJ);
    const csll = baseCSLL * P.csll;
    const pisCofins = r12 * P.pisCofinsCumulativo;

    const icmsDebito = s.icms ? r12 * inp.icms : 0;
    const icmsCredito = s.icms ? compras12 * inp.icms : 0;
    const icms = Math.max(0, icmsDebito - icmsCredito);
    const iss = s.iss ? r12 * inp.iss : 0;
    const cpp = folha12 * P.cpp;

    const total = irpj.total + csll + pisCofins + icms + iss + cpp;

    return {
      regime: 'presumido',
      nome: 'Lucro Presumido',
      elegivel: r12 <= 78000000,
      baseIRPJ, baseCSLL,
      presuncaoIRPJ: s.presuncaoIRPJ,
      presuncaoCSLL: s.presuncaoCSLL,
      irpj, csll, pisCofins, icms, icmsDebito, icmsCredito, iss, cpp,
      total,
      efetiva: r12 > 0 ? total / r12 : 0,
      mensal: total / 12,
      compras12, folha12
    };
  }

  /* ------------------------------ Lucro Real ------------------------------ */
  function calcularReal(inp) {
    const s = DATA.SETORES[inp.setor];
    const r12 = inp.faturamento * 12;
    const compras12 = r12 * inp.comprasPct;
    const folha12 = r12 * inp.folhaPct;
    const cpp = folha12 * P.cpp;

    // custos e despesas dedutíveis (a CPP também é despesa dedutível)
    const margemBruta = 1 - inp.comprasPct - inp.folhaPct - inp.despesasPct;
    const lucro = r12 * margemBruta - cpp;

    const irpj = irpjSobre(lucro);
    const csll = Math.max(0, lucro) * P.csll;

    // PIS/COFINS não cumulativo com crédito sobre insumos
    const pisCofinsDebito = r12 * P.pisCofinsNaoCumulativo;
    const pisCofinsCredito = compras12 * P.pisCofinsNaoCumulativo;
    const pisCofins = Math.max(0, pisCofinsDebito - pisCofinsCredito);

    const icmsDebito = s.icms ? r12 * inp.icms : 0;
    const icmsCredito = s.icms ? compras12 * inp.icms : 0;
    const icms = Math.max(0, icmsDebito - icmsCredito);
    const iss = s.iss ? r12 * inp.iss : 0;

    const total = irpj.total + csll + pisCofins + icms + iss + cpp;

    return {
      regime: 'real',
      nome: 'Lucro Real',
      elegivel: true,
      lucro,
      margemLiquida: r12 > 0 ? lucro / r12 : 0,
      irpj, csll, pisCofins, icms, icmsDebito, icmsCredito, iss, cpp,
      pisCofinsDebito, pisCofinsCredito,
      total,
      efetiva: r12 > 0 ? total / r12 : 0,
      mensal: total / 12,
      compras12, folha12,
      prejuizo: lucro < 0
    };
  }

  /* --------------------- Reforma — parâmetros do ano --------------------- */
  function paramsAno(inp, ano) {
    const cr = DATA.CRONOGRAMA[ano] || DATA.CRONOGRAMA[2033];
    const cbs = ano === 2026 ? cr.cbs : inp.cbs;
    const ibs = inp.ibs * cr.ibsShare;
    return {
      ...cr,
      cbs,
      ibs,
      iva: cbs + ibs,
      reducao: inp.reducao,
      fatorReducao: 1 - inp.reducao
    };
  }

  /* --------------------- Reforma — carga por regime --------------------- */
  function calcularReforma(inp, ano, base) {
    const pa = paramsAno(inp, ano);
    const r12 = inp.faturamento * 12;
    const compras12 = r12 * inp.comprasPct;
    const s = DATA.SETORES[inp.setor];

    const seletivo = pa.seletivo ? r12 * inp.seletivo : 0;

    // ---------- Simples ----------
    const sp = base.simples;
    let dasReforma = sp.dasAnual;
    let creditoSimples = 0;

    if (inp.simplesModo === 'credito') {
      // DAS perde a parcela de PIS/COFINS e de ICMS/ISS conforme a transição
      const sharePisCofins = (sp.reparticao.pis || 0) + (sp.reparticao.cofins || 0);
      const shareIcmsIss = (sp.reparticao.icms || 0) + (sp.reparticao.iss || 0);
      dasReforma = sp.dasAnual * (1 - sharePisCofins * (1 - pa.pisCofins) - shareIcmsIss * (1 - pa.icmsIss));
      creditoSimples = compras12 * pa.iva * pa.fatorReducao;
    }

    const debitoSimples = r12 * pa.iva * pa.fatorReducao;
    const ivaSimples = Math.max(0, debitoSimples - creditoSimples);
    const simplesReforma = {
      regime: 'simples',
      elegivel: sp.elegivel,
      nome: 'Simples Nacional',
      modelo: inp.simplesModo === 'credito' ? 'DAS reduzido' : 'DAS integral',
      das: dasReforma,
      cppFora: sp.cppFora,
      iva: ivaSimples,
      debitoIva: debitoSimples,
      creditoIva: creditoSimples,
      seletivo,
      total: dasReforma + sp.cppFora + ivaSimples + seletivo,
      efetiva: r12 > 0 ? (dasReforma + sp.cppFora + ivaSimples + seletivo) / r12 : 0
    };

    // ---------- Presumido e Real ----------
    function regular(reg) {
      const pisCofins = reg.pisCofins * pa.pisCofins;
      const icms = reg.icms * pa.icmsIss;
      const iss = reg.iss * pa.icmsIss;
      const debito = r12 * pa.iva * pa.fatorReducao;
      const credito = compras12 * pa.iva * pa.fatorReducao;
      const iva = Math.max(0, debito - credito);
      const total = reg.irpj.total + reg.csll + pisCofins + icms + iss + reg.cpp + iva + seletivo;
      return {
        regime: reg.regime,
        nome: reg.nome,
        irpj: reg.irpj,
        csll: reg.csll,
        pisCofins, icms, iss,
        cpp: reg.cpp,
        iva, debitoIva: debito, creditoIva: credito,
        seletivo,
        total,
        efetiva: r12 > 0 ? total / r12 : 0
      };
    }

    const presumidoReforma = regular(base.presumido);
    const realReforma = regular(base.real);

    const lista = [simplesReforma, presumidoReforma, realReforma];
    const elegiveis = lista.filter((r) => r.elegivel !== false);
    const ordenada = [...elegiveis].sort((a, b) => a.total - b.total);

    return {
      ano, params: pa, lista, elegiveis,
      melhor: ordenada[0], segundo: ordenada[1] || ordenada[0],
      economia: (ordenada[1] ? ordenada[1].total : ordenada[0].total) - ordenada[0].total,
      seletivo
    };
  }

  /* --------------------- Regime regular (migração) --------------------- */
  function simplesComoRegular(inp, base) {
    // Simples que migra para o regime regular: usa o cálculo do Presumido
    return { ...base.presumido, nome: 'Regime regular' };
  }

  /* ------------------------------ Simulação ------------------------------ */
  function simular(inpRaw) {
    const inp = normalizar(inpRaw);
    const r12 = inp.faturamento * 12;

    const simples = calcularSimples(inp);
    const presumido = calcularPresumido(inp);
    const real = calcularReal(inp);

    const base = { simples, presumido, real };

    // Comparativo do ano escolhido (já com a reforma aplicada)
    const reforma = calcularReforma(inp, inp.ano, base);

    // Ranking do ano escolhido
    const ranking = [...reforma.elegiveis].sort((a, b) => a.total - b.total);
    ranking.forEach((r, i) => { r.posicao = i + 1; });

    // Série histórica 2026 → 2033
    const projecao = DATA.ANOS.map(ano => {
      const rr = calcularReforma(inp, ano, base);
      return {
        ano,
        simples: rr.lista[0].total,
        presumido: rr.lista[1].total,
        real: rr.lista[2].total,
        melhor: rr.melhor.regime,
        efetivaMelhor: rr.melhor.efetiva
      };
    });

    // Cenário sem reforma (regras de hoje, para referência)
    const hoje = {
      simples: simples.total,
      presumido: presumido.total,
      real: real.total
    };

    // Ponto de virada: em que faturamento o 2º colocado assume
    const pontoVirada = acharPontoVirada(inp, ranking[0].regime, ranking[1].regime);

    // Matriz de sensibilidade
    const matriz = montarMatriz(inp);

    // Alertas
    const alertas = montarAlertas(inp, { simples, presumido, real, reforma, r12 });

    return {
      input: inp,
      r12,
      margemBruta: 1 - inp.comprasPct - inp.folhaPct - inp.despesasPct,
      simples, presumido, real, base,
      reforma, ranking,
      projecao, hoje,
      pontoVirada,
      matriz,
      alertas,
      economiaAnual: ranking[1].total - ranking[0].total,
      economiaMensal: (ranking[1].total - ranking[0].total) / 12,
      economiaCincoAnos: somarEconomiaCincoAnos(inp, base)
    };
  }

  function somarEconomiaCincoAnos(inp, base) {
    let total = 0;
    for (const ano of DATA.ANOS) {
      const rr = calcularReforma(inp, ano, base);
      const ord = [...rr.lista].sort((a, b) => a.total - b.total);
      total += ord[1].total - ord[0].total;
    }
    return total;
  }

  function acharPontoVirada(inp, melhorRegime, segundoRegime) {
    if (melhorRegime === segundoRegime) return null;
    const chave = { simples: 0, presumido: 1, real: 2 };

    function totalEm(fat) {
      const teste = normalizar({ ...inp, faturamento: fat });
      const b = {
        simples: calcularSimples(teste),
        presumido: calcularPresumido(teste),
        real: calcularReal(teste)
      };
      const rr = calcularReforma(teste, inp.ano, b);
      return {
        a: rr.lista[chave[melhorRegime]].total,
        b: rr.lista[chave[segundoRegime]].total
      };
    }

    const atual = totalEm(inp.faturamento);
    const vencedorAtual = atual.a <= atual.b ? melhorRegime : segundoRegime;
    const desafiante = vencedorAtual === melhorRegime ? segundoRegime : melhorRegime;

    let lo = 10000, hi = 8000000;
    let achou = null;
    let prev = null;

    for (let i = 0; i <= 60; i++) {
      const mid = (lo + hi) / 2;
      const t = totalEm(mid);
      const vence = (vencedorAtual === melhorRegime ? t.a <= t.b : t.b <= t.a);
      if (vence) lo = mid; else { hi = mid; achou = mid; }
      prev = mid;
    }

    if (!achou || achou < 15000 || achou > 7900000) return null;
    return { faturamento: achou, de: vencedorAtual, para: desafiante };
  }

  function montarMatriz(inp) {
    const fatoes = [0.25, 0.5, 1, 2, 4];
    const margens = [0.10, 0.20, 0.30, 0.40, 0.50];
    const linhas = [];

    for (const f of fatoes) {
      const fat = inp.faturamento * f;
      const celulas = [];
      for (const m of margens) {
        const despesas = clamp(1 - inp.comprasPct - inp.folhaPct - m, 0, 0.95);
        const teste = normalizar({ ...inp, faturamento: fat, despesasPct: despesas });
        const b = {
          simples: calcularSimples(teste),
          presumido: calcularPresumido(teste),
          real: calcularReal(teste)
        };
        const rr = calcularReforma(teste, inp.ano, b);
        const ord = [...rr.elegiveis].sort((a, b2) => a.total - b2.total);
        celulas.push({
          margem: m,
          regime: ord[0].regime,
          efetiva: ord[0].efetiva,
          total: ord[0].total
        });
      }
      linhas.push({ faturamento: fat, celulas });
    }
    return { margens, linhas };
  }

  function montarAlertas(inp, c) {
    const out = [];
    const { simples, real, reforma, r12 } = c;

    if (!simples.elegivel) {
      out.push({
        nivel: 'critico', icone: '🚫', titulo: 'Fora do Simples Nacional',
        texto: `A receita dos últimos 12 meses (${brl(r12)}) ultrapassa o limite de ${brl(P.limiteSimples)}. O Simples não é uma opção neste cenário.`
      });
    } else if (r12 > P.sublimiteIcmsIss) {
      out.push({
        nivel: 'atencao', icone: '⚠️', titulo: 'Acima do sublimite de ICMS/ISS',
        texto: `Acima de ${brl(P.sublimiteIcmsIss)} o ICMS e o ISS passam a ser apurados fora do DAS. O comparativo considera o DAS cheio — a carga real tende a ser maior.`
      });
    }

    const pertoFatorR = Math.abs(simples.fatorR - P.fatorRLimite) < 0.04;
    if (pertoFatorR && (DATA.SETORES[inp.setor].fatorR)) {
      out.push({
        nivel: 'atencao', icone: '🎯', titulo: 'Fator R na zona de risco',
        texto: `Seu Fator R está em ${pct(simples.fatorR)} — a linha de corte é 28%. Uma variação pequena na folha troca o Anexo III pelo V e muda tudo.`
      });
    }

    if (real.prejuizo) {
      out.push({
        nivel: 'atencao', icone: '📉', titulo: 'Prejuízo no Lucro Real',
        texto: 'Com a estrutura de custos informada, o Lucro Real fecha no vermelho. IRPJ e CSLL ficam zerados, mas a empresa ainda paga tributos sobre a receita.'
      });
    }

    if (inp.ano === 2026) {
      out.push({
        nivel: 'info', icone: '🧪', titulo: '2026 é ano de teste',
        texto: 'A CBS de 0,9% e o IBS de 0,1% já são cobrados, mas PIS/COFINS/ICMS/ISS continuam integrais. Na prática, 2026 é o ano de maior carga da década.'
      });
    }

    if (inp.simplesModo === 'fora' && inp.ano >= 2027 && simples.elegivel) {
      out.push({
        nivel: 'atencao', icone: '🔗', titulo: 'Simples e o crédito do cliente',
        texto: 'No modelo "Simples puro", o IBS/CBS é cobrado por fora e o seu cliente B2B aproveita crédito limitado. Se ele for grande, pode preferir comprar de um fornecedor do regime regular.'
      });
    }

    if (inp.setor === 'saude' || inp.setor === 'construcao') {
      out.push({
        nivel: 'info', icone: '🌿', titulo: 'Redução setorial aplicada',
        texto: `O setor de ${DATA.SETORES[inp.setor].label.toLowerCase()} tem redução de 60% na alíquota do IBS/CBS. Isso muda o jogo na comparação pós-2027.`
      });
    }

    if (inp.folhaPct + inp.comprasPct + inp.despesasPct > 0.98) {
      out.push({
        nivel: 'critico', icone: '🧩', titulo: 'Custos somam quase toda a receita',
        texto: 'Folha + insumos + despesas consomem praticamente 100% do faturamento. Reveja os percentuais — a margem está irreal.'
      });
    }

    if (inp.iss < 0.02 || inp.iss > 0.05) {
      out.push({
        nivel: 'atencao', icone: '🏛️', titulo: 'ISS fora da faixa legal',
        texto: 'O ISS varia de 2% a 5%, conforme o município. O valor informado está fora desse intervalo.'
      });
    }

    if (!out.length) {
      out.push({
        nivel: 'ok', icone: '✅', titulo: 'Nenhum alerta crítico',
        texto: 'Os parâmetros informados estão dentro das faixas esperadas. Confira a memória de cálculo antes de decidir.'
      });
    }

    return out;
  }

  /* ------------------------------ normalizar ------------------------------ */
  function normalizar(i = {}) {
    const setor = DATA.SETORES[i.setor] ? i.setor : 'comercio';
    const s = DATA.SETORES[setor];
    const uf = DATA.UFS[i.uf] ? i.uf : 'SP';
    const ano = DATA.CRONOGRAMA[i.ano] ? +i.ano : 2026;
    const reducaoAuto = s.reducaoReforma;

    return {
      tipo: i.tipo === 'multiplos' ? 'multiplos' : 'unica',
      nome: (i.nome || '').toString().slice(0, 80),
      setor,
      uf,
      iss: clamp(num(i.iss, 0.04), 0, 0.05),
      faturamento: clamp(num(i.faturamento, 350000), 1000, 8000000),
      folhaPct: clamp(num(i.folhaPct, 0.20), 0, 0.95),
      comprasPct: clamp(num(i.comprasPct, 0.35), 0, 0.95),
      despesasPct: clamp(num(i.despesasPct, 0.15), 0, 0.95),
      icms: clamp(num(i.icms, DATA.UFS[uf].icms), 0, 0.35),
      ano,
      cbs: clamp(num(i.cbs, P.cbsRef), 0, 0.30),
      ibs: clamp(num(i.ibs, P.ibsRef), 0, 0.40),
      reducao: i.reducao === undefined || i.reducao === null ? reducaoAuto : clamp(num(i.reducao, reducaoAuto), 0, 1),
      seletivo: clamp(num(i.seletivo, 0), 0, 0.30),
      simplesModo: i.simplesModo === 'fora' ? 'fora' : 'credito'
    };
  }

  /* ------------------------------ formatação ------------------------------ */
  const brlFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const brlFmt2 = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const brl = v => brlFmt.format(Number.isFinite(v) ? v : 0);
  const brl2 = v => brlFmt2.format(Number.isFinite(v) ? v : 0);
  const pct = (v, d = 1) => (Number.isFinite(v) ? (v * 100).toFixed(d).replace('.', ',') + '%' : '—');
  const pct2 = (v) => (Number.isFinite(v) ? (v * 100).toFixed(2).replace('.', ',') + '%' : '—');

  return { simular, normalizar, paramsAno, brl, brl2, pct, pct2, calcularSimples, calcularPresumido, calcularReal, calcularReforma, resolveAnexo, faixaDe };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
