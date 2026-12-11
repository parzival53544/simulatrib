/* =========================================================================
   SimulaTrib — Base de dados tributária
   Fontes: LC 123/2006 (Anexos I a V), Resolução CGSN 140/2018,
           EC 132/2023 e LC 214/2025.
   Todos os números são parâmetros de referência — a interface permite editar.
   ========================================================================= */

const DATA = (() => {
  'use strict';

  /* ---------- Simples Nacional — Anexos I a V ---------- */
  // faixas: [limiteSuperiorRBT12, aliquotaNominal, parcelaDeduzir]
  const ANEXOS = {
    I: {
      nome: 'Anexo I',
      descricao: 'Comércio',
      faixas: [
        [180000, 0.0400, 0],
        [360000, 0.0730, 5940],
        [720000, 0.0950, 13860],
        [1800000, 0.1070, 22500],
        [3600000, 0.1430, 87300],
        [4800000, 0.1900, 378000]
      ],
      // repartição % por tributo, por faixa (normalizada no motor)
      reparticao: [
        { irpj: 5.50, csll: 3.50, cofins: 12.74, pis: 2.76, cpp: 41.50, icms: 34.00 },
        { irpj: 5.50, csll: 3.50, cofins: 12.74, pis: 2.76, cpp: 41.50, icms: 34.00 },
        { irpj: 5.50, csll: 3.50, cofins: 12.74, pis: 2.76, cpp: 42.00, icms: 33.50 },
        { irpj: 5.50, csll: 3.50, cofins: 12.74, pis: 2.76, cpp: 42.00, icms: 33.50 },
        { irpj: 5.50, csll: 3.50, cofins: 12.74, pis: 2.76, cpp: 42.00, icms: 33.50 },
        { irpj: 13.50, csll: 10.00, cofins: 28.27, pis: 6.13, cpp: 42.10, icms: 0 }
      ]
    },
    II: {
      nome: 'Anexo II',
      descricao: 'Indústria',
      faixas: [
        [180000, 0.0400, 0],
        [360000, 0.0730, 5940],
        [720000, 0.1000, 13860],
        [1800000, 0.1120, 22500],
        [3600000, 0.1470, 85500],
        [4800000, 0.3000, 720000]
      ],
      reparticao: [
        { irpj: 5.50, csll: 3.50, cofins: 11.51, pis: 2.49, cpp: 37.50, ipi: 7.50, icms: 32.00 },
        { irpj: 5.50, csll: 3.50, cofins: 11.51, pis: 2.49, cpp: 37.50, ipi: 7.50, icms: 32.00 },
        { irpj: 5.50, csll: 3.50, cofins: 11.51, pis: 2.49, cpp: 37.50, ipi: 7.50, icms: 32.00 },
        { irpj: 5.50, csll: 3.50, cofins: 11.51, pis: 2.49, cpp: 37.50, ipi: 7.50, icms: 32.00 },
        { irpj: 5.50, csll: 3.50, cofins: 11.51, pis: 2.49, cpp: 37.50, ipi: 7.50, icms: 32.00 },
        { irpj: 13.50, csll: 10.00, cofins: 28.27, pis: 6.13, cpp: 42.10, ipi: 0, icms: 0 }
      ]
    },
    III: {
      nome: 'Anexo III',
      descricao: 'Serviços (Fator R ≥ 28%)',
      faixas: [
        [180000, 0.0600, 0],
        [360000, 0.1120, 9360],
        [720000, 0.1350, 17640],
        [1800000, 0.1600, 35640],
        [3600000, 0.2100, 125640],
        [4800000, 0.3300, 648000]
      ],
      reparticao: [
        { irpj: 4.00, csll: 3.50, cofins: 12.82, pis: 2.78, cpp: 43.40, iss: 33.50 },
        { irpj: 4.00, csll: 3.50, cofins: 14.05, pis: 3.05, cpp: 43.40, iss: 32.00 },
        { irpj: 4.00, csll: 3.50, cofins: 13.64, pis: 2.96, cpp: 43.40, iss: 32.50 },
        { irpj: 4.00, csll: 3.50, cofins: 13.64, pis: 2.96, cpp: 43.40, iss: 32.50 },
        { irpj: 4.00, csll: 3.50, cofins: 12.82, pis: 2.78, cpp: 43.40, iss: 33.50 },
        { irpj: 13.50, csll: 10.00, cofins: 28.27, pis: 6.13, cpp: 42.10, iss: 0 }
      ]
    },
    IV: {
      nome: 'Anexo IV',
      descricao: 'Serviços — CPP recolhida à parte',
      faixas: [
        [180000, 0.0450, 0],
        [360000, 0.0900, 8100],
        [720000, 0.1020, 12420],
        [1800000, 0.1400, 39780],
        [3600000, 0.2200, 183780],
        [4800000, 0.3300, 828000]
      ],
      reparticao: [
        { irpj: 18.80, csll: 15.20, cofins: 17.67, pis: 3.83, iss: 44.50 },
        { irpj: 19.80, csll: 15.20, cofins: 20.55, pis: 4.45, iss: 40.00 },
        { irpj: 19.80, csll: 15.20, cofins: 19.73, pis: 4.27, iss: 41.00 },
        { irpj: 18.80, csll: 15.20, cofins: 18.77, pis: 4.06, iss: 43.17 },
        { irpj: 18.80, csll: 15.20, cofins: 18.77, pis: 4.06, iss: 43.17 },
        { irpj: 19.80, csll: 15.20, cofins: 19.73, pis: 4.27, iss: 41.00 }
      ]
    },
    V: {
      nome: 'Anexo V',
      descricao: 'Serviços (Fator R < 28%)',
      faixas: [
        [180000, 0.1550, 0],
        [360000, 0.1800, 4500],
        [720000, 0.1950, 9900],
        [1800000, 0.2050, 17100],
        [3600000, 0.2300, 62100],
        [4800000, 0.3050, 540000]
      ],
      reparticao: [
        { irpj: 25.00, csll: 15.00, cofins: 14.10, pis: 3.05, cpp: 28.85, iss: 14.00 },
        { irpj: 23.00, csll: 15.00, cofins: 14.10, pis: 3.05, cpp: 30.85, iss: 14.00 },
        { irpj: 24.00, csll: 15.00, cofins: 14.92, pis: 3.23, cpp: 29.85, iss: 13.00 },
        { irpj: 21.00, csll: 15.00, cofins: 15.74, pis: 3.41, cpp: 30.85, iss: 14.00 },
        { irpj: 23.00, csll: 15.00, cofins: 14.10, pis: 3.05, cpp: 30.85, iss: 14.00 },
        { irpj: 19.00, csll: 15.00, cofins: 19.73, pis: 4.27, cpp: 29.00, iss: 13.00 }
      ]
    }
  };

  /* ---------- Setores ---------- */
  const SETORES = {
    comercio: {
      label: 'Comércio', emoji: '🛒', anexo: 'I',
      presuncaoIRPJ: 0.08, presuncaoCSLL: 0.12,
      icms: true, iss: false, fatorR: false,
      reducaoReforma: 0,
      nota: 'Revenda de mercadorias. ICMS no regime atual, IBS na reforma.'
    },
    servicos: {
      label: 'Serviços', emoji: '🛠️', anexo: 'III',
      presuncaoIRPJ: 0.32, presuncaoCSLL: 0.32,
      icms: false, iss: true, fatorR: true,
      reducaoReforma: 0,
      nota: 'Serviços em geral. Anexo III ou V depende do Fator R.'
    },
    industria: {
      label: 'Indústria', emoji: '🏭', anexo: 'II',
      presuncaoIRPJ: 0.08, presuncaoCSLL: 0.12,
      icms: true, iss: false, fatorR: false,
      reducaoReforma: 0,
      nota: 'Transformação de insumos. IPI sai, CBS entra.'
    },
    tecnologia: {
      label: 'Tecnologia', emoji: '💻', anexo: 'V',
      presuncaoIRPJ: 0.32, presuncaoCSLL: 0.32,
      icms: false, iss: true, fatorR: true,
      reducaoReforma: 0,
      nota: 'Software e TI. Fator R costuma decidir entre Anexo III e V.'
    },
    saude: {
      label: 'Saúde', emoji: '🩺', anexo: 'III',
      presuncaoIRPJ: 0.08, presuncaoCSLL: 0.12,
      icms: false, iss: true, fatorR: true,
      reducaoReforma: 0.60,
      nota: 'Serviços de saúde têm redução de 60% no IBS/CBS.'
    },
    construcao: {
      label: 'Construção', emoji: '🏗️', anexo: 'IV',
      presuncaoIRPJ: 0.08, presuncaoCSLL: 0.12,
      icms: false, iss: true, fatorR: false,
      reducaoReforma: 0.60,
      nota: 'Anexo IV: CPP não está no DAS, é recolhida separadamente.'
    }
  };

  /* ---------- ICMS interno por UF (referência 2026) ---------- */
  const UFS = {
    AC: { nome: 'Acre', icms: 0.19 },
    AL: { nome: 'Alagoas', icms: 0.20 },
    AP: { nome: 'Amapá', icms: 0.18 },
    AM: { nome: 'Amazonas', icms: 0.20 },
    BA: { nome: 'Bahia', icms: 0.205 },
    CE: { nome: 'Ceará', icms: 0.20 },
    DF: { nome: 'Distrito Federal', icms: 0.20 },
    ES: { nome: 'Espírito Santo', icms: 0.17 },
    GO: { nome: 'Goiás', icms: 0.19 },
    MA: { nome: 'Maranhão', icms: 0.22 },
    MT: { nome: 'Mato Grosso', icms: 0.17 },
    MS: { nome: 'Mato Grosso do Sul', icms: 0.17 },
    MG: { nome: 'Minas Gerais', icms: 0.18 },
    PA: { nome: 'Pará', icms: 0.19 },
    PB: { nome: 'Paraíba', icms: 0.20 },
    PR: { nome: 'Paraná', icms: 0.195 },
    PE: { nome: 'Pernambuco', icms: 0.205 },
    PI: { nome: 'Piauí', icms: 0.21 },
    RJ: { nome: 'Rio de Janeiro', icms: 0.20 },
    RN: { nome: 'Rio Grande do Norte', icms: 0.20 },
    RS: { nome: 'Rio Grande do Sul', icms: 0.17 },
    RO: { nome: 'Rondônia', icms: 0.195 },
    RR: { nome: 'Roraima', icms: 0.20 },
    SC: { nome: 'Santa Catarina', icms: 0.17 },
    SP: { nome: 'São Paulo', icms: 0.18 },
    SE: { nome: 'Sergipe', icms: 0.19 },
    TO: { nome: 'Tocantins', icms: 0.20 }
  };

  /* ---------- Cronograma da Reforma (EC 132/2023 + LC 214/2025) ---------- */
  // cbs: alíquota efetiva da CBS no ano
  // ibsShare: fração da alíquota cheia de IBS
  // icmsIss: fração remanescente de ICMS/ISS
  // pisCofins: fração remanescente de PIS/COFINS
  const CRONOGRAMA = {
    2026: { curto: '2026 · teste', cbs: 0.0090, ibsShare: 0.001 / 0.177, icmsIss: 1.00, pisCofins: 1.00, seletivo: false,
            rotulo: 'Ano de teste', fase: 'Transição' },
    2027: { curto: '2027 · CBS cheia', cbs: 0.0870, ibsShare: 0.001 / 0.177, icmsIss: 1.00, pisCofins: 0.00, seletivo: true,
            rotulo: 'CBS cheia · PIS/COFINS extintos', fase: 'Transição' },
    2028: { curto: '2028 · IBS teste', cbs: 0.0870, ibsShare: 0.001 / 0.177, icmsIss: 1.00, pisCofins: 0.00, seletivo: true,
            rotulo: 'IBS ainda em teste', fase: 'Transição' },
    2029: { curto: '2029 · IBS 10%', cbs: 0.0870, ibsShare: 0.10, icmsIss: 0.90, pisCofins: 0.00, seletivo: true,
            rotulo: 'IBS 10% · ICMS/ISS 90%', fase: 'Ramp-up' },
    2030: { curto: '2030 · IBS 20%', cbs: 0.0870, ibsShare: 0.20, icmsIss: 0.80, pisCofins: 0.00, seletivo: true,
            rotulo: 'IBS 20% · ICMS/ISS 80%', fase: 'Ramp-up' },
    2031: { curto: '2031 · IBS 30%', cbs: 0.0870, ibsShare: 0.30, icmsIss: 0.70, pisCofins: 0.00, seletivo: true,
            rotulo: 'IBS 30% · ICMS/ISS 70%', fase: 'Ramp-up' },
    2032: { curto: '2032 · IBS 40%', cbs: 0.0870, ibsShare: 0.40, icmsIss: 0.60, pisCofins: 0.00, seletivo: true,
            rotulo: 'IBS 40% · ICMS/ISS 60%', fase: 'Ramp-up' },
    2033: { curto: '2033 · definitivo', cbs: 0.0870, ibsShare: 1.00, icmsIss: 0.00, pisCofins: 0.00, seletivo: true,
            rotulo: 'Sistema definitivo', fase: 'Definitivo' }
  };

  const ANOS = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033];

  /* ---------- Parâmetros gerais ---------- */
  const PARAMS = {
    cbsRef: 0.0870,
    ibsRef: 0.1770,
    adicionalIRPJ: 0.10,
    limiteAdicionalAnual: 240000,
    irpj: 0.15,
    csll: 0.09,
    pisCofinsCumulativo: 0.0365,
    pisCofinsNaoCumulativo: 0.0925,
    cpp: 0.278,          // 20% INSS patronal + 2% RAT + 5,8% terceiros
    limiteSimples: 4800000,
    sublimiteIcmsIss: 3600000,
    fatorRLimite: 0.28
  };

  const REDUCOES = [
    { valor: 0.00, label: 'Alíquota cheia', desc: 'Regra geral do IVA dual' },
    { valor: 0.30, label: 'Redução de 30%', desc: 'Profissões intelectuais regulamentadas' },
    { valor: 0.60, label: 'Redução de 60%', desc: 'Saúde, educação, transporte, cultura' },
    { valor: 1.00, label: 'Alíquota zero', desc: 'Cesta básica nacional' }
  ];

  return { ANEXOS, SETORES, UFS, CRONOGRAMA, ANOS, PARAMS, REDUCOES };
})();
