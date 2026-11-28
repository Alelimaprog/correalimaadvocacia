#!/usr/bin/env node
/**
 * Radar normativo (RAD-001).
 *
 * Consulta fontes públicas e gratuitas de notícias oficiais (lista e formato de cada uma
 * em scripts/radar-fontes.json), guarda os itens publicados nos últimos N dias (padrão 7)
 * que contêm alguma palavra-chave (aduan, importação, Siscomex, DUIMP, AFRMM, demurrage,
 * porto, ANTAQ, LC 214, IBS, CBS) no título, na descrição ou nas tags, e gera uma fila
 * em Markdown para o relatório semanal. NÃO publica nada no site: é só uma fila de leitura.
 *
 * Variáveis de ambiente (opcionais):
 *   RADAR_DIAS       janela em dias (padrão 7)
 *   RADAR_HOJE       data de referência AAAA-MM-DD (padrão: hoje, fuso de Brasília)
 *   RADAR_FIXTURES   diretório com os arquivos de exemplo (campo "fixture" de cada fonte);
 *                    quando definido, nada é baixado da internet (usado nos testes)
 *   RADAR_RELATORIO  caminho do relatório (padrão radar-relatorio.md)
 *   RADAR_TIMEOUT_MS tempo máximo por pedido (padrão 30000)
 *
 * Falha de uma fonte não interrompe as outras: vira um aviso no relatório. Sai com 0.
 * Só usa módulos nativos do Node (>= 20).
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const UA = 'Mozilla/5.0 (compatible; RadarNormativo/1.0)';

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export const decodifica = (s) =>
  String(s ?? '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
const limpa = (s) => decodifica(String(s ?? '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
export const semAcento = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Data (AAAA-MM-DD) no fuso de Brasília. */
function diaBrasilia(d) {
  const x = new Date(d);
  if (isNaN(x)) return null;
  return new Date(x.getTime() - 3 * 3600e3).toISOString().slice(0, 10);
}

// ---------- analisadores por formato ----------

/** Listagem HTML de notícias da Receita Federal (Plone clássico). */
export function lerRfbHtml(html) {
  const itens = [];
  // Cada notícia é um <li> com <h2 class="titulo"><a href>; os demais <li> da página são ignorados.
  for (const li of html.split(/<li\b[^>]*>/i).slice(1)) {
    const a = li.match(/<h2[^>]*class="[^"]*titulo[^"]*"[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!a) continue;
    const d = li.match(/<span[^>]*class="[^"]*\bdata\b[^"]*"[^>]*>\s*(\d{2})\/(\d{2})\/(\d{4})/i);
    const desc = li.match(/<span[^>]*class="[^"]*descricao[^"]*"[^>]*>([\s\S]*?)<\/span>\s*(?:<div|<\/div>)/i);
    const cat = li.match(/<div[^>]*class="[^"]*subtitulo-noticia[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    const tags = [...li.matchAll(/rel="tag"[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => limpa(m[1]));
    itens.push({
      titulo: limpa(a[2]),
      link: decodifica(a[1]),
      data: d ? `${d[3]}-${d[2]}-${d[1]}` : null,
      descricao: desc ? limpa(desc[1]).replace(/^\d{2}\/\d{2}\/\d{4}\s*-\s*/, '') : '',
      tags: [cat ? limpa(cat[1]) : '', ...tags].filter(Boolean),
    });
  }
  return itens;
}

/** RSS 2.0 (também aceita RSS 1.0/RDF com dc:date e Atom simples). */
export function lerRss(xml) {
  const itens = [];
  const blocos = [...xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => m[2]);
  const tag = (b, ...nomes) => {
    for (const n of nomes) {
      const m = b.match(new RegExp(`<${n}\\b[^>]*>([\\s\\S]*?)</${n}>`, 'i'));
      if (m && limpa(m[1])) return decodifica(m[1]).trim();
    }
    return '';
  };
  for (const b of blocos) {
    let link = tag(b, 'link', 'guid');
    if (!link) { const m = b.match(/<link\b[^>]*href="([^"]+)"/i); if (m) link = decodifica(m[1]); }
    const quando = tag(b, 'pubDate', 'dc:date', 'published', 'updated');
    itens.push({
      titulo: limpa(tag(b, 'title')),
      link: link.trim(),
      data: quando ? diaBrasilia(quando) : null,
      descricao: limpa(tag(b, 'description', 'summary')),
      tags: [...b.matchAll(/<(?:category|dc:subject)\b[^>]*>([\s\S]*?)<\/(?:category|dc:subject)>/gi)].map((m) => limpa(m[1])),
    });
  }
  return itens;
}

/** Resposta JSON do @search da API REST do Plone 6 (ANTAQ). */
export function lerPloneJson(txt) {
  const j = typeof txt === 'string' ? JSON.parse(txt) : txt;
  return (j.items || []).map((i) => ({
    titulo: limpa(i.title),
    link: String(i['@id'] || '').replace('/++api++', ''),
    data: i.effective ? diaBrasilia(i.effective) : null,
    descricao: limpa(i.description),
    tags: Array.isArray(i.Subject) ? i.Subject.map(limpa) : [],
  }));
}

const LEITORES = { 'rfb-html': lerRfbHtml, rss2: lerRss, 'plone-json': lerPloneJson };

// ---------- filtro ----------

export function compilaPalavras(lista) {
  return lista.map((p) => ({ rotulo: p.rotulo, re: new RegExp(semAcento(p.re), 'i') }));
}
export function palavrasDe(item, palavras) {
  const alvo = semAcento([item.titulo, item.descricao, ...(item.tags || [])].join(' \n '));
  return palavras.filter((p) => p.re.test(alvo)).map((p) => p.rotulo);
}

function subtraiDias(iso, n) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

// ---------- coleta ----------

async function baixar(url, timeout, json) {
  const r = await fetch(url, {
    headers: { 'user-agent': UA, accept: json ? 'application/json' : 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', 'accept-language': 'pt-BR,pt;q=0.9' },
    signal: AbortSignal.timeout(timeout),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

async function coletaFonte(f, { fixtures, desde, timeout }) {
  const ler = LEITORES[f.formato];
  if (!ler) throw new Error(`formato desconhecido: ${f.formato}`);
  if (fixtures) return ler(await readFile(join(fixtures, f.fixture), 'utf8'));
  const json = f.formato === 'plone-json';
  let itens = ler(await baixar(f.url, timeout, json));
  // Paginação (listagem HTML): continua enquanto a página inteira ainda está dentro da janela.
  for (let p = 1; f.paginacao && p < (f.maxPaginas || 1); p++) {
    const datas = itens.map((i) => i.data).filter(Boolean).sort();
    if (!datas.length || datas[0] < desde) break;
    const prox = ler(await baixar(f.url + f.paginacao.replace('{n}', String(p * (f.porPagina || 30))), timeout, json));
    if (!prox.length) break;
    itens = itens.concat(prox);
  }
  return itens;
}

export async function radar({ config, hoje, dias = 7, fixtures, timeout = 30000 } = {}) {
  config = config || JSON.parse(await readFile(join(AQUI, 'radar-fontes.json'), 'utf8'));
  hoje = hoje || diaBrasilia(Date.now());
  const desde = subtraiDias(hoje, dias - 1); // janela de N dias, contando hoje
  const palavras = compilaPalavras(config.palavrasChave);
  const porFonte = [];
  for (const f of config.fontes) {
    const r = { fonte: f, itens: [], lidos: 0, naJanela: 0, semData: 0, erro: null };
    try {
      const todos = await coletaFonte(f, { fixtures, desde, timeout });
      r.lidos = todos.length;
      if (!todos.length) r.erro = 'nenhum item reconhecido (o formato da página pode ter mudado)';
      const vistos = new Set();
      for (const it of todos) {
        if (!it.data) { r.semData++; continue; }
        if (it.data < desde || it.data > hoje) continue;
        if (vistos.has(it.link)) continue;
        vistos.add(it.link);
        r.naJanela++;
        const p = palavrasDe(it, palavras);
        if (p.length) r.itens.push({ ...it, palavras: p });
      }
      r.itens.sort((a, b) => b.data.localeCompare(a.data));
    } catch (e) {
      r.erro = String(e?.cause?.code || e?.message || e);
    }
    porFonte.push(r);
  }
  return { hoje, desde, dias, porFonte };
}

export function markdown(res) {
  const esc = (s) => String(s).replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' ');
  const total = res.porFonte.reduce((s, r) => s + r.itens.length, 0);
  const L = ['## Radar normativo', ''];
  L.push(`- Janela: ${res.desde} a ${res.hoje} (${res.dias} dias); itens com palavra-chave: ${total}`);
  L.push('- Fila de leitura apenas: nada aqui é publicado no site. Conferir a fonte oficial (DOU, Planalto, ato da RFB/ANTAQ) antes de usar qualquer item em texto.');
  L.push('');
  L.push('| Fonte | Itens lidos | Na janela | Com palavra-chave | Situação |', '|---|---|---|---|---|');
  for (const r of res.porFonte) L.push(`| [${esc(r.fonte.nome)}](${r.fonte.link || r.fonte.url}) | ${r.lidos} | ${r.naJanela} | ${r.itens.length} | ${r.erro ? `falhou: ${esc(r.erro)}` : 'ok'} |`);
  L.push('');
  for (const r of res.porFonte) {
    if (!r.itens.length) continue;
    L.push(`### ${r.fonte.nome}`, '');
    for (const it of r.itens) {
      L.push(`- [ ] ${it.data} — [${esc(it.titulo)}](${it.link}) — _${it.palavras.join(', ')}_${it.descricao ? `  \n  ${esc(it.descricao.slice(0, 220))}` : ''}`);
    }
    L.push('');
  }
  return L.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const res = await radar({
    hoje: process.env.RADAR_HOJE || undefined,
    dias: Number(process.env.RADAR_DIAS) || 7,
    fixtures: process.env.RADAR_FIXTURES || undefined,
    timeout: Number(process.env.RADAR_TIMEOUT_MS) || 30000,
  });
  const md = markdown(res);
  await writeFile(process.env.RADAR_RELATORIO || 'radar-relatorio.md', md);
  console.log(md);
}
