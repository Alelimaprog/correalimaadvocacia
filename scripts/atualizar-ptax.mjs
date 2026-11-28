#!/usr/bin/env node
/**
 * DAD-002 — baixa a PTAX de venda do dólar (USD) e do euro (EUR) dos últimos
 * 24 meses completos pela API Olinda do Banco Central e grava src/data/ptax.json
 * com a média mensal dos boletins de fechamento. Formato conferido no documento
 * oficial do BCB (ver scripts/lib/ptax.mjs).
 *
 * Roda no GitHub Actions antes do build. Se a consulta falhar, mantém o arquivo
 * anterior e sai com código 0.
 *
 * Teste sem rede: PTAX_FIXTURE=<pasta> lê <pasta>/USD.json e <pasta>/EUR.json
 * (resposta OData { value: [...] }); PTAX_HOJE=AAAA-MM-DD; PTAX_SAIDA=<arquivo>.
 */
import { readFile, writeFile, rename } from 'node:fs/promises';
import { urlPeriodo, janelaPtax, mediasMensais, montarPtax } from './lib/ptax.mjs';

const SAIDA = process.env.PTAX_SAIDA ? new URL(process.env.PTAX_SAIDA, `file://${process.cwd()}/`) : new URL('../src/data/ptax.json', import.meta.url);
const HOJE = process.env.PTAX_HOJE || new Date().toISOString().slice(0, 10);
const FIXTURE = process.env.PTAX_FIXTURE;

async function baixar(moeda, inicio, fim) {
  if (FIXTURE) return JSON.parse(await readFile(`${FIXTURE}/${moeda}.json`, 'utf8')).value;
  for (let t = 1; ; t++) {
    try {
      const r = await fetch(urlPeriodo(moeda, inicio, fim), { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      if (!Array.isArray(j?.value)) throw new Error('resposta sem "value"');
      return j.value;
    } catch (e) { if (t >= 3) throw new Error(`${moeda}: ${e.message}`); await new Promise((s) => setTimeout(s, 2000 * t)); }
  }
}

let anterior = null;
try { anterior = JSON.parse(await readFile(SAIDA, 'utf8')); } catch {}
try {
  const { meses, inicio, fim } = janelaPtax(HOJE);
  const dolar = mediasMensais(await baixar('USD', inicio, fim), meses);
  const euro = mediasMensais(await baixar('EUR', inicio, fim), meses);
  const dados = montarPtax({ dolar, euro, meses, hoje: HOJE });
  const tmp = new URL(SAIDA.href + '.tmp');
  await writeFile(tmp, JSON.stringify(dados) + '\n');
  await rename(tmp, SAIDA);
  console.log('PTAX atualizada:', dados.periodo);
} catch (e) {
  console.warn('Não foi possível atualizar a PTAX; mantendo o arquivo anterior.', e.message, anterior?.atualizadoEm ? `(${anterior.atualizadoEm})` : '(sem dados)');
}
