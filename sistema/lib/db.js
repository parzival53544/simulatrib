'use strict';
/* =========================================================================
   Persistência — node:sqlite (sem dependências externas)
   ========================================================================= */

const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const parametrosCore = require('../core/parametros');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = process.env.SIMULATRIB_DB || path.join(DATA_DIR, 'simulatrib.db');

/* O banco pode morar fora da pasta do projeto (ex.: SIMULATRIB_DB=/var/data/...,
   usado quando há disco persistente no Render). Garantimos a pasta do caminho
   efetivo — sem isso o DatabaseSync falha ao abrir num diretório inexistente. */
const DB_DIR = path.dirname(DB_PATH);
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  senha_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  papel TEXT NOT NULL DEFAULT 'analista',
  ativo INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessoes (
  token TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  criado_em TEXT NOT NULL,
  expira_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS empresas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  razao_social TEXT NOT NULL,
  cnpj TEXT,
  uf TEXT,
  municipio TEXT,
  regime TEXT NOT NULL DEFAULT 'presumido',
  anexo_simples TEXT,
  atividade TEXT,
  faturamento_anual REAL,
  folha_mensal REAL,
  insumos_pct REAL,
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS contratos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  empresa_id INTEGER REFERENCES empresas(id) ON DELETE SET NULL,
  nome TEXT NOT NULL,
  numero TEXT,
  orgao TEXT,
  esfera TEXT DEFAULT 'municipal',
  uf TEXT,
  municipio TEXT,
  objeto TEXT,
  tipo TEXT DEFAULT 'obra',
  regime_execucao TEXT DEFAULT 'preco_unitario',
  data_proposta TEXT,
  data_assinatura TEXT,
  data_inicio TEXT,
  data_fim TEXT,
  valor_inicial REAL DEFAULT 0,
  valor_atual REAL DEFAULT 0,
  iss REAL DEFAULT 5,
  cprb REAL DEFAULT 0,
  insumos_pct REAL,
  premissas TEXT,
  status TEXT DEFAULT 'ativo',
  observacoes TEXT,
  criado_em TEXT NOT NULL,
  atualizado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS presets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  contrato_id INTEGER REFERENCES contratos(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL DEFAULT 'analise',
  nome TEXT NOT NULL,
  params TEXT NOT NULL,
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS analises (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contrato_id INTEGER NOT NULL REFERENCES contratos(id) ON DELETE CASCADE,
  owner_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  params TEXT NOT NULL,
  resultado TEXT NOT NULL,
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS planilhas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contrato_id INTEGER NOT NULL REFERENCES contratos(id) ON DELETE CASCADE,
  owner_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  nome TEXT NOT NULL,
  conteudo TEXT NOT NULL,
  parseado TEXT NOT NULL,
  total REAL DEFAULT 0,
  criado_em TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_contratos_owner ON contratos(owner_id);
CREATE INDEX IF NOT EXISTS idx_presets_contrato ON presets(contrato_id);
CREATE INDEX IF NOT EXISTS idx_analises_contrato ON analises(contrato_id);
CREATE INDEX IF NOT EXISTS idx_planilhas_contrato ON planilhas(contrato_id);

/* ---------------------------------------------------------------------------
   Parâmetros — a fonte única de todo número tributário do sistema.
   A tabela guarda VERSÕES: editar não sobrescreve, cria linha nova com
   versao + 1. Assim uma simulação antiga continua reproduzível com o
   retrato da época, e a tela de Parâmetros mostra a trilha de quem mudou.
   ------------------------------------------------------------------------- */
CREATE TABLE IF NOT EXISTS parametros (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chave TEXT NOT NULL,
  grupo TEXT NOT NULL,
  exercicio INTEGER,
  rotulo TEXT NOT NULL,
  valor REAL,
  data TEXT,
  unidade TEXT,
  norma TEXT,
  artigo TEXT,
  vigencia TEXT,
  consultado_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1,
  autor TEXT,
  motivo TEXT,
  criado_em TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_parametros_chave ON parametros(chave, exercicio, versao);

/* Trilha de auditoria: quem mexeu em quê, quando e por quê. */
CREATE TABLE IF NOT EXISTS auditoria (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id INTEGER,
  usuario_nome TEXT,
  contrato_id INTEGER,
  entidade TEXT NOT NULL,
  entidade_id INTEGER,
  acao TEXT NOT NULL,
  detalhe TEXT,
  criado_em TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auditoria_contrato ON auditoria(contrato_id);

/* Documentos juntados aos autos: metadados e conferência humana.
   O binário não é extraído — o sistema registra o que foi juntado e o que
   já foi conferido campo a campo, para que a instrução não dependa de memória. */
CREATE TABLE IF NOT EXISTS documentos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contrato_id INTEGER NOT NULL REFERENCES contratos(id) ON DELETE CASCADE,
  owner_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  nome TEXT NOT NULL,
  referencia TEXT,
  observacao TEXT,
  conferido INTEGER NOT NULL DEFAULT 0,
  criado_em TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_documentos_contrato ON documentos(contrato_id);

/* Pareceres emitidos: o documento é regenerável, mas o registro do que foi
   emitido, quando e por quem é o que sustenta a juntada. */
CREATE TABLE IF NOT EXISTS pareceres (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contrato_id INTEGER NOT NULL REFERENCES contratos(id) ON DELETE CASCADE,
  owner_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  titulo TEXT NOT NULL,
  analise TEXT NOT NULL,
  criado_em TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pareceres_contrato ON pareceres(contrato_id);
`);

/* ---------------------------------------------------------------------------
   Migrações de coluna — a base antiga continua abrindo.
   Cada campo novo do prontuário entra aqui, e não numa recriação de tabela.
   ------------------------------------------------------------------------- */
const COLUNAS_NOVAS = [
  ['contratos', 'processo', 'TEXT'],
  ['contratos', 'unidade', 'TEXT'],
  ['contratos', 'fiscal', 'TEXT'],
  ['contratos', 'gestor', 'TEXT'],
  ['contratos', 'municipios', 'TEXT'],
  ['contratos', 'saldo', 'REAL'],
  ['contratos', 'aditivos_anteriores', 'REAL DEFAULT 0'],
  ['contratos', 'reforma_edificio', 'INTEGER DEFAULT 0'],
  ['contratos', 'deducao_exclusiva', 'INTEGER DEFAULT 0'],
  ['contratos', 'regime_proposta', 'TEXT'],
  ['contratos', 'opcao_regime_regular', 'INTEGER DEFAULT 0'],
  ['contratos', 'risco_tributario', "TEXT DEFAULT 'contratada'"],
  ['contratos', 'bdi_proposta', 'TEXT'],
  ['contratos', 'indice_reajuste', 'TEXT'],
  ['contratos', 'data_base_reajuste', 'TEXT'],
  ['contratos', 'prorrogacoes', 'INTEGER DEFAULT 0'],
  ['usuarios', 'unidade', 'TEXT'],
  /* A contratada não é dona do contrato: ela é a parte executora. Sem esta
     coluna, o escopo por dono fazia o perfil "contratada" abrir o sistema
     vazio, porque nenhum contrato do acervo tem ela como owner. */
  ['usuarios', 'empresa_id', 'INTEGER']
];

function migrarColunas() {
  for (const [tabela, coluna, tipo] of COLUNAS_NOVAS) {
    const cols = db.prepare(`PRAGMA table_info(${tabela})`).all().map((c) => c.name);
    if (cols.includes(coluna)) continue;
    try {
      db.exec(`ALTER TABLE ${tabela} ADD COLUMN ${coluna} ${tipo}`);
    } catch (e) {
      console.warn(`[db] coluna ${tabela}.${coluna} não criada:`, e.message);
    }
  }
}
migrarColunas();

/* Índice único de CNPJ por dono. Criado à parte porque uma base antiga com
   duplicatas faria a criação falhar e derrubar o servidor na inicialização. */
try {
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_empresas_cnpj_owner ON empresas(owner_id, cnpj) WHERE cnpj <> '' AND cnpj IS NOT NULL;");
} catch (e) {
  console.warn('[db] índice de CNPJ não criado (há duplicatas na base):', e.message);
}

/* ------------------------------- senhas -------------------------------- */

function hashSenha(senha, salt) {
  const s = salt || crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(senha, s, 64).toString('hex');
  return { hash: h, salt: s };
}

function verificarSenha(senha, hash, salt) {
  const h = crypto.scryptSync(senha, salt, 64);
  const alvo = Buffer.from(String(hash || ''), 'hex');
  /* timingSafeEqual lança se os tamanhos diferem — hash corrompido no banco
     virava erro 500 no login em vez de credencial inválida. */
  if (alvo.length !== h.length) return false;
  return crypto.timingSafeEqual(h, alvo);
}

/* -------------------------------- seed --------------------------------- */

/* Os sete perfis que o processo real exige. Cada um enxerga o que a função
   exige e nada além: controle interno lê tudo e não escreve; a contratada vê
   apenas o próprio contrato, para juntar documentos e acompanhar o pedido. */
const USUARIOS_MODELO = [
  { nome: 'Administrador do órgão', email: 'admin@simulatrib.com.br', senha: 'Admin@2026', papel: 'admin', unidade: 'Prefeitura Universitária' },
  { nome: 'Marina Gestora', email: 'gestor@simulatrib.com.br', senha: 'Gestor@2026', papel: 'gestor', unidade: 'Prefeitura Universitária' },
  { nome: 'Rafael Orçamentista', email: 'orcamentista@simulatrib.com.br', senha: 'Orcamento@2026', papel: 'orcamentista', unidade: 'Engenharia' },
  { nome: 'Clara Jurídico', email: 'juridico@simulatrib.com.br', senha: 'Juridico@2026', papel: 'juridico', unidade: 'Procuradoria' },
  { nome: 'Paulo Contábil', email: 'contador@simulatrib.com.br', senha: 'Contabil@2026', papel: 'contador', unidade: 'Contabilidade' },
  { nome: 'Sônia Controle', email: 'controle@simulatrib.com.br', senha: 'Controle@2026', papel: 'controle', unidade: 'Controle interno' },
  { nome: 'Construtora Horizonte', email: 'contratada@simulatrib.com.br', senha: 'Contratada@2026', papel: 'contratada', unidade: 'Contratada' }
];

/* Compatibilidade com a base antiga: os quatro primeiros já existiam com
   outro e-mail para o analista. */
const ALIAS_ANTIGOS = {
  'analista@simulatrib.com.br': 'orcamentista@simulatrib.com.br',
  'leitor@simulatrib.com.br': 'controle@simulatrib.com.br'
};

function seedUsuarios() {
  const agora = new Date().toISOString();
  const ins = db.prepare('INSERT INTO usuarios (nome,email,senha_hash,salt,papel,ativo,criado_em,unidade) VALUES (?,?,?,?,?,1,?,?)');
  const tem = db.prepare('SELECT id FROM usuarios WHERE email = ?');
  let criados = 0;
  for (const u of USUARIOS_MODELO) {
    if (tem.get(u.email)) continue;
    const { hash, salt } = hashSenha(u.senha);
    ins.run(u.nome, u.email, hash, salt, u.papel, agora, u.unidade);
    criados++;
  }
  /* Renomeia os perfis antigos para os equivalentes funcionais. */
  for (const [antigo, novo] of Object.entries(ALIAS_ANTIGOS)) {
    const a = tem.get(antigo);
    if (!a) continue;
    if (tem.get(novo)) { db.prepare('UPDATE usuarios SET ativo = 0 WHERE id = ?').run(a.id); continue; }
    db.prepare('UPDATE usuarios SET email = ? WHERE id = ?').run(novo, a.id);
  }
  if (criados) console.log(`[seed] ${criados} usuário(s) modelo criado(s)`);
}

function seedParametros() {
  const n = db.prepare('SELECT COUNT(*) AS n FROM parametros').get().n;
  if (n > 0) return;
  const ins = db.prepare(`INSERT INTO parametros
    (chave,grupo,exercicio,rotulo,valor,data,unidade,norma,artigo,vigencia,consultado_em,versao,autor,motivo,criado_em)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const agora = new Date().toISOString();
  for (const s of parametrosCore.sementes()) {
    ins.run(s.chave, s.grupo, s.exercicio, s.rotulo, s.valor, s.data, s.unidade,
      s.norma, s.artigo, s.vigencia, s.consultadoEm, s.versao, 'semente', 'Carga inicial do catálogo normativo', agora);
  }
  console.log(`[seed] ${parametrosCore.sementes().length} parâmetros versionados criados`);
}

/** Grava uma linha de auditoria. Silenciosa por natureza: nunca derruba a ação. */
function auditar({ usuario, contratoId = null, entidade, entidadeId = null, acao, detalhe = '' }) {
  try {
    db.prepare(`INSERT INTO auditoria (usuario_id,usuario_nome,contrato_id,entidade,entidade_id,acao,detalhe,criado_em)
      VALUES (?,?,?,?,?,?,?,?)`).run(
      usuario ? usuario.id : null, usuario ? usuario.nome : 'sistema',
      contratoId, entidade, entidadeId, acao, String(detalhe || ''), new Date().toISOString()
    );
  } catch (e) {
    console.warn('[auditoria]', e.message);
  }
}

function seed() {
  seedUsuarios();
  seedParametros();
  const agora = new Date().toISOString();

  const nEmpresas = db.prepare('SELECT COUNT(*) AS n FROM empresas').get().n;
  if (nEmpresas === 0) {
    const admin = db.prepare("SELECT id FROM usuarios WHERE email = 'admin@simulatrib.com.br'").get();
    const e = db.prepare(`INSERT INTO empresas (owner_id,razao_social,cnpj,uf,municipio,regime,atividade,faturamento_anual,folha_mensal,insumos_pct,criado_em)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
    e.run(admin.id, 'Construtora Horizonte Ltda', '12.345.678/0001-95', 'MG', 'Belo Horizonte', 'presumido', 'Construção civil', 48000000, 900000, 45, agora);
    e.run(admin.id, 'Horizonte Serviços Ltda', '12.345.678/0002-76', 'MG', 'Belo Horizonte', 'presumido', 'Serviços continuados', 18000000, 700000, 15, agora);
    e.run(admin.id, 'Horizonte Tecnologia Ltda', '12.345.678/0003-57', 'MG', 'Belo Horizonte', 'real', 'Tecnologia da informação', 26000000, 1100000, 8, agora);

    const emp = db.prepare('SELECT id FROM empresas ORDER BY id').all();
    const c = db.prepare(`INSERT INTO contratos
      (owner_id,empresa_id,nome,numero,orgao,esfera,uf,municipio,objeto,tipo,regime_execucao,
       data_proposta,data_assinatura,data_inicio,data_fim,valor_inicial,valor_atual,iss,cprb,insumos_pct,premissas,status,observacoes,criado_em,atualizado_em)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);

    c.run(admin.id, emp[0].id, 'Aterro sanitário — 3ª etapa', 'CT 018/2025', 'Prefeitura de Betim', 'municipal', 'MG', 'Betim',
      'Implantação de células de aterro sanitário e sistema de drenagem', 'obra', 'preco_unitario',
      '2024-11-10', '2025-02-01', '2025-03-01', '2028-02-28', 12400000, 13180000, 5, 0, 45,
      JSON.stringify({ ac: 2.4, s: 0.4, r: 0.55, g: 0.4, df: 1.23, l: 7.4 }), 'ativo',
      'Contrato com medição mensal. BDI de origem de 23,48%.', agora, agora);

    c.run(admin.id, emp[1].id, 'Limpeza urbana — lote 2', 'CT 004/2024', 'Prefeitura de Contagem', 'municipal', 'MG', 'Contagem',
      'Coleta de resíduos sólidos e varrição com dedicação exclusiva de mão de obra', 'servico_continuado', 'preco_global',
      '2023-09-15', '2023-12-20', '2024-01-02', '2027-12-31', 9600000, 10200000, 5, 0, 15,
      JSON.stringify({ ac: 2.4, s: 0.4, r: 0.55, g: 0.4, df: 1.23, l: 7.4 }), 'ativo',
      'Serviço continuado com repactuação anual. Renovação em dez/2026.', agora, agora);

    c.run(admin.id, emp[0].id, 'Pavimentação — rodovia estadual', 'CT 092/2023', 'DER-MG', 'estadual', 'MG', 'Ribeirão das Neves',
      'Pavimentação asfáltica e obras de arte especiais', 'obra', 'preco_unitario',
      '2023-03-20', '2023-06-15', '2023-07-01', '2026-06-30', 28700000, 31200000, 5, 0, 45,
      JSON.stringify({ ac: 2.4, s: 0.4, r: 0.55, g: 0.4, df: 1.23, l: 7.4 }), 'encerrando',
      'Contrato anterior à EC 132/2023 — posição mais forte para pleito.', agora, agora);

    c.run(admin.id, emp[2].id, 'Sustentação de sistemas — TJ', 'CT 031/2025', 'Tribunal de Justiça de MG', 'estadual', 'MG', 'Belo Horizonte',
      'Sustentação de sistemas corporativos e service desk', 'servico_comum', 'preco_global',
      '2025-05-12', '2025-08-01', '2025-09-01', '2028-08-31', 7400000, 7400000, 5, 0, 8,
      JSON.stringify({ ac: 2.4, s: 0.4, r: 0.55, g: 0.4, df: 1.23, l: 7.4 }), 'ativo',
      'Lucro Real. Pouco insumo: perfil em que a reforma mais aperta a margem.', agora, agora);

    console.log('[seed] 3 empresas e 4 contratos de demonstração criados');
  }

  seedDocumentosDemo();
  seedExemploUea();
  vincularContratada();
}

/* ---------------------------------------------------------------------------
   Amarra o usuário "contratada" à empresa que executa o contrato-exemplo.
   Sem isso o perfil abre o sistema vazio, porque o escopo dele é por empresa
   e não por dono. Roda sempre (não só na semeadura) para consertar bases
   antigas, e é idempotente.
   ------------------------------------------------------------------------- */
function vincularContratada() {
  const u = db.prepare("SELECT id, empresa_id FROM usuarios WHERE email = 'contratada@simulatrib.com.br'").get();
  if (!u || u.empresa_id) return;
  const alvo = db.prepare(`
    SELECT e.id FROM empresas e
    JOIN contratos c ON c.empresa_id = e.id
    WHERE c.numero = 'EXEMPLO FICTÍCIO 001/2026'
    LIMIT 1`).get() || db.prepare('SELECT id FROM empresas ORDER BY id LIMIT 1').get();
  if (!alvo) return;
  db.prepare('UPDATE usuarios SET empresa_id = ? WHERE id = ?').run(alvo.id, u.id);
  db.prepare("UPDATE usuarios SET nome = 'Construtora Rio Negro' WHERE id = ? AND nome = 'Construtora Horizonte'").run(u.id);
  console.log('[seed] usuário contratada vinculado à empresa #%d', alvo.id);
}

/* ---------------------------------------------------------------------------
   Documentos dos contratos de demonstração.
   Servem para que o painel mostre os três estados de prova de créditos de uma
   vez — comprovada, declarada e ausente — e não cinco linhas idênticas.
   O contrato-exemplo da UEA fica propositalmente sem prova: o estado inicial
   dele é "inconclusivo por falta de prova", que é o que o roteiro determina.
   ------------------------------------------------------------------------- */
function seedDocumentosDemo() {
  const n = db.prepare('SELECT COUNT(*) AS n FROM documentos').get().n;
  if (n > 0) return;
  const admin = db.prepare("SELECT id FROM usuarios WHERE email = 'admin@simulatrib.com.br'").get();
  if (!admin) return;
  const cs = db.prepare('SELECT id, numero FROM contratos ORDER BY id').all();
  const porNumero = (num) => (cs.find((c) => c.numero === num) || {}).id;
  const ins = db.prepare(`INSERT INTO documentos (contrato_id,owner_id,tipo,nome,referencia,observacao,conferido,criado_em)
    VALUES (?,?,?,?,?,?,?,?)`);
  const agora = new Date().toISOString();

  /* CT 018/2025 — obra municipal: documentos de crédito juntados e conferidos. */
  const c1 = porNumero('CT 018/2025');
  if (c1) {
    ins.run(c1, admin.id, 'credito', 'Notas de insumos com CBS destacada — 1º trim/2027', 'NF 4412 a 4489', 'CBS destacada em todas as notas. Fornecedores em regime regular.', 1, agora);
    ins.run(c1, admin.id, 'contrato', 'Contrato e termo aditivo', 'CT 018/2025', 'Instrumento e aditivo de prorrogação.', 1, agora);
    ins.run(c1, admin.id, 'proposta', 'Proposta e BDI detalhado', 'Proposta 2024-11-10', 'BDI de origem com AC, S, R, G, DF e L abertos.', 1, agora);
  }

  /* CT 004/2024 — serviço continuado: documentos juntados, ainda não conferidos. */
  const c2 = porNumero('CT 004/2024');
  if (c2) {
    ins.run(c2, admin.id, 'credito', 'Relação de notas de insumos — 2027', 'Planilha da contratada', 'Documentos entregues pela contratada; conferência pendente.', 0, agora);
    ins.run(c2, admin.id, 'contrato', 'Contrato e convenção de reajuste', 'CT 004/2024', 'Previsão de repactuação anual por mão de obra.', 1, agora);
  }

  /* CT 031/2025 — TI em Lucro Real: prova conferida, perfil de pouco insumo. */
  const c4 = porNumero('CT 031/2025');
  if (c4) {
    ins.run(c4, admin.id, 'credito', 'Escrituração de créditos de CBS — Lucro Real', 'ECD 2027', 'Crédito apurado sobre licenças e serviços de nuvem.', 1, agora);
    ins.run(c4, admin.id, 'contrato', 'Contrato de service desk', 'CT 031/2025', 'Escopo continuado com SLA.', 1, agora);
  }
  /* CT 092/2023 fica sem documento de crédito de propósito: estado "ausente". */
  console.log('[seed] documentos de demonstração criados');
}

/* ---------------------------------------------------------------------------
   Contrato-exemplo da UEA — rotulado como fictício, para que ninguém o
   confunda com contrato real. Serve para o operador novo abrir o sistema e
   ver um prontuário completo antes de lançar o primeiro contrato de verdade.
   ------------------------------------------------------------------------- */
function seedExemploUea() {
  const jaTem = db.prepare("SELECT id FROM contratos WHERE numero = 'EXEMPLO FICTÍCIO 001/2026'").get();
  if (jaTem) return;

  const admin = db.prepare("SELECT id, nome FROM usuarios WHERE email = 'admin@simulatrib.com.br'").get();
  if (!admin) return;

  const agora = new Date().toISOString();
  const emp = db.prepare(`INSERT INTO empresas (owner_id,razao_social,cnpj,uf,municipio,regime,atividade,faturamento_anual,folha_mensal,insumos_pct,criado_em)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
    admin.id, 'Construtora Rio Negro Ltda', '04.252.011/0001-10', 'AM', 'Manaus',
    'presumido', 'Construção civil', 24000000, 620000, 45, agora
  );

  const c = db.prepare(`INSERT INTO contratos
    (owner_id,empresa_id,nome,numero,orgao,unidade,esfera,uf,municipio,municipios,objeto,tipo,regime_execucao,
     processo,fiscal,gestor,data_proposta,data_assinatura,data_inicio,data_fim,valor_inicial,valor_atual,saldo,
     aditivos_anteriores,iss,cprb,insumos_pct,premissas,bdi_proposta,regime_proposta,risco_tributario,
     indice_reajuste,data_base_reajuste,status,observacoes,criado_em,atualizado_em)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    admin.id, Number(emp.lastInsertRowid),
    'Reforma do bloco de salas de aula — Escola Normal Superior',
    'EXEMPLO FICTÍCIO 001/2026',
    'Universidade do Estado do Amazonas', 'Prefeitura Universitária',
    'autarquia', 'AM', 'Manaus', 'Manaus',
    'Reforma e ampliação de bloco de salas de aula, com substituição de instalações elétricas e hidrossanitárias',
    'obra', 'preco_unitario',
    'PROC. 2024/000123-UEA', 'Eng. Helena Marques', 'Marina Gestora',
    '2024-11-20', '2025-02-10', '2025-03-01', '2027-08-31',
    1850000, 1850000, 555303.93, 0,
    5, 0, 45,
    JSON.stringify({ ac: 3.80, s: 0.32, r: 0.50, g: 0.47, df: 1.11, l: 6.16 }),
    JSON.stringify({ ac: 3.80, s: 0.32, r: 0.50, g: 0.47, df: 1.11, l: 6.16, tributos: 8.65 }),
    'presumido', 'contratada', 'INCC-DI', '2024-10-01',
    'ativo',
    'Contrato-exemplo fictício criado para demonstração. Não corresponde a contrato real da UEA.',
    agora, agora
  );

  const id = Number(c.lastInsertRowid);
  const doc = db.prepare(`INSERT INTO documentos (contrato_id,owner_id,tipo,nome,referencia,observacao,conferido,criado_em)
    VALUES (?,?,?,?,?,?,?,?)`);
  doc.run(id, admin.id, 'contrato', 'Contrato assinado — CT 001/2026', 'PROC. 2024/000123-UEA', 'Assinatura eletrônica conferida no SUAP.', 1, agora);
  doc.run(id, admin.id, 'proposta', 'Proposta vencedora e planilha de BDI', 'Anexo III da proposta', 'BDI de 23,48% com I de 8,65% (PIS/COFINS/ISS).', 1, agora);
  doc.run(id, admin.id, 'matriz', 'Matriz de riscos', 'Anexo V do edital', 'Risco tributário atribuído à contratada — art. 374 da LC 214/2025 exige análise própria.', 1, agora);
  doc.run(id, admin.id, 'edital', 'Edital e termo de referência', 'Edital 014/2024', 'Premissa tributária não padronizada no edital.', 1, agora);

  db.prepare(`INSERT INTO auditoria (usuario_id,usuario_nome,contrato_id,entidade,entidade_id,acao,detalhe,criado_em)
    VALUES (?,?,?,?,?,?,?,?)`).run(admin.id, admin.nome, id, 'contrato', id, 'criacao', 'Contrato-exemplo fictício semeado na instalação.', agora);

  seedPlanilhasExemplo(id, admin.id, agora);

  console.log('[seed] contrato-exemplo fictício da UEA criado (#%d)', id);
}

/* ---------------------------------------------------------------------------
   Planilha e cronograma do contrato-exemplo.
   Sem eles, quatro folhas (planilha, cronograma, curva ABC e medições) abrem
   em estado vazio, e o operador novo não vê o sistema funcionando. O texto é
   passado pelos mesmos parsers que a importação usa, para que o formato
   semeado seja exatamente o formato aceito.
   ------------------------------------------------------------------------- */
function seedPlanilhasExemplo(contratoId, ownerId, agora) {
  const planilha = require('../core/planilha');
  const SALDO = 555303.93;

  const itens = [
    ['01', '01 · Serviços preliminares e canteiro', 'vb', 1, 84700],
    ['02', '02 · Demolições e remoções', 'm²', 1240, 62.5],
    ['03', '03 · Estrutura de concreto armado', 'm³', 210, 1850],
    ['04', '04 · Alvenaria e vedação', 'm²', 1180, 285],
    ['05', '05 · Instalações elétricas', 'vb', 1, 265000],
    ['06', '06 · Instalações hidrossanitárias', 'vb', 1, 198000],
    ['07', '07 · Esquadrias e vidros', 'm²', 400, 1250]
  ];
  const br = (n) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sintetico = ['Item\tCódigo\tDescrição\tUnidade\tQuantidade\tPreço\tTotal']
    .concat(itens.map(([item, desc, un, qtd, preco]) =>
      [item, '', desc, un, String(qtd).replace('.', ','), br(preco), br(qtd * preco)].join('\t')))
    .join('\n');

  /* Curva S: peso de cada etapa em cada mês de 2027. Os pesos são normalizados
     sobre o saldo, então o cronograma fecha com o saldo a executar por
     construção — não por número escolhido à mão. */
  const meses = ['2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06'];
  const pesos = [
    ['01 · Serviços preliminares', [0.030, 0.020, 0, 0, 0, 0]],
    ['02 · Demolições e remoções', [0.035, 0.045, 0.025, 0, 0, 0]],
    ['03 · Estrutura de concreto', [0.050, 0.080, 0.100, 0.090, 0.050, 0.015]],
    ['04 · Alvenaria e vedação', [0, 0.025, 0.060, 0.072, 0.065, 0.040]],
    ['05 · Instalações elétricas', [0, 0, 0.016, 0.032, 0.040, 0.040]],
    ['06 · Instalações hidrossanitárias', [0, 0, 0.008, 0.020, 0.029, 0.030]],
    ['07 · Esquadrias e vidros', [0, 0, 0, 0.012, 0.024, 0.032]]
  ];
  const somaPesos = pesos.reduce((s, [, w]) => s + w.reduce((a, b) => a + b, 0), 0);
  const celulas = pesos.map(([rot, w]) => [rot, ...w.map((x) => Math.round((SALDO * x / somaPesos) * 100) / 100)]);

  /* A última célula absorve o arredondamento para o total fechar exato. */
  const somaAtual = celulas.reduce((s, l) => s + l.slice(1).reduce((a, b) => a + b, 0), 0);
  celulas[celulas.length - 1][celulas[celulas.length - 1].length - 1] =
    Math.round((celulas[celulas.length - 1][celulas[celulas.length - 1].length - 1] + (SALDO - somaAtual)) * 100) / 100;

  const cronograma = [`Etapa\t${meses.join('\t')}`]
    .concat(celulas.map((l) => [l[0], ...l.slice(1).map(br)].join('\t')))
    .join('\n');

  const ins = db.prepare(`INSERT INTO planilhas (contrato_id,owner_id,tipo,nome,conteudo,parseado,total,criado_em)
    VALUES (?,?,?,?,?,?,?,?)`);
  for (const [tipo, texto, nome] of [
    ['sintetico', sintetico, 'Sintética da proposta · 7 itens'],
    ['cronograma', cronograma, 'Cronograma físico-financeiro · 2027']
  ]) {
    const parseado = tipo === 'cronograma' ? planilha.lerCronograma(texto) : planilha.lerOrcamento(texto, tipo);
    const lidas = tipo === 'cronograma' ? parseado.linhas.length : parseado.itens.length;
    if (!lidas) { console.warn('[seed] planilha %s não leu nenhuma linha', tipo); continue; }
    ins.run(contratoId, ownerId, tipo, nome, texto, JSON.stringify(parseado), Number(parseado.total) || 0, agora);
  }
  console.log('[seed] planilha sintética e cronograma do exemplo criados');
}

seed();

/* --------------------------- normalização da base ---------------------- */

const { capitalizar, formatarCnpj, digitos } = require('../core/normalize');

/** Aplica a mesma normalização de nome e CNPJ usada nas rotas aos dados antigos. */
function normalizarBase() {
  const rows = db.prepare('SELECT id, razao_social, cnpj FROM empresas').all();
  const upd = db.prepare('UPDATE empresas SET razao_social = ?, cnpj = ? WHERE id = ?');
  let n = 0;
  for (const r of rows) {
    const nome = capitalizar(r.razao_social || '');
    const d = digitos(r.cnpj || '');
    const cnpj = d.length === 14 ? formatarCnpj(d) : (r.cnpj || '');
    if (nome === r.razao_social && cnpj === r.cnpj) continue;
    try { upd.run(nome, cnpj, r.id); n++; } catch { /* mantém o valor antigo */ }
  }
  if (n) console.log(`[db] ${n} empresa(s) com razão social ou CNPJ normalizados`);
}

normalizarBase();

module.exports = { db, hashSenha, verificarSenha, DB_PATH, USUARIOS_MODELO, auditar };
