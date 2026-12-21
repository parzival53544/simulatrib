'use strict';
/* =========================================================================
   API — rotas JSON e documentos
   -------------------------------------------------------------------------
   Cada rota que devolve número devolve também a versão dos parâmetros que o
   produziu. Nenhuma conclusão é servida sem a memória que a sustenta.
   ========================================================================= */

const { db, hashSenha, auditar } = require('./db');
const auth = require('./auth');
const bdiCore = require('../core/bdi');
const tax = require('../core/tax');
const rebalance = require('../core/rebalance');
const norm = require('../core/normalize');
const planilha = require('../core/planilha');
const medicoes = require('../core/medicoes');
const uea = require('../core/uea');
const glossario = require('../core/glossario');
const parametrosCore = require('../core/parametros');
const reajusteCore = require('../core/reajuste');
const repactuacaoCore = require('../core/repactuacao');
const aditivoCore = require('../core/aditivo');
const autos = require('../core/autos');
const parecerCore = require('../core/parecer');
const docx = require('../lib/docx');
const pdf = require('../lib/pdf');

const json = (res, code, data) => {
  const body = JSON.stringify(data);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
};

const erro = (res, code, msg) => json(res, code, { erro: msg });

function binario(res, buffer, mime, nomeArquivo) {
  res.writeHead(200, {
    'Content-Type': mime,
    'Content-Disposition': `attachment; filename="${nomeArquivo}"`,
    'Content-Length': buffer.length,
    'Cache-Control': 'no-store'
  });
  res.end(buffer);
}

const safeJson = (s, def) => {
  try { return JSON.parse(s); } catch { return def; }
};

/* Number(null) é 0 — e um ano ausente viraria exercício zero. Coerção estrita:
   vazio, nulo e indefinido caem no padrão, nunca em zero. */
const num = (v, d = 0) => {
  if (v === null || v === undefined || v === '') return d;
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};

/* ------------------------------- catálogo ------------------------------- */

const INSTITUTOS = [
  {
    id: 'verificacao',
    nome: 'Verificação',
    rotulo: 'Verificação de reequilíbrio',
    descricao: 'Árvore de decisão e quantificação: a reforma exige reequilíbrio neste contrato?',
    base: 'LC 214/2025, arts. 373–377 · Lei 14.133/2021, art. 134'
  },
  {
    id: 'revisao',
    nome: 'Revisão',
    rotulo: 'Revisão de preços',
    descricao: 'Fato superveniente que alterou a carga efetiva, com prova e contraditório.',
    base: 'Lei 14.133/2021, art. 124, II, "d" e art. 134 · CF, art. 37, XXI'
  },
  {
    id: 'reajuste',
    nome: 'Reajuste',
    rotulo: 'Reajuste por índice',
    descricao: 'Aplicação do índice pactuado após doze meses da data-base. Não exige prova de desequilíbrio.',
    base: 'Lei 14.133/2021, art. 25, § 7º e art. 92, V · Lei 10.192/2001, art. 2º'
  },
  {
    id: 'repactuacao',
    nome: 'Repactuação',
    rotulo: 'Repactuação por custos',
    descricao: 'Recomposição analítica vinculada à data-base da categoria, em serviço com dedicação exclusiva.',
    base: 'Lei 14.133/2021, art. 135 e art. 136, II'
  },
  {
    id: 'aditivo',
    nome: 'Aditivo',
    rotulo: 'Termo aditivo',
    descricao: 'Acréscimo, supressão, alteração qualitativa ou prorrogação, com o limite legal travado.',
    base: 'Lei 14.133/2021, arts. 124 a 127 e 132'
  }
];

function meta() {
  return {
    papeis: Object.entries(auth.PAPEIS).map(([id, p]) => ({ id, ...p })),
    regimes: tax.REGIMES,
    esferas: tax.ESFERAS,
    excecoesRedutor: tax.EXCECOES_REDUTOR,
    tipos: rebalance.TIPOS,
    regimesExecucao: rebalance.REGIMES_EXECUCAO,
    institutos: INSTITUTOS,
    indices: reajusteCore.INDICES,
    tiposAditivo: aditivoCore.TIPOS,
    tiposObjeto: repactuacaoCore.TIPOS_ELEGIVEIS,
    gruposParametros: parametrosCore.GRUPOS,
    classes: Object.values(require('../core/verificacao').CLASSES).map((c) => ({ chave: c.chave, titulo: c.titulo, resumo: c.resumo, acao: c.acao })),
    provas: Object.values(require('../core/verificacao').PROVAS).map((p) => ({ chave: p.chave, nome: p.nome, obs: p.obs })),
    cenarios: bdiCore.compararCenarios(),
    cenarioTcu: bdiCore.CENARIO_TCU,
    premissas: bdiCore.PREMISSAS,
    faixas: bdiCore.FAIXAS_TCU,
    aliquotas: tax.ALIQUOTAS,
    cronograma: tax.CRONOGRAMA,
    consulta: parametrosCore.CONSULTA,
    defaults: rebalance.DEFAULTS,
    glossario
  };
}

/* ------------------------------ parâmetros ------------------------------ */

function linhasParametros() {
  return db.prepare('SELECT * FROM parametros ORDER BY chave, exercicio, versao').all();
}

/* ------------------------------- empresas ------------------------------- */

function prepararEmpresa(b = {}) {
  const razaoSocial = norm.capitalizar(b.razaoSocial);
  if (!razaoSocial) return { falha: 'Razão social é obrigatória.' };

  const d = norm.digitos(b.cnpj);
  let cnpj = '';
  if (d) {
    if (d.length !== 14) return { falha: 'CNPJ incompleto: informe os 14 dígitos.' };
    if (!norm.cnpjValido(d)) return { falha: 'CNPJ inválido: os dígitos verificadores não conferem.' };
    cnpj = norm.formatarCnpj(d);
  }

  const n = (v, def = 0) => {
    if (v === '' || v === null || v === undefined) return def;
    const x = Number(v);
    return Number.isFinite(x) ? x : def;
  };

  return {
    dados: {
      razao_social: razaoSocial,
      cnpj,
      uf: String(b.uf || '').toUpperCase().slice(0, 2),
      municipio: String(b.municipio || '').trim(),
      regime: b.regime || 'presumido',
      anexo_simples: b.anexoSimples || null,
      atividade: String(b.atividade || '').trim(),
      faturamento_anual: n(b.faturamentoAnual),
      folha_mensal: n(b.folhaMensal),
      insumos_pct: b.insumosPct === '' || b.insumosPct == null ? null : n(b.insumosPct, null)
    }
  };
}

function duplicataDeCnpj(user, cnpj, excetoId) {
  if (!cnpj) return null;
  const sc = auth.escopoEmpresas(user);
  const row = db.prepare(
    `SELECT id, razao_social FROM empresas WHERE ${sc.sql} AND cnpj = ? AND id <> ? LIMIT 1`
  ).get(...sc.args, cnpj, excetoId || 0);
  return row || null;
}

function empresaParaApi(r) {
  return {
    id: r.id, razaoSocial: r.razao_social, cnpj: r.cnpj, uf: r.uf, municipio: r.municipio,
    regime: r.regime, anexoSimples: r.anexo_simples, atividade: r.atividade,
    faturamentoAnual: r.faturamento_anual, folhaMensal: r.folha_mensal,
    insumosPct: r.insumos_pct, contratos: r.contratos != null ? r.contratos : undefined
  };
}

/* ------------------------------- contratos ------------------------------ */

function normalizarContrato(b = {}) {
  const n = (v, d = null) => {
    if (v === '' || v === null || v === undefined) return d;
    const x = Number(v);
    return Number.isFinite(x) ? x : d;
  };
  const s = (v) => (v == null ? '' : String(v).trim());
  return {
    nome: s(b.nome),
    numero: s(b.numero),
    processo: s(b.processo),
    orgao: s(b.orgao),
    unidade: s(b.unidade),
    fiscal: s(b.fiscal),
    gestor: s(b.gestor),
    esfera: b.esfera || 'autarquia',
    uf: s(b.uf),
    municipio: s(b.municipio),
    municipios: s(b.municipios),
    objeto: s(b.objeto),
    tipo: b.tipo || 'obra',
    regime_execucao: b.regimeExecucao || b.regime_execucao || 'preco_unitario',
    data_proposta: b.dataProposta || null,
    data_assinatura: b.dataAssinatura || null,
    data_inicio: b.dataInicio || null,
    data_fim: b.dataFim || null,
    valor_inicial: n(b.valorInicial, 0),
    valor_atual: n(b.valorAtual, 0),
    saldo: n(b.saldo, null),
    aditivos_anteriores: n(b.aditivosAnteriores, 0),
    reforma_edificio: b.reformaEdificio ? 1 : 0,
    deducao_exclusiva: b.deducaoExclusiva ? 1 : 0,
    iss: n(b.iss, 5),
    cprb: n(b.cprb, 0),
    insumos_pct: n(b.insumosPct, null),
    premissas: JSON.stringify(b.premissas || bdiCore.PREMISSAS),
    bdi_proposta: b.bdiProposta ? JSON.stringify(b.bdiProposta) : null,
    regime_proposta: b.regimeProposta || null,
    opcao_regime_regular: b.opcaoRegimeRegular ? 1 : 0,
    risco_tributario: b.riscoTributario || 'contratada',
    indice_reajuste: b.indiceReajuste || null,
    data_base_reajuste: b.dataBaseReajuste || null,
    prorrogacoes: n(b.prorrogacoes, 0),
    status: b.status || 'ativo',
    observacoes: s(b.observacoes),
    empresa_id: n(b.empresaId, null)
  };
}

function contratoParaApi(row) {
  if (!row) return null;
  return {
    id: row.id,
    ownerId: row.owner_id,
    empresaId: row.empresa_id,
    nome: row.nome,
    numero: row.numero,
    processo: row.processo,
    orgao: row.orgao,
    unidade: row.unidade,
    fiscal: row.fiscal,
    gestor: row.gestor,
    esfera: row.esfera,
    uf: row.uf,
    municipio: row.municipio,
    municipios: row.municipios,
    objeto: row.objeto,
    tipo: row.tipo,
    regimeExecucao: row.regime_execucao,
    dataProposta: row.data_proposta,
    dataAssinatura: row.data_assinatura,
    dataInicio: row.data_inicio,
    dataFim: row.data_fim,
    valorInicial: row.valor_inicial,
    valorAtual: row.valor_atual,
    saldo: row.saldo,
    aditivosAnteriores: row.aditivos_anteriores,
    reformaEdificio: !!row.reforma_edificio,
    deducaoExclusiva: !!row.deducao_exclusiva,
    iss: row.iss,
    cprb: row.cprb,
    insumosPct: row.insumos_pct,
    premissas: safeJson(row.premissas, bdiCore.PREMISSAS),
    bdiProposta: safeJson(row.bdi_proposta, null),
    regimeProposta: row.regime_proposta,
    opcaoRegimeRegular: !!row.opcao_regime_regular,
    riscoTributario: row.risco_tributario,
    indiceReajuste: row.indice_reajuste,
    dataBaseReajuste: row.data_base_reajuste,
    prorrogacoes: row.prorrogacoes,
    status: row.status,
    observacoes: row.observacoes,
    criadoEm: row.criado_em,
    atualizadoEm: row.atualizado_em,
    empresa: row.empresa_razao ? { id: row.empresa_id, razaoSocial: row.empresa_razao, regime: row.empresa_regime } : null
  };
}

const SELECT_CONTRATO = `SELECT c.*, e.razao_social AS empresa_razao, e.regime AS empresa_regime,
  e.cnpj AS empresa_cnpj, e.municipio AS empresa_municipio, e.uf AS empresa_uf,
  e.atividade AS empresa_atividade, e.faturamento_anual AS empresa_faturamento
  FROM contratos c LEFT JOIN empresas e ON e.id = c.empresa_id`;

/** Linha do contrato com verificação de escopo. Lança {status, msg} em falha. */
function contratoAutorizado(user, id) {
  const row = db.prepare(`${SELECT_CONTRATO} WHERE c.id = ?`).get(id);
  if (!row) throw { status: 404, msg: 'Contrato não encontrado.' };
  if (!auth.alcancaContrato(user, row)) throw { status: 403, msg: 'Sem permissão para este contrato.' };
  return row;
}

function empresaDoContrato(row) {
  if (!row.empresa_id) return { regime: row.regime_proposta || 'presumido' };
  return db.prepare('SELECT * FROM empresas WHERE id = ?').get(row.empresa_id) || { regime: 'presumido' };
}

/* Estado da prova de créditos, lido dos autos — não presumido.
   Comprovada: há documento de crédito conferido.
   Declarada: há documento de crédito juntado, ainda não conferido.
   Ausente:   não há documento de crédito. Sem prova, o veredito é inconclusivo. */
function provaDoContrato(contratoId) {
  const docs = db.prepare('SELECT tipo, conferido FROM documentos WHERE contrato_id = ?').all(contratoId);
  const deCredito = docs.filter((d) => /credito|crédito|comprovante|nota/i.test(String(d.tipo || '')));
  if (deCredito.some((d) => d.conferido)) return 'comprovada';
  if (deCredito.length) return 'declarada';
  return 'ausente';
}

function carregarPlanilhas(contratoId) {
  const rows = db.prepare('SELECT * FROM planilhas WHERE contrato_id = ? ORDER BY id DESC').all(contratoId);
  const ultima = (t) => rows.find((r) => r.tipo === t);
  const ler = (t) => { const r = ultima(t); return r ? safeJson(r.parseado, null) : null; };
  return {
    lista: rows.map((r) => ({ id: r.id, tipo: r.tipo, nome: r.nome, total: r.total, criadoEm: r.criado_em })),
    sintetico: ler('sintetico'),
    analitico: ler('analitico'),
    cronograma: ler('cronograma')
  };
}

/* ------------------------------- prontuário ----------------------------- */

function montarProntuario(user, id, q) {
  const row = contratoAutorizado(user, id);
  const contrato = contratoParaApi(row);
  const empresa = empresaDoContrato(row);
  const planilhas = carregarPlanilhas(id);
  const documentos = db.prepare('SELECT * FROM documentos WHERE contrato_id = ? ORDER BY id DESC').all(id)
    .map((d) => ({
      id: d.id, tipo: d.tipo, nome: d.nome, referencia: d.referencia,
      observacao: d.observacao, conferido: !!d.conferido, criadoEm: d.criado_em
    }));
  const auditoria = db.prepare('SELECT * FROM auditoria WHERE contrato_id = ? ORDER BY id DESC LIMIT 40').all(id)
    .map((a) => ({ id: a.id, usuario: a.usuario_nome, acao: a.acao, detalhe: a.detalhe, criadoEm: a.criado_em }));
  const pareceres = db.prepare('SELECT id,tipo,titulo,criado_em FROM pareceres WHERE contrato_id = ? ORDER BY id DESC').all(id)
    .map((p) => ({ id: p.id, tipo: p.tipo, titulo: p.titulo, criadoEm: p.criado_em }));

  const opts = {
    anoRef: num(q.get('anoRef'), 2027),
    marco: q.get('marco') || undefined,
    provaCreditos: q.get('prova') || provaDoContrato(contrato.id),
    excecoes: (q.get('excecoes') || '').split(',').filter(Boolean)
  };

  const p = autos.prontuario({
    contrato, empresa, linhas: linhasParametros(), planilhas, documentos, auditoria, pareceres, opts
  });

  return { ...p, contrato, empresa: empresaParaApi(empresa), planilhas };
}

/* -------------------------------- parecer ------------------------------- */

function analiseParaParecer(tipo, contrato, empresa, linhas, body) {
  const opts = (body && body.opcoes) || {};
  if (tipo === 'reajuste') return autos.reajustar(contrato, opts);
  if (tipo === 'repactuacao') return autos.repactuar(contrato, opts);
  if (tipo === 'aditivo') return autos.aditar(contrato, opts);
  if (tipo === 'revisao') {
    const v = autos.verificar(contrato, empresa, linhas, opts);
    return {
      ...v,
      fatoGerador: (body && body.fatoGerador) || 'alteração da carga tributária pela reforma do consumo (EC 132/2023 e LC 214/2025)',
      dataFato: (body && body.dataFato) || null,
      base: [
        { norma: 'CF, art. 37, XXI', uso: 'Manutenção das condições efetivas da proposta durante toda a execução.' },
        { norma: 'Lei nº 14.133/2021, art. 124, II, "d"', uso: 'Alteração consensual por fato do príncipe, caso fortuito, força maior ou interferência imprevista.' },
        { norma: 'Lei nº 14.133/2021, art. 134', uso: 'Criação, alteração ou extinção de tributos com repercussão comprovada sobre os preços.' },
        { norma: 'LC nº 214/2025, arts. 373 a 377', uso: 'Regime especial de reequilíbrio, quando a proposta é anterior a 16/01/2025.' }
      ]
    };
  }
  return autos.verificar(contrato, empresa, linhas, opts);
}

/* -------------------------------- rotas --------------------------------- */

async function handle(req, res, url, body) {
  const p = url.pathname.replace(/\/+$/, '') || '/';
  const m = req.method;
  const user = auth.usuarioDaRequisicao(req);

  /* ---- públicas ---- */
  if (p === '/api/login' && m === 'POST') {
    const u = auth.autenticar(body.email, body.senha);
    if (!u) return erro(res, 401, 'E-mail ou senha inválidos.');
    const s = auth.criarSessao(u.id);
    res.setHeader('Set-Cookie', auth.cookieHeader(s.token, s.expira));
    auditar({ usuario: u, entidade: 'sessao', acao: 'login', detalhe: `Acesso de ${u.email}` });
    return json(res, 200, { usuario: u });
  }

  if (p === '/api/logout' && m === 'POST') {
    auth.destruirSessao(user && user.token);
    res.setHeader('Set-Cookie', auth.limparCookie());
    return json(res, 200, { ok: true });
  }

  if (p === '/api/meta' && m === 'GET') return json(res, 200, meta());

  if (!user) return erro(res, 401, 'Sessão expirada. Entre novamente.');

  if (p === '/api/me' && m === 'GET') return json(res, 200, { usuario: user, papel: auth.PAPEIS[user.papel] || null });

  /* ---- empresas ---- */
  if (p === '/api/empresas' && m === 'GET') {
    const sc = auth.escopoEmpresas(user, 'e');
    const rows = db.prepare(`
      SELECT e.*, (SELECT COUNT(*) FROM contratos c WHERE c.empresa_id = e.id) AS contratos
      FROM empresas e WHERE ${sc.sql}
      ORDER BY e.razao_social`).all(...sc.args);
    return json(res, 200, rows.map(empresaParaApi));
  }

  if (p === '/api/empresas' && m === 'POST') {
    if (!auth.podeEditar(user)) return erro(res, 403, 'Perfil sem permissão de escrita.');
    /* A contratada não cadastra empresas no acervo do órgão: ela mantém o
       próprio cadastro, e só ele. */
    if (user.papel === 'contratada') return erro(res, 403, 'A contratada não cadastra empresas no acervo do órgão.');
    const prep = prepararEmpresa(body || {});
    if (prep.falha) return erro(res, 400, prep.falha);
    const d = prep.dados;
    const dup = duplicataDeCnpj(user, d.cnpj, 0);
    if (dup) return erro(res, 409, `Já existe empresa com este CNPJ: ${dup.razao_social} (#${dup.id}).`);

    const r = db.prepare(`INSERT INTO empresas (owner_id,razao_social,cnpj,uf,municipio,regime,anexo_simples,atividade,faturamento_anual,folha_mensal,insumos_pct,criado_em)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      user.id, d.razao_social, d.cnpj, d.uf, d.municipio, d.regime, d.anexo_simples,
      d.atividade, d.faturamento_anual, d.folha_mensal, d.insumos_pct, new Date().toISOString()
    );
    auditar({ usuario: user, entidade: 'empresa', entidadeId: Number(r.lastInsertRowid), acao: 'criacao', detalhe: d.razao_social });
    return json(res, 201, { id: Number(r.lastInsertRowid), razaoSocial: d.razao_social, cnpj: d.cnpj });
  }

  const mEmpresa = p.match(/^\/api\/empresas\/(\d+)$/);
  if (mEmpresa) {
    const id = Number(mEmpresa[1]);
    const row = db.prepare('SELECT * FROM empresas WHERE id = ?').get(id);
    if (!row) return erro(res, 404, 'Empresa não encontrada.');
    const daContratada = user.papel === 'contratada' && user.empresaId === row.id;
    if (!auth.veTudo(user) && !daContratada && row.owner_id !== user.id) return erro(res, 403, 'Sem permissão.');

    if (m === 'PUT') {
      if (!auth.podeEditar(user)) return erro(res, 403, 'Perfil sem permissão de escrita.');
      const prep = prepararEmpresa(body || {});
      if (prep.falha) return erro(res, 400, prep.falha);
      const d = prep.dados;
      const dup = duplicataDeCnpj(user, d.cnpj, id);
      if (dup) return erro(res, 409, `Já existe empresa com este CNPJ: ${dup.razao_social} (#${dup.id}).`);

      db.prepare(`UPDATE empresas SET razao_social=?,cnpj=?,uf=?,municipio=?,regime=?,anexo_simples=?,
        atividade=?,faturamento_anual=?,folha_mensal=?,insumos_pct=? WHERE id=?`).run(
        d.razao_social, d.cnpj, d.uf, d.municipio, d.regime, d.anexo_simples,
        d.atividade, d.faturamento_anual, d.folha_mensal, d.insumos_pct, id
      );
      auditar({ usuario: user, entidade: 'empresa', entidadeId: id, acao: 'edicao', detalhe: d.razao_social });
      return json(res, 200, { ok: true, razaoSocial: d.razao_social, cnpj: d.cnpj });
    }

    if (m === 'DELETE') {
      if (!auth.podeEditar(user)) return erro(res, 403, 'Perfil sem permissão de escrita.');
      const n = db.prepare('SELECT COUNT(*) AS n FROM contratos WHERE empresa_id = ?').get(id).n;
      if (n > 0) return erro(res, 409, `Esta empresa tem ${n} contrato(s) vinculado(s). Exclua ou transfira os contratos antes.`);
      db.prepare('DELETE FROM empresas WHERE id = ?').run(id);
      auditar({ usuario: user, entidade: 'empresa', entidadeId: id, acao: 'exclusao', detalhe: row.razao_social });
      return json(res, 200, { ok: true });
    }
  }

  /* ---- contratos ---- */
  if (p === '/api/contratos' && m === 'GET') {
    const sc = auth.escopo(user, 'c');
    const rows = db.prepare(`${SELECT_CONTRATO} WHERE ${sc.sql}
      ORDER BY c.atualizado_em DESC`).all(...sc.args);
    return json(res, 200, rows.map(contratoParaApi));
  }

  if (p === '/api/contratos' && m === 'POST') {
    if (!auth.podeEditar(user)) return erro(res, 403, 'Perfil sem permissão de escrita.');
    /* Quem cria contrato é o órgão. A contratada instrui o que já existe. */
    if (user.papel === 'contratada') return erro(res, 403, 'A contratada não cria contratos no acervo do órgão.');
    const d = normalizarContrato(body);
    if (!d.nome) return erro(res, 400, 'O nome do contrato é obrigatório.');
    const agora = new Date().toISOString();
    const r = db.prepare(`INSERT INTO contratos
      (owner_id,empresa_id,nome,numero,processo,orgao,unidade,fiscal,gestor,esfera,uf,municipio,municipios,objeto,tipo,regime_execucao,
       data_proposta,data_assinatura,data_inicio,data_fim,valor_inicial,valor_atual,saldo,aditivos_anteriores,reforma_edificio,
       deducao_exclusiva,iss,cprb,insumos_pct,premissas,bdi_proposta,regime_proposta,opcao_regime_regular,risco_tributario,
       indice_reajuste,data_base_reajuste,prorrogacoes,status,observacoes,criado_em,atualizado_em)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      user.id, d.empresa_id, d.nome, d.numero, d.processo, d.orgao, d.unidade, d.fiscal, d.gestor,
      d.esfera, d.uf, d.municipio, d.municipios, d.objeto, d.tipo, d.regime_execucao,
      d.data_proposta, d.data_assinatura, d.data_inicio, d.data_fim, d.valor_inicial, d.valor_atual,
      d.saldo, d.aditivos_anteriores, d.reforma_edificio, d.deducao_exclusiva, d.iss, d.cprb, d.insumos_pct,
      d.premissas, d.bdi_proposta, d.regime_proposta, d.opcao_regime_regular, d.risco_tributario,
      d.indice_reajuste, d.data_base_reajuste, d.prorrogacoes, d.status, d.observacoes, agora, agora
    );
    const id = Number(r.lastInsertRowid);
    auditar({ usuario: user, contratoId: id, entidade: 'contrato', entidadeId: id, acao: 'criacao', detalhe: d.nome });
    return json(res, 201, { id });
  }

  const mContrato = p.match(/^\/api\/contratos\/(\d+)$/);
  if (mContrato) {
    const id = Number(mContrato[1]);
    let row;
    try { row = contratoAutorizado(user, id); } catch (e) { return erro(res, e.status, e.msg); }

    if (m === 'GET') {
      const empresa = row.empresa_id ? db.prepare('SELECT * FROM empresas WHERE id = ?').get(row.empresa_id) : null;
      const presets = db.prepare('SELECT id,nome,params,criado_em FROM presets WHERE contrato_id = ? ORDER BY criado_em DESC').all(id)
        .map((x) => ({ id: x.id, nome: x.nome, params: safeJson(x.params, {}), criadoEm: x.criado_em }));
      return json(res, 200, { contrato: contratoParaApi(row), empresa: empresaParaApi(empresa), presets });
    }

    if (m === 'PUT') {
      if (!auth.podeEditar(user)) return erro(res, 403, 'Perfil sem permissão de escrita.');
      const d = normalizarContrato(body);
      if (!d.nome) return erro(res, 400, 'O nome do contrato é obrigatório.');
      db.prepare(`UPDATE contratos SET empresa_id=?,nome=?,numero=?,processo=?,orgao=?,unidade=?,fiscal=?,gestor=?,
        esfera=?,uf=?,municipio=?,municipios=?,objeto=?,tipo=?,regime_execucao=?,data_proposta=?,data_assinatura=?,
        data_inicio=?,data_fim=?,valor_inicial=?,valor_atual=?,saldo=?,aditivos_anteriores=?,reforma_edificio=?,
        deducao_exclusiva=?,iss=?,cprb=?,insumos_pct=?,premissas=?,bdi_proposta=?,regime_proposta=?,
        opcao_regime_regular=?,risco_tributario=?,indice_reajuste=?,data_base_reajuste=?,prorrogacoes=?,
        status=?,observacoes=?,atualizado_em=? WHERE id=?`).run(
        d.empresa_id, d.nome, d.numero, d.processo, d.orgao, d.unidade, d.fiscal, d.gestor,
        d.esfera, d.uf, d.municipio, d.municipios, d.objeto, d.tipo, d.regime_execucao,
        d.data_proposta, d.data_assinatura, d.data_inicio, d.data_fim, d.valor_inicial, d.valor_atual,
        d.saldo, d.aditivos_anteriores, d.reforma_edificio, d.deducao_exclusiva, d.iss, d.cprb,
        d.insumos_pct, d.premissas, d.bdi_proposta, d.regime_proposta, d.opcao_regime_regular,
        d.risco_tributario, d.indice_reajuste, d.data_base_reajuste, d.prorrogacoes,
        d.status, d.observacoes, new Date().toISOString(), id
      );
      auditar({ usuario: user, contratoId: id, entidade: 'contrato', entidadeId: id, acao: 'edicao', detalhe: 'Dados do contrato atualizados' });
      return json(res, 200, { ok: true });
    }

    if (m === 'DELETE') {
      if (!auth.podeEditar(user)) return erro(res, 403, 'Perfil sem permissão de escrita.');
      if (user.papel === 'contratada') return erro(res, 403, 'A contratada não exclui contrato do acervo do órgão.');
      db.prepare('DELETE FROM contratos WHERE id = ?').run(id);
      auditar({ usuario: user, entidade: 'contrato', entidadeId: id, acao: 'exclusao', detalhe: row.nome });
      return json(res, 200, { ok: true });
    }
  }

  /* ---- prontuário (autos) ---- */
  const mAutos = p.match(/^\/api\/contratos\/(\d+)\/autos$/);
  if (mAutos && m === 'GET') {
    try { return json(res, 200, montarProntuario(user, Number(mAutos[1]), url.searchParams)); }
    catch (e) { return erro(res, e.status || 500, e.msg || e.message); }
  }

  /* ---- institutos ---- */
  const mInst = p.match(/^\/api\/contratos\/(\d+)\/(verificacao|revisao|reajuste|repactuacao|aditivo)$/);
  if (mInst) {
    const id = Number(mInst[1]);
    const tipo = mInst[2];
    let row;
    try { row = contratoAutorizado(user, id); } catch (e) { return erro(res, e.status, e.msg); }
    const contrato = contratoParaApi(row);
    const empresa = empresaDoContrato(row);
    const linhas = linhasParametros();
    const b = body || {};

    if (m === 'GET') {
      /* GET devolve o cálculo com as premissas do contrato — é o que a tela abre. */
      const q = url.searchParams;
      const opts = { anoRef: num(q.get('anoRef'), 2027), marco: q.get('marco') || undefined, provaCreditos: q.get('prova') || provaDoContrato(id) };
      try {
        if (tipo === 'reajuste') return json(res, 200, autos.reajustar(contrato, opts));
        if (tipo === 'repactuacao') return json(res, 200, autos.repactuar(contrato, { ...opts, itensDaPlanilha: itensParaRepactuacao(id) }));
        if (tipo === 'aditivo') return json(res, 200, autos.aditar(contrato, opts));
        return json(res, 200, autos.verificar(contrato, empresa, linhas, opts));
      } catch (e) {
        return erro(res, 500, e.message);
      }
    }

    if (m === 'POST') {
      try {
        const r = analiseParaParecer(tipo, contrato, empresa, linhas, b);
        if (b.salvar) {
          db.prepare('INSERT INTO analises (contrato_id,owner_id,nome,params,resultado,criado_em) VALUES (?,?,?,?,?,?)')
            .run(id, user.id, String(b.salvar).trim(), JSON.stringify(b.opcoes || {}), JSON.stringify(r), new Date().toISOString());
          auditar({ usuario: user, contratoId: id, entidade: 'analise', acao: 'salvar', detalhe: `Análise de ${tipo} salva como "${b.salvar}"` });
        }
        return json(res, 200, r);
      } catch (e) {
        return erro(res, 500, e.message);
      }
    }
  }

  /* ---- parecer em .docx e .pdf ---- */
  const mParecer = p.match(/^\/api\/contratos\/(\d+)\/parecer$/);
  if (mParecer && m === 'POST') {
    const id = Number(mParecer[1]);
    let row;
    try { row = contratoAutorizado(user, id); } catch (e) { return erro(res, e.status, e.msg); }
    const contrato = contratoParaApi(row);
    const empresa = empresaDoContrato(row);
    const b = body || {};
    const tipo = b.tipo || 'verificacao';
    const formato = b.formato === 'pdf' ? 'pdf' : 'docx';

    let analise;
    try {
      analise = b.analise && typeof b.analise === 'object'
        ? b.analise
        : analiseParaParecer(tipo, contrato, empresa, linhasParametros(), b);
    } catch (e) {
      return erro(res, 500, e.message);
    }

    const doc = parecerCore.montar({
      tipo, contrato, empresa: empresaParaApi(empresa), analise,
      meta: { usuario: user.nome }
    });

    let buffer;
    try {
      buffer = formato === 'pdf'
        ? pdf.gerar({ blocos: doc.blocos, titulo: doc.titulo })
        : docx.gerar({ blocos: doc.blocos, titulo: doc.titulo, autor: user.nome });
    } catch (e) {
      return erro(res, 500, 'Falha ao gerar o documento: ' + e.message);
    }

    db.prepare('INSERT INTO pareceres (contrato_id,owner_id,tipo,titulo,analise,criado_em) VALUES (?,?,?,?,?,?)')
      .run(id, user.id, tipo, doc.titulo, JSON.stringify(analise), new Date().toISOString());
    auditar({
      usuario: user, contratoId: id, entidade: 'parecer', acao: 'emissao',
      detalhe: `${doc.titulo} em ${formato.toUpperCase()}`
    });

    return binario(res, buffer,
      formato === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      `${doc.nomeArquivo}.${formato}`);
  }

  /* ---- documentos juntados ---- */
  const mDocs = p.match(/^\/api\/contratos\/(\d+)\/documentos$/);
  if (mDocs) {
    const id = Number(mDocs[1]);
    try { contratoAutorizado(user, id); } catch (e) { return erro(res, e.status, e.msg); }

    if (m === 'GET') {
      const rows = db.prepare('SELECT * FROM documentos WHERE contrato_id = ? ORDER BY id DESC').all(id);
      return json(res, 200, rows.map((d) => ({
        id: d.id, tipo: d.tipo, nome: d.nome, referencia: d.referencia,
        observacao: d.observacao, conferido: !!d.conferido, criadoEm: d.criado_em
      })));
    }

    if (m === 'POST') {
      if (!auth.podeEditar(user)) return erro(res, 403, 'Perfil sem permissão de escrita.');
      const b = body || {};
      if (!b.nome) return erro(res, 400, 'Informe o nome do documento juntado.');
      const r = db.prepare(`INSERT INTO documentos (contrato_id,owner_id,tipo,nome,referencia,observacao,conferido,criado_em)
        VALUES (?,?,?,?,?,?,?,?)`).run(
        id, user.id, b.tipo || 'outro', String(b.nome).trim(), b.referencia || '',
        b.observacao || '', b.conferido ? 1 : 0, new Date().toISOString()
      );
      auditar({ usuario: user, contratoId: id, entidade: 'documento', entidadeId: Number(r.lastInsertRowid), acao: 'juntada', detalhe: b.nome });
      return json(res, 201, { id: Number(r.lastInsertRowid) });
    }
  }

  const mDoc = p.match(/^\/api\/documentos\/(\d+)$/);
  if (mDoc) {
    const id = Number(mDoc[1]);
    const row = db.prepare('SELECT * FROM documentos WHERE id = ?').get(id);
    if (!row) return erro(res, 404, 'Documento não encontrado.');
    try { contratoAutorizado(user, row.contrato_id); } catch (e) { return erro(res, e.status, e.msg); }

    if (m === 'PUT') {
      if (!auth.podeEditar(user)) return erro(res, 403, 'Perfil sem permissão de escrita.');
      const b = body || {};
      db.prepare('UPDATE documentos SET tipo=?,nome=?,referencia=?,observacao=?,conferido=? WHERE id=?').run(
        b.tipo || row.tipo, b.nome || row.nome, b.referencia != null ? b.referencia : row.referencia,
        b.observacao != null ? b.observacao : row.observacao,
        b.conferido != null ? (b.conferido ? 1 : 0) : row.conferido, id
      );
      auditar({ usuario: user, contratoId: row.contrato_id, entidade: 'documento', entidadeId: id, acao: 'edicao', detalhe: b.nome || row.nome });
      return json(res, 200, { ok: true });
    }

    if (m === 'DELETE') {
      if (!auth.podeEditar(user)) return erro(res, 403, 'Perfil sem permissão de escrita.');
      db.prepare('DELETE FROM documentos WHERE id = ?').run(id);
      auditar({ usuario: user, contratoId: row.contrato_id, entidade: 'documento', entidadeId: id, acao: 'exclusao', detalhe: row.nome });
      return json(res, 200, { ok: true });
    }
  }

  /* ---- planilhas ---- */
  const mPlanilhas = p.match(/^\/api\/contratos\/(\d+)\/planilhas$/);
  if (mPlanilhas) {
    const id = Number(mPlanilhas[1]);
    try { contratoAutorizado(user, id); } catch (e) { return erro(res, e.status, e.msg); }

    if (m === 'GET') {
      const pl = carregarPlanilhas(id);
      const resumo = autos.resumoPlanilhas(pl);
      return json(res, 200, {
        lista: pl.lista,
        sintetico: pl.sintetico,
        analitico: pl.analitico,
        cronograma: pl.cronograma,
        resumoEtapas: resumo.etapas,
        curvaServicos: resumo.curvaServicos,
        curvaInsumos: resumo.curvaInsumos
      });
    }

    if (m === 'POST') {
      if (!auth.podeEditar(user)) return erro(res, 403, 'Perfil sem permissão de escrita.');
      const b = body || {};
      const tipo = String(b.tipo || '').trim();
      if (!['sintetico', 'analitico', 'cronograma'].includes(tipo)) {
        return erro(res, 400, 'Tipo inválido. Use sintetico, analitico ou cronograma.');
      }
      const conteudo = String(b.conteudo || '');
      if (conteudo.replace(/\s/g, '').length < 10) return erro(res, 400, 'Cole o conteúdo da planilha antes de importar.');

      const parseado = tipo === 'cronograma'
        ? planilha.lerCronograma(conteudo)
        : planilha.lerOrcamento(conteudo, tipo);

      const lidas = tipo === 'cronograma' ? parseado.linhas.length : parseado.itens.length;
      if (!lidas) {
        return erro(res, 400, 'Não foi possível ler nenhuma linha. Confira o separador (tabulação, ponto e vírgula ou vírgula) e o cabeçalho.');
      }

      const nome = String(b.nome || '').trim() ||
        `${tipo === 'cronograma' ? 'Cronograma' : tipo === 'analitico' ? 'Analítica' : 'Sintética'} · ${new Date().toLocaleDateString('pt-BR')}`;
      const total = Number(parseado.total) || 0;

      const r = db.prepare(`INSERT INTO planilhas (contrato_id,owner_id,tipo,nome,conteudo,parseado,total,criado_em)
        VALUES (?,?,?,?,?,?,?,?)`).run(
        id, user.id, tipo, nome, conteudo, JSON.stringify(parseado), total, new Date().toISOString()
      );
      auditar({ usuario: user, contratoId: id, entidade: 'planilha', entidadeId: Number(r.lastInsertRowid), acao: 'importacao', detalhe: `${nome} — ${lidas} linha(s)` });

      return json(res, 201, {
        id: Number(r.lastInsertRowid), tipo, nome, total, linhas: lidas,
        avisos: parseado.avisos || [], delimitador: parseado.delimitador || null
      });
    }
  }

  const mPlanilhaDel = p.match(/^\/api\/planilhas\/(\d+)$/);
  if (mPlanilhaDel && m === 'DELETE') {
    if (!auth.podeEditar(user)) return erro(res, 403, 'Perfil sem permissão de escrita.');
    const id = Number(mPlanilhaDel[1]);
    const row = db.prepare('SELECT * FROM planilhas WHERE id = ?').get(id);
    if (!row) return erro(res, 404, 'Planilha não encontrada.');
    try { contratoAutorizado(user, row.contrato_id); } catch (e) { return erro(res, e.status, e.msg); }
    db.prepare('DELETE FROM planilhas WHERE id = ?').run(id);
    auditar({ usuario: user, contratoId: row.contrato_id, entidade: 'planilha', entidadeId: id, acao: 'exclusao', detalhe: row.nome });
    return json(res, 200, { ok: true });
  }

  /* ---- medições ---- */
  const mMedicoes = p.match(/^\/api\/contratos\/(\d+)\/medicoes$/);
  if (mMedicoes && m === 'GET') {
    const id = Number(mMedicoes[1]);
    let row;
    try { row = contratoAutorizado(user, id); } catch (e) { return erro(res, e.status, e.msg); }

    const c = contratoParaApi(row);
    const regime = row.empresa_regime || c.regimeProposta || 'presumido';
    const q = url.searchParams;
    const anoRef = Number(q.get('anoRef')) || 2027;
    const marco = q.get('marco') || `${anoRef}-01`;
    const distribuicao = q.get('distribuicao') === 'cronograma' ? 'cronograma' : 'linear';
    const aplicar = q.get('aplicar') !== '0';
    const prova = q.get('prova') || provaDoContrato(id);

    const ver = autos.verificar(c, { regime }, linhasParametros(), { anoRef, marco, provaCreditos: prova });
    const cron = carregarPlanilhas(id).cronograma;

    const r = medicoes.simular(c, { regime }, ver, {
      anoRef, marco, distribuicao, aplicarReequilibrio: aplicar, cronograma: cron
    });
    return json(res, 200, {
      ...r,
      verificacao: { pleito: ver.pleito, veredito: ver.veredito, trilha: ver.trilha },
      temCronograma: !!cron
    });
  }

  /* ---- parâmetros ---- */
  if (p === '/api/parametros' && m === 'GET') {
    return json(res, 200, {
      grupos: parametrosCore.GRUPOS,
      consulta: parametrosCore.CONSULTA,
      catalogo: parametrosCore.catalogo(linhasParametros()),
      versao: autos.conjunto(linhasParametros(), num(url.searchParams.get('anoRef'), 2027)).versao,
      podeEditar: auth.podeParametros(user)
    });
  }

  const mParam = p.match(/^\/api\/parametros\/(\d+)$/);
  if (mParam && m === 'PUT') {
    if (!auth.podeParametros(user)) return erro(res, 403, 'Somente o administrador edita parâmetros tributários.');
    const id = Number(mParam[1]);
    const atual = db.prepare('SELECT * FROM parametros WHERE id = ?').get(id);
    if (!atual) return erro(res, 404, 'Parâmetro não encontrado.');

    const b = body || {};
    const valor = b.data ? null : (b.valor === '' || b.valor == null ? null : Number(b.valor));
    const data = b.data || null;
    if (valor == null && !data) return erro(res, 400, 'Informe o novo valor ou a nova data.');
    if (!b.motivo || String(b.motivo).trim().length < 8) {
      return erro(res, 400, 'A alteração exige motivo registrado — é o que sustenta a trilha de auditoria.');
    }

    const versao = Number(atual.versao) + 1;
    const r = db.prepare(`INSERT INTO parametros
      (chave,grupo,exercicio,rotulo,valor,data,unidade,norma,artigo,vigencia,consultado_em,versao,autor,motivo,criado_em)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      atual.chave, atual.grupo, atual.exercicio, b.rotulo || atual.rotulo, valor, data,
      atual.unidade, b.norma || atual.norma, b.artigo || atual.artigo, b.vigencia || atual.vigencia,
      new Date().toISOString().slice(0, 10), versao, user.nome, String(b.motivo).trim(), new Date().toISOString()
    );

    auditar({
      usuario: user, entidade: 'parametro', entidadeId: Number(r.lastInsertRowid), acao: 'nova-versao',
      detalhe: `${atual.rotulo}: ${atual.data || atual.valor} → ${data || valor} (versão ${versao}). Motivo: ${b.motivo}`
    });
    return json(res, 201, { id: Number(r.lastInsertRowid), versao });
  }

  /* ---- auditoria ---- */
  if (p === '/api/auditoria' && m === 'GET') {
    const contratoId = Number(url.searchParams.get('contrato')) || null;
    const limite = Math.min(200, Math.max(1, Number(url.searchParams.get('limite')) || 60));
    let rows;
    if (auth.veTudo(user)) {
      rows = contratoId
        ? db.prepare('SELECT * FROM auditoria WHERE contrato_id = ? ORDER BY id DESC LIMIT ?').all(contratoId, limite)
        : db.prepare('SELECT * FROM auditoria ORDER BY id DESC LIMIT ?').all(limite);
    } else {
      /* Quem não vê o acervo inteiro só lê a trilha dos próprios contratos.
         Sem isto, a contratada alcançava a auditoria global do órgão. */
      const sc = auth.escopo(user, 'c');
      const ids = db.prepare(`SELECT c.id FROM contratos c WHERE ${sc.sql}`).all(...sc.args).map((x) => x.id);
      const alvo = contratoId ? ids.filter((x) => x === contratoId) : ids;
      if (!alvo.length) return json(res, 200, []);
      const ph = alvo.map(() => '?').join(',');
      rows = db.prepare(`SELECT * FROM auditoria WHERE contrato_id IN (${ph}) ORDER BY id DESC LIMIT ?`).all(...alvo, limite);
    }
    return json(res, 200, rows.map((a) => ({
      id: a.id, usuario: a.usuario_nome, contratoId: a.contrato_id, entidade: a.entidade,
      entidadeId: a.entidade_id, acao: a.acao, detalhe: a.detalhe, criadoEm: a.criado_em
    })));
  }

  /* ---- ferramentas herdadas ---- */
  if (p === '/api/uea' && m === 'GET') return json(res, 200, { fases: uea.porFase() });

  if (p === '/api/bdi' && m === 'POST') {
    const b = body || {};
    const premissas = b.premissas || {};
    const trib = b.tributos || {};
    const t = bdiCore.tributos(trib);
    const calc = bdiCore.calcular({ ...premissas, tributos: t });
    return json(res, 200, {
      ...calc,
      alertas: bdiCore.alertasFaixa(premissas),
      cenarios: bdiCore.compararCenarios(premissas)
    });
  }

  if (p === '/api/bdi/presets' && m === 'POST') {
    if (!auth.podeEditar(user)) return erro(res, 403, 'Perfil sem permissão de escrita.');
    const nome = String((body && body.nome) || '').trim();
    if (!nome) return erro(res, 400, 'Dê um nome à configuração salva.');
    const r = db.prepare('INSERT INTO presets (owner_id,contrato_id,tipo,nome,params,criado_em) VALUES (?,?,?,?,?,?)')
      .run(user.id, body.contratoId || null, 'bdi', nome, JSON.stringify(body.params || {}), new Date().toISOString());
    return json(res, 201, { id: Number(r.lastInsertRowid) });
  }

  if (p === '/api/bdi/presets' && m === 'GET') {
    const rows = db.prepare("SELECT id,nome,params,contrato_id,criado_em FROM presets WHERE owner_id = ? AND tipo = 'bdi' ORDER BY criado_em DESC").all(user.id);
    return json(res, 200, rows.map((r) => ({ id: r.id, nome: r.nome, contratoId: r.contrato_id, params: safeJson(r.params, {}), criadoEm: r.criado_em })));
  }

  /* ---- painel ---- */
  if (p === '/api/painel' && m === 'GET') {
    const sc = auth.escopo(user, 'c');
    const rows = db.prepare(`${SELECT_CONTRATO} WHERE ${sc.sql}`).all(...sc.args);
    const linhas = linhasParametros();
    const anoRef = Math.min(2033, Math.max(2026, num(url.searchParams.get('anoRef'), 2027)));

    const itens = rows.map((r) => {
      const c = contratoParaApi(r);
      const empresa = { regime: r.empresa_regime || c.regimeProposta || 'presumido' };
      const docs = db.prepare('SELECT * FROM documentos WHERE contrato_id = ? ORDER BY id DESC').all(c.id);
      let v;
      try {
        v = autos.verificar(c, empresa, linhas, { anoRef, provaCreditos: provaDoContrato(c.id) });
      } catch {
        v = { veredito: { chave: 'inconclusivo', titulo: 'Inconclusivo' }, pleito: { valor: 0, percentual: 0 }, entrada: { saldo: 0 }, pendencias: [] };
      }
      const pendInstrucao = autos.pendencias(c, empresa, carregarPlanilhas(c.id), docs).length;
      const pendProva = v.pendencias ? v.pendencias.length : 0;
      return {
        id: c.id, nome: c.nome, numero: c.numero, processo: c.processo, orgao: c.orgao,
        unidade: c.unidade, esfera: c.esfera, tipo: c.tipo, status: c.status,
        valorAtual: c.valorAtual, saldo: v.entrada ? v.entrada.saldo : 0,
        contratada: r.empresa_razao, regime: empresa.regime,
        veredito: v.veredito.chave, vereditoTitulo: v.veredito.titulo,
        pleitoRs: v.pleito.valor, pleitoPct: v.pleito.percentual,
        pleitoBruto: v.pleito.bruto != null ? v.pleito.bruto : v.pleito.valor,
        credito: v.pleito.deducaoCredito != null ? v.pleito.deducaoCredito : 0,
        trilha: v.trilha ? v.trilha.chave : null,
        pendencias: pendProva + pendInstrucao,
        pendProva, pendInstrucao,
        documentos: docs.length,
        dataFim: c.dataFim
      };
    });

    const soma = (k) => itens.reduce((s, i) => s + (Number(i[k]) || 0), 0);
    const porClasse = {};
    for (const i of itens) porClasse[i.veredito] = (porClasse[i.veredito] || 0) + 1;

    /* Série da carteira 2026–2033: o mesmo verificar, ano a ano, somado.
       Cada ponto é o efeito líquido somado da carteira se aquele fosse o
       exercício de referência — é o gráfico principal do painel. */
    const serie = [];
    for (let ano = 2026; ano <= 2033; ano++) {
      let total = 0;
      let comEfeito = 0;
      for (const r of rows) {
        const c = contratoParaApi(r);
        const empresa = { regime: r.empresa_regime || c.regimeProposta || 'presumido' };
        try {
          const v = autos.verificar(c, empresa, linhas, { anoRef: ano, provaCreditos: provaDoContrato(c.id) });
          const val = Number(v.pleito.valor) || 0;
          total += val;
          if (Math.abs(val) > 0.005) comEfeito++;
        } catch { /* um contrato inválido não derruba o painel */ }
      }
      serie.push({ ano, pleito: Math.round(total * 100) / 100, comEfeito });
    }

    return json(res, 200, {
      anoRef,
      totais: {
        contratos: itens.length,
        valor: soma('valorAtual'),
        saldo: soma('saldo'),
        pleito: soma('pleitoRs'),
        pendencias: soma('pendencias'),
        pendProva: soma('pendProva'),
        pendInstrucao: soma('pendInstrucao'),
        instruidos: itens.filter((i) => i.pendInstrucao === 0).length,
        conclusivos: itens.filter((i) => i.veredito !== 'inconclusivo').length,
        porClasse
      },
      serie,
      itens
    });
  }

  /* ---- usuários ---- */
  if (p === '/api/usuarios' && m === 'GET') {
    if (!auth.podeAdministrar(user)) return erro(res, 403, 'Apenas administradores.');
    const rows = db.prepare('SELECT id,nome,email,papel,ativo,criado_em,unidade FROM usuarios ORDER BY id').all();
    return json(res, 200, rows);
  }

  if (p === '/api/usuarios' && m === 'POST') {
    if (!auth.podeAdministrar(user)) return erro(res, 403, 'Apenas administradores.');
    const b = body || {};
    if (!b.nome || !b.email || !b.senha) return erro(res, 400, 'Nome, e-mail e senha são obrigatórios.');
    if (String(b.senha).length < 8) return erro(res, 400, 'A senha precisa de ao menos 8 caracteres.');
    if (!auth.PAPEIS[b.papel || 'orcamentista']) return erro(res, 400, 'Perfil inválido.');
    const existe = db.prepare('SELECT id FROM usuarios WHERE email = ?').get(String(b.email).toLowerCase().trim());
    if (existe) return erro(res, 409, 'Já existe usuário com esse e-mail.');
    const { hash, salt } = hashSenha(b.senha);
    const r = db.prepare('INSERT INTO usuarios (nome,email,senha_hash,salt,papel,ativo,criado_em,unidade) VALUES (?,?,?,?,?,1,?,?)')
      .run(b.nome, String(b.email).toLowerCase().trim(), hash, salt, b.papel || 'orcamentista', new Date().toISOString(), b.unidade || '');
    auditar({ usuario: user, entidade: 'usuario', entidadeId: Number(r.lastInsertRowid), acao: 'criacao', detalhe: `${b.nome} (${b.papel})` });
    return json(res, 201, { id: Number(r.lastInsertRowid) });
  }

  const mUser = p.match(/^\/api\/usuarios\/(\d+)$/);
  if (mUser && m === 'PUT') {
    if (!auth.podeAdministrar(user)) return erro(res, 403, 'Apenas administradores.');
    const id = Number(mUser[1]);
    const b = body || {};
    if (b.senha) {
      const { hash, salt } = hashSenha(b.senha);
      db.prepare('UPDATE usuarios SET nome=?,papel=?,ativo=?,senha_hash=?,salt=?,unidade=? WHERE id=?')
        .run(b.nome, b.papel || 'orcamentista', b.ativo ? 1 : 0, hash, salt, b.unidade || '', id);
    } else {
      db.prepare('UPDATE usuarios SET nome=?,papel=?,ativo=?,unidade=? WHERE id=?')
        .run(b.nome, b.papel || 'orcamentista', b.ativo ? 1 : 0, b.unidade || '', id);
    }
    auditar({ usuario: user, entidade: 'usuario', entidadeId: id, acao: 'edicao', detalhe: `${b.nome} (${b.papel})` });
    return json(res, 200, { ok: true });
  }

  return erro(res, 404, 'Rota não encontrada.');
}

/** Itens da planilha sintética no formato que a repactuação consome. */
function itensParaRepactuacao(contratoId) {
  const row = db.prepare("SELECT parseado FROM planilhas WHERE contrato_id = ? AND tipo = 'sintetico' ORDER BY id DESC LIMIT 1").get(contratoId);
  if (!row) return [];
  const p = safeJson(row.parseado, null);
  if (!p || !Array.isArray(p.itens)) return [];
  return p.itens
    .filter((i) => !i.temFilhos && i.total > 0)
    .map((i) => ({
      descricao: i.descricao || i.item,
      grupo: i.unidade || 'serviço',
      valor: i.total,
      variacaoPct: 0,
      elegivel: true
    }));
}

module.exports = { handle, meta, INSTITUTOS };
