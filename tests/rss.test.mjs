// NEW-001: feeds RSS geral e por cluster (funções puras de src/lib/rss-feed.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esc, feedPath, montarItens, clustersComConteudo, montarXml } from '../src/lib/rss-feed.js';

const base = 'https://exemplo.test';
const posts = [
  { id: 'a', data: { title: 'A', description: 'd & a', pubDate: new Date('2026-01-01'), cluster: 'direito-ambiental' } },
  { id: 'b', data: { title: 'B', h1: 'B <h1>', description: 'd', pubDate: new Date('2026-03-01'), updatedDate: new Date('2026-06-01'), cluster: 'inventario-e-patrimonio' } },
  { id: 'c', data: { title: 'C', description: 'd', pubDate: new Date('2026-02-01') } },
];
const guias = [{ id: 'g', data: { title: 'G', description: 'd', updatedDate: new Date('2026-05-01'), cluster: 'direito-ambiental' } }];

test('feed geral: todas as entradas, da mais recente para a mais antiga', () => {
  const itens = montarItens({ base, posts, guias });
  assert.deepEqual(itens.map((i) => i.url), [
    `${base}/blog/b/`, `${base}/guias/g/`, `${base}/blog/c/`, `${base}/blog/a/`,
  ]);
});

test('feed por cluster: só as entradas do cluster', () => {
  const itens = montarItens({ base, posts, guias, cluster: 'direito-ambiental' });
  assert.deepEqual(itens.map((i) => i.url), [`${base}/guias/g/`, `${base}/blog/a/`]);
  assert.deepEqual(itens.map((i) => i.categoria), ['Guia', 'Artigo']);
});

test('clusters com conteúdo: sem duplicatas e sem entradas sem cluster', () => {
  assert.deepEqual(clustersComConteudo(posts, guias), ['direito-ambiental', 'inventario-e-patrimonio']);
  assert.equal(feedPath('direito-ambiental'), '/rss/direito-ambiental.xml');
});

test('XML: escapa texto, traz atom:link self e pubDate', () => {
  const xml = montarXml({ titulo: 'T & T', link: `${base}/`, descricao: 'x', self: `${base}/rss/x.xml`, itens: montarItens({ base, posts, guias }) });
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<title>T &amp; T<\/title>/);
  assert.match(xml, /<title>B &lt;h1&gt;<\/title>/);
  assert.match(xml, /<atom:link href="https:\/\/exemplo.test\/rss\/x.xml" rel="self"/);
  assert.match(xml, /<pubDate>Mon, 01 Jun 2026 00:00:00 GMT<\/pubDate>/);
  assert.equal((xml.match(/<item>/g) || []).length, 4);
  assert.equal(esc('"<&>'), '&quot;&lt;&amp;&gt;');
});
