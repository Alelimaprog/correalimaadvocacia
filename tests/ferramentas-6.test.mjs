import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REGIMES, COLUNAS, FONTES, OBJETIVOS, filtrarRegimes } from '../src/lib/calc/regimes-aduaneiros.js';
import { converter, lerNumero, cParaF, fParaC, GRANDEZAS } from '../src/lib/calc/conversores.js';

// --- Comparador de regimes aduaneiros especiais (FER-025) ---
test('regimes: seis linhas, ids únicos, todas as colunas preenchidas', () => {
  assert.deepEqual(REGIMES.map((r) => r.id), ['drawback-suspensao', 'drawback-isencao', 'recof', 'entreposto', 'admissao-temporaria', 'ex-tarifario']);
  for (const r of REGIMES) {
    for (const [k] of COLUNAS) assert.ok(typeof r[k] === 'string' && r[k].length > 20, `${r.id}.${k}`);
    assert.ok(OBJETIVOS[r.objetivo], r.id);
  }
});
test('regimes: base legal só nas normas conferidas e listadas nas fontes', () => {
  const permitidas = /^(Lei 11\.945\/2009|Lei 12\.350\/2010|Decreto 6\.759\/2009|Resolução Gecex 512\/2023)/;
  for (const r of REGIMES) for (const parte of r.base.split('; ')) assert.match(parte, permitidas, `${r.id}: ${parte}`);
  assert.equal(Object.keys(FONTES).length, 4);
  for (const f of Object.values(FONTES)) assert.match(f.href, /^https:\/\/www\.(planalto\.)?gov\.br\//);
});
test('regimes: números citados batem com o texto oficial', () => {
  const g = (id) => REGIMES.find((r) => r.id === id);
  assert.match(g('admissao-temporaria').beneficio, /1% ao mês/); assert.match(g('admissao-temporaria').base, /373, §§ 1º e 2º/);
  assert.match(g('entreposto').obrigacao, /45 dias/); assert.match(g('entreposto').base, /404 a 409/);
  assert.match(g('drawback-suspensao').quem, /habilitada pela Secretaria de Comércio Exterior/);
  assert.match(g('drawback-isencao').obrigacao, /mesma espécie, qualidade e quantidade/);
  assert.match(g('recof').base, /423/);
  assert.match(g('ex-tarifario').nome, /não é regime aduaneiro especial/);
});
test('regimes: artigos do blog para os regimes que têm artigo', () => {
  for (const r of REGIMES) if (r.artigo) assert.match(r.artigo.href, /^\/blog\/[a-z0-9-]+\/$/);
  assert.equal(REGIMES.find((r) => r.id === 'recof').artigo, null);
});
test('regimes: filtro por objetivo', () => {
  assert.deepEqual(filtrarRegimes('exportar'), ['drawback-suspensao', 'drawback-isencao', 'recof']);
  assert.deepEqual(filtrarRegimes('temporario'), ['admissao-temporaria']);
  assert.equal(filtrarRegimes('').length, 6); assert.equal(filtrarRegimes('xyz').length, 6);
});

// --- Conversores logísticos (FER-028) ---
const v = (r, u) => r.resultados.find((x) => x.unidade === u).valor;
const perto = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);
test('peso: definições exatas da libra e das toneladas', () => {
  const r = converter({ grandeza: 'peso', valor: 1, de: 'lb' });
  perto(v(r, 'kg'), 0.45359237);
  perto(v(converter({ grandeza: 'peso', valor: 1, de: 'st' }), 'kg'), 907.18474);
  perto(v(converter({ grandeza: 'peso', valor: 1, de: 'lt' }), 'kg'), 1016.0469088);
  perto(v(converter({ grandeza: 'peso', valor: 1, de: 't' }), 'lb'), 2204.6226218487757, 1e-9);
  perto(v(converter({ grandeza: 'peso', valor: 2240, de: 'lb' }), 'lt'), 1);
});
test('volume e comprimento', () => {
  perto(v(converter({ grandeza: 'volume', valor: 1, de: 'ft3' }), 'm3'), 0.028316846592);
  perto(v(converter({ grandeza: 'volume', valor: 1, de: 'm3' }), 'L'), 1000);
  perto(v(converter({ grandeza: 'volume', valor: 1, de: 'm3' }), 'ft3'), 35.31466672148859, 1e-9);
  perto(v(converter({ grandeza: 'comprimento', valor: 1, de: 'ft' }), 'in'), 12);
  perto(v(converter({ grandeza: 'comprimento', valor: 20, de: 'ft' }), 'm'), 6.096);
});
test('temperatura reefer: −18 °C = −0,4 °F; 32 °F = 0 °C; ida e volta', () => {
  perto(v(converter({ grandeza: 'temperatura', valor: -18, de: 'C' }), 'F'), -0.4);
  perto(v(converter({ grandeza: 'temperatura', valor: 32, de: 'F' }), 'C'), 0);
  perto(fParaC(cParaF(13.3)), 13.3);
  assert.equal(converter({ grandeza: 'temperatura', valor: -300, de: 'C' }).ok, false);
});
test('entradas inválidas', () => {
  assert.equal(converter({ grandeza: 'peso', valor: -1, de: 'kg' }).ok, false);
  assert.equal(converter({ grandeza: 'peso', valor: NaN, de: 'kg' }).ok, false);
  assert.equal(converter({ grandeza: 'peso', valor: 1, de: 'm' }).ok, false);
  assert.equal(converter({ grandeza: 'x', valor: 1, de: 'kg' }).ok, false);
  assert.equal(lerNumero('1.234,56'), 1234.56); assert.equal(lerNumero('-18'), -18); assert.equal(lerNumero('2.5'), 2.5);
  assert.equal(lerNumero('1.000'), 1000); assert.ok(Number.isNaN(lerNumero('abc'))); assert.ok(Number.isNaN(lerNumero('')));
  assert.deepEqual(Object.keys(GRANDEZAS), ['peso', 'volume', 'comprimento', 'temperatura']);
});
