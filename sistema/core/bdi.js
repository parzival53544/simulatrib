'use strict';
/* =========================================================================
   BDI — fórmula do TCU (Acórdão 2.622/2013-Plenário) e cenários de referência
   =========================================================================
   BDI = { [(1 + AC + S + R + G) × (1 + DF) × (1 + L)] / (1 − T) } − 1

   AC  administração central
   S   seguros
   R   riscos
   G   garantias
   DF  despesas financeiras
   L   lucro
   T   tributos sobre a receita (PIS, COFINS, ISS, CPRB, CBS, IBS)
   ========================================================================= */

const PREMISSAS = Object.freeze({
  ac: 2.40,   // administração central
  s: 0.40,    // seguros
  r: 0.55,    // riscos
  g: 0.40,    // garantias
  df: 1.23,   // despesas financeiras
  l: 7.40     // lucro
});

const FAIXAS_TCU = Object.freeze({
  ac: [1.5, 4.0],
  s: [0.3, 1.5],
  r: [0.5, 1.5],
  g: [0.4, 0.8],
  df: [0.9, 1.5],
  l: [6.0, 9.0]
});

/** Soma dos tributos que incidem sobre a receita do contrato. */
function tributos(p) {
  return ['pis', 'cofins', 'iss', 'cprb', 'cbs', 'ibs']
    .reduce((acc, k) => acc + (Number(p[k]) || 0), 0);
}

/**
 * BDI a partir das premissas em percentual (não em decimal).
 * @returns {{bdi:number, tributos:number, numerador:number, premissas:object}}
 */
function calcular(p = {}) {
  const m = { ...PREMISSAS, ...p };
  const t = p.tributos ? Number(p.tributos) : tributos(p);
  const bloco1 = 1 + m.ac / 100 + m.s / 100 + m.r / 100 + m.g / 100;
  const bloco2 = 1 + m.df / 100;
  const bloco3 = 1 + m.l / 100;
  const numerador = bloco1 * bloco2 * bloco3;
  const denominador = 1 - t / 100;
  const bdi = numerador / denominador - 1;
  return {
    bdi,
    tributos: t,
    numerador,
    denominador,
    premissas: m,
    bdiPct: bdi * 100
  };
}

/** Multiplicador preço/custo: (1 + BDI). */
function multiplicador(p) {
  return 1 + calcular(p).bdi;
}

/* ---------------------------------------------------------------------------
   Cenários de referência do produto.
   Todos reproduzem o mesmo bloco (1+AC+S+R+G)(1+DF)(1+L) = 1,12798058.
   A diferença entre eles é exclusivamente T.
   ------------------------------------------------------------------------- */

const CENARIOS = Object.freeze([
  {
    id: 'atual',
    nome: 'Cenário atual',
    subtitulo: 'PIS/COFINS cumulativo + ISS',
    ano: 2026,
    tributos: { pis: 0.65, cofins: 3.00, iss: 5.00, cprb: 0, cbs: 0, ibs: 0 },
    nota: 'Regime cumulativo (Lucro Presumido). PIS 0,65% + COFINS 3,00% + ISS 5,00%.',
    referencia: 23.48
  },
  {
    id: '2027-sem-redutor',
    nome: '2027 sem redutor',
    subtitulo: 'CBS cheia de 10,50%',
    ano: 2027,
    tributos: { pis: 0, cofins: 0, iss: 5.00, cprb: 0, cbs: 10.40, ibs: 0.10 },
    nota: 'CBS de 10,40% (alíquota-padrão) + IBS de 0,10% (fase de teste) + ISS 5,00% = 15,50%. Sem o redutor de compras públicas.',
    referencia: 33.49
  },
  {
    id: '2027-com-redutor',
    nome: '2027 com redutor',
    subtitulo: 'CBS 6,27% para a administração pública',
    ano: 2027,
    tributos: { pis: 0, cofins: 0, iss: 5.00, cprb: 0, cbs: 6.27, ibs: 0.10 },
    nota: '10,40% (alíquota-padrão) × (1 − 39,70%) = 6,27%. Redutor da RS 61/2026 para compras da administração direta, autarquias e fundações.',
    referencia: 27.27
  }
]);

/** Cenário alternativo: cálculo do TCU (out/2026), superado pela RS 61/2026. */
const CENARIO_TCU = Object.freeze({
  id: 'tcu',
  nome: 'Cálculo do TCU',
  subtitulo: 'CBS 11,30% com redutor de 44,20%',
  ano: 2027,
  tributos: { pis: 0, cofins: 0, iss: 5.00, cprb: 0, cbs: 6.31, ibs: 0.10 },
  nota: 'Proposta do TCU em 28/10/2026 (Acórdão de relatoria do Min. Vital do Rêgo): 11,3468% arredondado a 11,30%, redutor de 44,20% → 6,31% nas compras públicas.',
  referencia: null
});

/** Tabela comparativa dos cenários, com conferência do valor de referência. */
function compararCenarios(premissas = {}) {
  return CENARIOS.map((c) => {
    const t = tributos(c.tributos);
    const r = calcular({ ...premissas, tributos: t });
    return {
      ...c,
      t,
      bdiPct: r.bdiPct,
      confere: c.referencia == null ? null : Math.abs(r.bdiPct - c.referencia) < 0.005
    };
  });
}

/**
 * Impacto de uma mudança de T no preço final, mantendo o custo constante.
 * preço = custo × (1 + BDI)  ⇒  Δpreço% = (1−T_antes)/(1−T_depois) − 1
 * É idêntico ao quociente entre os (1+BDI) — usado como conferência cruzada.
 */
function impactoNoPreco(tAntes, tDepois) {
  return (1 - tAntes / 100) / (1 - tDepois / 100) - 1;
}

/** Faixa TCU de cada premissa, para sinalizar valores fora do intervalo usual. */
function alertasFaixa(p = {}) {
  const m = { ...PREMISSAS, ...p };
  const out = [];
  for (const [k, [min, max]] of Object.entries(FAIXAS_TCU)) {
    const v = Number(m[k]);
    if (Number.isFinite(v) && (v < min || v > max)) {
      out.push({ campo: k, valor: v, faixa: [min, max] });
    }
  }
  return out;
}

module.exports = {
  PREMISSAS,
  FAIXAS_TCU,
  CENARIOS,
  CENARIO_TCU,
  tributos,
  calcular,
  multiplicador,
  compararCenarios,
  impactoNoPreco,
  alertasFaixa
};
