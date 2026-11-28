import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parcelamento } from '../src/lib/calc/parcelamento.js';

test('Price: 10.000 em 12x a 1% = 888,49', () => {
  const r = parcelamento({ divida: 10000, parcelas: 12, taxa: 1, sistema: 'price' });
  assert.equal(r.linhas[0].parcela, 888.49); assert.equal(r.linhas[0].juros, 100);
  assert.equal(r.linhas[11].saldo, 0);
  assert.ok(Math.abs(r.linhas[11].parcela - 888.49) <= 0.05);
  assert.ok(Math.abs(r.totalJuros - 661.85) <= 0.05, String(r.totalJuros));
});
test('juros sobre o saldo: 12.000 em 12x a 1%', () => {
  const r = parcelamento({ divida: 12000, parcelas: 12, taxa: 1, sistema: 'saldo' });
  assert.equal(r.linhas[0].parcela, 1120); assert.equal(r.linhas[11].parcela, 1010);
  assert.equal(r.totalJuros, 780); assert.equal(r.totalPago, 12780);
});
test('entrada abate o financiado; taxa zero divide em partes iguais', () => {
  const r = parcelamento({ divida: 1000, entrada: 100, parcelas: 3, taxa: 0, sistema: 'price' });
  assert.equal(r.financiado, 900); assert.deepEqual(r.linhas.map((l) => l.parcela), [300, 300, 300]); assert.equal(r.totalPago, 1000);
});
test('arredondamento fecha no saldo zero', () => {
  const r = parcelamento({ divida: 1000, parcelas: 3, taxa: 0, sistema: 'saldo' });
  assert.equal(r.linhas.reduce((s, l) => s + l.amortizacao, 0).toFixed(2), '1000.00'); assert.equal(r.linhas[2].saldo, 0);
});
test('validações', () => {
  assert.equal(parcelamento({ divida: 0, parcelas: 3, taxa: 1, sistema: 'price' }).ok, false);
  assert.equal(parcelamento({ divida: 100, entrada: 100, parcelas: 3, taxa: 1, sistema: 'price' }).ok, false);
  assert.equal(parcelamento({ divida: 100, parcelas: 0, taxa: 1, sistema: 'price' }).ok, false);
  assert.equal(parcelamento({ divida: 100, parcelas: 3, taxa: 50, sistema: 'price' }).ok, false);
  assert.equal(parcelamento({ divida: 100, parcelas: 3, taxa: 1, sistema: 'x' }).ok, false);
});
