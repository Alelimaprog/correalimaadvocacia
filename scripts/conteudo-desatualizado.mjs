#!/usr/bin/env node
/**
 * Detector de conteúdo desatualizado (RAD-002).
 *
 * Lê src/content/blog e src/content/guias (frontmatter updatedDate/pubDate) e lista:
 *   (a) textos cuja última revisão (updatedDate, ou pubDate se não houver) tem mais
 *       de N meses (padrão 12);
 *   (b) textos que citam dispositivos de src/data/normas-alteradas.json e cuja última
 *       revisão NÃO é posterior à data da alteração (textos revistos depois dela são
 *       ignorados, como o artigo sobre a revogação da multa de 1% pela LC 227/2026).
 *
 * A citação é reconhecida por "art./arts./artigo N" ligado à norma mais próxima no
 * mesmo parágrafo ("art. 84 da MP 2.158-35/2001", "Lei 10.833/2003, art. 69",
 * "arts. 150 e 174 do CTN"). Qualquer outra norma mais próxima (CF, Decreto 70.235,
 * outra lei) "rouba" a referência, para não confundir art. 150 da CF com o do CTN.
 *
 * Uso: node scripts/conteudo-desatualizado.mjs [--hoje AAAA-MM-DD] [--meses 12]
 *        [--saida arquivo.md] [--raiz src/content] [--normas src/data/normas-alteradas.json]
 * Só gera relatório (Markdown na saída padrão e, com --saida, em arquivo). Sai com 0.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const COLECOES = ['blog', 'guias'];

/** Lê o frontmatter simples (chave: valor) do início do arquivo. */
export function frontmatter(src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { dados: {}, corpo: src, linhaCorpo: 1 };
  const dados = {};
  for (const l of m[1].split(/\r?\n/)) {
    const k = l.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (k) dados[k[1]] = k[2].trim().replace(/^(['"])(.*)\1$/, '$2');
  }
  return { dados, corpo: src.slice(m[0].length), linhaCorpo: m[0].split('\n').length };
}

const dataISO = (s) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null);

// Qualquer referência a norma (para disputar a "posse" de um "art. N").
const NORMA_GENERICA =
  /\b(?:Lei(?:\s+Complementar)?|LC|Decreto(?:-Lei)?|DL|MP|Medida\s+Provis[óo]ria|IN|Instru[çc][ãa]o\s+Normativa|Portaria|Resolu[çc][ãa]o|Emenda\s+Constitucional|EC)\b(?:\s+(?:RFB|SRF|MF|ANTAQ|Camex|Gecex|CMN))?\s*(?:n[º°o.]*\s*)?\d[\d.]*(?:-\d+)?(?:\/\d{2,4})?|\b(?:CF|CRFB|Constitui[çc][ãa]o(?:\s+Federal)?|CPC|CLT|CDC|C[óo]digo\s+Civil|C[óo]digo\s+de\s+Processo\s+Civil|C[óo]digo\s+Penal|Regulamento\s+Aduaneiro)\b/gi;

// "art. 84", "arts. 150, 173 e 174", "artigo 69", "§ 4º do art. 150"
const ARTIGO = /\bart(?:igo)?s?\.?\s*((?:\d+(?:\.\d+)?(?:-[A-Z])?[º°o]?)(?:\s*(?:,|e|a)\s*(?:\d+(?:\.\d+)?(?:-[A-Z])?[º°o]?))*)/gi;
const JANELA = 140; // distância máxima, em caracteres, entre o "art." e a norma

/** Devolve [{norma, artigo, trecho}] encontrados num parágrafo. */
export function citacoes(paragrafo, normas) {
  const texto = paragrafo.replace(/\]\([^)]*\)/g, ']'); // tira URLs de links Markdown
  const mencoes = [];
  normas.forEach((n, i) => {
    for (const m of texto.matchAll(new RegExp(n.diploma, 'gi'))) {
      const ja = mencoes.find((x) => x.ini === m.index);
      if (ja) ja.idx.push(i);
      else mencoes.push({ ini: m.index, fim: m.index + m[0].length, idx: [i] });
    }
  });
  for (const m of texto.matchAll(NORMA_GENERICA)) {
    const ini = m.index, fim = m.index + m[0].length;
    // Se a menção genérica cobre uma menção específica, vale a específica.
    if (!mencoes.some((x) => x.idx.length && x.ini < fim && x.fim > ini)) mencoes.push({ ini, fim, idx: [] });
  }
  const achados = [];
  for (const a of texto.matchAll(ARTIGO)) {
    const aIni = a.index, aFim = a.index + a[0].length;
    let melhor = null, dist = Infinity;
    for (const x of mencoes) {
      // depois ("art. 84 da MP ...") pesa menos que antes ("Lei ..., art. 69")
      const d = x.ini >= aFim ? x.ini - aFim : x.fim <= aIni ? (aIni - x.fim) * 1.5 : 0;
      if (d < dist) { dist = d; melhor = x; }
    }
    if (!melhor || !melhor.idx.length || dist > JANELA) continue;
    const nums = [...a[1].matchAll(/\d+(?:\.\d+)?(?:-[A-Z])?/gi)].map((x) => x[0].replace('.', ''));
    for (const n of melhor.idx.map((i) => normas[i])) for (const art of n.artigos) {
      if (nums.includes(String(art))) {
        const ini = Math.max(0, Math.min(aIni, melhor.ini) - 40);
        const fim = Math.min(texto.length, Math.max(aFim, melhor.fim) + 40);
        achados.push({ norma: n, artigo: art, trecho: texto.slice(ini, fim).replace(/\s+/g, ' ').trim() });
      }
    }
  }
  return achados;
}

/** Analisa um texto; devolve {revisao, campoRevisao, citacoes: [...]} */
export function analisaTexto(src, normas) {
  const { dados, corpo, linhaCorpo } = frontmatter(src);
  const revisao = dataISO(dados.updatedDate) || dataISO(dados.pubDate);
  const campoRevisao = dataISO(dados.updatedDate) ? 'updatedDate' : dataISO(dados.pubDate) ? 'pubDate' : null;
  const cits = [];
  const linhas = corpo.split('\n');
  let buf = [], inicio = 0;
  const fecha = () => {
    if (buf.length) for (const c of citacoes(buf.join('\n'), normas)) cits.push({ ...c, linha: linhaCorpo + inicio });
    buf = [];
  };
  linhas.forEach((l, i) => {
    if (!l.trim()) { fecha(); return; }
    if (!buf.length) inicio = i;
    buf.push(l);
  });
  fecha();
  return { titulo: dados.h1 || dados.title || '', revisao, campoRevisao, citacoes: cits };
}

function subtraiMeses(iso, meses) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCMonth(d.getUTCMonth() - meses);
  return d.toISOString().slice(0, 10);
}

export async function detectar({ raiz = 'src/content', normasArq = 'src/data/normas-alteradas.json', hoje, meses = 12 } = {}) {
  hoje = hoje || new Date().toISOString().slice(0, 10);
  const { normas } = JSON.parse(await readFile(normasArq, 'utf8'));
  const limite = subtraiMeses(hoje, meses);
  const antigos = [], porNorma = [], semData = [];
  let total = 0;
  for (const col of COLECOES) {
    let arquivos = [];
    try { arquivos = (await readdir(join(raiz, col), { recursive: true })).filter((f) => /\.mdx?$/.test(f)).sort(); } catch { continue; }
    for (const f of arquivos) {
      total++;
      const caminho = join(raiz, col, f);
      const r = analisaTexto(await readFile(caminho, 'utf8'), normas);
      const slug = f.replace(/\.mdx?$/, '').replace(/\/index$/, '');
      const item = { col, slug, url: `/${col}/${slug}/`, arquivo: caminho, ...r };
      if (!r.revisao) semData.push(item);
      else if (r.revisao < limite) antigos.push(item);
      for (const c of r.citacoes) {
        if (r.revisao && r.revisao > c.norma.data) continue; // revisto depois da alteração
        porNorma.push({ ...item, c });
      }
    }
  }
  return { hoje, meses, limite, total, normas, antigos, porNorma, semData };
}

export function markdown(res) {
  const L = [];
  const esc = (s) => String(s).replace(/\|/g, '\\|');
  L.push(`## Conteúdo desatualizado`, '');
  L.push(`- Data de referência: ${res.hoje}; textos analisados (blog + guias): ${res.total}`);
  L.push(`- (a) Sem revisão há mais de ${res.meses} meses (revisão anterior a ${res.limite}): ${res.antigos.length}`);
  L.push(`- (b) Citam norma alterada e não foram revistos depois da alteração: ${new Set(res.porNorma.map((x) => x.arquivo)).size} texto(s), ${res.porNorma.length} citação(ões)`);
  if (res.semData.length) L.push(`- Sem updatedDate nem pubDate: ${res.semData.length}`);
  L.push('');
  if (res.antigos.length) {
    L.push(`### (a) Revisão com mais de ${res.meses} meses`, '', '| Texto | Última revisão | Campo |', '|---|---|---|');
    for (const x of [...res.antigos].sort((p, q) => p.revisao.localeCompare(q.revisao))) L.push(`| [${esc(x.titulo || x.slug)}](${x.url}) | ${x.revisao} | ${x.campoRevisao} |`);
    L.push('');
  }
  if (res.semData.length) {
    L.push('### Sem data de revisão', '');
    for (const x of res.semData) L.push(`- [${esc(x.titulo || x.slug)}](${x.url}) — \`${x.arquivo}\``);
    L.push('');
  }
  if (res.porNorma.length) {
    L.push('### (b) Citam norma alterada recentemente', '', '| Texto | Norma | Alteração | Última revisão | Linha | Trecho |', '|---|---|---|---|---|---|');
    for (const x of res.porNorma) {
      L.push(`| [${esc(x.titulo || x.slug)}](${x.url}) | ${esc(x.c.norma.rotulo)} | ${x.c.norma.alteracao} pela ${x.c.norma.por} (${x.c.norma.data}) | ${x.revisao || '—'} | ${x.c.linha} | ${esc(x.c.trecho.slice(0, 160))} |`);
    }
    L.push('');
  }
  L.push(`Normas monitoradas (src/data/normas-alteradas.json): ${res.normas.map((n) => n.rotulo).join('; ')}.`, '');
  return L.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
  const res = await detectar({
    raiz: arg('raiz'), normasArq: arg('normas'), hoje: arg('hoje'),
    meses: arg('meses') ? Number(arg('meses')) : undefined,
  });
  const md = markdown(res);
  if (arg('saida')) await writeFile(arg('saida'), md);
  console.log(md);
}
