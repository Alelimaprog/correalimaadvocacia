/**
 * jurisprudencia.js — regras do modelo "precedente verificado" (OBR-003).
 * Usado pelo teste (tests/jurisprudencia.test.mjs) e pelas páginas do observatório.
 * Ver docs/MODELO-JURISPRUDENCIA.md.
 */

/** Domínios oficiais aceitos para o link da decisão (hostname exato ou subdomínio). */
export const DOMINIOS_OFICIAIS = [
  'esaj.tjsp.jus.br',
  'scon.stj.jus.br',
  'processo.stj.jus.br',
  'stj.jus.br',
  'portal.stf.jus.br',
  'jurisprudencia.stf.jus.br',
  'acordaos.economia.gov.br',
  'carf.economia.gov.br',
  'www.gov.br',
  'marinha.mil.br',
  'trf3.jus.br',
  'trf4.jus.br',
  'trf2.jus.br',
  'trf1.jus.br',
  'trf5.jus.br',
  'trf6.jus.br',
];

export const CAMPOS_OBRIGATORIOS = [
  'id', 'colecao', 'tese', 'tribunal', 'classe', 'numeroProcesso', 'orgaoJulgador',
  'relator', 'dataJulgamento', 'url', 'resumo', 'verificadoEm', 'revisadoPeloAdvogado',
];

export const MAX_POR_COLECAO = 10;
export const MAX_RESUMO = 420;

export function urlOficial(u) {
  let h;
  try {
    const url = new URL(u);
    if (url.protocol !== 'https:') return false;
    h = url.hostname.toLowerCase();
  } catch {
    return false;
  }
  return DOMINIOS_OFICIAIS.some((d) => h === d || h.endsWith(`.${d}`));
}

/** Número único CNJ (Res. CNJ 65/2008): NNNNNNN-DD.AAAA.J.TR.OOOO, com dígito verificador módulo 97. */
export function numeroCnjValido(n) {
  const m = /^(\d{7})-(\d{2})\.(\d{4})\.(\d)\.(\d{2})\.(\d{4})$/.exec(n || '');
  if (!m) return false;
  const [, nn, dd, aa, j, tr, oo] = m;
  const resto = BigInt(nn + aa + j + tr + oo + '00') % 97n;
  return 98n - resto === BigInt(dd);
}

/**
 * STJ: o SCON identifica o recurso pela classe, número e UF (ex.: 3.110.898/RS) e pelo registro
 * AAAA/NNNNNNN-D, sem o número único CNJ na lista de resultados. Aceito quando os dois vêm da fonte.
 */
export function numeroStjValido(d) {
  return /^\d{1,3}(\.\d{3})*\/[A-Z]{2}$/.test(d?.numeroProcesso || '') && /^\d{4}\/\d{7}-\d$/.test(d?.registro || '');
}

const dataIso = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(Date.parse(s));

/** Citações literais ("...") com mais de 15 palavras não são permitidas no resumo. */
function citacaoLonga(txt) {
  const aspas = txt.match(/["“”«][^"“”«»]*["“”»]/g) || [];
  return aspas.some((q) => q.split(/\s+/).filter(Boolean).length > 15);
}

/** Devolve a lista de erros; vazia quando o arquivo segue o modelo. */
export function validarJurisprudencia(dados) {
  const erros = [];
  const colecoes = new Map((dados.colecoes || []).map((c) => [c.id, c]));
  for (const c of colecoes.values()) {
    for (const k of ['id', 'titulo', 'tribunal', 'fonte', 'fonteUrl', 'dataPesquisa', 'criterio']) {
      if (!c[k]) erros.push(`coleção ${c.id}: campo ${k} vazio`);
    }
    if (!dataIso(c.dataPesquisa)) erros.push(`coleção ${c.id}: dataPesquisa inválida`);
    if (c.fonteUrl && !urlOficial(c.fonteUrl)) erros.push(`coleção ${c.id}: fonteUrl fora de domínio oficial`);
    if (!Array.isArray(c.teses) || !c.teses.length) erros.push(`coleção ${c.id}: sem teses`);
  }
  const ids = new Set();
  const nums = new Set();
  const porColecao = {};
  for (const d of dados.decisoes || []) {
    const r = d.id || '(sem id)';
    for (const k of CAMPOS_OBRIGATORIOS) {
      if (d[k] === undefined || d[k] === null || d[k] === '') erros.push(`${r}: campo ${k} vazio`);
    }
    if (ids.has(d.id)) erros.push(`${r}: id repetido`);
    ids.add(d.id);
    const chave = `${d.colecao}|${d.numeroProcesso}|${d.dataJulgamento}`;
    if (nums.has(chave)) erros.push(`${r}: decisão repetida na coleção`);
    nums.add(chave);
    const c = colecoes.get(d.colecao);
    if (!c) erros.push(`${r}: coleção ${d.colecao} inexistente`);
    else if (!c.teses.some((t) => t.id === d.tese)) erros.push(`${r}: tese ${d.tese} inexistente`);
    porColecao[d.colecao] = (porColecao[d.colecao] || 0) + 1;
    if (d.url && !urlOficial(d.url)) erros.push(`${r}: url fora de domínio oficial`);
    if (['TJSP', 'TRF1', 'TRF2', 'TRF3', 'TRF4', 'TRF5', 'TRF6', 'STJ', 'STF'].includes(d.tribunal) && !numeroCnjValido(d.numeroProcesso) && !(d.tribunal === 'STJ' && numeroStjValido(d))) {
      erros.push(`${r}: número CNJ inválido (${d.numeroProcesso})`);
    }
    if (d.tribunal === 'TJSP' && !/\.8\.26\.\d{4}$/.test(d.numeroProcesso || '')) erros.push(`${r}: número não é do TJSP (8.26)`);
    for (const k of ['dataJulgamento', 'verificadoEm']) if (d[k] && !dataIso(d[k])) erros.push(`${r}: ${k} inválida`);
    if (d.dataPublicacao && !dataIso(d.dataPublicacao)) erros.push(`${r}: dataPublicacao inválida`);
    if (dataIso(d.dataJulgamento) && dataIso(d.verificadoEm) && d.dataJulgamento > d.verificadoEm) erros.push(`${r}: julgamento depois da verificação`);
    if (typeof d.revisadoPeloAdvogado !== 'boolean') erros.push(`${r}: revisadoPeloAdvogado deve ser booleano`);
    if (d.revisadoPeloAdvogado === true && !dataIso(d.revisadoEm)) erros.push(`${r}: revisão do advogado sem data (revisadoEm)`);
    if (d.resumo) {
      if (d.resumo.length > MAX_RESUMO) erros.push(`${r}: resumo longo demais (${d.resumo.length} > ${MAX_RESUMO})`);
      if (citacaoLonga(d.resumo)) erros.push(`${r}: citação literal com mais de 15 palavras`);
    }
  }
  for (const [c, n] of Object.entries(porColecao)) {
    if (n > MAX_POR_COLECAO) erros.push(`coleção ${c}: ${n} decisões (máximo ${MAX_POR_COLECAO})`);
  }
  return erros;
}

/** Formata AAAA-MM-DD como DD/MM/AAAA. */
export const dataBrIso = (s) => (s ? s.split('-').reverse().join('/') : '');
