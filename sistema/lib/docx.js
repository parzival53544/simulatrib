'use strict';
/* =========================================================================
   Gerador de .docx — OOXML mínimo, sem dependências
   -------------------------------------------------------------------------
   Recebe o mesmo modelo de blocos que o gerador de PDF e devolve um Buffer
   pronto para download. O documento abre no Word, LibreOffice e Google Docs.
   ========================================================================= */

const { zip } = require('./zip');

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&apos;');

const SERIF = 'Cambria';
const SANS = 'Calibri';
const MONO = 'Consolas';

/* ------------------------------ estilos --------------------------------- */

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault><w:rPr>
      <w:rFonts w:ascii="${SANS}" w:hAnsi="${SANS}" w:cs="${SANS}"/>
      <w:sz w:val="21"/><w:szCs w:val="21"/>
      <w:color w:val="1A211E"/>
    </w:rPr></w:rPrDefault>
    <w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
  <w:style w:type="paragraph" w:styleId="TituloPeca">
    <w:name w:val="Título da peça"/><w:basedOn w:val="Normal"/>
    <w:pPr><w:spacing w:before="0" w:after="60"/><w:jc w:val="left"/></w:pPr>
    <w:rPr><w:rFonts w:ascii="${SERIF}" w:hAnsi="${SERIF}"/><w:b/><w:sz w:val="34"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="SubPeca">
    <w:name w:val="Subtítulo da peça"/><w:basedOn w:val="Normal"/>
    <w:pPr><w:spacing w:after="200"/></w:pPr>
    <w:rPr><w:rFonts w:ascii="${SERIF}" w:hAnsi="${SERIF}"/><w:i/><w:sz w:val="22"/><w:color w:val="4A5450"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Secao">
    <w:name w:val="Seção"/><w:basedOn w:val="Normal"/>
    <w:pPr><w:spacing w:before="280" w:after="90"/><w:outlineLvl w:val="0"/>
      <w:pBdr><w:top w:val="single" w:sz="6" w:space="6" w:color="BFC1B7"/></w:pBdr></w:pPr>
    <w:rPr><w:rFonts w:ascii="${SERIF}" w:hAnsi="${SERIF}"/><w:b/><w:sz w:val="24"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Destaque">
    <w:name w:val="Destaque"/><w:basedOn w:val="Normal"/>
    <w:pPr><w:spacing w:before="120" w:after="160"/>
      <w:pBdr><w:left w:val="single" w:sz="18" w:space="10" w:color="1A6B51"/></w:pBdr>
      <w:ind w:left="200"/></w:pPr>
    <w:rPr><w:sz w:val="22"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Pequeno">
    <w:name w:val="Pequeno"/><w:basedOn w:val="Normal"/>
    <w:pPr><w:spacing w:after="80"/></w:pPr>
    <w:rPr><w:sz w:val="17"/><w:color w:val="5A6560"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Mono">
    <w:name w:val="Mono"/><w:basedOn w:val="Normal"/>
    <w:rPr><w:rFonts w:ascii="${MONO}" w:hAnsi="${MONO}"/><w:sz w:val="17"/></w:rPr>
  </w:style>
</w:styles>`;

/* ------------------------------ primitivas ------------------------------ */

function runs(texto, { negrito, italico, mono, tamanho, cor } = {}) {
  const props = [
    negrito ? '<w:b/>' : '',
    italico ? '<w:i/>' : '',
    mono ? `<w:rFonts w:ascii="${MONO}" w:hAnsi="${MONO}"/>` : '',
    tamanho ? `<w:sz w:val="${tamanho}"/><w:szCs w:val="${tamanho}"/>` : '',
    cor ? `<w:color w:val="${cor}"/>` : ''
  ].filter(Boolean).join('');
  const partes = String(texto == null ? '' : texto).split('\n');
  return partes.map((linha, i) => `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${esc(linha)}</w:t></w:r>`).join('');
}

function paragrafo(texto, opts = {}) {
  const estilo = opts.estilo ? `<w:pStyle w:val="${opts.estilo}"/>` : '';
  const alinhamento = opts.alinhamento ? `<w:jc w:val="${opts.alinhamento}"/>` : '';
  const espaco = opts.espacoDepois != null ? `<w:spacing w:after="${opts.espacoDepois}"/>` : '';
  const pPr = estilo || alinhamento || espaco ? `<w:pPr>${estilo}${espaco}${alinhamento}</w:pPr>` : '';
  return `<w:p>${pPr}${runs(texto, opts)}</w:p>`;
}

function celula(texto, { largura, negrito, alinhamento, fundo, mono, tamanho } = {}) {
  const tcPr = [
    largura ? `<w:tcW w:w="${largura}" w:type="dxa"/>` : '',
    fundo ? `<w:shd w:val="clear" w:color="auto" w:fill="${fundo}"/>` : '',
    '<w:tcMar><w:top w:w="60" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tcMar>'
  ].join('');
  return `<w:tc><w:tcPr>${tcPr}</w:tcPr>${paragrafo(texto, { negrito, alinhamento, mono, tamanho, espacoDepois: 0 })}</w:tc>`;
}

function tabela(bloco) {
  const colunas = bloco.colunas || [];
  const total = 9000;
  const larguras = colunas.map((c) => Math.round(total * (c.largura || 1 / colunas.length)));
  const bordas = `<w:tblBorders>
    <w:top w:val="single" w:sz="6" w:space="0" w:color="BFC1B7"/>
    <w:bottom w:val="single" w:sz="6" w:space="0" w:color="BFC1B7"/>
    <w:insideH w:val="single" w:sz="4" w:space="0" w:color="D8D9D1"/>
  </w:tblBorders>`;

  const cabecalho = `<w:tr><w:trPr><w:tblHeader/></w:trPr>${colunas.map((c, i) =>
    celula(c.rotulo, {
      largura: larguras[i], negrito: true, fundo: 'F1F1EB',
      alinhamento: c.alinhamento === 'direita' ? 'right' : 'left', tamanho: 17
    })).join('')}</w:tr>`;

  const linhas = (bloco.linhas || []).map((l) => `<w:tr>${l.map((valor, i) => celula(valor, {
    largura: larguras[i],
    alinhamento: (colunas[i] && colunas[i].alinhamento === 'direita') ? 'right' : 'left',
    mono: colunas[i] && colunas[i].mono,
    negrito: bloco.negritoUltima && l === bloco.linhas[bloco.linhas.length - 1],
    tamanho: 18
  })).join('')}</w:tr>`).join('');

  return `<w:tbl><w:tblPr><w:tblW w:w="${total}" w:type="dxa"/>${bordas}
    <w:tblLayout w:type="fixed"/></w:tblPr>
    <w:tblGrid>${larguras.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>
    ${cabecalho}${linhas}</w:tbl>${paragrafo('', { espacoDepois: 120 })}`;
}

/* ------------------------------- documento ------------------------------ */

function corpo(blocos) {
  const out = [];
  for (const b of blocos) {
    switch (b.tipo) {
      case 'titulo':
        out.push(paragrafo(b.texto, { estilo: 'TituloPeca' }));
        break;
      case 'subtitulo':
        out.push(paragrafo(b.texto, { estilo: 'SubPeca' }));
        break;
      case 'secao':
        out.push(paragrafo(`${b.numero ? b.numero + '. ' : ''}${b.texto}`, { estilo: 'Secao' }));
        break;
      case 'paragrafo':
        out.push(paragrafo(b.texto, { negrito: b.negrito, italico: b.italico }));
        break;
      case 'destaque':
        out.push(paragrafo(b.texto, { estilo: 'Destaque' }));
        break;
      case 'pequeno':
        out.push(paragrafo(b.texto, { estilo: 'Pequeno' }));
        break;
      case 'lista':
        (b.itens || []).forEach((it) => out.push(paragrafo(`•  ${it}`, { espacoDepois: 60 })));
        break;
      case 'numerada':
        (b.itens || []).forEach((it, i) => out.push(paragrafo(`${i + 1}.  ${it}`, { espacoDepois: 60 })));
        break;
      case 'tabela':
        out.push(tabela(b));
        break;
      case 'regra':
        out.push(`<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="CFCEC3"/></w:pBdr></w:pPr></w:p>`);
        break;
      case 'espaco':
        out.push(paragrafo('', { espacoDepois: (b.linhas || 1) * 120 }));
        break;
      case 'assinatura':
        out.push(paragrafo('', { espacoDepois: 720 }));
        (b.nomes || []).forEach((n) => {
          out.push(`<w:p><w:pPr><w:jc w:val="center"/><w:pBdr><w:top w:val="single" w:sz="4" w:space="2" w:color="8A8F8A"/></w:pBdr><w:ind w:left="2400" w:right="2400"/></w:pPr></w:p>`);
          out.push(paragrafo(n, { alinhamento: 'center', negrito: true, espacoDepois: 40 }));
        });
        break;
      default:
        break;
    }
  }
  return out.join('');
}

function documento({ blocos, titulo, autor }) {
  const corpoXml = corpo(blocos);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${corpoXml}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1440" w:right="1304" w:bottom="1304" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/>
      <w:docGrid w:linePitch="276"/>
    </w:sectPr>
  </w:body>
</w:document>`;
}

/**
 * @returns {Buffer} .docx
 */
function gerar({ blocos = [], titulo = 'Parecer técnico', autor = 'SimulaContrato Engenharia' } = {}) {
  const agora = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const arquivos = [
    {
      nome: '[Content_Types].xml',
      conteudo: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`
    },
    {
      nome: '_rels/.rels',
      conteudo: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`
    },
    {
      nome: 'word/_rels/document.xml.rels',
      conteudo: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
    },
    { nome: 'word/styles.xml', conteudo: STYLES },
    { nome: 'word/document.xml', conteudo: documento({ blocos, titulo, autor }) },
    {
      nome: 'docProps/core.xml',
      conteudo: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"
  xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${esc(titulo)}</dc:title>
  <dc:creator>${esc(autor)}</dc:creator>
  <cp:lastModifiedBy>${esc(autor)}</cp:lastModifiedBy>
  <dcterms:created xsi:type="dcterms:W3CDTF">${agora}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${agora}</dcterms:modified>
</cp:coreProperties>`
    },
    {
      nome: 'docProps/app.xml',
      conteudo: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">
  <Application>SimulaContrato Engenharia</Application>
</Properties>`
    }
  ];
  return zip(arquivos);
}

module.exports = { gerar };
