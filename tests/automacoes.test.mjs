// Testes das automações do relatório semanal (RAD-001 radar, RAD-002 detector).
// Não acessam a internet: o radar lê os exemplos de tests/fixtures/radar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { citacoes, analisaTexto, detectar, markdown as mdDetector } from '../scripts/conteudo-desatualizado.mjs';
import { radar, markdown as mdRadar, lerRfbHtml, lerRss, lerPloneJson } from '../scripts/radar.mjs';

const { normas } = JSON.parse(await readFile(new URL('../src/data/normas-alteradas.json', import.meta.url), 'utf8'));
const ids = (t) => citacoes(t, normas).map((c) => c.norma.id).sort();

test('normas-alteradas: só dispositivos conferidos; art. 173 do CTN fora da lista', () => {
  for (const n of normas) {
    assert.match(n.data, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(n.fonte, /^https:\/\/(www\.planalto\.gov\.br|atos\.cnj\.jus\.br)\//);
    assert.ok(n.artigos.length);
  }
  assert.ok(!normas.some((n) => n.artigos.includes('173')));
});

test('detector reconhece citações nas formas usuais', () => {
  assert.deepEqual(ids('A multa do art. 84 da MP nº 2.158-35/2001 foi revogada.'), ['mp-2158-35-art-84']);
  assert.deepEqual(ids('Ver Lei 10.833/2003, art. 69.'), ['lei-10833-art-69']);
  assert.deepEqual(ids('Os arts. 150 e 174 do CTN tratam de decadência e prescrição.'), ['ctn-art-150', 'ctn-art-174']);
  assert.deepEqual(ids('Prazo do § 4º do art. 150 do Código Tributário Nacional.'), ['ctn-art-150']);
  assert.deepEqual(ids('[Lei 10.833](https://www.planalto.gov.br/ccivil_03/leis/2003/l10.833.htm), art. 69'), ['lei-10833-art-69']);
});

test('detector não confunde outras normas', () => {
  assert.deepEqual(ids('O art. 150, VI, da CF trata de imunidade.'), []);
  assert.deepEqual(ids('O Decreto nº 70.235/1972 (art. 173) foi alterado.'), []);
  assert.deepEqual(ids('As sanções do art. 76 da Lei 10.833/2003 dependem de processo.'), []);
  assert.deepEqual(ids('O art. 84 do Decreto 6.759/2009 e a MP 2.158-35/2001 em outro contexto.'), []);
});

test('detector: antigos, citações e texto revisto depois da norma é ignorado', async () => {
  const raiz = await mkdtemp(join(tmpdir(), 'det-'));
  await mkdir(join(raiz, 'blog'));
  await mkdir(join(raiz, 'guias'));
  await writeFile(join(raiz, 'blog', 'antigo.md'), '---\ntitle: "Antigo"\npubDate: 2025-01-10\n---\n\nTexto qualquer.\n');
  await writeFile(join(raiz, 'blog', 'cita.md'), '---\ntitle: "Cita"\npubDate: 2025-12-01\nupdatedDate: 2026-01-05\n---\n\nIntro.\n\nA multa do art. 84 da MP 2.158-35/2001 se aplica.\n');
  await writeFile(join(raiz, 'blog', 'revisto.md'), '---\ntitle: "Revisto"\npubDate: 2026-11-07\nupdatedDate: 2026-11-07\n---\n\nA LC 227/2026 revogou o art. 84 da MP 2.158-35/2001.\n');
  await writeFile(join(raiz, 'guias', 'guia.md'), '---\ntitle: "Guia"\nupdatedDate: 2026-08-01\n---\n\nConforme o CTN, art. 174, a prescrição se interrompe.\n');
  const res = await detectar({ raiz, normasArq: 'src/data/normas-alteradas.json', hoje: '2026-11-28' });
  assert.equal(res.total, 4);
  assert.deepEqual(res.antigos.map((x) => x.slug), ['antigo']);
  assert.deepEqual(res.porNorma.map((x) => `${x.slug}:${x.c.norma.id}:${x.c.linha}`).sort(), ['cita:mp-2158-35-art-84:9', 'guia:ctn-art-174:6']);
  const md = mdDetector(res);
  assert.match(md, /\(a\) Sem revisão há mais de 12 meses .*: 1/);
  assert.match(md, /\[Cita\]\(\/blog\/cita\/\)/);
  assert.doesNotMatch(md, /Revisto/);
});

test('detector: o artigo sobre a revogação (LC 227) é ignorado no conteúdo real', async () => {
  const res = await detectar({ hoje: '2026-11-28' });
  assert.ok(res.total > 100);
  assert.ok(!res.porNorma.some((x) => x.slug === 'multa-1-por-cento-erro-ncm-revogada-lc-227'));
  const src = await readFile('src/content/blog/multa-1-por-cento-erro-ncm-revogada-lc-227.md', 'utf8');
  assert.ok(analisaTexto(src, normas).citacoes.length > 0, 'o artigo cita as normas, mas foi revisto depois');
});

test('radar: leitores de cada formato', async () => {
  const dir = 'tests/fixtures/radar';
  const rfb = lerRfbHtml(await readFile(join(dir, 'rfb-noticias.html'), 'utf8'));
  assert.equal(rfb.length, 6);
  assert.equal(rfb[0].data, '2026-11-27');
  assert.match(rfb[0].descricao, /^As contribuições/);
  assert.deepEqual(rfb[1].tags, ['Institucional', 'RTC']);
  const rss = lerRss(await readFile(join(dir, 'siscomex-importacao.xml'), 'utf8'));
  assert.equal(rss.length, 2);
  assert.equal(rss[1].data, '2026-11-18');
  assert.match(rss[1].link, /importacao-no-2026-109$/);
  const antaq = lerPloneJson(await readFile(join(dir, 'antaq-search.json'), 'utf8'));
  assert.equal(antaq[0].data, '2026-11-26');
  assert.ok(antaq[0].tags.includes('Cruzeiros'));
});

test('radar: janela de 7 dias, palavras-chave e falha de fonte isolada', async () => {
  const res = await radar({ fixtures: 'tests/fixtures/radar', hoje: '2026-11-28', dias: 7 });
  const por = Object.fromEntries(res.porFonte.map((r) => [r.fonte.id, r]));
  assert.equal(res.desde, '2026-11-22');
  assert.deepEqual(por.rfb.itens.map((i) => i.palavras.join('+')), ['IBS', 'aduan', 'alfândega']);
  assert.equal(por['siscomex-importacao'].itens.length, 1);
  assert.deepEqual(por['siscomex-importacao'].itens[0].palavras, ['importação', 'DUIMP']);
  assert.equal(por['siscomex-exportacao'].itens.length, 0);
  assert.match(por['siscomex-sistemas'].erro, /nenhum item/);
  assert.equal(por.antaq.itens.length, 2);
  const md = mdRadar(res);
  assert.match(md, /itens com palavra-chave: 7/);
  assert.match(md, /Google Notícias — páginas oficiais.*\| 2 \| 2 \| 1 \| ok \|/); // RAD-001: rota alternativa ao gov.br
  assert.match(md, /Fila de leitura apenas/);
});
