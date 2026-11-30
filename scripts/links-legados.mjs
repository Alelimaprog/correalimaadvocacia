#!/usr/bin/env node
/**
 * LNK-004 — links quebrados apontando para o domínio (URLs legadas).
 *
 * Links externos antigos (diretórios, artigos, redes, buscadores) continuam
 * apontando para endereços que o site já teve. Se um desses endereços hoje dá
 * 404, o link de fora se perde. Este script:
 *
 * 1. Lista os endereços que o domínio já teve, pela API pública CDX do Internet
 *    Archive (Wayback Machine), só capturas com status 200. Opcionalmente soma
 *    uma lista própria de URLs (LEGADOS_EXTRA: arquivo com uma URL por linha,
 *    por exemplo uma exportação de backlinks do Ahrefs Webmaster Tools ou do
 *    Search Console).
 * 2. Pede cada endereço no site atual, sem seguir redirecionamentos
 *    automaticamente (segue até 5 saltos e registra a cadeia).
 * 3. Relata os que terminam em 404/erro (precisam de redirecionamento 301 para
 *    a página atual equivalente) e, como aviso, os que redirecionam em mais de um
 *    salto. 410 (Gone) é remoção de propósito, configurada no .htaccess quando não
 *    há página equivalente (ex.: /swf/ do site antigo em Flash): é listado à parte
 *    e não conta como quebrado.
 *
 * Sai com 1 se houver endereço legado quebrado; 0 caso contrário. Só módulos
 * nativos do Node (>= 20).
 *
 * Variáveis (opcionais):
 *   LEGADOS_BASE        origem a testar (padrão https://correalimaadvocacia.com.br)
 *   LEGADOS_CDX_ARQUIVO lê a resposta CDX (JSON) de um arquivo em vez da rede (testes)
 *   LEGADOS_EXTRA       arquivo com URLs extras, uma por linha (# comenta)
 *   LEGADOS_RELATORIO   caminho do relatório (padrão legados-relatorio.md)
 *   LEGADOS_CONCORRENCIA pedidos simultâneos (padrão 3)
 *   LEGADOS_MAX         máximo de caminhos testados (padrão 600)
 */
import { readFile, writeFile } from 'node:fs/promises';

const DOMINIO = 'correalimaadvocacia.com.br';
const BASE = (process.env.LEGADOS_BASE || `https://${DOMINIO}`).replace(/\/+$/, '');
const SAIDA = process.env.LEGADOS_RELATORIO || 'legados-relatorio.md';
const CONC = Math.max(1, Number(process.env.LEGADOS_CONCORRENCIA) || 3);
const MAX = Math.max(1, Number(process.env.LEGADOS_MAX) || 600);
const TIMEOUT = 20000;
const UA = 'Mozilla/5.0 (compatible; SiteMonitor/1.0; +https://correalimaadvocacia.com.br)';
const CDX = `https://web.archive.org/cdx/search/cdx?url=${DOMINIO}&matchType=domain&output=json&fl=original,timestamp&filter=statuscode:200&collapse=urlkey&limit=20000`;

// Arquivos estáticos (CSS, JS, imagens, fontes) mudam de nome a cada build e não
// recebem links de fora; ficam de fora para o relatório tratar só de páginas.
const IGNORAR = /\.(css|js|mjs|map|json|xml|txt|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|eot|otf|mp4|webm)$/i;
const IGNORAR_CAMINHO = /^\/(_astro|pagefind|wp-includes|wp-json|cdn-cgi|feed|xmlrpc\.php|wp-login\.php|wp-admin)(\/|$)/i;

export function normalizar(original) {
  let u;
  try { u = new URL(/^https?:\/\//i.test(original) ? original : `http://${original}`); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  if (host !== DOMINIO) return null;
  let caminho = decodeURI(u.pathname).replace(/\/{2,}/g, '/');
  try { caminho = encodeURI(caminho); } catch { return null; }
  if (IGNORAR.test(caminho) || IGNORAR_CAMINHO.test(caminho)) return null;
  // Parâmetros de rastreamento não mudam a página; ?p=123 (WordPress) muda.
  const q = new URLSearchParams(u.search);
  for (const k of [...q.keys()]) if (/^(utm_|fbclid|gclid|ref$|amp$)/i.test(k)) q.delete(k);
  const busca = q.toString();
  return caminho + (busca ? `?${busca}` : '');
}

export function caminhosDoCdx(json) {
  const linhas = Array.isArray(json) ? json : [];
  const vistos = new Map();
  for (const l of linhas.slice(1)) {
    const [original, ts] = l;
    const c = normalizar(original || '');
    if (!c) continue;
    const ano = String(ts || '').slice(0, 4);
    if (!vistos.has(c) || vistos.get(c) < ano) vistos.set(c, ano);
  }
  return vistos;
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function pedir(url) {
  const cadeia = [];
  let atual = url;
  for (let salto = 0; salto <= 5; salto++) {
    let res, erro;
    for (let t = 0; t < 2; t++) {
      try {
        res = await fetch(atual, { redirect: 'manual', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(TIMEOUT) });
        if (res.status >= 500 && t === 0) { await res.body?.cancel(); await espera(2000); continue; }
        break;
      } catch (e) { erro = e; res = undefined; if (t === 0) await espera(2000); }
    }
    if (!res) return { status: 0, erro: String(erro?.cause?.code || erro?.name || erro), cadeia };
    await res.body?.cancel();
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      cadeia.push(`${res.status} → ${res.headers.get('location')}`);
      atual = new URL(res.headers.get('location'), atual).href;
      continue;
    }
    return { status: res.status, final: atual, cadeia };
  }
  return { status: 0, erro: 'redirecionamentos demais', cadeia };
}

async function emParalelo(itens, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(CONC, itens.length) }, async () => {
    while (i < itens.length) { const k = i++; await fn(itens[k]); }
  }));
}

async function principal() {
  let cdxJson = [];
  let origemCdx = 'Internet Archive (CDX)';
  try {
    if (process.env.LEGADOS_CDX_ARQUIVO) cdxJson = JSON.parse(await readFile(process.env.LEGADOS_CDX_ARQUIVO, 'utf8'));
    else {
      const r = await fetch(CDX, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(90000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const txt = await r.text();
      cdxJson = txt.trim() ? JSON.parse(txt) : [];
    }
  } catch (e) { origemCdx += ` indisponível (${e.message})`; }
  const mapa = caminhosDoCdx(cdxJson);
  let extras = 0;
  if (process.env.LEGADOS_EXTRA) {
    try {
      for (const l of (await readFile(process.env.LEGADOS_EXTRA, 'utf8')).split(/\r?\n/)) {
        const s = l.trim(); if (!s || s.startsWith('#')) continue;
        const c = normalizar(s); if (c && !mapa.has(c)) { mapa.set(c, 'lista'); extras++; }
      }
    } catch (e) { console.warn('LEGADOS_EXTRA ilegível:', e.message); }
  }
  const caminhos = [...mapa.keys()].sort().slice(0, MAX);
  const quebrados = [];
  const longos = [];
  const removidos = [];
  await emParalelo(caminhos, async (c) => {
    const r = await pedir(BASE + c);
    if (r.status === 200) { if (r.cadeia.length > 1) longos.push({ c, r }); return; }
    if (r.status === 410) { removidos.push({ c, r, ano: mapa.get(c) }); return; }
    quebrados.push({ c, r, ano: mapa.get(c) });
  });
  removidos.sort((a, b) => a.c.localeCompare(b.c));
  quebrados.sort((a, b) => a.c.localeCompare(b.c));
  longos.sort((a, b) => a.c.localeCompare(b.c));
  const L = [];
  L.push('## Links legados (LNK-004)', '');
  L.push(`Endereços que o domínio já teve (${origemCdx}: ${mapa.size - extras} caminhos${extras ? `; lista extra: ${extras}` : ''}), testados em ${BASE}: ${caminhos.length}${mapa.size > MAX ? ` (limite ${MAX})` : ''}. Quebrados: ${quebrados.length}. Removidos de propósito (410): ${removidos.length}. Redirecionamento em mais de um salto: ${longos.length}.`, '');
  if (quebrados.length) {
    L.push('### Quebrados (criar 301 para a página atual equivalente)', '', '| Caminho | Última captura | Resultado |', '|---|---|---|');
    for (const q of quebrados) L.push(`| \`${q.c}\` | ${q.ano} | ${q.r.status || q.r.erro}${q.r.cadeia.length ? ` após ${q.r.cadeia.join(', ')}` : ''} |`);
    L.push('');
  }
  if (removidos.length) {
    L.push('### Removidos de propósito (410, sem página equivalente; não é falha)', '');
    for (const x of removidos) L.push(`- \`${x.c}\` (última captura ${x.ano})`);
    L.push('');
  }
  if (longos.length) {
    L.push('### Avisos: cadeia de redirecionamento', '');
    for (const x of longos.slice(0, 50)) L.push(`- \`${x.c}\`: ${x.r.cadeia.join(', ')}`);
    L.push('');
  }
  const md = L.join('\n');
  await writeFile(SAIDA, md + '\n');
  console.log(md);
  return quebrados.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const n = await principal();
  process.exit(n ? 1 : 0);
}
