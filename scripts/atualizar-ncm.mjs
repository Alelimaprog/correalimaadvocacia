#!/usr/bin/env node
/**
 * FER-015 — baixa a tabela NCM vigente do sistema Classif (Portal Único
 * Siscomex), no endereço público indicado pela Receita Federal na página
 * "Download NCM", e grava public/dados/ncm.json em formato compacto
 * ([código, descrição] sem marcação HTML), que a página /ferramentas/consulta-ncm/
 * carrega e pesquisa no navegador.
 *
 * Roda no GitHub Actions antes do build. Se a consulta falhar ou o formato
 * mudar, mantém o arquivo anterior e sai com código 0.
 *
 * Teste sem rede: NCM_FIXTURE=<arquivo JSON no formato oficial>;
 * NCM_HOJE=AAAA-MM-DD; NCM_SAIDA=<arquivo>.
 */
import { readFile, writeFile, rename } from 'node:fs/promises';
import { URL_NCM, compactar } from '../src/lib/calc/ncm.js';

const SAIDA = process.env.NCM_SAIDA ? new URL(process.env.NCM_SAIDA, `file://${process.cwd()}/`) : new URL('../public/dados/ncm.json', import.meta.url);
const HOJE = process.env.NCM_HOJE || new Date().toISOString().slice(0, 10);
const FIXTURE = process.env.NCM_FIXTURE;

async function baixar() {
  if (FIXTURE) return JSON.parse(await readFile(FIXTURE, 'utf8'));
  for (let t = 1; ; t++) {
    try {
      const r = await fetch(URL_NCM, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) { if (t >= 3) throw e; await new Promise((s) => setTimeout(s, 3000 * t)); }
  }
}

let anterior = null;
try { anterior = JSON.parse(await readFile(SAIDA, 'utf8')); } catch {}
try {
  const dados = compactar(await baixar(), HOJE);
  const tmp = new URL(SAIDA.href + '.tmp');
  await writeFile(tmp, JSON.stringify(dados) + '\n');
  await rename(tmp, SAIDA);
  console.log(`NCM atualizada: ${dados.total} códigos, ${dados.vigencia} (${dados.ato}).`);
} catch (e) {
  console.warn('Não foi possível atualizar a NCM; mantendo o arquivo anterior.', e.message, anterior?.vigencia ? `(${anterior.vigencia})` : '(ainda não carregado)');
}
