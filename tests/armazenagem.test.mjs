import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armazenagem, EXEMPLO_ILUSTRATIVO } from '../src/lib/calc/armazenagem.js';

const T = [{ dias: 7, percentual: 0.3, minimo: 500 }, { dias: 7, percentual: 0.5, minimo: 650 }, { dias: 10, percentual: 0.8, minimo: 800 }];
test('20 dias inclusivos: 3 períodos, último fracionado cobrado inteiro', () => {
  const r = armazenagem({ entrada: '2026-11-01', saida: '2026-11-20', valor: 200000, periodos: T });
  assert.equal(r.ok, true); assert.equal(r.dias, 20); assert.equal(r.linhas.length, 3);
  assert.deepEqual(r.linhas.map((l) => l.valor), [600, 1000, 1600]);
  assert.equal(r.linhas[2].diasUsados, 6); assert.equal(r.linhas[2].de, '2026-11-15'); assert.equal(r.linhas[2].ate, '2026-11-20');
  assert.equal(r.total, 3200);
});
test('mínimo prevalece quando o percentual dá menos', () => {
  const r = armazenagem({ entrada: '2026-11-01', saida: '2026-11-03', valor: 10000, periodos: T });
  assert.equal(r.linhas.length, 1); assert.equal(r.linhas[0].valor, 500); assert.equal(r.linhas[0].aplicouMinimo, true);
});
test('última linha se repete até a saída', () => {
  const r = armazenagem({ entrada: '2026-01-01', saida: '2026-02-04', valor: 200000, periodos: T }); // 35 dias = 7+7+10+10+1
  assert.equal(r.linhas.length, 5); assert.equal(r.linhas[4].repetido, true); assert.equal(r.total, 600 + 1000 + 1600 * 3);
});
test('fração proporcional e contagem sem o dia de saída', () => {
  const r = armazenagem({ entrada: '2026-11-01', saida: '2026-11-11', valor: 200000, periodos: T, fracaoInteira: false, inclusivo: false });
  assert.equal(r.dias, 10); assert.equal(r.linhas[1].valor, 428.57); // 1000 * 3/7
});
test('validações', () => {
  assert.equal(armazenagem({ entrada: '2026-11-10', saida: '2026-11-01', valor: 1, periodos: T }).ok, false);
  assert.equal(armazenagem({ entrada: '2026-11-01', saida: '2026-11-10', valor: 0, periodos: T }).ok, false);
  assert.equal(armazenagem({ entrada: '2026-11-01', saida: '2026-11-10', valor: 1, periodos: [{ dias: 0, percentual: 1, minimo: 0 }] }).ok, false);
  assert.equal(armazenagem({ entrada: '2026-11-01', saida: '2026-11-10', valor: 1, periodos: [] }).ok, false);
});
test('exemplo ilustrativo tem formato válido', () => {
  assert.equal(armazenagem({ entrada: '2026-11-01', saida: '2026-11-01', valor: 1000, periodos: EXEMPLO_ILUSTRATIVO }).ok, true);
});
