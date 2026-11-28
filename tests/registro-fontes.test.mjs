// Testes do registro de fontes (AUDX-026) e das entradas do CTN/LC 236 em normas-alteradas.json.
// Não acessam a internet: montam um projeto mínimo em diretório temporário.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  normasNoTexto, artigosNoTrecho, extraiPagina, ehOficial, montarRegistro,
  paraCsv, lerCsv, linhasManuais, markdownLacunas, COLUNAS,
} from '../scripts/registro-fontes.mjs';
import { citacoes } from '../scripts/conteudo-desatualizado.mjs';

test('normasNoTexto reconhece as formas usuais e unifica o mesmo diploma', () => {
  const r = normasNoTexto('Lei nº 9.430/1996, Lei 10.833, Decreto-Lei nº 37, de 18 de novembro de 1966, IN RFB nº 1.986/2020, LC 227/2026, MP 2.158-35/2001 e o CTN.');
  assert.deepEqual(r.map((x) => x.rotulo), ['Lei 9.430/1996', 'Lei 10.833', 'Decreto-Lei 37/1966', 'IN RFB 1.986/2020', 'LC 227/2026', 'MP 2.158-35/2001', 'CTN (Lei 5.172/1966)']);
  // "Código Tributário Nacional" e "Lei 5.172/1966" têm a mesma chave
  assert.equal(normasNoTexto('Código Tributário Nacional')[0].chave, normasNoTexto('Lei nº 5.172/1966')[0].chave);
  assert.equal(normasNoTexto('Lei 10.833/2003')[0].chave, normasNoTexto('Lei nº 10.833')[0].chave);
});

test('artigosNoTrecho lê artigos, faixas e letras', () => {
  assert.deepEqual(artigosNoTrecho(', arts. 1º a 5º e 8º'), ['1 a 5', '8']);
  assert.deepEqual(artigosNoTrecho(', arts. 165, 165-A e 168'), ['165', '165-A', '168']);
  assert.deepEqual(artigosNoTrecho(', art. 1.336'), ['1336']);
});

test('ehOficial aceita só domínios oficiais', () => {
  assert.ok(ehOficial('https://www.planalto.gov.br/ccivil_03/leis/l9430.htm'));
  assert.ok(ehOficial('http://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=15618'));
  assert.ok(ehOficial('https://portal.stf.jus.br/x'));
  assert.ok(!ehOficial('https://wa.me/5511999999999'));
  assert.ok(!ehOficial('https://www.portodesantos.com.br/'));
});

test('extraiPagina: links Markdown e de ferramenta, artigos junto do link, seção Fontes e conferência', () => {
  const md = '---\ntitle: x\n---\n\nTexto com o art. 12 da [Lei nº 11.945/2009](https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2009/lei/l11945.htm).\n\n## Fontes\n\n- [Código Civil](https://www.planalto.gov.br/ccivil_03/leis/2002/l10406compilada.htm), arts. 750 e 754\n\nFontes conferidas em 28/11/2026.\n';
  const r = extraiPagina(md, 'md');
  assert.equal(r.links.length, 2);
  assert.deepEqual(r.links[0].artigos, ['12']);
  assert.deepEqual(r.links[1].artigos, ['750', '754']);
  assert.equal(r.links[1].norma.rotulo, 'Código Civil (Lei 10.406/2002)');
  assert.ok(r.temFontes);
  assert.equal(r.conferida, '2026-11-28');
  // a conferência declarada na seção Fontes não se estende ao link do corpo do texto
  assert.equal(r.links[0].conferida, '');
  assert.equal(r.links[1].conferida, '2026-11-28');
  const astro = "<ToolLayout\n  premissas={['A multa (Lei 10.833, art. 69) foi revogada.']}\n  fontes={[\n    { label: 'Lei 9.430/1996, art. 44 (Planalto)', href: 'https://www.planalto.gov.br/ccivil_03/leis/L9430compilada.htm' },\n  ]}\n>\n<p>Texto</p>\n";
  const a = extraiPagina(astro, 'astro');
  assert.equal(a.links.length, 1);
  assert.deepEqual(a.links[0].artigos, ['44']);
  assert.ok(a.temFontes);
  assert.match(a.texto, /Lei 10\.833, art\. 69/);
  assert.equal(extraiPagina('---\nt: 1\n---\n\nSó texto.\n', 'md').temFontes, false);
});

test('montarRegistro: uma linha por URL oficial, normas sem link e lacunas', async () => {
  const raiz = await mkdtemp(join(tmpdir(), 'reg-'));
  await mkdir(join(raiz, 'src/content/blog'), { recursive: true });
  await mkdir(join(raiz, 'src/pages/ferramentas/calc'), { recursive: true });
  await mkdir(join(raiz, 'src/lib'), { recursive: true });
  const DL = 'https://www.planalto.gov.br/ccivil_03/decreto-lei/del1455.htm';
  await writeFile(join(raiz, 'src/content/blog/a.md'), `---\ntitle: A\n---\n\nO [Decreto-Lei nº 1.455/1976](${DL}) (art. 23, II) e o Decreto 70.235/1972.\n\n## Fontes\n\n- [Decreto-Lei nº 1.455/1976](${DL}), arts. 27-A a 27-D\n\nFontes conferidas em 28/11/2026.\n`);
  await writeFile(join(raiz, 'src/content/blog/b.md'), `---\ntitle: B\n---\n\nAbandono: art. 23 do Decreto-Lei nº 1.455/1976. Ver [WhatsApp](https://wa.me/55).\n`);
  await writeFile(join(raiz, 'src/lib/fontes.js'), "const P = 'https://www.planalto.gov.br/ccivil_03/';\nexport const FONTES = { cc: { label: 'Código Civil, art. 206', href: P + 'leis/2002/l10406compilada.htm' } };\n");
  await writeFile(join(raiz, 'src/pages/ferramentas/calc/index.astro'), "---\nimport { FONTES } from '@/lib/fontes.js';\n---\n<ToolLayout fontes={Object.values(FONTES)} premissas={['Prazo do Código Civil, art. 206.']} />\n");
  const { linhas, lacunas, totalPaginas } = await montarRegistro({ raiz });
  assert.equal(totalPaginas, 3);
  const dl = linhas.find((l) => l.url === DL);
  assert.equal(dl.fonte, 'Decreto-Lei 1.455/1976');
  assert.equal(dl.artigo, '23; 27-A a 27-D');
  assert.equal(dl.paginas, '/blog/a/');
  assert.equal(dl.consultada_em, '2026-11-28');
  const cc = linhas.find((l) => l.url.endsWith('l10406compilada.htm'));
  assert.equal(cc.paginas, '/ferramentas/calc/');
  assert.equal(cc.artigo, '206');
  assert.equal(cc.consultada_em, '');
  // b.md cita o DL 1.455 sem link: linha "sem link" com a URL conhecida de outra página
  const sl = linhas.find((l) => l.tipo === 'norma citada sem link' && l.fonte.startsWith('Decreto-Lei 1.455'));
  assert.equal(sl.paginas, '/blog/b/');
  assert.equal(sl.url, DL);
  assert.ok(linhas.some((l) => l.tipo === 'norma citada sem link' && l.fonte === 'Decreto 70.235/1972' && l.paginas === '/blog/a/'));
  assert.ok(!linhas.some((l) => l.url.includes('wa.me')));
  assert.deepEqual(lacunas.map((x) => [x.url, x.temFontes]), [['/blog/a/', true], ['/blog/b/', false]]);
  assert.match(markdownLacunas({ lacunas, totalPaginas }), /\| \/blog\/b\/ \| não \| Decreto-Lei 1\.455\/1976 \|/);
});

test('CSV: ida e volta, e --base mantém só as linhas manuais', () => {
  const linhas = [{ fonte: 'Lei "X", art. 1', artigo: '1', url: 'https://www.planalto.gov.br/a', tipo: 't', paginas: '/a/ /b/', consultada_em: '', status: 's', uso: 'conteúdo do site' }];
  const csv = paraCsv(linhas);
  assert.equal(csv.split('\n')[0], COLUNAS.join(','));
  assert.deepEqual(lerCsv(csv), linhas);
  const antigo = 'fonte,url,tipo,consultada_em,uso\nProvimento CFOAB 205/2021,https://www.oab.org.br/x,norma OAB,2026-11-28,LEGAL_COMPLIANCE.md\n';
  assert.deepEqual(linhasManuais(csv), []); // linhas geradas do site são refeitas, não mantidas
  const m = linhasManuais(antigo);
  assert.equal(m.length, 1);
  assert.equal(m[0].fonte, 'Provimento CFOAB 205/2021');
  assert.equal(m[0].consultada_em, '2026-11-28');
  assert.equal(m[0].artigo, '');
});

test('normas-alteradas: CTN arts. 107, 138, 165-A e 168 (LC 236/2026) são reconhecidos pelo detector', async () => {
  const { normas } = JSON.parse(await readFile(new URL('../src/data/normas-alteradas.json', import.meta.url), 'utf8'));
  for (const id of ['ctn-art-107', 'ctn-art-138', 'ctn-art-165-a', 'ctn-art-168']) {
    const n = normas.find((x) => x.id === id);
    assert.ok(n, id);
    assert.equal(n.por, 'LC 236/2026');
    assert.equal(n.data, '2026-09-04');
    assert.equal(n.fonte, 'https://www.planalto.gov.br/ccivil_03/leis/l5172compilado.htm');
  }
  const ids = (t) => citacoes(t, normas).map((c) => c.norma.id).sort();
  assert.deepEqual(ids('A denúncia espontânea do art. 138 do CTN.'), ['ctn-art-138']);
  assert.deepEqual(ids('CTN, arts. 165-A e 168.'), ['ctn-art-165-a', 'ctn-art-168']);
  assert.deepEqual(ids('O art. 107 do Código Tributário Nacional.'), ['ctn-art-107']);
  assert.deepEqual(ids('O art. 138 da Lei 9.430/1996.'), []);
});
