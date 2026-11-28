#!/usr/bin/env node
/**
 * DAD-001 — baixa dados públicos do Comex Stat (MDIC/Secex) e grava
 * src/data/comexstat.json com:
 *   - exportações e importações brasileiras mensais (US$ FOB), últimos 24 meses;
 *   - os 10 capítulos do SH mais importados nos últimos 12 meses.
 *
 * Caminho principal: arquivos CSV abertos da "Base de dados bruta" do MDIC
 * (formato conferido na página oficial; ver scripts/lib/comexstat.mjs).
 * Reserva: API pública api-comexstat.mdic.gov.br (POST /general). A documentação
 * oficial (/docs) não pôde ser lida daqui; o corpo e os campos da resposta
 * (data.list, year, monthNumber, metricFOB) seguem o cliente comexr (CRAN) e a
 * resposta é validada: se não bater, nada é gravado.
 *
 * Roda no GitHub Actions antes do build. Se tudo falhar, mantém o arquivo
 * anterior e sai com código 0 (o site continua publicável).
 *
 * Teste sem rede: COMEXSTAT_FIXTURE=<pasta> lê <pasta>/ncm/EXP_AAAA.csv,
 * <pasta>/ncm/IMP_AAAA.csv e <pasta>/tabelas/NCM_SH.csv; COMEXSTAT_HOJE=AAAA-MM-DD
 * fixa a data; COMEXSTAT_SAIDA=<arquivo> grava em outro lugar.
 */
import { readFile, writeFile, rename } from 'node:fs/promises';
import { createReadStream, existsSync } from 'node:fs';
import { Readable } from 'node:stream';
import readline from 'node:readline';
import { acumularArquivo, nomesCapitulos, montarPainel, janelaMeses } from './lib/comexstat.mjs';

const SAIDA = process.env.COMEXSTAT_SAIDA ? new URL(process.env.COMEXSTAT_SAIDA, `file://${process.cwd()}/`) : new URL('../src/data/comexstat.json', import.meta.url);
const BASE = 'https://balanca.mdic.gov.br/balanca/bd/';
const API = 'https://api-comexstat.mdic.gov.br/general';
const FIXTURE = process.env.COMEXSTAT_FIXTURE;
const HOJE = process.env.COMEXSTAT_HOJE || new Date().toISOString().slice(0, 10);
const PRAZO = Date.now() + Number(process.env.COMEXSTAT_PRAZO_MS || 12 * 60 * 1000);

class NaoExiste extends Error {}

async function abrirLinhas(caminho) {
  let fluxo;
  if (FIXTURE) {
    const p = `${FIXTURE}/${caminho}`;
    if (!existsSync(p)) throw new NaoExiste(caminho);
    fluxo = createReadStream(p);
  } else {
    const restante = PRAZO - Date.now();
    if (restante <= 0) throw new Error('prazo esgotado');
    const r = await fetch(BASE + caminho, { signal: AbortSignal.timeout(restante) });
    if (r.status === 404) throw new NaoExiste(caminho);
    if (!r.ok) throw new Error(`${caminho}: HTTP ${r.status}`);
    fluxo = Readable.fromWeb(r.body);
  }
  // Os arquivos conferidos são ASCII; latin-1 cobre acentos nas tabelas.
  fluxo.setEncoding('latin1');
  return readline.createInterface({ input: fluxo, crlfDelay: Infinity });
}

async function viaCsv() {
  const ano = Number(HOJE.slice(0, 4));
  const exp = {}; const imp = {}; const capImp = {};
  const lidos = new Set();
  async function ler(a) {
    if (lidos.has(a)) return true;
    let e, i;
    try {
      e = await acumularArquivo(await abrirLinhas(`ncm/EXP_${a}.csv`));
      i = await acumularArquivo(await abrirLinhas(`ncm/IMP_${a}.csv`), { porCapitulo: true });
    } catch (err) { if (err instanceof NaoExiste) return false; throw err; }
    Object.assign(exp, e.porMes); Object.assign(imp, i.porMes); Object.assign(capImp, i.porMesCapitulo);
    lidos.add(a);
    console.log(`Comex Stat: ${a} lido (${Object.keys(e.porMes).length} meses)`);
    return true;
  }
  // No começo do ano o arquivo do ano corrente pode ainda não existir.
  let ultimoAno = ano;
  if (!(await ler(ano)) || !Object.keys(exp).some((k) => k.startsWith(String(ano)))) {
    ultimoAno = ano - 1;
    if (!(await ler(ultimoAno))) throw new Error('arquivos do ano corrente e do anterior indisponíveis');
  }
  const mesesUlt = (o) => Object.keys(o).filter((k) => k.startsWith(String(ultimoAno))).sort();
  const fim = [mesesUlt(exp).pop(), mesesUlt(imp).pop()].sort()[0];
  if (!fim) throw new Error('sem meses no último ano');
  for (const a of new Set(janelaMeses(fim, 24).map((m) => Number(m.slice(0, 4))))) await ler(a);
  let nomes = {};
  try { nomes = await nomesCapitulos(await abrirLinhas('tabelas/NCM_SH.csv')); } catch (e) { console.warn('Comex Stat: nomes dos capítulos indisponíveis;', e.message); }
  return montarPainel({ exp, imp, capImp, nomes, fim, metodo: 'csv', hoje: HOJE });
}

async function consultaApi(corpo) {
  for (let t = 1; ; t++) {
    try {
      const r = await fetch(API + '?language=pt', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(60000) });
      if (r.status === 429 && t < 4) { await new Promise((s) => setTimeout(s, 15000)); continue; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      const lista = j?.data?.list;
      if (!Array.isArray(lista)) throw new Error('resposta sem data.list');
      return lista;
    } catch (e) { if (t >= 3) throw e; await new Promise((s) => setTimeout(s, 3000 * t)); }
  }
}

async function viaApi() {
  if (FIXTURE) throw new Error('API desativada no modo fixture');
  const ano = Number(HOJE.slice(0, 4));
  const exp = {}; const imp = {}; const capImp = {}; const nomes = {};
  const chave = (r) => `${Number(r.year)}-${String(Number(r.monthNumber)).padStart(2, '0')}`;
  async function anoMensal(a) {
    for (const [flow, alvo] of [['export', exp], ['import', imp]]) {
      const lista = await consultaApi({ flow, monthDetail: true, period: { from: `${a}-01`, to: `${a}-12` }, filters: [], details: [], metrics: ['metricFOB'] });
      for (const r of lista) {
        if (!('year' in r) || !('monthNumber' in r) || !Number.isFinite(Number(r.metricFOB))) throw new Error('campos year/monthNumber/metricFOB ausentes');
        alvo[chave(r)] = (alvo[chave(r)] || 0) + Number(r.metricFOB);
      }
    }
  }
  await anoMensal(ano);
  let ultimoAno = ano;
  if (!Object.keys(exp).some((k) => k.startsWith(String(ano)))) { ultimoAno = ano - 1; await anoMensal(ultimoAno); }
  const ult = (o) => Object.keys(o).filter((k) => k.startsWith(String(ultimoAno)) && o[k] > 0).sort().pop();
  const fim = [ult(exp), ult(imp)].sort()[0];
  if (!fim) throw new Error('sem meses no último ano');
  const meses = janelaMeses(fim, 24);
  for (const a of new Set(meses.map((m) => Number(m.slice(0, 4))))) if (a !== ano && a !== ultimoAno) await anoMensal(a);
  // Capítulos: um pedido por ano civil (períodos que cruzam o ano não são somados pela API).
  const ult12 = meses.slice(-12);
  for (const a of new Set(ult12.map((m) => m.slice(0, 4)))) {
    const ms = ult12.filter((m) => m.startsWith(a));
    const lista = await consultaApi({ flow: 'import', monthDetail: true, period: { from: ms[0], to: ms[ms.length - 1] }, filters: [], details: ['chapter'], metrics: ['metricFOB'] });
    for (const r of lista) {
      const kCod = Object.keys(r).find((k) => /^co.*chapter$/i.test(k));
      const kNome = Object.keys(r).find((k) => /chapter/i.test(k) && k !== kCod);
      if (!kCod) throw new Error('campo de código do capítulo ausente');
      const cap = String(r[kCod]).padStart(2, '0');
      if (kNome && r[kNome]) nomes[cap] = String(r[kNome]);
      const m = (capImp[chave(r)] ||= {});
      m[cap] = (m[cap] || 0) + Number(r.metricFOB);
    }
  }
  return montarPainel({ exp, imp, capImp, nomes, fim, metodo: 'api', hoje: HOJE });
}

let anterior = null;
try { anterior = JSON.parse(await readFile(SAIDA, 'utf8')); } catch {}
let painel = null;
for (const [nome, fn] of [['CSV abertos', viaCsv], ['API', viaApi]]) {
  try { painel = await fn(); break; } catch (e) { console.warn(`Comex Stat (${nome}) falhou:`, e.message); }
}
if (painel) {
  const tmp = new URL(SAIDA.href + '.tmp');
  await writeFile(tmp, JSON.stringify(painel) + '\n');
  await rename(tmp, SAIDA);
  console.log('Comex Stat atualizado:', painel.periodo, 'via', painel.metodo);
} else {
  console.warn('Não foi possível atualizar o Comex Stat; mantendo o arquivo anterior.', anterior?.atualizadoEm ? `(${anterior.atualizadoEm})` : '(sem dados)');
}
