/* Testes de regressão do motor — node tests/engine.test.js */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const raiz = path.join(__dirname, '..');
vm.runInThisContext(fs.readFileSync(path.join(raiz, 'src/data.js'), 'utf8'));
vm.runInThisContext(fs.readFileSync(path.join(raiz, 'src/engine.js'), 'utf8'));

let ok = 0, fail = 0;
function t(nome, cond, extra) {
  if (cond) { ok++; console.log('  ✓ ' + nome); }
  else { fail++; console.log('  ✗ ' + nome + (extra ? '  →  ' + extra : '')); }
}
function perto(a, b, tol = 1) { return Math.abs(a - b) <= tol; }

const base = {
  setor: 'comercio', uf: 'SP', iss: 0.04, faturamento: 350000,
  folhaPct: 0.20, comprasPct: 0.35, despesasPct: 0.15,
  ano: 2026, cbs: 0.087, ibs: 0.177, reducao: 0, seletivo: 0, simplesModo: 'credito'
};

console.log('\n— Simples Nacional —');
{
  // RBT12 = 4.200.000 → Anexo I, 6ª faixa: 19% nominal, PD 378.000
  const s = Engine.calcularSimples(Engine.normalizar(base));
  t('anexo I', s.anexoKey === 'I', s.anexoKey);
  t('6ª faixa', s.faixaIndice === 5, s.faixaIndice);
  t('alíquota efetiva 10,00%', perto(s.efetiva, 0.10, 1e-6), (s.efetiva * 100).toFixed(4));
  t('DAS anual 420.000', perto(s.dasAnual, 420000), s.dasAnual.toFixed(2));
  t('repartição soma 1', perto(Object.values(s.reparticao).reduce((a, b) => a + b, 0), 1, 1e-9));
}
{
  // RBT12 = 180.000 → 1ª faixa 4%
  const s = Engine.calcularSimples(Engine.normalizar({ ...base, faturamento: 15000 }));
  t('1ª faixa 4%', perto(s.efetiva, 0.04, 1e-9), (s.efetiva * 100).toFixed(3));
  t('DAS = 4% de 180k', perto(s.dasAnual, 7200), s.dasAnual.toFixed(2));
}
{
  // Fator R: folha 20% → Anexo V ; folha 30% → Anexo III
  const baixo = Engine.calcularSimples(Engine.normalizar({ ...base, setor: 'servicos', folhaPct: 0.20 }));
  const alto = Engine.calcularSimples(Engine.normalizar({ ...base, setor: 'servicos', folhaPct: 0.30 }));
  t('fator R 20% → Anexo V', baixo.anexoKey === 'V', baixo.anexoKey);
  t('fator R 30% → Anexo III', alto.anexoKey === 'III', alto.anexoKey);
  t('Anexo III mais barato que V', alto.efetiva < baixo.efetiva, alto.efetiva + ' vs ' + baixo.efetiva);
}
{
  // Anexo IV: CPP fora do DAS
  const s = Engine.calcularSimples(Engine.normalizar({ ...base, setor: 'construcao' }));
  t('Anexo IV tem CPP fora', s.cppFora > 0, s.cppFora.toFixed(2));
  t('CPP fora = 27,8% da folha', perto(s.cppFora, s.folha12 * 0.278, 1), s.cppFora.toFixed(2));
}
{
  const s = Engine.calcularSimples(Engine.normalizar({ ...base, faturamento: 500000 }));
  t('acima de 4,8M não elegível', s.elegivel === false);
}

console.log('\n— Lucro Presumido —');
{
  const p = Engine.calcularPresumido(Engine.normalizar(base));
  const r12 = 350000 * 12;
  t('base IRPJ 8%', perto(p.baseIRPJ, r12 * 0.08), p.baseIRPJ.toFixed(2));
  const esperadoIRPJ = r12 * 0.08 * 0.15 + Math.max(0, r12 * 0.08 - 240000) * 0.10;
  t('IRPJ + adicional', perto(p.irpj.total, esperadoIRPJ), p.irpj.total.toFixed(2) + ' vs ' + esperadoIRPJ.toFixed(2));
  t('CSLL 9% de 12%', perto(p.csll, r12 * 0.12 * 0.09), p.csll.toFixed(2));
  t('PIS/COFINS 3,65%', perto(p.pisCofins, r12 * 0.0365), p.pisCofins.toFixed(2));
  t('CPP = 27,8% da folha', perto(p.cpp, r12 * 0.20 * 0.278), p.cpp.toFixed(2));
  t('total > 0', p.total > 0, p.total.toFixed(2));
}

console.log('\n— Lucro Real —');
{
  const r = Engine.calcularReal(Engine.normalizar(base));
  const r12 = 350000 * 12;
  const cpp = r12 * 0.20 * 0.278;
  const lucro = r12 * (1 - 0.35 - 0.20 - 0.15) - cpp;
  t('lucro real coerente', perto(r.lucro, lucro), r.lucro.toFixed(2) + ' vs ' + lucro.toFixed(2));
  t('PIS/COFINS com crédito', perto(r.pisCofins, (r12 - r12 * 0.35) * 0.0925), r.pisCofins.toFixed(2));
  t('IRPJ não negativo', r.irpj.total >= 0);
}
{
  const r = Engine.calcularReal(Engine.normalizar({ ...base, despesasPct: 0.60, folhaPct: 0.30 }));
  t('prejuízo detectado', r.prejuizo === true, r.lucro.toFixed(2));
  t('IRPJ zerado no prejuízo', r.irpj.total === 0);
}

console.log('\n— Reforma —');
{
  const s = Engine.simular(base);
  const p26 = s.projecao.find(p => p.ano === 2026);
  const p27 = s.projecao.find(p => p.ano === 2027);
  const p33 = s.projecao.find(p => p.ano === 2033);
  t('2026 usa CBS 0,9%', perto(s.reforma.params.cbs, 0.009, 1e-9), s.reforma.params.cbs);
  t('2026 IBS 0,1%', perto(s.reforma.params.ibs, 0.001, 0.0002), s.reforma.params.ibs);
  t('2027 CBS cheia', perto(Engine.paramsAno(Engine.normalizar(base), 2027).cbs, 0.087, 1e-9));
  t('2033 ICMS/ISS zerado', perto(DATA.CRONOGRAMA[2033].icmsIss, 0, 1e-9));
  t('2033 IBS cheio', perto(Engine.paramsAno(Engine.normalizar(base), 2033).ibs, 0.177, 1e-9));
  t('2027 encarece o Simples, mas sem salto', p27.simples > p26.simples && p27.simples < p26.simples * 1.35, p26.simples.toFixed(0) + ' → ' + p27.simples.toFixed(0));
  t('projeção tem 8 anos', s.projecao.length === 8);
  t('ranking consistente', s.ranking[0].total <= s.ranking[1].total && s.ranking[1].total <= s.ranking[2].total);
}
{
  // redução de 60% deve reduzir a carga de IVA
  const cheio = Engine.simular({ ...base, setor: 'saude', reducao: 0, ano: 2033 });
  const reduzido = Engine.simular({ ...base, setor: 'saude', reducao: 0.60, ano: 2033 });
  t('redução setorial diminui carga', reduzido.reforma.melhor.total < cheio.reforma.melhor.total,
    reduzido.reforma.melhor.total.toFixed(0) + ' < ' + cheio.reforma.melhor.total.toFixed(0));
}
{
  const a = Engine.simular({ ...base, simplesModo: 'fora', ano: 2033 });
  const b = Engine.simular({ ...base, simplesModo: 'credito', ano: 2033 });
  t('simples com crédito custa menos', b.reforma.lista[0].total < a.reforma.lista[0].total,
    b.reforma.lista[0].total.toFixed(0) + ' < ' + a.reforma.lista[0].total.toFixed(0));
}
{
  const s = Engine.simular({ ...base, ano: 2033, seletivo: 0.05 });
  t('seletivo entra na conta', s.reforma.melhor.seletivo > 0);
}

console.log('\n— Robustez —');
{
  const s = Engine.simular({ faturamento: 0, folhaPct: 0, comprasPct: 0, despesasPct: 0 });
  t('não quebra com zeros', Number.isFinite(s.reforma.melhor.total));
  t('faturamento mínimo aplicado', s.input.faturamento === 1000, s.input.faturamento);
}
{
  const s = Engine.simular({ setor: 'inexistente', uf: 'ZZ', ano: 2040 });
  t('setor inválido cai no padrão', s.input.setor === 'comercio');
  t('UF inválida cai em SP', s.input.uf === 'SP');
  t('ano inválido cai em 2026', s.input.ano === 2026);
}
{
  const s = Engine.simular(base);
  t('matriz 5x5', s.matriz.linhas.length === 5 && s.matriz.linhas[0].celulas.length === 5);
  t('alertas presentes', s.alertas.length > 0);
}

console.log(`\n${ok} passaram, ${fail} falharam\n`);
process.exit(fail ? 1 : 0);
