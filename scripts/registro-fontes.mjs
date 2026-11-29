#!/usr/bin/env node
/**
 * Registro de fontes (AUDX-026).
 *
 * Lê os artigos do blog (src/content/blog/*.md e *.mdx) e as páginas de ferramentas
 * (src/pages/ferramentas/**\/*.astro) e monta o registro das fontes oficiais citadas:
 *
 *   - uma linha por URL oficial (gov.br, jus.br, leg.br, mp.br, oab.org.br e diários
 *     oficiais estrangeiros), com o nome da norma (texto do link), os artigos citados
 *     junto do link e as páginas que citam;
 *   - uma linha por norma citada SEM link oficial na página (url vazia ou, quando outra
 *     página do site já liga a norma, a URL conhecida), com as páginas onde isso ocorre.
 *
 * "consultada_em" só é preenchida quando o próprio texto diz que as fontes foram
 * conferidas ("Fontes conferidas em 28/11/2026", "conferido em ...").
 *
 * Uso:
 *   node scripts/registro-fontes.mjs [saida.csv] [--base registro-atual.csv] [--lacunas]
 *     saida.csv   arquivo de saída (padrão: saída padrão)
 *     --base      mantém as linhas do registro atual que não vêm do conteúdo do site
 *                 (uso diferente de "conteúdo do site"), convertidas para as colunas novas
 *     --lacunas   em vez do CSV, lista em Markdown as páginas que citam norma sem link
 *                 oficial e as que não têm seção "Fontes"
 *     --raiz      raiz do projeto (padrão: diretório atual)
 */
import { readFile, writeFile } from 'node:fs/promises';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { montarRegistro, paraCsv, linhasManuais, markdownLacunas } from '../src/lib/registro-fontes.js';

// O código de extração fica em src/lib/registro-fontes.js (também usado por /legislacao/).
export * from '../src/lib/registro-fontes.js';

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const opt = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
  const flag = (n) => { const i = args.indexOf(`--${n}`); if (i >= 0) { args.splice(i, 1); return true; } return false; };
  const base = opt('base');
  const raiz = opt('raiz') || '.';
  const lac = flag('lacunas');
  const saida = args[0];
  const res = await montarRegistro({ raiz });
  let out;
  if (lac) out = markdownLacunas(res);
  else {
    const manuais = base ? linhasManuais(await readFile(base, 'utf8')) : [];
    out = paraCsv([...manuais, ...res.linhas]);
  }
  if (saida) { await writeFile(saida, out); console.error(`${relative('.', saida) || saida}: ${lac ? res.lacunas.length + ' páginas com lacuna' : res.linhas.length + ' linhas do site'}`); }
  else process.stdout.write(out);
}
