import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dataOlinda, diaAnterior, urlCotacao, fechamento, buscarPtax, converter, ehFimDeSemana } from '../src/lib/calc/ptax.js';

const resp = (value) => ({ ok: true, status: 200, json: async () => ({ value }) });
const EUR = [
  { paridadeCompra: 1.0965, paridadeVenda: 1.0966, cotacaoCompra: 6.0316, cotacaoVenda: 6.0328, dataHoraCotacao: '2026-11-27 10:10:12.442', tipoBoletim: 'Abertura' },
  { paridadeCompra: 1.094, paridadeVenda: 1.0941, cotacaoCompra: 6.0634, cotacaoVenda: 6.0646, dataHoraCotacao: '2026-11-27 13:21:50.538', tipoBoletim: 'Fechamento PTAX' },
];

test('formato de data e URLs do Olinda', () => {
  assert.equal(dataOlinda('2026-11-27'), '11-27-2026');
  assert.equal(diaAnterior('2026-03-01'), '2026-02-28');
  assert.match(urlCotacao('USD', '2026-11-27'), /CotacaoDolarDia\(dataCotacao=@dataCotacao\)\?@dataCotacao='11-27-2026'&\$format=json$/);
  assert.match(urlCotacao('EUR', '2026-11-27'), /CotacaoMoedaDia\(moeda=@moeda,dataCotacao=@dataCotacao\)\?@moeda='EUR'&@dataCotacao='11-27-2026'/);
  assert.equal(ehFimDeSemana('2026-11-28'), true); assert.equal(ehFimDeSemana('2026-11-27'), false);
});
test('escolhe o boletim de fechamento; ignora intermediários', () => {
  assert.equal(fechamento({ value: EUR }).venda, 6.0646);
  assert.equal(fechamento({ value: [EUR[0]] }), null);
  assert.equal(fechamento({ value: [] }), null);
  assert.equal(fechamento({ value: [{ cotacaoCompra: 5.5424, cotacaoVenda: 5.543, dataHoraCotacao: '2026-11-27 13:21' }] }).compra, 5.5424);
});
test('sábado sem boletim: volta para sexta e informa', async () => {
  const pedidas = [];
  const f = async (u) => { pedidas.push(u); return u.includes("'11-27-2026'") ? resp(EUR) : resp([]); };
  const r = await buscarPtax(f, 'EUR', '2026-11-29');
  assert.equal(r.ok, true); assert.equal(r.data, '2026-11-27'); assert.equal(r.voltou, true);
  assert.deepEqual(r.pulados, ['2026-11-29', '2026-11-28']); assert.equal(pedidas.length, 3);
});
test('desiste depois do limite e rejeita entrada inválida', async () => {
  assert.equal((await buscarPtax(async () => resp([]), 'USD', '2026-11-27', 3)).ok, false);
  assert.equal((await buscarPtax(async () => resp([]), 'XXX', '2026-11-27')).ok, false);
  assert.equal((await buscarPtax(async () => resp([]), 'USD', '27/11/2026')).ok, false);
  await assert.rejects(buscarPtax(async () => ({ ok: false, status: 500 }), 'USD', '2026-11-27'));
});
test('conversão', () => {
  assert.equal(converter(1000, 5.543, 'para-real'), 5543);
  assert.equal(converter(5543, 5.543, 'do-real'), 1000);
  assert.ok(Number.isNaN(converter(10, 0, 'para-real')));
});
