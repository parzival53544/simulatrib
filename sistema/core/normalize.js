'use strict';
/* =========================================================================
   Normalização de texto e validação de CNPJ
   ========================================================================= */

/* Palavras que ficam minúsculas no meio do nome — regra do português. */
const MINUSCULAS = new Set([
  'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'na', 'no', 'nas', 'nos',
  'a', 'o', 'as', 'os', 'ao', 'aos', 'à', 'às', 'por', 'para', 'com',
  'sem', 'sob', 'sobre', 'entre', 'ate', 'até', 'del', 'la', 'le'
]);

/* Siglas e formas societárias que o usuário espera ver em caixa alta ou mista. */
const EXCECOES = new Map([
  ['ltda', 'Ltda'], ['me', 'ME'], ['epp', 'EPP'], ['eireli', 'Eireli'],
  ['sa', 'S.A.'], ['s/a', 'S.A.'], ['s.a.', 'S.A.'], ['mei', 'MEI'],
  ['cia', 'Cia'], ['holding', 'Holding']
]);

/**
 * "CONSTRUTORA HORIZONTE DE BELO LTDA" → "Construtora Horizonte de Belo Ltda"
 * "horizonte serviços ltda"             → "Horizonte Serviços Ltda"
 */
function capitalizar(texto) {
  if (texto == null) return '';
  const limpo = String(texto).replace(/\s+/g, ' ').trim();
  if (!limpo) return '';

  return limpo
    .toLowerCase()
    .split(' ')
    .map((palavra, i) => {
      const cru = palavra.replace(/[^\wáàâãéêíóôõúüç./-]/gi, '');
      const excecao = EXCECOES.get(cru);
      if (excecao) return palavra.replace(cru, excecao);

      // mantém hífen capitalizado nas duas partes: "norte-sul" → "Norte-Sul"
      const partes = palavra.split('-');
      const montada = partes.map((p, j) => {
        if (!p) return p;
        const minuscula = i > 0 && j === 0 && MINUSCULAS.has(p);
        if (minuscula) return p;
        return p.charAt(0).toUpperCase() + p.slice(1);
      }).join('-');
      return montada;
    })
    .join(' ');
}

/** Só os dígitos. */
function digitos(v) {
  return String(v == null ? '' : v).replace(/\D/g, '');
}

/** 12.345.678/0001-90 */
function formatarCnpj(v) {
  const d = digitos(v).padStart(14, '0').slice(0, 14);
  if (d.length !== 14) return String(v || '');
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

/** Valida os dois dígitos verificadores do CNPJ. */
function cnpjValido(v) {
  const d = digitos(v);
  if (d.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(d)) return false;

  const calc = (base) => {
    let peso = base.length - 7;
    let soma = 0;
    for (let i = 0; i < base.length; i++) {
      soma += Number(base[i]) * peso--;
      if (peso < 2) peso = 9;
    }
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };

  return calc(d.slice(0, 12)) === Number(d[12]) && calc(d.slice(0, 13)) === Number(d[13]);
}

/** Normaliza texto para comparação: sem acento, sem pontuação, minúsculo. */
function chave(texto) {
  return String(texto == null ? '' : texto)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

module.exports = { capitalizar, digitos, formatarCnpj, cnpjValido, chave };
