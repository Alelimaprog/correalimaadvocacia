#!/usr/bin/env node
/**
 * Registro de fontes (AUDX-026).
 *
 * Lê os artigos do blog (src/content/blog/*.md e *.mdx) e as páginas de ferramentas
 * (src/pages/ferramentas/**\/*.astro) e monta o registro das fontes oficiais citadas:
 *
 *   - uma linha por URL oficial (gov.br, jus.br, leg.br, mp.br, oab.org.br e diários
 *     oficiais estrangeiros), com o nome da norma (texto do link), os artigos citados
 *     junto do link e as páginas que citam;
 *   - uma linha por norma citada SEM link oficial na página (url vazia ou, quando outra
 *     página do site já liga a norma, a URL conhecida), com as páginas onde isso ocorre.
 *
 * "consultada_em" só é preenchida quando o próprio texto diz que as fontes foram
 * conferidas ("Fontes conferidas em 28/11/2026", "conferido em ...").
 *
 * Uso:
 *   node scripts/registro-fontes.mjs [saida.csv] [--base registro-atual.csv] [--lacunas]
 *     saida.csv   arquivo de saída (padrão: saída padrão)
 *     --base      mantém as linhas do registro atual que não vêm do conteúdo do site
 *                 (uso diferente de "conteúdo do site"), convertidas para as colunas novas
 *     --lacunas   em vez do CSV, lista em Markdown as páginas que citam norma sem link
 *                 oficial e as que não têm seção "Fontes"
 *     --raiz      raiz do projeto (padrão: diretório atual)
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const COLUNAS = ['fonte', 'artigo', 'url', 'tipo', 'paginas', 'consultada_em', 'status', 'uso'];
const USO_SITE = 'conteúdo do site';

const OFICIAL = /(^|\.)(gov\.br|jus\.br|leg\.br|mp\.br|oab\.org\.br|diariodarepublica\.pt)$/i;
export const ehOficial = (url) => {
  try { return OFICIAL.test(new URL(url).hostname); } catch { return false; }
};

const normalizaUrl = (u) => u.replace(/[.,;:]+$/, '').replace(/^http:\/\/(www\.planalto)/i, 'https://$1');

// ---------------------------------------------------------------- normas ----

// Códigos e diplomas conhecidos por nome.
const NOMES = [
  [/\bC[óo]digo Tribut[áa]rio Nacional\b|\bCTN\b/i, 'CTN (Lei 5.172/1966)'],
  [/\bC[óo]digo de Processo Civil\b|\bCPC\b/i, 'CPC (Lei 13.105/2015)'],
  [/\bC[óo]digo Civil\b|\bCC\b(?=,?\s*(?:art|\d))/i, 'Código Civil (Lei 10.406/2002)'],
  [/\bC[óo]digo Comercial\b/i, 'Código Comercial (Lei 556/1850)'],
  [/\bC[óo]digo de Defesa do Consumidor\b|\bCDC\b/i, 'CDC (Lei 8.078/1990)'],
  [/\bC[óo]digo Penal\b/i, 'Código Penal (Decreto-Lei 2.848/1940)'],
  [/\bConsolida[çc][ãa]o das Leis do Trabalho\b|\bCLT\b/i, 'CLT (Decreto-Lei 5.452/1943)'],
  [/\bRegulamento Aduaneiro\b/i, 'Regulamento Aduaneiro (Decreto 6.759/2009)'],
  [/\bConstitui[çc][ãa]o(?: Federal| da Rep[úu]blica)?\b|\bCF\b(?=,?\s*(?:art|\d|\/))|\bCRFB\b/i, 'Constituição Federal'],
];
// Equivalências por número (o mesmo diploma citado pelo nome ou pelo número).
const POR_NUMERO = {
  'Lei 5172': 'CTN (Lei 5.172/1966)', 'Lei 13105': 'CPC (Lei 13.105/2015)', 'Lei 10406': 'Código Civil (Lei 10.406/2002)',
  'Lei 556': 'Código Comercial (Lei 556/1850)', 'Lei 8078': 'CDC (Lei 8.078/1990)', 'Decreto 6759': 'Regulamento Aduaneiro (Decreto 6.759/2009)',
  'Decreto-Lei 5452': 'CLT (Decreto-Lei 5.452/1943)', 'Decreto-Lei 2848': 'Código Penal (Decreto-Lei 2.848/1940)',
};

const TIPO = String.raw`(Lei\s+Complementar|LC|Decreto-Lei|Decreto\s+Lei|DL|Decreto|Lei|Medida\s+Provis[óo]ria|MP|Instru[çc][ãa]o\s+Normativa|IN|Portaria|Resolu[çc][ãa]o|Emenda\s+Constitucional|EC)`;
const ORGAO = String.raw`(?:\s+(?:Conjunta\s+)?(RFB|SRF|MF|ME|Secex|Camex|Gecex|ANTAQ|Antaq|CMN|CNJ|Anvisa|ANVISA|Mapa|MAPA|BCB|Coana|Cosit|Ibama|Inmetro))?`;
const NUM = String.raw`(?:,?\s*n[º°o.]*)?\s*(\d{1,3}(?:\.\d{3})+|\d+)(-\d+)?(?:\s*\/\s*(\d{2,4})|,?\s+de\s+(?:\d{1,2}\s+de\s+\w+\s+de\s+)?(\d{4}))?`;
const RE_NORMA = new RegExp(String.raw`\b${TIPO}${ORGAO}${NUM}`, 'g');

const TIPO_CANON = (t) => {
  const s = t.replace(/\s+/g, ' ').toLowerCase();
  if (s === 'lei complementar' || s === 'lc') return 'LC';
  if (s === 'decreto-lei' || s === 'decreto lei' || s === 'dl') return 'Decreto-Lei';
  if (s === 'decreto') return 'Decreto';
  if (s === 'lei') return 'Lei';
  if (s.startsWith('medida') || s === 'mp') return 'MP';
  if (s.startsWith('instru') || s === 'in') return 'IN';
  if (s === 'portaria') return 'Portaria';
  if (s.startsWith('resolu')) return 'Resolução';
  return 'EC';
};

const ano4 = (a) => (!a ? '' : a.length === 2 ? (Number(a) > 30 ? '19' : '20') + a : a);
const milhar = (n) => n.replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Identifica normas num texto. Devolve [{chave, rotulo, ini, fim}]. */
export function normasNoTexto(texto) {
  const achados = [];
  for (const m of texto.matchAll(RE_NORMA)) {
    const [, tipo, orgao, num, suf, a1, a2] = m;
    const t = TIPO_CANON(tipo);
    // "Lei 12" sem ano e de um ou dois dígitos costuma ser falso positivo (ex.: "IN 2"),
    // salvo para tipos que sempre têm número curto.
    if (!a1 && !a2 && num.replace(/\D/g, '').length < 2 && !['EC', 'MP'].includes(t)) continue;
    if (['IN', 'Portaria', 'Resolução'].includes(t) && !orgao && !a1 && !a2) continue;
    const n = num.replace(/\D/g, '') + (suf || '');
    const base = `${t}${orgao ? ' ' + orgao.toUpperCase().replace('ANTAQ', 'Antaq').replace('SECEX', 'Secex').replace('CAMEX', 'Camex').replace('GECEX', 'Gecex').replace('ANVISA', 'Anvisa') : ''} ${n}`;
    const conhecido = POR_NUMERO[`${t} ${n}`];
    const ano = ano4(a1 || a2);
    const rotulo = conhecido || `${t === 'Decreto-Lei' ? 'Decreto-Lei' : t}${orgao ? ' ' + base.split(' ')[1] : ''} ${milhar(num)}${suf || ''}${ano ? '/' + ano : ''}`;
    achados.push({ chave: conhecido || base, rotulo, ini: m.index, fim: m.index + m[0].length, ano });
  }
  for (const [re, rotulo] of NOMES) {
    for (const m of texto.matchAll(new RegExp(re.source, 'gi'))) {
      if (achados.some((x) => x.ini <= m.index && x.fim > m.index)) continue;
      achados.push({ chave: rotulo, rotulo, ini: m.index, fim: m.index + m[0].length, ano: '' });
    }
  }
  return achados.sort((a, b) => a.ini - b.ini);
}

const ARTIGO = /\bart(?:igo)?s?\.?\s*((?:\d+(?:\.\d+)?(?:-[A-Z])?[º°o]?)(?:\s*(?:,|e|a)\s*(?:\d+(?:\.\d+)?(?:-[A-Z])?[º°o]?))*)/gi;

/** Artigos ("art. 12", "arts. 1º a 5º e 8º") num trecho; devolve números como texto. */
export function artigosNoTrecho(trecho) {
  const out = [];
  for (const a of trecho.matchAll(ARTIGO)) {
    const s = a[1].replace(/[º°o]/g, '').replace(/\s+/g, ' ').trim();
    const faixas = s.split(/\s*,\s*|\s+e\s+/);
    for (const f of faixas) {
      const r = f.match(/^(\S+)\s+a\s+(\S+)$/);
      out.push(r ? `${r[1]} a ${r[2]}` : f.replace(/\./g, ''));
    }
  }
  return out.map((x) => x.replace(/\./g, '')).filter(Boolean);
}

const juntaArtigos = (lista) => {
  const u = [...new Set(lista)];
  const k = (s) => parseInt(s, 10) || 0;
  return u.sort((a, b) => k(a) - k(b) || a.localeCompare(b)).join('; ');
};

// --------------------------------------------------------------- páginas ----

function limpaFrontmatter(src) {
  const m = src.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/);
  return m ? src.slice(m[0].length) : src;
}

const dataConferencia = (t) => {
  const m = t.match(/\bconferid[oa]s?\s+em\s+(\d{2})\/(\d{2})\/(\d{4})/i);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
};

/** Converte o texto de uma página em {links: [{rotulo, url, contexto}], texto}. */
export function extraiPagina(src, tipo) {
  let corpo = tipo === 'astro'
    ? src.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/^---\r?\n[\s\S]*?\r?\n---/, (fm) => fm.replace(/^\s*import .*$/gm, ''))
    : limpaFrontmatter(src).replace(/^import .*$/gm, '');
  const links = [];
  // Markdown: [rótulo](url)
  for (const m of corpo.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)) links.push({ rotulo: m[1], url: m[2], ini: m.index, fim: m.index + m[0].length });
  // Astro: { label: '...', href: '...' }
  for (const m of corpo.matchAll(/label:\s*(['"`])(.*?)\1\s*,\s*href:\s*(['"`])(https?:\/\/.*?)\3/g)) links.push({ rotulo: m[2], url: m[4], ini: m.index, fim: m.index + m[0].length });
  // HTML: <a href="...">rótulo</a>
  for (const m of corpo.matchAll(/<a\b[^>]*href=(['"])(https?:\/\/[^'"]+)\1[^>]*>([\s\S]*?)<\/a>/gi)) links.push({ rotulo: m[3].replace(/<[^>]+>/g, '').trim(), url: m[2], ini: m.index, fim: m.index + m[0].length });
  for (const l of links) {
    // Contexto: o resto do item de lista/linha depois do link e a frase antes dele.
    const fimLinha = corpo.indexOf('\n', l.fim);
    const depois = corpo.slice(l.fim, fimLinha < 0 ? undefined : Math.min(fimLinha, l.fim + 160));
    const antes = corpo.slice(Math.max(0, l.ini - 60), l.ini);
    // Início da frase: último ponto seguido de maiúscula (não o de "art. 12") ou quebra de linha.
    const cortes = [...antes.matchAll(/[.!?]\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ])|\n/g)];
    const antesFrase = cortes.length ? antes.slice(cortes.at(-1).index + cortes.at(-1)[0].length) : antes;
    // Só vale o "art." logo depois do link se não houver outra norma no meio.
    const depoisAteNorma = (() => {
      const n = normasNoTexto(depois)[0];
      return n ? depois.slice(0, n.ini) : depois;
    })();
    const antesRe = /\bart(?:igo)?s?\.?\s*[\d.º°-]+[A-Z]?(?:\s*(?:,|e|a)\s*[\d.º°-]+)*\s*(?:,\s*[^,]{0,25},)?\s*(?:da|do|de)\s*$/i;
    l.artigos = [...artigosNoTrecho(l.rotulo), ...artigosNoTrecho(depoisAteNorma), ...(antesRe.test(antesFrase) ? artigosNoTrecho(antesFrase) : [])];
    // Rótulo do link (se for só "aqui"/"texto", tenta a norma do contexto).
    const n = normasNoTexto(l.rotulo)[0] || normasNoTexto(antesFrase + ' ' + depoisAteNorma.slice(0, 40))[0];
    l.norma = n ? n : null;
  }
  const texto = corpo.replace(/\]\([^)]*\)/g, ']').replace(/href:\s*(['"`]).*?\1/g, '').replace(tipo === 'astro' ? /<\/?[a-z][^<>]*>/g : /<[^>]+>/g, ' ');
  // Conferência declarada: vale para o link cujo rótulo, parágrafo ou seção "Fontes"
  // diz "conferido(a)(s) em DD/MM/AAAA". Nas ferramentas, só o rótulo conta (a lista
  // de fontes inteira fica num único bloco de código).
  for (const l of links) {
    let d = dataConferencia(l.rotulo);
    if (!d && tipo !== 'astro') {
      const ini = Math.max(corpo.lastIndexOf('\n\n', l.ini), 0), fim = corpo.indexOf('\n\n', l.fim);
      d = dataConferencia(corpo.slice(ini, fim < 0 ? undefined : fim));
      if (!d) {
        const sec = [...corpo.slice(0, l.ini).matchAll(/^#{2,3}\s+(.*)$/gm)].at(-1);
        if (sec && /^(Fontes|Base legal|Refer[êe]ncias)/i.test(sec[1])) {
          const prox = corpo.slice(l.fim).search(/^#{1,3}\s/m);
          d = dataConferencia(corpo.slice(sec.index, prox < 0 ? undefined : l.fim + prox));
        }
      }
    }
    l.conferida = d;
  }
  const conferida = [...new Set(links.map((l) => l.conferida).filter(Boolean))].sort().join(' ');
  const temFontes = tipo === 'astro'
    ? /\bfontes=\{/.test(corpo)
    : /^#{2,3}\s+(Fontes|Base legal|Refer[êe]ncias|Legisla[çc][ãa]o)\b/im.test(corpo) || /^\*\*Fontes?:?\*\*|^Fontes? conferidas/im.test(corpo);
  return { links: links.filter((l) => /^https?:/.test(l.url)), texto, conferida, temFontes };
}

/** Citações de norma (com artigos próximos) no texto sem os links. */
export function citacoesDeNorma(texto) {
  const out = [];
  for (const par of texto.split(/\n\s*\n/)) {
    const ns = normasNoTexto(par);
    if (!ns.length) continue;
    const arts = [...par.matchAll(ARTIGO)];
    for (const n of ns) out.push({ chave: n.chave, rotulo: n.rotulo, artigos: [] , n });
    for (const a of arts) {
      let melhor = null, dist = Infinity;
      const aIni = a.index, aFim = a.index + a[0].length;
      for (const n of ns) {
        const d = n.ini >= aFim ? n.ini - aFim : n.fim <= aIni ? (aIni - n.fim) * 1.5 : 0;
        if (d < dist) { dist = d; melhor = n; }
      }
      if (melhor && dist <= 140) out.find((x) => x.n === melhor).artigos.push(...artigosNoTrecho(a[0]));
    }
  }
  return out.map(({ n, ...r }) => r);
}

/** Junta constantes de texto concatenadas ("const P = 'https://...'; href: P + 'x.htm'"). */
export function resolveConcatenacoes(src) {
  let out = src;
  for (const m of src.matchAll(/\bconst\s+([A-Za-z_$][\w$]*)\s*=\s*(['"`])(https?:\/\/[^'"`]*)\2/g)) {
    out = out.replace(new RegExp(String.raw`\b${m[1].replace(/\$/g, '\\$')}\s*\+\s*(['"\`])`, 'g'), (_, q) => q + m[3]);
  }
  return out;
}

/** Módulos locais importados por uma página .astro (para ler fontes definidas fora dela). */
async function importsLocais(src, arquivo, raiz) {
  const fm = src.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fm) return '';
  let extra = '';
  for (const m of fm[1].matchAll(/^\s*import\s+[^'"]*?from\s+['"]([^'"]+)['"]/gm)) {
    const spec = m[1];
    if (!/\.(m?js|ts)$/.test(spec) || !(spec.startsWith('@/') || spec.startsWith('.'))) continue;
    const alvo = spec.startsWith('@/') ? join(raiz, 'src', spec.slice(2)) : join(arquivo, '..', spec);
    try { extra += '\n' + resolveConcatenacoes(await readFile(alvo, 'utf8')); } catch { /* ignora */ }
  }
  return extra;
}

async function listaPaginas(raiz) {
  const pags = [];
  const blog = join(raiz, 'src/content/blog');
  for (const f of (await readdir(blog)).filter((f) => /\.mdx?$/.test(f)).sort()) {
    pags.push({ arquivo: join(blog, f), url: `/blog/${f.replace(/\.mdx?$/, '')}/`, tipo: 'md' });
  }
  const ferr = join(raiz, 'src/pages/ferramentas');
  for (const f of (await readdir(ferr, { recursive: true })).filter((f) => f.endsWith('.astro')).sort()) {
    const rota = f.replace(/\\/g, '/').replace(/(^|\/)index\.astro$/, '').replace(/\.astro$/, '');
    pags.push({ arquivo: join(ferr, f), url: `/ferramentas/${rota ? rota + '/' : ''}`, tipo: 'astro' });
  }
  return pags;
}

// --------------------------------------------------------------- registro ----

export async function montarRegistro({ raiz = '.' } = {}) {
  const porUrl = new Map();   // url -> {fonte, artigos[], paginas Set, datas Set, chave}
  const lacunas = [];         // páginas com norma sem link ou sem Fontes
  const semLink = new Map();  // chave -> {rotulo, artigos[], paginas Set}
  const urlDaChave = new Map();
  const paginas = await listaPaginas(raiz);
  const lidas = [];
  for (const p of paginas) {
    let src = await readFile(p.arquivo, 'utf8');
    if (p.tipo === 'astro') {
      // As fontes de algumas ferramentas ficam no módulo de cálculo importado.
      const extra = await importsLocais(src, p.arquivo, raiz);
      src = resolveConcatenacoes(src) + (/\bfontes=\{(?!\[)/.test(src) ? extra : '');
    }
    const r = extraiPagina(src, p.tipo);
    lidas.push({ ...p, ...r, citacoes: citacoesDeNorma(r.texto) });
  }
  for (const p of lidas) {
    for (const l of p.links) {
      const url = normalizaUrl(l.url);
      if (!ehOficial(url)) continue;
      const e = porUrl.get(url) || { fonte: '', rotulos: [], artigos: [], paginas: new Set(), datas: new Map(), chaves: new Set() };
      e.rotulos.push(l.norma ? l.norma.rotulo : l.rotulo.replace(/\s+/g, ' ').trim());
      e.artigos.push(...l.artigos);
      e.paginas.add(p.url);
      if (l.conferida) e.datas.set(p.url, l.conferida);
      if (l.norma) { e.chaves.add(l.norma.chave); if (!urlDaChave.has(l.norma.chave)) urlDaChave.set(l.norma.chave, url); }
      porUrl.set(url, e);
    }
  }
  for (const p of lidas) {
    const ligadas = new Set(p.links.filter((l) => ehOficial(normalizaUrl(l.url)) && l.norma).map((l) => l.norma.chave));
    const faltam = new Map();
    for (const c of p.citacoes) {
      if (ligadas.has(c.chave)) continue;
      const f = faltam.get(c.chave) || { rotulo: c.rotulo, artigos: [] };
      if (c.rotulo.length > f.rotulo.length) f.rotulo = c.rotulo;
      f.artigos.push(...c.artigos);
      faltam.set(c.chave, f);
    }
    for (const [chave, f] of faltam) {
      const e = semLink.get(chave) || { rotulo: f.rotulo, artigos: [], paginas: new Set() };
      if (f.rotulo.length > e.rotulo.length) e.rotulo = f.rotulo;
      e.artigos.push(...f.artigos);
      e.paginas.add(p.url);
      semLink.set(chave, e);
    }
    if (faltam.size || !p.temFontes) {
      lacunas.push({ url: p.url, arquivo: p.arquivo, temFontes: p.temFontes, semLink: [...faltam.values()].map((f) => f.rotulo) });
    }
  }
  const linhas = [];
  for (const [url, e] of [...porUrl].sort((a, b) => a[0].localeCompare(b[0]))) {
    const cont = {};
    for (const r of e.rotulos) cont[r] = (cont[r] || 0) + 1;
    const fonte = Object.entries(cont).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0][0];
    const datas = [...new Set(e.datas.values())].sort();
    const declaram = [...e.datas.keys()].sort();
    linhas.push({
      fonte, artigo: juntaArtigos(e.artigos), url, tipo: tipoDaUrl(url), paginas: [...e.paginas].sort().join(' '),
      consultada_em: datas.join(' '),
      status: !datas.length ? 'link oficial; conferência não registrada no texto'
        : declaram.length === e.paginas.size ? 'link oficial; conferência declarada no texto'
        : `link oficial; conferência declarada só em ${declaram.join(' ')}`,
      uso: USO_SITE,
    });
  }
  for (const [chave, e] of [...semLink].sort((a, b) => a[1].rotulo.localeCompare(b[1].rotulo))) {
    const conhecida = urlDaChave.get(chave) || '';
    linhas.push({
      fonte: e.rotulo, artigo: juntaArtigos(e.artigos), url: conhecida, tipo: 'norma citada sem link',
      paginas: [...e.paginas].sort().join(' '), consultada_em: '',
      status: conhecida ? 'citada sem link nas páginas listadas (URL usada em outra página)' : 'citada sem link nas páginas listadas',
      uso: USO_SITE,
    });
  }
  return { linhas, lacunas, totalPaginas: lidas.length };
}

function tipoDaUrl(url) {
  const h = new URL(url).hostname;
  if (/planalto\.gov\.br$/.test(h)) return 'legislação federal (Planalto)';
  if (/normas\.receita\.fazenda\.gov\.br$/.test(h)) return 'ato da Receita Federal';
  if (/jus\.br$/.test(h)) return 'tribunal / CNJ';
  if (/leg\.br$/.test(h)) return 'Congresso Nacional';
  if (/fazenda\.sp\.gov\.br$/.test(h)) return 'legislação estadual (SP)';
  if (/gov\.br$/.test(h)) return 'órgão público (gov.br)';
  return 'fonte oficial';
}

// -------------------------------------------------------------------- CSV ----

const csvCampo = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const paraCsv = (linhas) => [COLUNAS.join(','), ...linhas.map((l) => COLUNAS.map((c) => csvCampo(l[c])).join(','))].join('\n') + '\n';

export function lerCsv(txt) {
  const rows = []; let row = [], campo = '', aspas = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (aspas) { if (ch === '"' && txt[i + 1] === '"') { campo += '"'; i++; } else if (ch === '"') aspas = false; else campo += ch; }
    else if (ch === '"') aspas = true;
    else if (ch === ',') { row.push(campo); campo = ''; }
    else if (ch === '\n') { row.push(campo.replace(/\r$/, '')); rows.push(row); row = []; campo = ''; }
    else campo += ch;
  }
  if (campo || row.length) { row.push(campo); rows.push(row); }
  const [cab, ...resto] = rows.filter((r) => r.some((c) => c !== ''));
  return resto.map((r) => Object.fromEntries(cab.map((c, i) => [c, r[i] ?? ''])));
}

/** Mantém as linhas do registro atual que não vieram do conteúdo do site. */
export function linhasManuais(base) {
  return lerCsv(base).filter((l) => l.uso !== USO_SITE).map((l) => Object.fromEntries(COLUNAS.map((c) => [c, l[c] ?? ''])));
}

export function markdownLacunas({ lacunas, totalPaginas }) {
  const L = ['## Páginas com norma citada sem link oficial ou sem seção de fontes', '',
    `Páginas analisadas: ${totalPaginas}. Com lacuna: ${lacunas.length} (sem seção Fontes: ${lacunas.filter((x) => !x.temFontes).length}; com norma sem link: ${lacunas.filter((x) => x.semLink.length).length}).`, '',
    '| Página | Seção Fontes | Normas citadas sem link oficial |', '|---|---|---|'];
  for (const x of lacunas) L.push(`| ${x.url} | ${x.temFontes ? 'sim' : 'não'} | ${x.semLink.join('; ').replace(/\|/g, '\\|') || '—'} |`);
  return L.join('\n') + '\n';
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const opt = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
  const flag = (n) => { const i = args.indexOf(`--${n}`); if (i >= 0) { args.splice(i, 1); return true; } return false; };
  const base = opt('base');
  const raiz = opt('raiz') || '.';
  const lac = flag('lacunas');
  const saida = args[0];
  const res = await montarRegistro({ raiz });
  let out;
  if (lac) out = markdownLacunas(res);
  else {
    const manuais = base ? linhasManuais(await readFile(base, 'utf8')) : [];
    out = paraCsv([...manuais, ...res.linhas]);
  }
  if (saida) { await writeFile(saida, out); console.error(`${relative('.', saida) || saida}: ${lac ? res.lacunas.length + ' páginas com lacuna' : res.linhas.length + ' linhas do site'}`); }
  else process.stdout.write(out);
}
