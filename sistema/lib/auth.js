'use strict';
const crypto = require('node:crypto');
const { db, verificarSenha } = require('./db');

const COOKIE = 'st_session';
const TTL_HORAS = 12;

function criarSessao(usuarioId) {
  const token = crypto.randomBytes(32).toString('hex');
  const agora = new Date();
  const expira = new Date(agora.getTime() + TTL_HORAS * 3600 * 1000);
  db.prepare('INSERT INTO sessoes (token,usuario_id,criado_em,expira_em) VALUES (?,?,?,?)')
    .run(token, usuarioId, agora.toISOString(), expira.toISOString());
  return { token, expira };
}

function destruirSessao(token) {
  if (token) db.prepare('DELETE FROM sessoes WHERE token = ?').run(token);
}

function lerCookies(req) {
  const raw = req.headers.cookie || '';
  const out = {};
  for (const parte of raw.split(';')) {
    const i = parte.indexOf('=');
    if (i > 0) {
      const chave = parte.slice(0, i).trim();
      try { out[chave] = decodeURIComponent(parte.slice(i + 1).trim()); }
      catch { out[chave] = parte.slice(i + 1).trim(); }
    }
  }
  return out;
}

function usuarioDaRequisicao(req) {
  const token = lerCookies(req)[COOKIE];
  if (!token) return null;
  const s = db.prepare('SELECT * FROM sessoes WHERE token = ?').get(token);
  if (!s) return null;
  if (new Date(s.expira_em) < new Date()) {
    destruirSessao(token);
    return null;
  }
  const u = db.prepare('SELECT id,nome,email,papel,ativo,empresa_id FROM usuarios WHERE id = ?').get(s.usuario_id);
  if (!u || !u.ativo) return null;
  return { ...u, empresaId: u.empresa_id, token };
}

function autenticar(email, senha) {
  const u = db.prepare('SELECT * FROM usuarios WHERE email = ?').get(String(email || '').toLowerCase().trim());
  if (!u || !u.ativo) return null;
  if (!verificarSenha(String(senha || ''), u.senha_hash, u.salt)) return null;
  return { id: u.id, nome: u.nome, email: u.email, papel: u.papel, empresaId: u.empresa_id };
}

function cookieHeader(token, expira) {
  const maxAge = Math.floor((expira - Date.now()) / 1000);
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}

function limparCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

/* ---------------------------------------------------------------------------
   Perfis e escopo
   ---------------------------------------------------------------------------
   admin          administra usuários e parâmetros, vê tudo
   gestor         vê e edita o acervo do órgão
   orcamentista   vê o acervo e instrui planilha, BDI e cálculos
   juridico       lê tudo, opina sobre trilha e contraditório — não edita dado
   contador       lê tudo, confere carga efetiva e créditos — não edita dado
   controle       lê tudo, somente leitura, com trilha de auditoria à vista
   contratada     vê apenas o próprio contrato, para juntar documentos
   ------------------------------------------------------------------------- */

const PAPEIS = Object.freeze({
  admin: { nome: 'Administrador do órgão', veTudo: true, edita: true, parametros: true },
  gestor: { nome: 'Gestor ou fiscal de contrato', veTudo: true, edita: true, parametros: false },
  orcamentista: { nome: 'Orçamentista', veTudo: true, edita: true, parametros: false },
  juridico: { nome: 'Jurídico', veTudo: true, edita: false, parametros: false },
  contador: { nome: 'Contabilidade', veTudo: true, edita: false, parametros: false },
  controle: { nome: 'Controle interno', veTudo: true, edita: false, parametros: false },
  contratada: { nome: 'Contratada', veTudo: false, edita: true, parametros: false }
});

/** Admin, gestor e os perfis de leitura ampliada enxergam o acervo inteiro. */
function veTudo(user) {
  const p = PAPEIS[user.papel];
  return p ? p.veTudo : false;
}

/* Escopo de leitura dos contratos.
   `alias` qualifica a coluna, para que o chamador não precise remendar a string
   devolvida com .replace() — foi assim que uma rota passou a gerar SQL inválido.

   A contratada não é dona do contrato: ela é a parte que executa. Por isso o
   escopo dela é por empresa, não por dono. Sem empresa vinculada, não enxerga
   nada — e isso é o comportamento correto, não uma falha. */
function escopo(user, alias = '') {
  const q = (col) => (alias ? `${alias}.${col}` : col);
  if (veTudo(user)) return { sql: '1=1', args: [] };
  if (user.papel === 'contratada') {
    if (!user.empresaId) return { sql: '1=0', args: [] };
    return { sql: `${q('empresa_id')} = ?`, args: [user.empresaId] };
  }
  return { sql: `${q('owner_id')} = ?`, args: [user.id] };
}

/** Escopo do cadastro de empresas — para a contratada, só a própria. */
function escopoEmpresas(user, alias = '') {
  const q = (col) => (alias ? `${alias}.${col}` : col);
  if (veTudo(user)) return { sql: '1=1', args: [] };
  if (user.papel === 'contratada') {
    if (!user.empresaId) return { sql: '1=0', args: [] };
    return { sql: `${q('id')} = ?`, args: [user.empresaId] };
  }
  return { sql: `${q('owner_id')} = ?`, args: [user.id] };
}

/** A contratada só alcança o contrato da própria empresa. */
function alcancaContrato(user, row) {
  if (veTudo(user)) return true;
  if (user.papel === 'contratada') return !!user.empresaId && row.empresa_id === user.empresaId;
  return row.owner_id === user.id;
}

/** Quem escreve no prontuário. Perfis de leitura ampliada não escrevem. */
function podeEditar(user) {
  const p = PAPEIS[user.papel];
  return p ? p.edita : false;
}

/** Só o administrador edita alíquota, redutor e prazo — com norma obrigatória. */
function podeParametros(user) {
  const p = PAPEIS[user.papel];
  return p ? p.parametros : false;
}

/** Só o administrador cria e altera usuários. */
function podeAdministrar(user) {
  return user.papel === 'admin';
}

module.exports = {
  COOKIE, PAPEIS, criarSessao, destruirSessao, usuarioDaRequisicao, autenticar,
  cookieHeader, limparCookie, escopo, escopoEmpresas, alcancaContrato,
  podeEditar, veTudo, podeParametros, podeAdministrar
};
