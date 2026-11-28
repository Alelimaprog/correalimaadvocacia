// AUDX-003 — reserva da PTAX pelo SGS e consulta à API do Comex Stat (período
// sem meses futuros, novas tentativas). Sem rede externa: a API é um servidor
// local. Os valores da PTAX de outubro/2026 abaixo são os do SGS (séries 1 e
// 21619), conferidos contra a média do boletim de fechamento do Olinda.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createServer } from 'node:http';
import { urlSgs, sgsParaValores, mediasMensais, janelaPtax } from '../scripts/lib/ptax.mjs';
import { periodoAno, mesAnterior, mesAntes } from '../scripts/lib/comexstat.mjs';

const exec = promisify(execFile);

const DIAS_OUT = ['01', '02', '05', '06', '07', '08', '09', '13', '14', '15', '16', '19', '20', '21', '22', '23', '26', '27', '28', '29', '30'];
const USD_OUT = [5.2079, 5.2238, 4.9859, 4.9698, 4.9935, 5.0119, 4.9892, 5.0096, 5.0441, 5.0521, 5.0826, 5.0564, 5.014, 5.0277, 5.0383, 5.0377, 5.5007, 5.3346, 5.342, 5.3744, 5.4212];
const EUR_OUT = [5.8495, 5.8815, 5.5897, 5.5975, 5.5867, 5.6093, 5.5844, 5.6092, 5.6111, 5.6609, 5.7088, 5.6682, 5.6317, 5.6411, 5.6494, 5.6422, 6.1487, 5.9449, 5.9515, 6.0, 6.0522];
const sgs = (vals, mes = '10/2026') => vals.map((v, i) => ({ data: `${DIAS_OUT[i]}/${mes}`, valor: String(v) }));

test('URL do SGS: séries 1 (USD) e 21619 (EUR), datas DD/MM/AAAA', () => {
  assert.equal(urlSgs('USD', '2024-11-01', '2026-10-31'), 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.1/dados?formato=json&dataInicial=01/11/2024&dataFinal=31/10/2026');
  assert.ok(urlSgs('EUR', '2024-11-01', '2026-10-31').includes('bcdata.sgs.21619/'));
  assert.throws(() => urlSgs('GBP', '2024-11-01', '2026-10-31'), /GBP/);
});

test('SGS: média de outubro/2026 bate com a do Olinda (USD 5,1294; EUR 5,7437)', () => {
  const [usd] = mediasMensais(sgsParaValores(sgs(USD_OUT)), ['2026-10']);
  const [eur] = mediasMensais(sgsParaValores(sgs(EUR_OUT)), ['2026-10']);
  assert.deepEqual(usd, { mes: '2026-10', media: 5.1294, dias: 21 });
  assert.deepEqual(eur, { mes: '2026-10', media: 5.7437, dias: 21 });
  assert.throws(() => sgsParaValores({ erro: 'x' }), /lista/);
  assert.throws(() => sgsParaValores([{ data: '2026-10-01', valor: '5' }]), /data inválida/);
});

test('script da PTAX usa o SGS quando o Olinda falha e grava metodo "sgs"', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ptax-sgs-'));
  const meses = janelaPtax('2026-11-28').meses;
  for (const [moeda, base] of [['USD', 5], ['EUR', 6]]) {
    const lista = meses.flatMap((mes) => DIAS_OUT.slice(0, 15).map((d) => ({ data: `${d}/${mes.slice(5)}/${mes.slice(0, 4)}`, valor: String(base) })));
    writeFileSync(join(dir, `sgs-${moeda}.json`), JSON.stringify(lista));
  }
  const saida = join(dir, 'ptax.json');
  const { stderr } = await exec(process.execPath, ['scripts/atualizar-ptax.mjs'], { env: { ...process.env, PTAX_FIXTURE: dir, PTAX_HOJE: '2026-11-28', PTAX_SAIDA: saida } });
  assert.match(stderr, /PTAX \(olinda\) falhou/);
  const x = JSON.parse(readFileSync(saida, 'utf8'));
  assert.equal(x.metodo, 'sgs'); assert.match(x.fonte, /SGS/);
  assert.equal(x.mensal.length, 24); assert.equal(x.mensal[0].dolar, 5); assert.equal(x.mensal[23].euro, 6); assert.equal(x.mensal[23].diasDolar, 15);
});

test('período da API do Comex Stat nunca inclui meses futuros', () => {
  assert.equal(mesAnterior('2026-11-28'), '2026-10');
  assert.equal(mesAnterior('2026-01-05'), '2025-12');
  assert.equal(mesAntes('2026-01'), '2025-12');
  assert.deepEqual(periodoAno(2026, '2026-11-28'), { from: '2026-01', to: '2026-10' });
  assert.deepEqual(periodoAno(2025, '2026-11-28'), { from: '2025-01', to: '2025-12' });
  assert.equal(periodoAno(2026, '2026-01-05'), null);
});

test('API do Comex Stat: repete após 500, recua o último mês e monta o painel', async () => {
  const pedidos = [];
  let primeiro = true;
  const srv = createServer((req, res) => {
    if (req.url.startsWith('/csv/')) { res.writeHead(404).end(); return; }
    let corpo = '';
    req.on('data', (c) => (corpo += c));
    req.on('end', () => {
      const b = JSON.parse(corpo);
      pedidos.push(b);
      // 1º pedido: erro passageiro. Outubro/2026 ainda "não publicado": 500.
      if (primeiro || b.period.to > '2026-09') { primeiro = false; res.writeHead(500).end('erro'); return; }
      const [ai, mi] = b.period.from.split('-').map(Number);
      const [af, mf] = b.period.to.split('-').map(Number);
      const list = [];
      for (let a = ai, m = mi; a < af || (a === af && m <= mf); m === 12 ? (a++, (m = 1)) : m++) {
        if (b.details.includes('chapter')) {
          list.push({ year: String(a), monthNumber: String(m), coChapter: '12', chapter: 'Sementes (teste)', metricFOB: '300' });
          for (let c = 20; c < 30; c++) list.push({ year: String(a), monthNumber: String(m), coChapter: String(c), chapter: `Capítulo ${c} (teste)`, metricFOB: '10' });
        } else list.push({ year: String(a), monthNumber: String(m), metricFOB: String(b.flow === 'export' ? 1000 : 400) });
      }
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ data: { list, count: list.length } }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const dir = mkdtempSync(join(tmpdir(), 'comex-api-'));
    const saida = join(dir, 'comexstat.json');
    const env = { ...process.env, COMEXSTAT_CSV_URL: `${base}/csv/`, COMEXSTAT_API_URL: `${base}/general`, COMEXSTAT_ESPERA_MS: '1', COMEXSTAT_HOJE: '2026-11-28', COMEXSTAT_SAIDA: saida };
    delete env.COMEXSTAT_FIXTURE;
    await exec(process.execPath, ['scripts/atualizar-comexstat.mjs'], { env });
    const p = JSON.parse(readFileSync(saida, 'utf8'));
    assert.equal(p.metodo, 'api');
    assert.deepEqual(p.periodo, { inicio: '2024-10', fim: '2026-09' });
    assert.equal(p.mensal.at(-1).exportacoes, 1000); assert.equal(p.mensal.at(-1).importacoes, 400);
    assert.equal(p.capitulosImportados.itens[0].codigo, '12');
    assert.equal(p.capitulosImportados.itens[0].nome, 'Sementes (teste)');
    assert.ok(pedidos.every((b) => b.period.to <= '2026-10'), 'nenhum pedido com mês futuro');
    assert.ok(pedidos.some((b) => b.period.to === '2026-10') && pedidos.some((b) => b.period.to === '2026-09'), 'recuou de outubro para setembro');
  } finally { srv.close(); }
});

test('API do Comex Stat fora do ar: mantém o arquivo anterior e sai com 0', async () => {
  const srv = createServer((req, res) => { res.writeHead(req.url.startsWith('/csv/') ? 404 : 500).end(); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const dir = mkdtempSync(join(tmpdir(), 'comex-api-'));
    const saida = join(dir, 'comexstat.json');
    writeFileSync(saida, '{"anterior":true}\n');
    const env = { ...process.env, COMEXSTAT_CSV_URL: `${base}/csv/`, COMEXSTAT_API_URL: `${base}/general`, COMEXSTAT_ESPERA_MS: '1', COMEXSTAT_HOJE: '2026-11-28', COMEXSTAT_SAIDA: saida };
    delete env.COMEXSTAT_FIXTURE;
    const { stderr } = await exec(process.execPath, ['scripts/atualizar-comexstat.mjs'], { env });
    assert.match(stderr, /HTTP 500/);
    assert.equal(readFileSync(saida, 'utf8'), '{"anterior":true}\n');
  } finally { srv.close(); }
});
