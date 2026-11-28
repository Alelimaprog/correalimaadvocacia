// FER-020 — piso mínimo de frete (Portaria SUROC 22/2026; Res. ANTT 5.867/2020, art. 5º).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pisoFrete, colunaEixos, tabelaDe, FATOR_RETORNO } from '../src/lib/calc/piso-frete.js';

const dados = JSON.parse(readFileSync(new URL('../src/data/piso-frete-antt.json', import.meta.url), 'utf8'));

test('dados: norma, fonte oficial, 4 tabelas, 12 tipos e eixos 2 a 9 (sem 8)', () => {
  assert.match(dados.norma, /Portaria SUROC nº 22/);
  assert.match(dados.fonte, /^https:\/\/anttlegis\.antt\.gov\.br\//);
  assert.deepEqual(Object.keys(dados.tabelas), ['A', 'B', 'C', 'D']);
  assert.equal(dados.tipos.length, 12);
  assert.deepEqual(dados.eixos, [2, 3, 4, 5, 6, 7, 9]);
  for (const t of Object.values(dados.tabelas)) assert.equal(Object.keys(t.coef).length, 12);
});

test('dados: somas de controle iguais às da norma no ANTTlegis (conferidas em 28/11/2026)', () => {
  const soma = (L) => {
    let ccd = 0, cc = 0, n = 0;
    for (const linha of Object.values(dados.tabelas[L].coef)) for (const v of Object.values(linha)) { ccd += v.ccd; cc += v.cc; n++; }
    return [ccd.toFixed(4), cc.toFixed(2), n];
  };
  assert.deepEqual(soma('A'), ['576.9933', '59185.00', 78]);
  assert.deepEqual(soma('B'), ['417.0486', '41393.74', 58]);
  assert.deepEqual(soma('C'), ['486.6676', '20607.31', 78]);
  assert.deepEqual(soma('D'), ['357.2447', '14968.40', 58]);
});

test('Tabela A, granel sólido, 5 eixos, 500 km: 500 × 6,8548 + 664,83 = 4.092,23', () => {
  const r = pisoFrete(dados, { tipo: 'granel-solido', eixos: 5, distancia: 500 });
  assert.equal(r.ok, true);
  assert.equal(r.tabela, 'A');
  assert.equal(r.ccd, 6.8548); assert.equal(r.cc, 664.83);
  assert.equal(r.deslocamento, 3427.4); assert.equal(r.piso, 4092.23);
  assert.equal(r.totalComAcrescimos, 4092.23);
});

test('contêiner com retorno vazio e pedágio: 92% do CCD na volta, pedágio somado', () => {
  const r = pisoFrete(dados, { tipo: 'conteinerizada', eixos: 6, distancia: 100, retornoKm: 100, pedagio: 50 });
  // Tabela A, 6 eixos: CCD 7,4986, CC 662,01
  assert.equal(r.piso, 1411.87);
  assert.equal(r.retorno, Math.round(100 * 7.4986 * FATOR_RETORNO * 100) / 100); // 689,87
  assert.equal(r.retorno, 689.87);
  assert.equal(r.totalComAcrescimos, 2151.74);
});

test('tabelas B, C e D conforme contratação e alto desempenho', () => {
  assert.equal(tabelaDe('composicao', false), 'A');
  assert.equal(tabelaDe('tracao', false), 'B');
  assert.equal(tabelaDe('composicao', true), 'C');
  assert.equal(tabelaDe('tracao', true), 'D');
  const b = pisoFrete(dados, { tipo: 'carga-geral', eixos: 5, distancia: 200, contratacao: 'tracao' });
  assert.equal(b.tabela, 'B'); assert.equal(b.ccd, 6.09); assert.equal(b.cc, 594.62); assert.equal(b.piso, 1812.62);
  const d = pisoFrete(dados, { tipo: 'frigorificada', eixos: 9, distancia: 1000, contratacao: 'tracao', altoDesempenho: true });
  assert.equal(d.tabela, 'D'); assert.equal(d.piso, 8490.65); // 1000 × 8,1899 + 300,75
});

test('eixos não previstos: imediatamente inferior (8 → 7) ou superior (1 → 2) — art. 5º, § 5º', () => {
  const r8 = pisoFrete(dados, { tipo: 'granel-liquido', eixos: 8, distancia: 10 });
  assert.equal(r8.eixosUsados, 7); assert.equal(r8.eixosAjustados, true);
  const r1 = pisoFrete(dados, { tipo: 'granel-liquido', eixos: 1, distancia: 10 });
  assert.equal(r1.eixosUsados, 2);
  // Tabela B começa em 4 eixos: 1 eixo usa 4
  assert.equal(pisoFrete(dados, { tipo: 'carga-geral', eixos: 1, distancia: 10, contratacao: 'tracao' }).eixosUsados, 4);
  // pressurizada não tem 7: 8 eixos cai no 6
  assert.equal(colunaEixos(dados.eixos, dados.tabelas.A.coef['granel-pressurizada'], 8).eixos, 6);
});

test('célula em branco na norma não gera valor', () => {
  const r = pisoFrete(dados, { tipo: 'conteinerizada', eixos: 2, distancia: 100 });
  assert.equal(r.ok, false); assert.match(r.erros[0], /em branco/);
  assert.equal(pisoFrete(dados, { tipo: 'carga-geral', eixos: 3, distancia: 100, contratacao: 'tracao' }).ok, false);
});

test('comparação com o valor contratado', () => {
  const r = pisoFrete(dados, { tipo: 'granel-solido', eixos: 5, distancia: 500, valorContratado: 4000 });
  assert.equal(r.abaixoDoPiso, true); assert.equal(r.diferenca, 92.23);
  assert.equal(pisoFrete(dados, { tipo: 'granel-solido', eixos: 5, distancia: 500, valorContratado: 4100 }).abaixoDoPiso, false);
});

test('validação de entradas', () => {
  const r = pisoFrete(dados, { tipo: 'x', eixos: 2.5, distancia: 0 });
  assert.equal(r.ok, false); assert.equal(r.erros.length, 3);
});
