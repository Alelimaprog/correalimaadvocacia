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
 * Se o Olinda falhar (já respondeu com página HTML no CI), usa as séries diárias
 * da PTAX de venda no SGS do mesmo Banco Central (ver scripts/lib/ptax.mjs).
 *
 * Teste sem rede: PTAX_FIXTURE=<pasta> lê <pasta>/USD.json e <pasta>/EUR.json
 * (resposta OData { value: [...] }) ou, na falta deles, <pasta>/sgs-USD.json e
 * <pasta>/sgs-EUR.json (resposta do SGS); PTAX_HOJE=AAAA-MM-DD; PTAX_SAIDA=<arquivo>.
 */
import { readFile, writeFile, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { urlPeriodo, urlSgs, sgsParaValores, janelaPtax, mediasMensais, montarPtax } from './lib/ptax.mjs';

const SAIDA = process.env.PTAX_SAIDA ? new URL(process.env.PTAX_SAIDA, `file://${process.cwd()}/`) : new URL('../src/data/ptax.json', import.meta.url);
const HOJE = process.env.PTAX_HOJE || new Date().toISOString().slice(0, 10);
const FIXTURE = process.env.PTAX_FIXTURE;
const ESPERA_MS = FIXTURE ? 0 : 3000;
const CABECALHOS = { Accept: 'application/json', 'User-Agent': 'correalimaadvocacia.com.br (atualizacao de dados publicos)' };

/** GET com até 3 tentativas e espera crescente; recusa HTML (página de erro do BCB). */
async function json(url, rotulo) {
  for (let t = 1; ; t++) {
    try {
      const r = await fetch(url, { headers: CABECALHOS, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const texto = await r.text();
      if (/^\s*</.test(texto)) throw new Error(`resposta em HTML, não JSON (${(r.headers.get('content-type') || '?').split(';')[0]})`);
      return JSON.parse(texto);
    } catch (e) {
      const c = e.cause; const causa = c ? ` [${[c.code, c.message].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(': ').slice(0, 200)}]` : '';
      if (t >= 3) throw new Error(`${rotulo}: ${e.message}${causa}`);
      await new Promise((s) => setTimeout(s, ESPERA_MS * 2 ** (t - 1)));
    }
  }
}

async function lerFixture(nome) {
  const p = `${FIXTURE}/${nome}`;
  if (!existsSync(p)) throw new Error(`fixture ausente: ${nome}`);
  return JSON.parse(await readFile(p, 'utf8'));
}

/** Caminho principal: API Olinda (boletins do dia, filtra o fechamento). */
async function viaOlinda(moeda, inicio, fim) {
  const j = FIXTURE ? await lerFixture(`${moeda}.json`) : await json(urlPeriodo(moeda, inicio, fim), `Olinda ${moeda}`);
  if (!Array.isArray(j?.value)) throw new Error(`Olinda ${moeda}: resposta sem "value"`);
  return j.value;
}

/** Reserva: série diária do SGS (já é a PTAX de venda). */
async function viaSgs(moeda, inicio, fim) {
  const j = FIXTURE ? await lerFixture(`sgs-${moeda}.json`) : await json(urlSgs(moeda, inicio, fim), `SGS ${moeda}`);
  return sgsParaValores(j);
}

let anterior = null;
try { anterior = JSON.parse(await readFile(SAIDA, 'utf8')); } catch {}
try {
  const { meses, inicio, fim } = janelaPtax(HOJE);
  let dados = null;
  const erros = [];
  // As duas moedas vêm sempre da mesma fonte.
  for (const [metodo, baixar] of [['olinda', viaOlinda], ['sgs', viaSgs]]) {
    try {
      const dolar = mediasMensais(await baixar('USD', inicio, fim), meses);
      const euro = mediasMensais(await baixar('EUR', inicio, fim), meses);
      dados = montarPtax({ dolar, euro, meses, hoje: HOJE, metodo });
      break;
    } catch (e) { erros.push(e.message); console.warn(`PTAX (${metodo}) falhou:`, e.message); }
  }
  if (!dados) throw new Error(erros.join('; '));
  const tmp = new URL(SAIDA.href + '.tmp');
  await writeFile(tmp, JSON.stringify(dados) + '\n');
  await rename(tmp, SAIDA);
  console.log('PTAX atualizada:', dados.periodo, 'via', dados.metodo);
} catch (e) {
  console.warn('Não foi possível atualizar a PTAX; mantendo o arquivo anterior.', e.message, anterior?.atualizadoEm ? `(${anterior.atualizadoEm})` : '(sem dados)');
}
