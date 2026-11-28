import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimarCustos } from '../src/lib/calc/custos-inventario.js';

test('soma itens por valor e por quantidade × unitário, com participação por grupo', () => {
  const r = estimarCustos([
    { grupo: 'Imposto', item: 'ITCMD', valor: 40000 },
    { grupo: 'Cartório', item: 'Escritura', valor: 8000 },
    { grupo: 'Documentos', item: 'Certidões', quantidade: 10, unitario: 50 },
    { grupo: 'Exterior', item: 'Tradução', quantidade: 0, unitario: 0 },
    { grupo: 'Exterior', item: 'Apostila', quantidade: 3, unitario: 500 },
  ]);
  assert.equal(r.ok, true); assert.equal(r.total, 50000); assert.equal(r.linhas.length, 4);
  assert.deepEqual(r.porGrupo.map((g) => g.pct), [80, 16, 1, 3]);
});
test('validações', () => {
  assert.equal(estimarCustos([]).ok, false);
  assert.equal(estimarCustos([{ grupo: 'a', item: 'b', valor: -1 }]).ok, false);
  assert.equal(estimarCustos([{ grupo: 'a', item: 'b', quantidade: 1.5, unitario: 1 }]).ok, false);
  assert.equal(estimarCustos([{ grupo: 'a', item: 'b', quantidade: 2 }]).ok, false);
});
