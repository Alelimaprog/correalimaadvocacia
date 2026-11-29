// Testes do monitor de concorrentes (OBR-008), dos dados de campo do PageSpeed (OBR-011)
// e do uso do GitHub Actions (OBR-009). Não acessam a internet: tudo vem de fixtures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerLista, sitemapsDoRobots, lerSitemap, executar as executarConc, markdown as mdConc } from '../scripts/monitor-concorrentes.mjs';
import { analisar, executar as executarPsi, markdown as mdPsi } from '../scripts/pagespeed-campo.mjs';
import { somar, markdown as mdUso } from '../scripts/uso-actions.mjs';

const urlset = (urls) => `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${u}</loc><lastmod>2026-11-01</lastmod></url>`).join('')}</urlset>`;
const indice = (sms) => `<?xml version="1.0"?><sitemapindex>${sms.map((s) => `<sitemap><loc>${s}</loc></sitemap>`).join('')}</sitemapindex>`;

/** Servidor falso: mapa url -> texto (ou número = status). */
function falso(mapa, log = []) {
  return async (u) => {
    log.push(u);
    const v = mapa[u];
    if (v === undefined) return { status: 404, texto: '' };
    if (typeof v === 'number') return { status: v, texto: '' };
    if (v instanceof Error) throw v;
    return { status: 200, texto: v };
  };
}

test('concorrentes: lista, robots e sitemap', () => {
  assert.deepEqual(lerLista('# c\nExemplo.adv.br\n\nhttps://outro.com.br/blog # x\n'), ['exemplo.adv.br', 'outro.com.br']);
  assert.deepEqual(sitemapsDoRobots('User-agent: *\nDisallow: /wp-admin/\nSitemap: https://a.com/sitemap_index.xml\nsitemap:https://a.com/news.xml'), ['https://a.com/sitemap_index.xml', 'https://a.com/news.xml']);
  assert.deepEqual(lerSitemap(indice(['https://a.com/post-sitemap.xml'])), { tipo: 'indice', locs: ['https://a.com/post-sitemap.xml'] });
  assert.deepEqual(lerSitemap('<urlset><url><loc><![CDATA[https://a.com/?p=1&amp;x=2]]></loc></url></urlset>').locs, ['https://a.com/?p=1&x=2']);
});

test('concorrentes: linha de base, depois só as URLs novas; falha mantém o estado', async () => {
  const v1 = {
    'https://a.com/robots.txt': 'Sitemap: https://a.com/sitemap_index.xml',
    'https://a.com/sitemap_index.xml': indice(['https://a.com/post-sitemap.xml', 'https://a.com/page-sitemap.xml']),
    'https://a.com/post-sitemap.xml': urlset(['https://a.com/p1/', 'https://a.com/p2/']),
    'https://a.com/page-sitemap.xml': urlset(['https://a.com/contato/']),
    'https://b.com/robots.txt': 'User-agent: *',
    'https://b.com/sitemap.xml': urlset(['https://b.com/']),
    'https://c.com/robots.txt': new Error('ECONNRESET'),
  };
  const log = [];
  const r1 = await executarConc({ dominios: ['a.com', 'b.com', 'c.com'], anterior: null, hoje: '2026-11-02', buscar: falso(v1, log) });
  assert.deepEqual(r1.resultado.map((r) => r.situacao), ['linha de base', 'linha de base', 'falhou']);
  assert.equal(r1.resultado[0].total, 3);
  assert.equal(Object.keys(r1.estado.dominios['a.com'].urls).length, 3);
  assert.ok(!r1.estado.dominios['c.com']);
  // b.com: achou /sitemap.xml e não tentou os outros caminhos padrão.
  assert.ok(!log.includes('https://b.com/sitemap_index.xml'));
  assert.ok(!log.some((u) => u.includes('/p1/')), 'nunca abre páginas, só sitemaps');

  const v2 = {
    ...v1,
    'https://a.com/post-sitemap.xml': urlset(['https://a.com/p1/', 'https://a.com/p3-demurrage/']), // p2 saiu, p3 entrou
    'https://c.com/robots.txt': 'Sitemap: https://c.com/s.xml',
    'https://c.com/s.xml': urlset(['https://c.com/x/']),
  };
  const r2 = await executarConc({ dominios: ['a.com', 'b.com', 'c.com'], anterior: JSON.parse(JSON.stringify(r1.estado)), hoje: '2026-11-09', buscar: falso(v2) });
  const [a, b, c] = r2.resultado;
  assert.deepEqual(a.novas, ['https://a.com/p3-demurrage/']);
  assert.equal(a.desde, '2026-11-02');
  assert.deepEqual(b.novas, []);
  assert.equal(c.situacao, 'linha de base');
  // p2 continua no estado (não gera "nova" se voltar ao sitemap).
  assert.equal(r2.estado.dominios['a.com'].urls['https://a.com/p2/'], '2026-11-02');
  assert.equal(r2.estado.dominios['a.com'].urls['https://a.com/p3-demurrage/'], '2026-11-09');

  const md = mdConc(r2.resultado, '2026-11-09');
  assert.match(md, /### a\.com: 1 nova\(s\) desde 2026-11-02/);
  assert.match(md, /- https:\/\/a\.com\/p3-demurrage\//);
  assert.match(md, /Linha de base: c\.com \(1\)/);
});

test('concorrentes: falha de um domínio com estado anterior não apaga o estado', async () => {
  const anterior = { versao: 1, dominios: { 'a.com': { atualizado: '2026-11-02', urls: { 'https://a.com/': '2026-11-02' } } } };
  const r = await executarConc({ dominios: ['a.com'], anterior, hoje: '2026-11-09', buscar: falso({ 'https://a.com/robots.txt': 503 }) });
  assert.equal(r.resultado[0].situacao, 'falhou');
  assert.deepEqual(r.estado.dominios['a.com'], anterior.dominios['a.com']);
  assert.match(mdConc(r.resultado, '2026-11-09'), /Sem sitemap legível/);
});

const psiComCampo = {
  id: 'https://x.com/',
  loadingExperience: {
    id: 'https://x.com/',
    metrics: {
      LARGEST_CONTENTFUL_PAINT_MS: { percentile: 2140, category: 'FAST' },
      INTERACTION_TO_NEXT_PAINT: { percentile: 230, category: 'AVERAGE' },
      CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: 3, category: 'FAST' },
    },
  },
  originLoadingExperience: { id: 'https://x.com', metrics: { LARGEST_CONTENTFUL_PAINT_MS: { percentile: 2500, category: 'FAST' } } },
  lighthouseResult: { categories: { performance: { score: 0.91 } } },
};
const psiSemAmostra = { id: 'https://x.com/blog/a/', loadingExperience: { id: 'https://x.com/blog/a/' }, lighthouseResult: { categories: { performance: { score: 0.88 } } } };
const psiFallback = { loadingExperience: { id: 'https://x.com', origin_fallback: true, metrics: psiComCampo.originLoadingExperience.metrics }, lighthouseResult: { categories: { performance: { score: 0.8 } } } };
const psi429 = { error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: "Quota exceeded for quota metric 'Queries'" } };

test('pagespeed: p75 de campo, sem amostra, fallback de origem e cota esgotada', async () => {
  const a = analisar(psiComCampo);
  assert.deepEqual(a.pagina, { LCP: '2,1 s (bom)', INP: '230 ms (precisa melhorar)', CLS: '0,03 (bom)' });
  assert.equal(a.lab, 91);
  assert.equal(analisar(psiSemAmostra).pagina, null);
  const f = analisar(psiFallback);
  assert.equal(f.pagina, null, 'dado da origem não pode aparecer como se fosse da URL');
  assert.equal(f.origem.LCP, '2,5 s (bom)');
  assert.match(analisar(psi429).erro, /^HTTP 429/);

  const resp = [psiComCampo, psiSemAmostra, psi429];
  const linhas = await executarPsi({ base: 'https://x.com', paginas: ['/', '/blog/a/', '/ferramentas/f/'], buscarJson: async (_u, i) => resp[i] });
  const md = mdPsi(linhas, '2026-11-29');
  assert.match(md, /\| \/ \| 2,1 s \(bom\) \| 230 ms/);
  assert.match(md, /\| \/blog\/a\/ \| sem amostra \| sem amostra \| sem amostra \| 88 \|/);
  assert.match(md, /\| \/ferramentas\/f\/ \| falhou: HTTP 429/);
  assert.match(md, /Origem inteira: LCP 2,5 s/);
  const tudo429 = mdPsi(await executarPsi({ base: 'https://x.com', paginas: ['/'], buscarJson: async () => psi429 }), '2026-11-29');
  assert.match(tudo429, /cota anônima/);
});

test('uso do Actions: soma por workflow e checklist só na primeira semana', () => {
  const runs = [
    { name: 'Publicar', run_started_at: '2026-11-20T10:00:00Z', updated_at: '2026-11-20T10:06:00Z' },
    { name: 'Publicar', run_started_at: '2026-11-21T10:00:00Z', updated_at: '2026-11-21T10:04:30Z' },
    { name: 'Relatório semanal do site', run_started_at: '2026-11-23T09:17:00Z', updated_at: '2026-11-23T09:29:00Z' },
    { name: 'Em fila', run_started_at: '2026-11-23T09:17:00Z', updated_at: '2026-11-23T09:17:00Z' },
  ];
  const s = somar(runs);
  assert.equal(s.execucoes, 4);
  assert.equal(s.por.Publicar.execucoes, 2);
  assert.equal(s.por.Publicar.minutos, 10.5);
  assert.equal(s.total, 22.5);
  const md = mdUso(s, { hoje: '2026-12-07', desde: '2026-11-07' });
  assert.match(md, /repositório é público/);
  assert.match(md, /\| Publicar \| 2 \| 11 \|/);
  assert.match(md, /Checklist mensal de custos/);
  assert.doesNotMatch(mdUso(s, { hoje: '2026-11-29', desde: '2026-10-30' }), /Checklist mensal/);
});
