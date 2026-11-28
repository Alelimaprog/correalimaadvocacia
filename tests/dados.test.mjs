// Testes dos painéis de dados (DAD-001 e DAD-002), sem rede: os arquivos de
// entrada são gerados aqui, com valores sintéticos, no formato documentado
// pelas fontes oficiais. Nada disso vai para src/data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { campos, acumularArquivo, janelaMeses, montarPainel } from '../scripts/lib/comexstat.mjs';
import { urlPeriodo, janelaPtax, mediasMensais, ehFechamento } from '../scripts/lib/ptax.mjs';

const CAB_EXP = '"CO_ANO";"CO_MES";"CO_NCM";"CO_UNID";"CO_PAIS";"SG_UF_NCM";"CO_VIA";"CO_URF";"QT_ESTAT";"KG_LIQUIDO";"VL_FOB"';
const CAB_IMP = CAB_EXP + ';"VL_FRETE";"VL_SEGURO"';

test('campos tira aspas e CR', () => {
  assert.deepEqual(campos('"2026";"01";"84713012";10\r'), ['2026', '01', '84713012', '10']);
});

test('janelaMeses cruza o ano', () => {
  const j = janelaMeses('2026-10', 24);
  assert.equal(j.length, 24); assert.equal(j[0], '2024-11'); assert.equal(j[23], '2026-10');
});

test('acumularArquivo soma por mês e por capítulo', async () => {
  const linhas = [CAB_IMP, '"2026";"01";"84713012";"10";"160";"SP";"1";"0817600";5;10;100;1;1', '"2026";"01";"02013000";"10";"160";"SP";"1";"0817600";5;10;50;1;1', '"2026";"02";"84000000";"10";"160";"SP";"1";"0817600";5;10;7;1;1'];
  const r = await acumularArquivo(linhas, { porCapitulo: true });
  assert.deepEqual(r.porMes, { '2026-01': 150, '2026-02': 7 });
  assert.deepEqual(r.porMesCapitulo['2026-01'], { 84: 100, '02': 50 });
});

test('acumularArquivo recusa cabeçalho diferente', async () => {
  await assert.rejects(acumularArquivo(['ANO;MES;VALOR', '2026;1;3']), /CO_ANO/);
});

test('montarPainel exige 24 meses e 10 capítulos', () => {
  const meses = janelaMeses('2026-10', 24);
  const exp = Object.fromEntries(meses.map((m) => [m, 10]));
  const imp = Object.fromEntries(meses.map((m) => [m, 20]));
  const capImp = Object.fromEntries(meses.map((m) => [m, Object.fromEntries(Array.from({ length: 12 }, (_, i) => [String(i + 1).padStart(2, '0'), i + 1]))]));
  const p = montarPainel({ exp, imp, capImp, nomes: { 12: 'Doze' }, fim: '2026-10', metodo: 'csv', hoje: '2026-11-28' });
  assert.equal(p.mensal.length, 24);
  assert.equal(p.capitulosImportados.itens[0].codigo, '12');
  assert.equal(p.capitulosImportados.itens[0].nome, 'Doze');
  assert.equal(p.capitulosImportados.itens[1].nome, 'Capítulo 11');
  assert.equal(p.capitulosImportados.itens.length, 10);
  delete exp['2025-03'];
  assert.throws(() => montarPainel({ exp, imp, capImp, fim: '2026-10', metodo: 'csv', hoje: '2026-11-28' }), /2025-03/);
});

test('URL da PTAX segue o modelo do BCB (datas MM-DD-AAAA)', () => {
  const u = urlPeriodo('EUR', '2024-11-01', '2026-10-31');
  assert.ok(u.startsWith('https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaPeriodo(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)?'));
  assert.ok(u.includes("%40moeda='EUR'&%40dataInicial='11-01-2024'&%40dataFinalCotacao='10-31-2026'&%24format=json"));
});

test('janelaPtax usa os 24 meses completos', () => {
  assert.deepEqual((({ inicio, fim }) => ({ inicio, fim }))(janelaPtax('2026-11-28')), { inicio: '2024-11-01', fim: '2026-10-31' });
  assert.equal(janelaPtax('2026-01-05').fim, '2025-12-31');
});

test('média mensal só com o boletim de fechamento', () => {
  assert.ok(ehFechamento('Fechamento')); assert.ok(ehFechamento('Fechamento PTAX')); assert.ok(!ehFechamento('Fechamento Interbancário')); assert.ok(!ehFechamento('Abertura'));
  const v = [];
  for (let d = 1; d <= 10; d++) {
    const dia = `2026-10-${String(d).padStart(2, '0')}`;
    v.push({ cotacaoVenda: 2, dataHoraCotacao: `${dia} 13:00:00.0`, tipoBoletim: 'Fechamento' });
    v.push({ cotacaoVenda: 99, dataHoraCotacao: `${dia} 10:00:00.0`, tipoBoletim: 'Abertura' });
  }
  v[0].cotacaoVenda = 12; // média = (12 + 9×2)/10 = 3
  assert.deepEqual(mediasMensais(v, ['2026-10']), [{ mes: '2026-10', media: 3, dias: 10 }]);
  assert.throws(() => mediasMensais(v.slice(0, 4), ['2026-10']), /poucos/);
});

test('scripts gravam o JSON a partir de arquivos locais (modo fixture)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dados-'));
  mkdirSync(join(dir, 'ncm')); mkdirSync(join(dir, 'tabelas'));
  for (const ano of [2024, 2025, 2026]) {
    const ate = ano === 2026 ? 10 : 12;
    const e = [CAB_EXP]; const i = [CAB_IMP];
    for (let m = 1; m <= ate; m++) for (let c = 1; c <= 12; c++) {
      const ncm = String(c).padStart(2, '0') + '000000';
      e.push(`"${ano}";"${String(m).padStart(2, '0')}";"${ncm}";"10";"160";"SP";"1";"0817600";1;1;${c * 10}`);
      i.push(`"${ano}";"${String(m).padStart(2, '0')}";"${ncm}";"10";"160";"SP";"1";"0817600";1;1;${c * 20};0;0`);
    }
    writeFileSync(join(dir, 'ncm', `EXP_${ano}.csv`), e.join('\r\n') + '\r\n');
    writeFileSync(join(dir, 'ncm', `IMP_${ano}.csv`), i.join('\r\n') + '\r\n');
  }
  writeFileSync(join(dir, 'tabelas', 'NCM_SH.csv'), '"CO_SH6";"CO_SH2";"NO_SH2_POR"\r\n"120000";"12";"Capítulo doze (teste)"\r\n', 'latin1');
  const saida = join(dir, 'comexstat.json');
  execFileSync(process.execPath, ['scripts/atualizar-comexstat.mjs'], { env: { ...process.env, COMEXSTAT_FIXTURE: dir, COMEXSTAT_HOJE: '2026-11-28', COMEXSTAT_SAIDA: saida }, stdio: 'pipe' });
  const p = JSON.parse(readFileSync(saida, 'utf8'));
  assert.deepEqual(p.periodo, { inicio: '2024-11', fim: '2026-10' });
  assert.equal(p.mensal[0].exportacoes, 780); assert.equal(p.mensal[0].importacoes, 1560);
  assert.equal(p.capitulosImportados.itens[0].nome, 'Capítulo doze (teste)');
  assert.equal(p.capitulosImportados.itens[0].fob, 12 * 20 * 12);

  const meses = janelaPtax('2026-11-28').meses;
  for (const [moeda, base] of [['USD', 5], ['EUR', 6]]) {
    const value = meses.flatMap((mes) => Array.from({ length: 20 }, (_, d) => ({ cotacaoVenda: base, dataHoraCotacao: `${mes}-${String(d + 1).padStart(2, '0')} 13:04:00.0`, tipoBoletim: 'Fechamento' })));
    writeFileSync(join(dir, `${moeda}.json`), JSON.stringify({ value }));
  }
  const saidaPtax = join(dir, 'ptax.json');
  execFileSync(process.execPath, ['scripts/atualizar-ptax.mjs'], { env: { ...process.env, PTAX_FIXTURE: dir, PTAX_HOJE: '2026-11-28', PTAX_SAIDA: saidaPtax }, stdio: 'pipe' });
  const x = JSON.parse(readFileSync(saidaPtax, 'utf8'));
  assert.equal(x.mensal.length, 24); assert.equal(x.mensal[23].dolar, 5); assert.equal(x.mensal[23].euro, 6);

  // Falha na fonte: o arquivo anterior fica intacto.
  execFileSync(process.execPath, ['scripts/atualizar-ptax.mjs'], { env: { ...process.env, PTAX_FIXTURE: join(dir, 'nao-existe'), PTAX_HOJE: '2026-11-28', PTAX_SAIDA: saidaPtax }, stdio: 'pipe' });
  assert.deepEqual(JSON.parse(readFileSync(saidaPtax, 'utf8')), x);
});
