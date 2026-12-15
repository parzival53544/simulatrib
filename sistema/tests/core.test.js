'use strict';
/* =========================================================================
   Testes de regressão — motor de BDI, carga tributária e diagnóstico
   Executar: node tests/core.test.js
   ========================================================================= */

const bdi = require('../core/bdi');
const tax = require('../core/tax');
const reb = require('../core/rebalance');

let ok = 0;
const falhas = [];

function eq(nome, obtido, esperado, tol = 0.005) {
  const passou = typeof esperado === 'number'
    ? Math.abs(obtido - esperado) <= tol
    : obtido === esperado;
  if (passou) { ok++; return; }
  falhas.push(`${nome} → obtido ${obtido}, esperado ${esperado}`);
}

function verdade(nome, cond, detalhe) {
  if (cond) { ok++; return; }
  falhas.push(`${nome}${detalhe ? ' → ' + detalhe : ''}`);
}

/* ---------------------------- BDI / TCU -------------------------------- */

console.log('\n— BDI: fórmula do TCU —');

const bloco = (1 + 2.40 / 100 + 0.40 / 100 + 0.55 / 100 + 0.40 / 100) * (1 + 1.23 / 100) * (1 + 7.40 / 100);
eq('bloco (1+AC+S+R+G)(1+DF)(1+L)', bloco, 1.12798058, 1e-6);
verdade('AC+S+R+G = 3,75%', Math.abs(2.40 + 0.40 + 0.55 + 0.40 - 3.75) < 1e-9);

const cen = bdi.compararCenarios();
eq('cenário atual = 23,48%', cen[0].bdiPct, 23.48);
eq('2027 sem redutor = 33,49%', cen[1].bdiPct, 33.49);
eq('2027 com redutor = 27,27%', cen[2].bdiPct, 27.27);
verdade('os três conferem com a referência', cen.every((c) => c.confere));

eq('T do cenário atual', cen[0].t, 8.65, 1e-9);
eq('T sem redutor', cen[1].t, 15.50, 1e-9);
eq('T com redutor', cen[2].t, 11.37, 1e-9);

const tcu = bdi.calcular({ tributos: bdi.tributos(bdi.CENARIO_TCU.tributos) });
eq('cenário TCU ≈ 27,33%', tcu.bdiPct, 27.33, 0.01);

// a variação de preço é idêntica pelos dois caminhos
const dPreco = bdi.impactoNoPreco(8.65, 11.37);
eq('impacto no preço = 3,069%', dPreco * 100, 3.069, 0.002);
eq('conferência BDI × preço', (1 + cen[2].bdiPct / 100) / (1 + cen[0].bdiPct / 100) - 1, dPreco, 1e-9);

verdade('T = 0 não quebra a fórmula', Math.abs(bdi.calcular({ tributos: 0 }).bdiPct - 12.798058) < 1e-4);
verdade('T alto não gera negativo absurdo', bdi.calcular({ tributos: 50 }).bdiPct > 100);
eq('alerta de faixa para L fora do intervalo', bdi.alertasFaixa({ l: 12 }).length, 1);

/* -------------------------- carga tributária --------------------------- */

console.log('— Carga tributária (T) —');

const c2026 = tax.carga({ ano: 2026, regime: 'presumido', iss: 5 });
eq('2026 presumido T', c2026.total, 8.65, 1e-9);

const c2026real = tax.carga({ ano: 2026, regime: 'real', iss: 5 });
eq('2026 lucro real T', c2026real.total, 14.25, 1e-9);

const c2027 = tax.carga({ ano: 2027, regime: 'presumido', iss: 5, esfera: 'municipal' });
eq('2027 com redutor T', c2027.total, 11.37, 0.002);
verdade('PIS/COFINS extintos em 2027', !c2027.componentes.some((c) => c.nome === 'PIS' || c.nome === 'COFINS'));

const c2027sem = tax.carga({ ano: 2027, regime: 'presumido', iss: 5, redutor: false });
eq('2027 sem redutor T', c2027sem.total, 15.50, 0.002);

const c2033 = tax.carga({ ano: 2033, regime: 'presumido', iss: 5 });
eq('2033 ISS extinto', (c2033.componentes.find((c) => c.nome === 'ISS') || { aliquota: 0 }).aliquota, 0, 1e-9);
eq('2033 IBS cheio', (c2033.componentes.find((c) => c.nome === 'IBS') || { aliquota: 0 }).aliquota, 17.7, 1e-9);

eq('CBS efetiva 2027 com redutor', tax.cbsEfetiva({ ano: 2027, redutor: true }), 6.2712, 1e-4);
eq('CBS efetiva 2027 sem redutor', tax.cbsEfetiva({ ano: 2027, redutor: false }), 10.40, 1e-9);

const serie = tax.serie({ regime: 'presumido', iss: 5, esfera: 'municipal' });
eq('série tem 8 anos', serie.length, 8);
verdade('série é monotônica em T a partir de 2027', serie.slice(1).every((c, i, a) => i === 0 || c.total >= a[i - 1].total));

/* ----------------------------- diagnóstico ----------------------------- */

console.log('— Diagnóstico de reequilíbrio —');

const obra = {
  tipo: 'obra', esfera: 'municipal', valorAtual: 12000000, valorInicial: 12000000,
  dataInicio: '2025-03-01', dataFim: '2028-02-28', iss: 5, insumosPct: 45,
  dataProposta: '2024-11-10', dataAssinatura: '2025-02-01', regimeExecucao: 'preco_unitario',
  premissas: { ac: 2.4, s: 0.4, r: 0.55, g: 0.4, df: 1.23, l: 7.4 }
};

const d1 = reb.diagnosticar(obra, { regime: 'presumido' }, { anoRef: 2027 });
eq('prazo em meses', d1.entrada.prazoMeses, 36);
eq('base anualizada', d1.entrada.base, 4000000, 1);
eq('T antes', d1.camadas.preco.tAntes, 8.65, 1e-9);
eq('T depois', d1.camadas.preco.tDepois, 11.37, 0.002);
eq('impacto no preço', d1.camadas.preco.impactoPct * 100, 3.069, 0.002);
eq('impacto bruto em R$', d1.camadas.preco.impactoRs, 122813, 2);
eq('crédito antes é zero no cumulativo', d1.camadas.credito.creditoAntesRs, 0, 1e-9);
verdade('crédito depois é positivo', d1.camadas.credito.creditoDepoisRs > 0);
verdade('pleito líquido negativo (ganho de crédito)', d1.pleito.valor < 0);
eq('veredito neutro', d1.veredito.chave, 'neutro');

const d1bruto = reb.diagnosticar(obra, { regime: 'presumido' }, { anoRef: 2027, deduzirCredito: false });
verdade('sem dedução o pleito fica positivo', d1bruto.pleito.valor > 0);
eq('pleito bruto = impacto bruto', d1bruto.pleito.valor, d1bruto.camadas.preco.impactoRs, 0.01);

const servico = { ...obra, tipo: 'servico_continuado', insumosPct: 15 };
const d2 = reb.diagnosticar(servico, { regime: 'presumido' }, { anoRef: 2027 });
verdade('serviço com pouca compra gera pleito favorável', d2.pleito.percentual > 0.01);
eq('veredito favorável', d2.veredito.chave, 'favoravel');

const d3 = reb.diagnosticar(obra, { regime: 'real' }, { anoRef: 2027 });
verdade('lucro real tende a revisão', d3.pleito.percentual < -0.01);
eq('veredito desfavorável', d3.veredito.chave, 'desfavoravel');

const d4 = reb.diagnosticar({ ...obra, esfera: 'estatal' }, { regime: 'presumido' }, { anoRef: 2027 });
verdade('estatal paga CBS cheia', Math.abs(d4.camadas.preco.tDepois - 15.50) < 0.002);
verdade('risco de esfera sem redutor aparece', d4.riscos.some((r) => /redutor/i.test(r.titulo)));

const d5 = reb.diagnosticar(obra, { regime: 'simples' }, { anoRef: 2027 });
verdade('Simples gera alerta específico', d5.riscos.some((r) => /Simples/i.test(r.titulo)));

const antigo = reb.diagnosticar({ ...obra, dataProposta: '2022-01-10', dataAssinatura: '2022-03-01' }, { regime: 'presumido' }, {});
verdade('contrato pré-reforma reconhecido', antigo.riscos.some((r) => /anterior à reforma/i.test(r.titulo)));

verdade('memória tem 7 etapas', d1.memoria.length === 7);
verdade('memória tem tipos válidos', d1.memoria.every((m) => ['fator', 'pct', 'brl'].includes(m.tipo)));
verdade('fundamentação cita a RS 61/2026', d1.fundamentos.some((f) => /61\/2026/.test(f.norma)));
verdade('fundamentação cita o art. 124', d1.fundamentos.some((f) => /124/.test(f.norma)));
verdade('fundamentação cita o Acórdão 2.622', d1.fundamentos.some((f) => /2\.622/.test(f.norma)));
verdade('cenário TCU disponível', d1.tcu.t > 11 && d1.tcu.t < 12);
verdade('série anual com 8 pontos', d1.serie.length === 8);
verdade('2033 tem T maior que 2027', d1.serie[7].t > d1.serie[1].t);

const semValor = reb.diagnosticar({ nome: 'x' }, {}, {});
verdade('contrato vazio não quebra', typeof semValor.pleito.percentual === 'number');


/* ------------------------- normalização e CNPJ -------------------------- */

console.log('\n— Normalização de nomes e CNPJ —');
const norm = require('../core/normalize');

eq('maiúsculas nas iniciais', norm.capitalizar('CONSTRUTORA HORIZONTE LTDA'), 'Construtora Horizonte Ltda');
eq('preposições minúsculas', norm.capitalizar('maria da silva e filhos'), 'Maria da Silva e Filhos');
eq('sigla S.A.', norm.capitalizar('são joão de meriti engenharia s/a'), 'São João de Meriti Engenharia S.A.');
eq('ME preservado', norm.capitalizar('norte-sul pavimentação me'), 'Norte-Sul Pavimentação ME');
eq('espaços colapsados', norm.capitalizar('  horizonte   serviços  ltda '), 'Horizonte Serviços Ltda');
eq('CNPJ válido', norm.cnpjValido('12.345.678/0001-95'), true);
eq('CNPJ dígito errado', norm.cnpjValido('12.345.678/0001-90'), false);
eq('CNPJ repetido', norm.cnpjValido('11.111.111/1111-11'), false);
eq('CNPJ formatação', norm.formatarCnpj('12345678000195'), '12.345.678/0001-95');
eq('chave sem acento', norm.chave('Serviços de Pavimentação'), 'servicos de pavimentacao');

/* --------------------------- planilha orçamentária --------------------- */

console.log('\n— Planilha orçamentária —');
const plan = require('../core/planilha');
const fs = require('node:fs');
const path = require('node:path');
const FIX = path.join(__dirname, 'fixtures');

const sint = plan.lerOrcamento(fs.readFileSync(path.join(FIX, 'orcamento-sintetico.csv'), 'utf8'), 'sintetico');
eq('sintética: 10 linhas', sint.itens.length, 10);
eq('sintética: total', sint.total, 293525);
verdade('linha TOTAL GERAL ignorada', !sint.itens.some((i) => /total geral/i.test(i.descricao)));
verdade('hierarquia: 1.1 é filho de 1', sint.itens.find((i) => i.item === '1.1').pai === '1');
verdade('etapas marcadas como pai', sint.itens.find((i) => i.item === '1').temFilhos === true);

const ana = plan.lerOrcamento(fs.readFileSync(path.join(FIX, 'orcamento-analitico.csv'), 'utf8'), 'analitico');
eq('analítica: 7 insumos', ana.itens.length, 7);
eq('analítica: coeficiente decimal pt-BR', ana.itens.find((i) => i.codigo === '40002').coeficiente, 0.055, 1e-9);
eq('analítica: total arredondado', ana.total, 622.18, 0.001);

const cron = plan.lerCronograma(fs.readFileSync(path.join(FIX, 'cronograma.csv'), 'utf8'));
eq('cronograma: 4 meses', cron.meses.length, 4);
eq('cronograma: 3 etapas', cron.linhas.length, 3);
eq('cronograma: total', cron.total, 293525);

eq('número pt-BR milhar', plan.paraNumero('1.000', true), 1000);
eq('número pt-BR decimal', plan.paraNumero('1,000', true), 1);
eq('número pt-BR moeda', plan.paraNumero('R$ 48.075,00', true), 48075);
eq('número en-US milhar', plan.paraNumero('1,234', false), 1234);
eq('número en-US decimal', plan.paraNumero('12.5', false), 12.5);

const abc = plan.curvaABC(sint.itens.filter((i) => !i.temFilhos));
verdade('curva ABC: classe A concentra até 80%', abc.filter((i) => i.classe === 'A').every((i) => i.acumulado <= 0.8));
verdade('curva ABC: última linha acumula 100%', Math.abs(abc[abc.length - 1].acumulado - 1) < 1e-9);
const insumos = plan.curvaInsumos(ana.itens);
verdade('curva de insumos agrega por código', insumos.length > 0 && insumos[0].total >= insumos[insumos.length - 1].total);

/* ------------------------------- medições ------------------------------ */

console.log('\n— Medições e nota fiscal —');
const med = require('../core/medicoes');

const contratoMed = {
  nome: 'Aterro', tipo: 'obra', esfera: 'municipal', iss: 5,
  valorAtual: 13180000, dataInicio: '2025-03-01', dataFim: '2028-02-28',
  insumosPct: 45, premissas: { ac: 2.4, s: 0.4, r: 0.55, g: 0.4, df: 1.23, l: 7.4 }
};
const diagMed = reb.diagnosticar(contratoMed, { regime: 'presumido' }, { anoRef: 2027 });
const sim = med.simular(contratoMed, { regime: 'presumido' }, diagMed, { anoRef: 2027 });

eq('medições: 36 competências', sim.meses.length, 36);
verdade('medições: soma das bases = valor do contrato', Math.abs(sim.resumo.valorAtual - 13180000) < 1);
verdade('medições: reequilíbrio começa em 2027-01', sim.resumo.primeiraReajustada === '2027-01');
verdade('medições: competência antes do marco não reajusta', sim.meses[0].fator === 1);
verdade('medições: competência depois do marco reajusta', Math.abs(sim.meses[24].fator - (1 + diagMed.pleito.percentual)) < 1e-9);
verdade('medições: efeito = valor novo − valor atual', Math.abs(sim.resumo.efeito - (sim.resumo.valorNovo - sim.resumo.valorAtual)) < 0.02);
verdade('medições: 2026 não tem CBS', sim.meses.filter((m) => m.ano === 2026).every((m) => m.cbs === 0));
verdade('medições: 2027 tem CBS', sim.meses.filter((m) => m.ano === 2027).every((m) => m.cbs > 0));
verdade('medições: líquido = valor − retenções', Math.abs(sim.meses[24].liquido - (sim.meses[24].valor - sim.meses[24].retencoes)) < 0.02);

const semAplicar = med.simular(contratoMed, { regime: 'presumido' }, diagMed, { anoRef: 2027, aplicarReequilibrio: false });
verdade('medições: sem reequilíbrio, efeito é zero', Math.abs(semAplicar.resumo.efeito) < 0.02);

const comCrono = med.simular(contratoMed, { regime: 'presumido' }, diagMed, {
  anoRef: 2027,
  distribuicao: 'cronograma',
  cronograma: plan.lerCronograma(fs.readFileSync(path.join(FIX, 'cronograma-aterro.csv'), 'utf8'))
});
verdade('medições: cronograma muda a distribuição', Math.abs(comCrono.meses[0].base - sim.meses[0].base) > 1);
eq('medições: cronograma usa 36 colunas', comCrono.parametros.distribuicao, 'cronograma');

const semData = med.simular({ valorAtual: 1200000 }, {}, {}, {});
eq('medições: sem datas usa 12 meses', semData.meses.length, 12);

/* --------------------------------- UEA --------------------------------- */

console.log('\n— Roteiro UEA —');
const uea = require('../core/uea');
eq('UEA: 6 fases', uea.FASES.length, 6);
verdade('UEA: 26 passos', uea.PASSOS.length === 26);
verdade('UEA: passos numerados em sequência', uea.PASSOS.every((p, i) => p.n === i + 1));
verdade('UEA: todo passo tem base legal', uea.PASSOS.every((p) => Array.isArray(p.base) && p.base.length > 0));
verdade('UEA: todo passo tem entrega e risco', uea.PASSOS.every((p) => p.entrega && p.risco));
verdade('UEA: art. 135 citado', uea.PASSOS.some((p) => p.base.some((b) => /art\. 135/.test(b.n))));
verdade('UEA: agrupamento por fase cobre todos', uea.porFase().reduce((s, f) => s + f.passos.length, 0) === uea.PASSOS.length);

/* ------------------------------ glossário ------------------------------ */

console.log('\n— Glossário —');
const gl = require('../core/glossario');
const termosObrigatorios = ['cbs', 'ibs', 'cprb', 'insumo', 'bdi', 'ac', 's', 'r', 'g', 'df', 'l', 't', 'split', 'redutor', 'reequilibrio'];
verdade('glossário cobre os termos pedidos', termosObrigatorios.every((k) => gl[k]));
verdade('todo termo tem título, descrição e exemplo', Object.values(gl).every((x) => x.t && x.d && x.ex));

/* ------------------------ casos dourados dos institutos ---------------- */

console.log('\n— Casos dourados: crédito, reajuste, aditivo e veredito —');

const autos = require('../core/autos');
const verif = require('../core/verificacao');

/* Crédito sobre base bruta: 60% do custo bruto à CBS reduzida de 6,2712%.
   O tributo sai da base (por dentro), nunca multiplicado "por fora". */
eq('crédito 60% do custo bruto ≈ 3,54 por 100',
  tax.creditoDaBaseBruta({ baseBruta: 100, percentualCreditavel: 60, aliquota: 6.2712 }), 3.5407, 0.001);
verdade('multiplicar por fora daria 3,76 e está errado',
  Math.abs(100 * 0.6 * 6.2712 / 100 - 3.7627) < 0.001);

const CONTRATO_BASE = {
  valorInicial: 1850000, valorAtual: 1850000, saldo: 555303.93,
  dataProposta: '2024-11-20', dataAssinatura: '2025-02-10',
  dataInicio: '2025-03-01', dataFim: '2027-08-31',
  dataBaseReajuste: '2024-10-01', indiceReajuste: 'INCC-DI',
  iss: 8.65, esfera: 'autarquia', insumosPct: 45, aditivosAnteriores: 0,
  premissas: { ac: 3.80, s: 0.32, r: 0.50, g: 0.47, df: 1.11, l: 6.16 }
};

/* Reajuste: 100 → 108 é exatamente +8%, aplicado sobre o saldo. */
const reaj = autos.reajustar(CONTRATO_BASE, { indiceBase: 100, indiceAtual: 108, dataReajuste: '2026-10-01' });
verdade('reajuste aplicável com dois números-índice', reaj.aplicavel);
eq('reajuste 100 → 108 = fator 1,08', reaj.fator, 1.08, 1e-9);
eq('reajuste 100 → 108 = +8,00%', reaj.deltaPct * 100, 8, 1e-9);
eq('novo saldo reajustado', reaj.novoValor, 555303.93 * 1.08, 0.01);

/* Aditivo: 25% exatos passam; 25,01% bloqueiam; 50% só em reforma. */
const a25 = autos.aditar(CONTRATO_BASE, { valor: 462500 });
verdade('aditivo de 25% exatos é permitido', !a25.excedeu && !a25.bloqueado);
eq('limite de 25% sobre o valor inicial', a25.limiteRs, 462500, 0.01);
const a25mais = autos.aditar(CONTRATO_BASE, { valor: 462501 });
verdade('aditivo de 25,01% é bloqueado', a25mais.excedeu && a25mais.bloqueado);
const a50 = autos.aditar(CONTRATO_BASE, { valor: 925000 });
verdade('aditivo de 50% é bloqueado em obra comum', a50.excedeu);
const a50r = autos.aditar({ ...CONTRATO_BASE, reformaEdificio: true }, { valor: 925000 });
verdade('aditivo de 50% passa em reforma de edifício', !a50r.excedeu);
eq('limite sobe para 50% em reforma', a50r.limite, 50, 1e-9);

/* Veredito: sem prova de créditos não há conclusão, ainda que o número exista. */
const semProva = verif.verificar(CONTRATO_BASE, { regime: 'presumido' }, { provaCreditos: 'ausente', saldo: 555303.93 });
eq('prova ausente → inconclusivo', semProva.veredito.chave, 'inconclusivo');
verdade('inconclusivo ainda exibe delta indicativo', Number.isFinite(semProva.pleito.valor));
verdade('inconclusivo lista o que falta', semProva.veredito.faltando && semProva.veredito.faltando.length >= 2);

const comProva = verif.verificar(CONTRATO_BASE, { regime: 'presumido' }, { provaCreditos: 'comprovada', saldo: 555303.93 });
verdade('com prova o veredito conclui', comProva.veredito.chave !== 'inconclusivo');

const semSaldo = verif.verificar({ ...CONTRATO_BASE, dataFim: '2026-06-30' }, { regime: 'presumido' }, { provaCreditos: 'comprovada' });
eq('saldo zero → sem saldo a executar', semSaldo.entrada.saldo, 0, 1e-9);
eq('saldo zero não vira inconclusivo', semSaldo.veredito.chave, 'sem');
verdade('saldo zero tem motivo próprio', /saldo/i.test(semSaldo.veredito.motivo));

const semDataProposta = verif.verificar({ ...CONTRATO_BASE, dataProposta: null, dataAssinatura: null }, { regime: 'presumido' }, { provaCreditos: 'comprovada' });
eq('sem data de proposta → inconclusivo', semDataProposta.veredito.chave, 'inconclusivo');

/* As quatro classes são distintas e cada uma tem texto próprio. */
const classes = Object.values(verif.CLASSES).map((c) => c.chave).sort();
eq('quatro classes de veredito', classes.join(','), 'inconclusivo,mais,menos,sem');

/* Materialidade é o maior entre o percentual do saldo e o piso do órgão. */
const mat = verif.verificar(CONTRATO_BASE, { regime: 'presumido' }, { provaCreditos: 'comprovada', saldo: 555303.93 });
eq('materialidade = maior entre % do saldo e piso', mat.materialidade.limiteRs,
  Math.max(mat.materialidade.limitePct / 100 * 555303.93, 10000), 0.01);

/* -------------------------------- resumo ------------------------------- */

console.log('');
if (falhas.length) {
  console.log(`✗ ${falhas.length} falha(s):`);
  falhas.forEach((f) => console.log('   ' + f));
  console.log(`\n${ok} passaram, ${falhas.length} falharam\n`);
  process.exit(1);
}
console.log(`✓ ${ok} passaram, 0 falharam\n`);
