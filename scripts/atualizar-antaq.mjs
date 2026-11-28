#!/usr/bin/env node
/**
 * DAD-003 — baixa os arquivos abertos do Estatístico Aquaviário (ANTAQ) e grava
 * src/data/antaq.json com a movimentação mensal de carga (t) e de contêineres
 * (TEU) dos portos organizados de Santos (BRSSZ) e Paranaguá (BRPNG), últimos
 * 24 meses disponíveis.
 *
 * Arquivos: https://download.antaq.gov.br/ea/AAAAAtracacao.zip e AAAACarga.zip
 * (recursos do conjunto "estatistico-aquaviario-ea" em dados.gov.br, que aponta
 * para a página de download web3.antaq.gov.br/ea/sense/download.html). Formato
 * e regras de cálculo: ver scripts/lib/antaq.mjs.
 *
 * Roda no GitHub Actions antes do build. Se falhar, mantém o arquivo anterior e
 * sai com código 0 (o site continua publicável).
 *
 * Teste sem rede: ANTAQ_FIXTURE=<pasta> lê <pasta>/AAAAAtracacao.zip e
 * <pasta>/AAAACarga.zip; ANTAQ_URL=<base> troca o servidor; ANTAQ_HOJE=AAAA-MM-DD
 * fixa a data; ANTAQ_SAIDA=<arquivo> grava em outro lugar.
 */
import { readFile, writeFile, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { linhasDoZip, lerAtracacoes, acumularCargas, ultimoMesComum, janelaMeses, montarPainel } from './lib/antaq.mjs';

const SAIDA = process.env.ANTAQ_SAIDA ? new URL(process.env.ANTAQ_SAIDA, `file://${process.cwd()}/`) : new URL('../src/data/antaq.json', import.meta.url);
const BASE = process.env.ANTAQ_URL || 'https://download.antaq.gov.br/ea/';
const FIXTURE = process.env.ANTAQ_FIXTURE;
const HOJE = process.env.ANTAQ_HOJE || new Date().toISOString().slice(0, 10);
const PRAZO = Date.now() + Number(process.env.ANTAQ_PRAZO_MS || 12 * 60 * 1000);
const UA = 'correalimaadvocacia.com.br (atualizacao de dados publicos)';
const causa = (e) => { const c = e?.cause; if (!c) return ''; const t = [c.code, c.message].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(': '); return t ? ` [${t.slice(0, 200)}]` : ''; };

class NaoExiste extends Error {}

async function baixar(nome) {
  if (FIXTURE) {
    const p = `${FIXTURE}/${nome}`;
    if (!existsSync(p)) throw new NaoExiste(nome);
    return readFile(p);
  }
  const restante = PRAZO - Date.now();
  if (restante <= 0) throw new Error('prazo esgotado');
  let r;
  try { r = await fetch(BASE + nome, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(restante) }); } catch (e) { throw new Error(`${nome}: ${e.message}${causa(e)}`); }
  if (r.status === 404) throw new NaoExiste(nome);
  if (!r.ok) throw new Error(`${nome}: HTTP ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

async function principal() {
  const ano = Number(HOJE.slice(0, 4));
  const mapa = new Map();
  const acc = {};
  const arquivos = [];
  const lidos = new Set();
  async function ler(a) {
    if (lidos.has(a)) return true;
    let at, ca;
    try {
      at = await baixar(`${a}Atracacao.zip`);
      ca = await baixar(`${a}Carga.zip`);
    } catch (err) { if (err instanceof NaoExiste) return false; throw err; }
    const nAt = await lerAtracacoes(linhasDoZip(at, `${a}Atracacao.zip`), mapa);
    const nCa = await acumularCargas(linhasDoZip(ca, `${a}Carga.zip`), mapa, acc);
    lidos.add(a);
    arquivos.push(`${a}Atracacao.zip`, `${a}Carga.zip`);
    console.log(`ANTAQ: ${a} lido (${nAt} atracações e ${nCa} registros de carga dos portos do painel)`);
    return true;
  }
  // O arquivo do ano corrente pode não existir ou ainda não ter meses.
  let fim = null;
  for (const a of [ano, ano - 1]) {
    if (!(await ler(a))) continue;
    fim = ultimoMesComum(acc);
    if (fim) break;
  }
  if (!fim) throw new Error('arquivos do ano corrente e do anterior indisponíveis ou sem dados dos portos');
  for (const a of new Set(janelaMeses(fim, 24).map((m) => Number(m.slice(0, 4))))) {
    if (!(await ler(a))) throw new Error(`arquivos de ${a} indisponíveis`);
  }
  arquivos.sort();
  return montarPainel({ acc, fim, hoje: HOJE, arquivos });
}

let anterior = null;
try { anterior = JSON.parse(await readFile(SAIDA, 'utf8')); } catch {}
let painel = null;
try { painel = await principal(); } catch (e) { console.warn('ANTAQ (Estatístico Aquaviário) falhou:', e.message); }
if (painel) {
  const tmp = new URL(SAIDA.href + '.tmp');
  await writeFile(tmp, JSON.stringify(painel) + '\n');
  await rename(tmp, SAIDA);
  console.log('ANTAQ atualizado:', painel.periodo);
} else {
  console.warn('Não foi possível atualizar a ANTAQ; mantendo o arquivo anterior.', anterior?.atualizadoEm ? `(${anterior.atualizadoEm})` : '(sem dados)');
}
