'use strict';
/* =========================================================================
   Gerador de PDF — A4, fontes base-14, sem dependências
   -------------------------------------------------------------------------
   Consome o mesmo modelo de blocos do gerador de .docx. A paginação é feita
   em duas passagens: primeiro o conteúdo é distribuído em páginas, depois o
   arquivo é serializado com "página N de M" correto.

   Números usam Courier (largura fixa de 600/1000) para que as colunas
   alinhadas à direita fiquem exatamente alinhadas — a mesma razão pela qual
   a interface usa monoespaçada tabular.
   ========================================================================= */

const LARGURA = 595.28;
const ALTURA = 841.89;
const MARGEM_ESQ = 56;
const MARGEM_DIR = 56;
const TOPO = 68;
const BASE = 62;
const CONTEUDO = LARGURA - MARGEM_ESQ - MARGEM_DIR;

/* ---------------------------- métricas ---------------------------------- */

const HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584
];

/* Acentos: usa a largura da letra-base. */
const BASE_LETRA = {
  'á': 'a', 'à': 'a', 'â': 'a', 'ã': 'a', 'ä': 'a', 'å': 'a',
  'é': 'e', 'è': 'e', 'ê': 'e', 'ë': 'e',
  'í': 'i', 'ì': 'i', 'î': 'i', 'ï': 'i',
  'ó': 'o', 'ò': 'o', 'ô': 'o', 'õ': 'o', 'ö': 'o',
  'ú': 'u', 'ù': 'u', 'û': 'u', 'ü': 'u',
  'ç': 'c', 'ñ': 'n', 'ý': 'y',
  'Á': 'A', 'À': 'A', 'Â': 'A', 'Ã': 'A', 'Ä': 'A',
  'É': 'E', 'È': 'E', 'Ê': 'E', 'Ë': 'E',
  'Í': 'I', 'Ì': 'I', 'Î': 'I', 'Ï': 'I',
  'Ó': 'O', 'Ò': 'O', 'Ô': 'O', 'Õ': 'O', 'Ö': 'O',
  'Ú': 'U', 'Ù': 'U', 'Û': 'U', 'Ü': 'U',
  'Ç': 'C', 'Ñ': 'N', 'Ý': 'Y',
  '–': '-', '—': '-', '“': '"', '”': '"', '‘': "'", '’': "'", '•': '.', '·': '.'
};

function larguraTexto(texto, tamanho, fonte) {
  const s = String(texto == null ? '' : texto);
  if (fonte === 'F3') return s.length * tamanho * 0.6;
  let total = 0;
  for (const ch of s) {
    const base = BASE_LETRA[ch] || ch;
    const code = base.charCodeAt(0);
    const w = code >= 32 && code <= 126 ? HELVETICA[code - 32] : 556;
    total += w;
  }
  const bruto = (total / 1000) * tamanho;
  return fonte === 'F2' ? bruto * 1.02 : bruto;
}

function quebrar(texto, larguraMax, tamanho, fonte) {
  const palavras = String(texto == null ? '' : texto).replace(/\s+/g, ' ').trim().split(' ');
  const linhas = [];
  let atual = '';
  for (const p of palavras) {
    const teste = atual ? `${atual} ${p}` : p;
    if (larguraTexto(teste, tamanho, fonte) <= larguraMax || !atual) {
      atual = teste;
    } else {
      linhas.push(atual);
      atual = p;
    }
  }
  if (atual) linhas.push(atual);
  return linhas.length ? linhas : [''];
}

/* ------------------------------ serialização ---------------------------- */

function escaparPdf(s) {
  return String(s == null ? '' : s)
    .replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
    .replace(/[^\x00-\xFF]/g, (c) => (BASE_LETRA[c] || '?'));
}

function num(v) {
  return (Math.round(Number(v) * 100) / 100).toString();
}

class Documento {
  constructor({ titulo = 'Parecer técnico', rodape = 'SimulaContrato Engenharia' } = {}) {
    this.nomeDocumento = titulo;
    this.rodape = rodape;
    this.paginas = [];
    this.nova();
  }

  nova() {
    this.paginas.push([]);
    this.y = TOPO;
  }

  get ops() { return this.paginas[this.paginas.length - 1]; }

  espaco(pts) {
    this.y += pts;
  }

  garantir(altura) {
    if (this.y + altura > ALTURA - BASE) this.nova();
  }

  texto(txt, x, y, { fonte = 'F1', tamanho = 10, cor = [0.08, 0.11, 0.10] } = {}) {
    this.ops.push(`BT ${cor.map(num).join(' ')} rg /${fonte} ${num(tamanho)} Tf 1 0 0 1 ${num(x)} ${num(ALTURA - y)} Tm (${escaparPdf(txt)}) Tj ET`);
  }

  retangulo(x, y, w, h, cor) {
    this.ops.push(`q ${cor.map(num).join(' ')} rg ${num(x)} ${num(ALTURA - y - h)} ${num(w)} ${num(h)} re f Q`);
  }

  linha(x1, y1, x2, y2, { cor = [0.75, 0.76, 0.71], espessura = 0.6 } = {}) {
    this.ops.push(`q ${cor.map(num).join(' ')} RG ${num(espessura)} w ${num(x1)} ${num(ALTURA - y1)} m ${num(x2)} ${num(ALTURA - y2)} l S Q`);
  }

  /* ------------------------------- blocos ------------------------------- */

  titulo(txt) {
    const linhas = quebrar(txt, CONTEUDO, 17, 'F2');
    this.garantir(linhas.length * 21 + 8);
    for (const l of linhas) {
      this.texto(l, MARGEM_ESQ, this.y + 13, { fonte: 'F2', tamanho: 17 });
      this.y += 21;
    }
    this.y += 2;
  }

  subtitulo(txt) {
    const linhas = quebrar(txt, CONTEUDO, 9.5, 'F4');
    for (const l of linhas) {
      this.garantir(13);
      this.texto(l, MARGEM_ESQ, this.y + 9, { fonte: 'F4', tamanho: 9.5, cor: [0.35, 0.39, 0.37] });
      this.y += 13;
    }
    this.y += 6;
  }

  secao(txt) {
    this.garantir(46);
    this.y += 8;
    this.linha(MARGEM_ESQ, this.y, LARGURA - MARGEM_DIR, this.y);
    this.y += 13;
    const linhas = quebrar(txt, CONTEUDO, 11.5, 'F2');
    for (const l of linhas) {
      this.texto(l, MARGEM_ESQ, this.y, { fonte: 'F2', tamanho: 11.5 });
      this.y += 14;
    }
    this.y += 3;
  }

  paragrafo(txt, { tamanho = 9.8, fonte = 'F1', recuo = 0, cor = [0.10, 0.13, 0.12], entrelinha = 13.4 } = {}) {
    const linhas = quebrar(txt, CONTEUDO - recuo, tamanho, fonte);
    for (const l of linhas) {
      this.garantir(entrelinha);
      this.texto(l, MARGEM_ESQ + recuo, this.y + 8, { fonte, tamanho, cor });
      this.y += entrelinha;
    }
    this.y += 3;
  }

  lista(itens, numerada = false) {
    (itens || []).forEach((it, i) => {
      const marca = numerada ? `${i + 1}.` : '•';
      const linhas = quebrar(it, CONTEUDO - 18, 9.8, 'F1');
      linhas.forEach((l, j) => {
        this.garantir(13.4);
        if (j === 0) this.texto(marca, MARGEM_ESQ + 3, this.y + 8, { tamanho: 9.8, cor: [0.10, 0.42, 0.32] });
        this.texto(l, MARGEM_ESQ + 18, this.y + 8, { tamanho: 9.8 });
        this.y += 13.4;
      });
      this.y += 2;
    });
    this.y += 3;
  }

  destaque(txt) {
    const linhas = quebrar(txt, CONTEUDO - 26, 10, 'F1');
    const altura = linhas.length * 13.6 + 14;
    this.garantir(altura + 6);
    this.retangulo(MARGEM_ESQ, this.y - 2, 2.4, altura - 8, [0.10, 0.42, 0.32]);
    let yy = this.y + 8;
    for (const l of linhas) {
      this.texto(l, MARGEM_ESQ + 16, yy, { tamanho: 10 });
      yy += 13.6;
    }
    this.y += altura;
  }

  pequeno(txt) {
    const linhas = quebrar(txt, CONTEUDO, 8.2, 'F1');
    for (const l of linhas) {
      this.garantir(11);
      this.texto(l, MARGEM_ESQ, this.y + 7, { tamanho: 8.2, cor: [0.36, 0.40, 0.38] });
      this.y += 11;
    }
    this.y += 3;
  }

  regra() {
    this.garantir(14);
    this.y += 5;
    this.linha(MARGEM_ESQ, this.y, LARGURA - MARGEM_DIR, this.y);
    this.y += 9;
  }

  tabela(bloco) {
    const colunas = bloco.colunas || [];
    const fracoes = colunas.map((c) => c.largura || 1 / colunas.length);
    const soma = fracoes.reduce((s, f) => s + f, 0) || 1;
    const larguras = fracoes.map((f) => (f / soma) * CONTEUDO);
    const tam = 8.6;

    const alturaLinha = (celulas) => {
      let max = 1;
      celulas.forEach((v, i) => {
        const fonte = colunas[i] && colunas[i].mono ? 'F3' : 'F1';
        max = Math.max(max, quebrar(v, larguras[i] - 10, tam, fonte).length);
      });
      return max * 11.4 + 7;
    };

    const desenharCabecalho = () => {
      const h = alturaLinha(colunas.map((c) => c.rotulo));
      this.retangulo(MARGEM_ESQ, this.y, CONTEUDO, h, [0.945, 0.945, 0.925]);
      let x = MARGEM_ESQ;
      colunas.forEach((c, i) => {
        const dir = c.alinhamento === 'direita';
        const fonte = 'F2';
        const linhas = quebrar(c.rotulo, larguras[i] - 10, tam, fonte);
        linhas.forEach((l, j) => {
          const w = larguraTexto(l, tam, fonte);
          this.texto(l, dir ? x + larguras[i] - 5 - w : x + 5, this.y + 11 + j * 11.4, { fonte, tamanho: tam, cor: [0.28, 0.32, 0.30] });
        });
        x += larguras[i];
      });
      this.y += h;
      this.linha(MARGEM_ESQ, this.y, MARGEM_ESQ + CONTEUDO, this.y, { cor: [0.62, 0.63, 0.58] });
    };

    this.garantir(40);
    desenharCabecalho();

    (bloco.linhas || []).forEach((celulas) => {
      const h = alturaLinha(celulas);
      if (this.y + h > ALTURA - BASE) {
        this.nova();
        desenharCabecalho();
      }
      let x = MARGEM_ESQ;
      celulas.forEach((v, i) => {
        const col = colunas[i] || {};
        const dir = col.alinhamento === 'direita';
        const fonte = col.mono ? 'F3' : 'F1';
        const linhas = quebrar(v, larguras[i] - 10, tam, fonte);
        linhas.forEach((l, j) => {
          const w = larguraTextoSeguro(l, tam, fonte);
          this.texto(l, dir ? x + larguras[i] - 5 - w : x + 5, this.y + 11 + j * 11.4, { fonte, tamanho: tam });
        });
        x += larguras[i];
      });
      this.y += h;
      this.linha(MARGEM_ESQ, this.y, MARGEM_ESQ + CONTEUDO, this.y, { cor: [0.85, 0.85, 0.81], espessura: 0.4 });
    });

    this.y += 10;
  }

  assinatura(nomes) {
    this.garantir(90);
    this.y += 42;
    const largura = 210;
    const x = (LARGURA - largura) / 2;
    (nomes || []).forEach((n) => {
      this.linha(x, this.y, x + largura, this.y, { cor: [0.55, 0.56, 0.52] });
      const w = larguraTexto(n, 9, 'F2');
      this.texto(n, (LARGURA - w) / 2, this.y + 12, { fonte: 'F2', tamanho: 9 });
      this.y += 42;
      this.garantir(60);
    });
  }

  /* ------------------------------ serialização -------------------------- */

  finalizar() {
    const total = this.paginas.length;
    const objetos = [];

    /* 1 catálogo · 2 páginas · 3..6 fontes */
    const FONTES = [
      { id: 'F1', base: 'Helvetica' },
      { id: 'F2', base: 'Helvetica-Bold' },
      { id: 'F3', base: 'Courier' },
      { id: 'F4', base: 'Helvetica-Oblique' }
    ];

    objetos.push('<< /Type /Catalog /Pages 2 0 R >>');
    const kids = [];
    const paginasOps = [];

    /* Cada página ocupa dois objetos: a página e o seu conteúdo. */
    const primeiroConteudo = 3 + FONTES.length;
    this.paginas.forEach((_, i) => {
      kids.push(`${primeiroConteudo + i * 2} 0 R`);
    });

    objetos.push(`<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${total} >>`);

    FONTES.forEach((f) => {
      objetos.push(`<< /Type /Font /Subtype /Type1 /BaseFont /${f.base} /Encoding /WinAnsiEncoding >>`);
    });

    this.paginas.forEach((ops, i) => {
      const conteudo = this.cabecalhoRodape(i, total) + ops.join('\n');
      const stream = Buffer.from(conteudo, 'latin1');
      objetos.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${LARGURA} ${ALTURA}] /Resources << /Font << ${FONTES.map((f, k) => `/${f.id} ${3 + k} 0 R`).join(' ')} >> >> /Contents ${primeiroConteudo + i * 2 + 1} 0 R >>`);
      objetos.push(`<< /Length ${stream.length} >>\nstream\n${stream.toString('latin1')}\nendstream`);
      paginasOps.push(stream);
    });

    /* Monta o arquivo com tabela xref correta. */
    let saida = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
    const offsets = [];
    objetos.forEach((corpo, i) => {
      offsets.push(saida.length);
      saida += `${i + 1} 0 obj\n${corpo}\nendobj\n`;
    });

    const inicioXref = saida.length;
    saida += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
    offsets.forEach((o) => {
      saida += `${String(o).padStart(10, '0')} 00000 n \n`;
    });
    saida += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF`;

    return Buffer.from(saida, 'latin1');
  }

  cabecalhoRodape(indice, total) {
    const ops = [];
    const y = 40;
    ops.push(`BT 0.45 0.48 0.46 rg /F1 7.5 Tf 1 0 0 1 ${MARGEM_ESQ} ${ALTURA - y} Tm (${escaparPdf(this.nomeDocumento)}) Tj ET`);
    const pag = `página ${indice + 1} de ${total}`;
    const w = larguraTexto(pag, 7.5, 'F1');
    ops.push(`BT 0.45 0.48 0.46 rg /F1 7.5 Tf 1 0 0 1 ${num(LARGURA - MARGEM_DIR - w)} ${ALTURA - y} Tm (${escaparPdf(pag)}) Tj ET`);
    ops.push(`q 0.78 0.79 0.74 RG 0.5 w ${MARGEM_ESQ} ${ALTURA - y - 6} m ${LARGURA - MARGEM_DIR} ${ALTURA - y - 6} l S Q`);
    ops.push(`BT 0.45 0.48 0.46 rg /F1 7.5 Tf 1 0 0 1 ${MARGEM_ESQ} ${ALTURA - (ALTURA - BASE + 22)} Tm (${escaparPdf(this.rodape)}) Tj ET`);
    return ops.join('\n') + '\n';
  }
}

/* Cobrir caractere sem métrica: cai na largura média. */
function larguraTextoSeguro(texto, tamanho, fonte) {
  try { return larguraTexto(texto, tamanho, fonte); } catch { return String(texto).length * tamanho * 0.5; }
}

/**
 * @param {object} d { blocos, titulo, rodape }
 * @returns {Buffer}
 */
function gerar({ blocos = [], titulo = 'Parecer técnico', rodape = 'SimulaContrato Engenharia · documento de apoio, não substitui parecer jurídico' } = {}) {
  const doc = new Documento({ titulo, rodape });
  for (const b of blocos) {
    switch (b.tipo) {
      case 'titulo': doc.titulo(b.texto); break;
      case 'subtitulo': doc.subtitulo(b.texto); break;
      case 'secao': doc.secao(`${b.numero ? b.numero + '. ' : ''}${b.texto}`); break;
      case 'paragrafo': doc.paragrafo(b.texto, { fonte: b.italico ? 'F4' : 'F1' }); break;
      case 'destaque': doc.destaque(b.texto); break;
      case 'pequeno': doc.pequeno(b.texto); break;
      case 'lista': doc.lista(b.itens, false); break;
      case 'numerada': doc.lista(b.itens, true); break;
      case 'tabela': doc.tabela(b); break;
      case 'regra': doc.regra(); break;
      case 'espaco': doc.espaco((b.linhas || 1) * 12); break;
      case 'assinatura': doc.assinatura(b.nomes); break;
      default: break;
    }
  }
  return doc.finalizar();
}

module.exports = { gerar, larguraTexto, quebrar };
