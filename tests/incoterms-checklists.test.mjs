import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INCOTERMS, filtrar } from '../src/lib/calc/incoterms.js';
import { CHECKLISTS } from '../src/lib/calc/checklists-comex.js';

test('os 11 Incoterms 2020, sem repetição', () => {
  assert.deepEqual(INCOTERMS.map((t) => t.sigla), ['EXW', 'FCA', 'CPT', 'CIP', 'DAP', 'DPU', 'DDP', 'FAS', 'FOB', 'CFR', 'CIF']);
});
test('regras básicas de cada termo', () => {
  const g = (s) => INCOTERMS.find((t) => t.sigla === s);
  for (const s of ['CIF', 'CIP']) assert.match(g(s).seguro, /^Vendedor/);
  for (const t of INCOTERMS.filter((t) => !['CIF', 'CIP'].includes(t.sigla))) assert.match(t.seguro, /^Ninguém/);
  assert.equal(g('EXW').exportacao, 'C'); assert.equal(g('DDP').importacao, 'V');
  assert.equal(INCOTERMS.filter((t) => t.importacao === 'V').length, 1);
  assert.equal(filtrar({ modal: 'maritimo' }).length, 4); assert.equal(filtrar({ modal: 'qualquer' }).length, 7);
  assert.deepEqual(filtrar({ transporte: 'C' }).map((t) => t.sigla), ['EXW', 'FCA', 'FAS', 'FOB']);
});
test('checklists: quatro listas, ids únicos, norma só onde indicada', () => {
  assert.deepEqual(CHECKLISTS.map((c) => c.id), ['desembaraco', 'defesa', 'demurrage', 'avaria']);
  for (const c of CHECKLISTS) {
    const ids = c.itens.map((i) => i[0]);
    assert.equal(new Set(ids).size, ids.length, c.id);
    for (const i of c.itens) { assert.ok(i[1].length > 10); if (i[2]) assert.match(i[2], /^(Decreto|Código Civil|Lei)/); }
  }
});
