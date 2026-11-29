#!/usr/bin/env node
/**
 * Dados de campo do PageSpeed Insights / CrUX (OBR-011).
 *
 * Consulta a API pública do PageSpeed Insights (v5, estratégia mobile, sem chave) para três
 * páginas (home, um artigo, uma ferramenta) e registra o p75 de LCP, INP e CLS dos usuários
 * reais (Chrome UX Report, 28 dias). Quando a URL não tem amostra no CrUX, registra
 * "sem amostra" e, se houver, mostra o dado da origem inteira à parte. A nota de laboratório
 * (Lighthouse) vem junto só como referência.
 *
 * Sem chave, a cota é compartilhada e pode estar esgotada (HTTP 429): nesse caso o relatório
 * diz isso e o passo segue. Nenhum segredo é usado.
 *
 * Variáveis de ambiente (opcionais):
 *   PSI_BASE        origem do site (padrão https://correalimaadvocacia.com.br)
 *   PSI_PAGINAS     caminhos separados por vírgula (padrão: /, um artigo, uma ferramenta)
 *   PSI_RELATORIO   relatório Markdown (padrão pagespeed-relatorio.md)
 *   PSI_FIXTURES    diretório com respostas de exemplo (<n>.json, na ordem das páginas);
 *                   quando definido, nada é baixado (usado nos testes)
 *   PSI_TIMEOUT_MS  tempo máximo por pedido (padrão 90000)
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PAGINAS_PADRAO = ['/', '/blog/herdeiro-no-exterior-como-receber-heranca/', '/ferramentas/calculadora-de-demurrage/'];
const API = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed';

const METRICAS = [
  ['LARGEST_CONTENTFUL_PAINT_MS', 'LCP', (v) => `${(v / 1000).toFixed(1).replace('.', ',')} s`],
  ['INTERACTION_TO_NEXT_PAINT', 'INP', (v) => `${v} ms`],
  ['CUMULATIVE_LAYOUT_SHIFT_SCORE', 'CLS', (v) => (v / 100).toFixed(2).replace('.', ',')],
];
const CAT = { FAST: 'bom', AVERAGE: 'precisa melhorar', SLOW: 'ruim' };

/** Extrai p75 de um bloco loadingExperience/originLoadingExperience. Devolve null se não houver amostra. */
export function lerCampo(bloco) {
  const m = bloco?.metrics;
  if (!m || !Object.keys(m).length) return null;
  const out = {};
  for (const [chave, nome, fmt] of METRICAS) {
    const x = m[chave];
    out[nome] = x && x.percentile != null ? `${fmt(x.percentile)} (${CAT[x.category] ?? x.category ?? '?'})` : 'sem amostra';
  }
  return out;
}

/** Analisa uma resposta da API (objeto JSON). */
export function analisar(json) {
  if (json?.error?.code === 429) return { erro: 'HTTP 429 (cota da API sem chave esgotada)' };
  if (json?.error) return { erro: `HTTP ${json.error.code}: ${json.error.status || ''} ${String(json.error.message || '').slice(0, 120)}`.trim() };
  const le = json?.loadingExperience;
  const fallback = !!le?.origin_fallback; // a API devolve a origem no lugar da URL sem amostra
  const pagina = fallback ? null : lerCampo(le);
  const origem = lerCampo(json?.originLoadingExperience) ?? (fallback ? lerCampo(le) : null);
  const score = json?.lighthouseResult?.categories?.performance?.score;
  return { pagina, origem, lab: score == null ? null : Math.round(score * 100) };
}

export function markdown(linhas, hoje) {
  const l = [`## PageSpeed: dados de campo (CrUX, mobile, p75 de 28 dias) — ${hoje}`, ''];
  l.push('| Página | LCP | INP | CLS | Lab (Lighthouse) |', '|---|---|---|---|---|');
  let origem = null;
  for (const r of linhas) {
    if (r.erro) {
      l.push(`| ${r.caminho} | falhou: ${r.erro.replace(/\|/g, '/')} | | | |`);
      continue;
    }
    origem ??= r.origem;
    const p = r.pagina;
    l.push(p ? `| ${r.caminho} | ${p.LCP} | ${p.INP} | ${p.CLS} | ${r.lab ?? '—'} |` : `| ${r.caminho} | sem amostra | sem amostra | sem amostra | ${r.lab ?? '—'} |`);
  }
  l.push('');
  if (origem) l.push(`Origem inteira: LCP ${origem.LCP}, INP ${origem.INP}, CLS ${origem.CLS}.`, '');
  else if (linhas.some((r) => !r.erro)) l.push('Origem inteira: sem amostra no CrUX.', '');
  if (linhas.every((r) => r.erro)) l.push('A API sem chave não respondeu (a cota anônima é compartilhada e costuma estar esgotada). Conferir à mão em https://pagespeed.web.dev/ se for preciso.', '');
  l.push('"Sem amostra" quer dizer que o Chrome UX Report não tem visitas suficientes dessa URL nos últimos 28 dias; não é erro do site.', '');
  return l.join('\n');
}

export async function executar({ base, paginas, buscarJson }) {
  const linhas = [];
  for (const [i, caminho] of paginas.entries()) {
    try {
      const json = await buscarJson(`${base}${caminho}`, i);
      linhas.push({ caminho, ...analisar(json) });
    } catch (e) {
      linhas.push({ caminho, erro: e.message });
    }
  }
  return linhas;
}

async function main() {
  const base = (process.env.PSI_BASE || 'https://correalimaadvocacia.com.br').replace(/\/$/, '');
  const paginas = process.env.PSI_PAGINAS ? process.env.PSI_PAGINAS.split(',').map((s) => s.trim()) : PAGINAS_PADRAO;
  const fixtures = process.env.PSI_FIXTURES;
  const timeoutMs = Number(process.env.PSI_TIMEOUT_MS || 90000);
  const buscarJson = fixtures
    ? async (_u, i) => JSON.parse(await readFile(join(fixtures, `${i}.json`), 'utf8'))
    : async (u) => {
        const q = new URLSearchParams({ url: u, strategy: 'mobile', category: 'performance' });
        const r = await fetch(`${API}?${q}`, { signal: AbortSignal.timeout(timeoutMs) });
        return r.json();
      };
  const linhas = await executar({ base, paginas, buscarJson });
  const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const md = markdown(linhas, hoje);
  await writeFile(process.env.PSI_RELATORIO || 'pagespeed-relatorio.md', md + '\n');
  console.log(md);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main().catch((e) => console.error(e));
