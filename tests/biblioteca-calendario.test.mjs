// Testes da biblioteca de legislação (OBR-001) e do calendário regulatório (OBR-004).
// Não acessam a internet: a biblioteca é testada num projeto mínimo em diretório temporário.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  montarBiblioteca, linkDaNorma, artigoCoberto, alteracoesDaNorma, areaDaPagina, AREAS, AREA_FERRAMENTA,
} from '../src/lib/biblioteca-legislacao.js';
import { ehOficial } from '../src/lib/registro-fontes.js';

const lerJson = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8'));

test('artigoCoberto: igualdade, letra e faixa', () => {
  assert.ok(artigoCoberto('138', '138'));
  assert.ok(artigoCoberto('165-a', '165-A'));
  assert.ok(!artigoCoberto('165', '165-A'));
  assert.ok(artigoCoberto('757 a 802', '786'));
  assert.ok(!artigoCoberto('757 a 780', '786'));
});

test('linkDaNorma: só texto oficial da norma', () => {
  const lei = { chave: 'Lei 9430', rotulo: 'Lei 9.430/1996' };
  const ctn = { chave: 'CTN (Lei 5.172/1966)', rotulo: 'CTN (Lei 5.172/1966)' };
  assert.equal(linkDaNorma({ url: 'https://www.planalto.gov.br/ccivil_03/leis/L9430compilada.htm', normaDoRotulo: true }, lei), 'https://www.planalto.gov.br/ccivil_03/leis/L9430compilada.htm');
  assert.ok(linkDaNorma({ url: 'https://www.planalto.gov.br/ccivil_03/leis/l5172compilado.htm', normaDoRotulo: true }, ctn));
  // Planalto com outro número (ex.: lei que revogou o artigo) não vale como texto da norma
  assert.equal(linkDaNorma({ url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp227.htm', normaDoRotulo: true }, lei), null);
  // domínio não oficial, notícia, página inicial de órgão
  assert.equal(linkDaNorma({ url: 'https://www.exemplo.com.br/lei-9430', normaDoRotulo: true }, lei), null);
  assert.equal(linkDaNorma({ url: 'https://noticias.stf.jus.br/?p=1', normaDoRotulo: true }, lei), null);
  assert.equal(linkDaNorma({ url: 'https://www.gov.br/antaq/', normaDoRotulo: true }, { chave: 'Resolução ANTAQ 62', rotulo: 'Resolução Antaq 62/2021' }), null);
  // ato da Receita: vale com a norma no texto do link, se ele citar só uma norma
  const ins = { chave: 'IN SRF 680', rotulo: 'IN SRF 680/2006' };
  const rfb = { url: 'https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=15618', normaDoRotulo: true };
  assert.ok(linkDaNorma(rfb, ins, 1));
  assert.equal(linkDaNorma(rfb, ins, 2), null);
});

test('alteracoesDaNorma: selo só quando um artigo citado foi alterado', () => {
  const lista = [{ id: 'ctn-art-138', diploma: '\\bCTN\\b|5\\.172', artigos: ['138'], alteracao: 'alterado', por: 'LC 236/2026', data: '2026-09-04', fonte: 'https://www.planalto.gov.br/x', conferido: '2026-11-28' }];
  const ctn = { chave: 'CTN (Lei 5.172/1966)', rotulo: 'CTN (Lei 5.172/1966)' };
  assert.deepEqual(alteracoesDaNorma(ctn, ['138', '150'], lista).map((x) => x.id), ['ctn-art-138']);
  assert.deepEqual(alteracoesDaNorma(ctn, ['150'], lista), []);
  assert.deepEqual(alteracoesDaNorma({ chave: 'Lei 9430', rotulo: 'Lei 9.430/1996' }, ['138'], lista), []);
});

test('montarBiblioteca: agrupa por área, liga ao texto oficial, lista páginas e marca alteração', async () => {
  const raiz = await mkdtemp(join(tmpdir(), 'bib-'));
  await mkdir(join(raiz, 'src/content/blog'), { recursive: true });
  await mkdir(join(raiz, 'src/content/guias'), { recursive: true });
  await mkdir(join(raiz, 'src/pages/ferramentas/calculadora-de-itcmd-sp'), { recursive: true });
  const DL = 'https://www.planalto.gov.br/ccivil_03/decreto-lei/del1455.htm';
  const CTN = 'https://www.planalto.gov.br/ccivil_03/leis/l5172compilado.htm';
  await writeFile(join(raiz, 'src/content/blog/a.md'), `---\ntitle: "A | Corrêa Lima"\nh1: "Artigo A"\ncluster: "direito-aduaneiro-tributario"\n---\n\nO [Decreto-Lei nº 1.455/1976](${DL}), art. 23, e a denúncia espontânea do art. 138 do [CTN](${CTN}).\n\nVer [notícia](https://noticias.stf.jus.br/?p=1) sobre a Constituição Federal.\n`);
  await writeFile(join(raiz, 'src/content/guias/g.md'), `---\ntitle: "Guia G"\ncluster: "inventario-e-patrimonio"\n---\n\nO art. 1.829 do Código Civil e a Lei 99.999/2020.\n`);
  await writeFile(join(raiz, 'src/pages/ferramentas/calculadora-de-itcmd-sp/index.astro'), "<ToolLayout title=\"Calculadora X\" fontes={[\n  { label: 'Decreto-Lei 1.455/1976, art. 23 (Planalto)', href: '" + DL + "' },\n]} />\n");
  const normasAlteradas = [{ id: 'ctn-art-138', diploma: '\\bCTN\\b|5\\.172', artigos: ['138'], alteracao: 'alterado', por: 'LC 236/2026', data: '2026-09-04', fonte: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp236.htm', conferido: '2026-11-28' }];
  const bib = await montarBiblioteca({ raiz, normasAlteradas });
  assert.equal(bib.totalPaginas, 3);
  const area = (id) => bib.areas.find((a) => a.id === id);
  const adu = area('aduaneiro');
  const dl = adu.normas.find((n) => n.rotulo === 'Decreto-Lei 1.455/1976');
  assert.equal(dl.url, DL);
  assert.deepEqual(dl.paginas, [{ href: '/blog/a/', titulo: 'Artigo A' }]);
  const ctn = adu.normas.find((n) => n.chave === 'CTN (Lei 5.172/1966)');
  assert.equal(ctn.url, CTN);
  assert.equal(ctn.alteracoes.length, 1);
  assert.equal(ctn.alteracoes[0].por, 'LC 236/2026');
  // a notícia do STF não vira link da Constituição
  const cf = adu.normas.find((n) => n.rotulo === 'Constituição Federal');
  assert.ok(!cf || cf.url === null);
  // a ferramenta de ITCMD fica em sucessões, com o título da página
  const suc = area('sucessoes');
  assert.deepEqual(suc.normas.find((n) => n.rotulo === 'Decreto-Lei 1.455/1976').paginas, [{ href: '/ferramentas/calculadora-de-itcmd-sp/', titulo: 'Calculadora X' }]);
  // norma sem URL oficial conhecida aparece sem link
  const semUrl = suc.normas.find((n) => n.rotulo === 'Lei 99.999/2020');
  assert.equal(semUrl.url, null);
  assert.deepEqual(semUrl.paginas, [{ href: '/guias/g/', titulo: 'Guia G' }]);
  // todos os links da biblioteca são oficiais
  for (const a of bib.areas) for (const n of a.normas) if (n.url) assert.ok(ehOficial(n.url), n.url);
});

test('áreas: ferramentas e núcleos mapeados para áreas existentes', async () => {
  const ids = new Set(AREAS.map((a) => a.id));
  for (const [slug, a] of Object.entries(AREA_FERRAMENTA)) assert.ok(ids.has(a), slug);
  assert.equal(areaDaPagina({ colecao: 'blog', cluster: 'direito-internacional' }), 'internacional');
  assert.equal(areaDaPagina({ colecao: 'ferramentas', url: '/ferramentas/calculadora-de-demurrage/' }), 'maritimo');
  // as âncoras usadas nas páginas de área existem na biblioteca
  const pillar = await readFile(new URL('../src/components/PillarPage.astro', import.meta.url), 'utf8');
  const mapa = pillar.match(/const ancoraLegislacao[^{]*\{([\s\S]*?)\};/)[1];
  for (const m of mapa.matchAll(/'([\w-]+)':\s*'([\w-]+)'/g)) {
    assert.ok(ids.has(m[2]), m[1]);
    assert.equal(AREAS.find((a) => a.id === m[2]).nucleos.includes(m[1]), true, m[1]);
  }
});

test('calendário regulatório: todo item tem data, fonte oficial e data de conferência', async () => {
  const { itens } = await lerJson('../src/data/calendario-regulatorio.json');
  assert.ok(itens.length >= 1);
  const ids = new Set();
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  for (const i of itens) {
    assert.ok(i.id && !ids.has(i.id), `id único: ${i.id}`); ids.add(i.id);
    assert.match(i.data, iso, i.id);
    if (i.fim) { assert.match(i.fim, iso, i.id); assert.ok(i.fim >= i.data, i.id); }
    assert.ok(i.titulo && i.oque && i.periodo, i.id);
    assert.ok(Array.isArray(i.fontes) && i.fontes.length, `fonte: ${i.id}`);
    for (const f of i.fontes) {
      assert.ok(f.rotulo, i.id);
      assert.ok(ehOficial(f.url) && f.url.startsWith('https://'), `fonte oficial: ${i.id} ${f.url}`);
    }
    assert.match(i.conferido || '', iso, `conferido: ${i.id}`);
    assert.ok(new Date(i.conferido) <= new Date(), `conferência no futuro: ${i.id}`);
    // não promete resultado nem usa linguagem de captação
    assert.doesNotMatch(i.oque, /garant|melhor escrit|consulte-nos|ligue/i, i.id);
  }
  const datas = itens.map((i) => i.data);
  assert.deepEqual(datas, [...datas].sort(), 'itens em ordem de data');
});
