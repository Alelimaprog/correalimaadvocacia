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
test('checklists: onze listas, ids únicos, norma só onde indicada', () => {
  assert.deepEqual(CHECKLISTS.map((c) => c.id), ['desembaraco', 'defesa', 'demurrage', 'avaria', 'conferencia', 'canal', 'frete', 'chegada', 'auto', 'exportacao-documentos', 'exportacao-due']);
  for (const c of CHECKLISTS) {
    const ids = c.itens.map((i) => i[0]);
    assert.equal(new Set(ids).size, ids.length, c.id);
    for (const i of c.itens) { assert.ok(i[1].length > 10); if (i[2]) assert.match(i[2], /^(Decreto|Código Civil|Lei|IN SRF|IN RFB)/); }
    assert.ok(c.titulo && c.intro.length > 30, c.id);
  }
});
test('checklists: prazos citados nas listas novas batem com o texto oficial conferido', () => {
  const g = (id, item) => CHECKLISTS.find((c) => c.id === id).itens.find((i) => i[0] === item);
  assert.match(g('auto', 'prazo')[1], /20 dias úteis/); assert.equal(g('auto', 'prazo')[2], 'Decreto 70.235/1972, art. 15');
  assert.equal(g('chegada', 'prescricao')[2], 'Decreto-Lei 116/1967, art. 8º');
  // Sem norma conferida, sem número de dias: free time, canal e conferência não trazem prazo legal.
  for (const id of ['frete', 'canal', 'conferencia']) for (const i of CHECKLISTS.find((c) => c.id === id).itens) assert.doesNotMatch(i[1], /\d+ dias/, `${id}/${i[0]}`);
});
test('checklists de exportação: só a IN RFB 1.702/2017 conferida e o único prazo é o do art. 82', () => {
  for (const id of ['exportacao-documentos', 'exportacao-due']) {
    const c = CHECKLISTS.find((x) => x.id === id);
    for (const i of c.itens) if (i[2]) assert.match(i[2], /^IN RFB 1\.702\/2017, arts?\. /, `${id}/${i[0]}`);
    for (const i of c.itens) if (/\d+ dias/.test(i[1])) assert.equal(i[2], 'IN RFB 1.702/2017, art. 82', `${id}/${i[0]}`);
  }
  const due = CHECKLISTS.find((x) => x.id === 'exportacao-due');
  assert.equal(due.itens.find((i) => i[0] === 'registro')[2], 'IN RFB 1.702/2017, art. 20');
  assert.match(due.itens.find((i) => i[0] === 'canal')[1], /verde.*laranja.*vermelho/);
});
