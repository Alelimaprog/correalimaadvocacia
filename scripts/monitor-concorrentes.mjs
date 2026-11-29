#!/usr/bin/env node
/**
 * Monitor de concorrentes (OBR-008).
 *
 * Lê os domínios de scripts/concorrentes.txt (um por linha, # para comentário), procura os
 * sitemaps públicos de cada um (linhas "Sitemap:" do robots.txt; se não houver, tenta
 * /sitemap.xml, /sitemap_index.xml e /wp-sitemap.xml), lê os <loc> (seguindo índices de
 * sitemap) e compara com o estado da execução anterior. O relatório lista as URLs que
 * apareceram desde então. Não abre as páginas: só lê robots.txt e sitemaps, em sequência,
 * com pausa entre pedidos ao mesmo domínio e limite de sitemaps por domínio.
 *
 * Estado: JSON { versao, dominios: { "<domínio>": { atualizado, urls: { "<url>": "AAAA-MM-DD" } } } }
 * com a data em que cada URL foi vista pela primeira vez. URLs nunca são apagadas do estado
 * (assim um sitemap parcial não gera "novidades" falsas na execução seguinte). Na primeira
 * execução de um domínio, o relatório só registra a linha de base. Se o domínio falhar, o
 * estado anterior dele é mantido.
 *
 * Variáveis de ambiente (opcionais):
 *   CONCORRENTES_LISTA       arquivo de domínios (padrão scripts/concorrentes.txt)
 *   CONCORRENTES_ESTADO      arquivo de estado lido e regravado (padrão concorrentes-estado.json)
 *   CONCORRENTES_RELATORIO   relatório Markdown (padrão concorrentes-relatorio.md)
 *   CONCORRENTES_HOJE        data de referência AAAA-MM-DD (padrão: hoje, fuso de Brasília)
 *   CONCORRENTES_TIMEOUT_MS  tempo máximo por pedido (padrão 20000)
 *   CONCORRENTES_PAUSA_MS    pausa entre pedidos ao mesmo domínio (padrão 1000)
 *
 * Sai sempre com 0 (falhas viram avisos no relatório). Só usa módulos nativos do Node (>= 20).
 */
import { readFile, writeFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const UA = 'Mozilla/5.0 (compatible; MonitorSitemaps/1.0)';
const MAX_SITEMAPS = 40; // por domínio
const MAX_URLS = 30000; // por domínio
const MAX_LISTA = 20; // URLs novas mostradas por domínio no relatório

export function lerLista(texto) {
  return String(texto)
    .split(/\r?\n/)
    .map((l) => l.replace(/#.*/, '').trim().toLowerCase())
    .filter(Boolean)
    .map((l) => l.replace(/^https?:\/\//, '').replace(/\/.*$/, ''));
}

export function sitemapsDoRobots(texto) {
  return [...String(texto).matchAll(/^\s*sitemap\s*:\s*(\S+)/gim)].map((m) => m[1]);
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const dec = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(amp|lt|gt|quot|apos);/g, (_, n) => ENT[n]).trim();

/** Lê um sitemap XML: devolve { tipo: 'indice'|'urls', locs: [] }. */
export function lerSitemap(xml) {
  const s = String(xml);
  const indice = /<sitemapindex[\s>]/i.test(s);
  const bloco = indice ? 'sitemap' : 'url';
  const locs = [];
  const re = new RegExp(`<${bloco}\\b[^>]*>([\\s\\S]*?)</${bloco}>`, 'gi');
  for (const m of s.matchAll(re)) {
    const loc = m[1].match(/<loc>([\s\S]*?)<\/loc>/i);
    if (loc) locs.push(dec(loc[1]));
  }
  return { tipo: indice ? 'indice' : 'urls', locs };
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/** Busca padrão: { status, texto } ou lança erro. */
export async function buscarHttp(url, { timeoutMs = 20000 } = {}) {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/xml,text/xml,text/plain,*/*' }, redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) });
  let buf = Buffer.from(await r.arrayBuffer());
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = gunzipSync(buf);
  return { status: r.status, texto: buf.toString('utf8') };
}

/** Coleta as URLs dos sitemaps de um domínio. */
export async function coletarDominio(dominio, { buscar, pausaMs = 0 }) {
  const base = `https://${dominio}`;
  const avisos = [];
  let fila = [];
  try {
    const r = await buscar(`${base}/robots.txt`);
    if (r.status === 200) fila = sitemapsDoRobots(r.texto);
  } catch (e) {
    avisos.push(`robots.txt: ${e.message}`);
  }
  const declarados = fila.length > 0;
  const padroes = new Set([`${base}/sitemap.xml`, `${base}/sitemap_index.xml`, `${base}/wp-sitemap.xml`]);
  if (!declarados) fila = [...padroes];
  const vistos = new Set();
  const urls = new Set();
  let lidos = 0;
  let parcial = false;
  while (fila.length) {
    const sm = fila.shift();
    if (vistos.has(sm)) continue;
    if (lidos >= MAX_SITEMAPS) { parcial = true; break; }
    vistos.add(sm);
    if (pausaMs) await espera(pausaMs);
    let r;
    try {
      r = await buscar(sm);
    } catch (e) {
      avisos.push(`${sm}: ${e.message}`);
      continue;
    }
    if (r.status !== 200) {
      if (declarados) avisos.push(`${sm}: HTTP ${r.status}`);
      continue;
    }
    const { tipo, locs } = lerSitemap(r.texto);
    if (!locs.length && !/<(urlset|sitemapindex)[\s>]/i.test(r.texto)) continue; // não é sitemap
    lidos++;
    if (tipo === 'indice') fila.push(...locs);
    else for (const u of locs) { if (urls.size >= MAX_URLS) { parcial = true; break; } urls.add(u); }
    // Achou um sitemap pelos caminhos padrão: não tenta os outros.
    if (!declarados && padroes.has(sm)) fila = fila.filter((f) => !padroes.has(f));
  }
  return { ok: lidos > 0, urls: [...urls], sitemaps: lidos, parcial, avisos };
}

/** Compara a coleta com o estado anterior. Função pura. */
export function comparar(anterior, coletas, hoje) {
  const estado = { versao: 1, dominios: { ...(anterior?.dominios ?? {}) } };
  const resultado = [];
  for (const [dominio, c] of Object.entries(coletas)) {
    const prev = anterior?.dominios?.[dominio];
    if (!c.ok) {
      resultado.push({ dominio, situacao: 'falhou', avisos: c.avisos, novas: [] });
      continue;
    }
    const urls = { ...(prev?.urls ?? {}) };
    const novas = [];
    for (const u of c.urls) if (!(u in urls)) { urls[u] = hoje; if (prev) novas.push(u); }
    estado.dominios[dominio] = { atualizado: hoje, urls };
    resultado.push({ dominio, situacao: prev ? 'comparado' : 'linha de base', total: c.urls.length, novas: novas.sort(), parcial: c.parcial, avisos: c.avisos, desde: prev?.atualizado });
  }
  return { estado, resultado };
}

export function markdown(resultado, hoje) {
  const l = [`## Concorrentes: páginas novas nos sitemaps (${hoje})`, ''];
  const comNovas = resultado.filter((r) => r.novas.length);
  const base = resultado.filter((r) => r.situacao === 'linha de base');
  const falhas = resultado.filter((r) => r.situacao === 'falhou');
  l.push(`${resultado.length} domínios: ${comNovas.length} com URLs novas, ${base.length} em linha de base (primeira leitura), ${falhas.length} sem sitemap legível. Só leitura de robots.txt e sitemaps públicos; nenhuma página foi aberta.`, '');
  if (comNovas.length) {
    for (const r of comNovas) {
      l.push(`### ${r.dominio}: ${r.novas.length} nova(s) desde ${r.desde}${r.parcial ? ' (leitura parcial: algumas podem ser antigas que entraram no recorte agora)' : ''}`, '');
      for (const u of r.novas.slice(0, MAX_LISTA)) l.push(`- ${u}`);
      if (r.novas.length > MAX_LISTA) l.push(`- … e mais ${r.novas.length - MAX_LISTA}`);
      l.push('');
    }
  } else if (resultado.some((r) => r.situacao === 'comparado')) {
    l.push('Nenhuma URL nova desde a última leitura.', '');
  }
  if (base.length) l.push(`Linha de base: ${base.map((r) => `${r.dominio} (${r.total})`).join(', ')}.`, '');
  const parciais = resultado.filter((r) => r.parcial);
  if (parciais.length) l.push(`Leitura parcial (limite de ${MAX_SITEMAPS} sitemaps ou ${MAX_URLS} URLs): ${parciais.map((r) => r.dominio).join(', ')}.`, '');
  if (falhas.length) {
    l.push('<details><summary>Sem sitemap legível</summary>', '');
    for (const r of falhas) l.push(`- ${r.dominio}${r.avisos.length ? `: ${r.avisos.slice(0, 2).join('; ')}` : ''}`);
    l.push('', '</details>', '');
  }
  return l.join('\n');
}

function diaBrasilia() {
  return new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
}

export async function executar({ dominios, anterior, hoje, buscar, pausaMs = 0, concorrencia = 4 }) {
  const coletas = {};
  const fila = [...dominios];
  await Promise.all(
    Array.from({ length: Math.min(concorrencia, fila.length) }, async () => {
      while (fila.length) {
        const d = fila.shift();
        try {
          coletas[d] = await coletarDominio(d, { buscar, pausaMs });
        } catch (e) {
          coletas[d] = { ok: false, urls: [], avisos: [e.message] };
        }
      }
    }),
  );
  const ordenado = Object.fromEntries(dominios.map((d) => [d, coletas[d]]));
  return comparar(anterior, ordenado, hoje);
}

async function main() {
  const lista = process.env.CONCORRENTES_LISTA || join(AQUI, 'concorrentes.txt');
  const arqEstado = process.env.CONCORRENTES_ESTADO || 'concorrentes-estado.json';
  const arqRel = process.env.CONCORRENTES_RELATORIO || 'concorrentes-relatorio.md';
  const hoje = process.env.CONCORRENTES_HOJE || diaBrasilia();
  const timeoutMs = Number(process.env.CONCORRENTES_TIMEOUT_MS || 20000);
  const pausaMs = Number(process.env.CONCORRENTES_PAUSA_MS ?? 1000);
  const dominios = lerLista(await readFile(lista, 'utf8'));
  let anterior = null;
  try {
    anterior = JSON.parse(await readFile(arqEstado, 'utf8'));
  } catch {
    /* primeira execução */
  }
  const { estado, resultado } = await executar({ dominios, anterior, hoje, pausaMs, buscar: (u) => buscarHttp(u, { timeoutMs }) });
  await writeFile(arqEstado, JSON.stringify(estado));
  const md = markdown(resultado, hoje);
  await writeFile(arqRel, md + '\n');
  console.log(md);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e);
    process.exitCode = 0;
  });
}
