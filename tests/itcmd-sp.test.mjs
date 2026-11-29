import { test } from 'node:test';
import assert from 'node:assert/strict';
import { itcmdSP, multaAtraso, UFESP } from '../src/lib/calc/itcmd-sp.js';

test('UFESP 2026 = 38,42 (Comunicado DICAR-88/25)', () => assert.equal(UFESP[2026].valor, 38.42));
test('herança sem isenção: 4% sobre a base', () => {
  const r = itcmdSP({ tipo: 'causa-mortis', data: '2026-03-10', outrosImoveis: 800000, qtdOutrosImoveis: 1, outrosBens: 200000 });
  assert.equal(r.ok, true); assert.equal(r.base, 1000000); assert.equal(r.imposto, 40000); assert.equal(r.multa, 0); assert.equal(r.ufesp, 38.42);
});
test('isenções do art. 6º, I: residência até 5.000 UFESPs, móveis até 1.500, depósitos até 1.000, FGTS', () => {
  // 5.000 × 38,42 = 192.100; 1.500 × 38,42 = 57.630; 1.000 × 38,42 = 38.420
  const r = itcmdSP({ tipo: 'causa-mortis', data: '2026-05-01', residencia: 190000, residenciaCondicoes: true, moveis: 20000, depositos: 38420, fgts: 15000, outrosBens: 50000 });
  assert.equal(r.base, 50000); assert.equal(r.imposto, 2000);
  assert.deepEqual(r.linhas.map((l) => l.isento), [true, true, true, true, false]);
});
test('limite ultrapassado tributa o valor inteiro; sem as condições, residência é tributada', () => {
  const r = itcmdSP({ tipo: 'causa-mortis', data: '2026-05-01', residencia: 192101, residenciaCondicoes: true, depositos: 38420.01 });
  assert.equal(r.base, 192101 + 38420.01);
  const s = itcmdSP({ tipo: 'causa-mortis', data: '2026-05-01', residencia: 100000, depositos: 1000 });
  assert.equal(s.base, 100000); assert.ok(s.avisos.some((a) => a.includes('não foi marcada')));
});
test('imóvel único até 2.500 UFESPs, sem outros bens, é isento (art. 6º, I, "b")', () => {
  const r = itcmdSP({ tipo: 'causa-mortis', data: '2026-05-01', outrosImoveis: 96050, qtdOutrosImoveis: 1 });
  assert.equal(r.base, 0); assert.equal(r.linhas[0].regra, 'art. 6º, I, "b"');
  const s = itcmdSP({ tipo: 'causa-mortis', data: '2026-05-01', outrosImoveis: 96050, qtdOutrosImoveis: 1, outrosBens: 1 });
  assert.equal(s.base, 96051);
});
test('multa do art. 21, I: 10% depois de 60 dias e 20% depois de 180', () => {
  assert.equal(multaAtraso('2026-01-01', '2026-03-02').percentual, 0); // 60 dias
  assert.equal(multaAtraso('2026-01-01', '2026-03-03').percentual, 10);
  assert.equal(multaAtraso('2026-01-01', '2026-06-30').percentual, 10); // 180 dias
  assert.equal(multaAtraso('2026-01-01', '2026-07-01').percentual, 20);
  const r = itcmdSP({ tipo: 'causa-mortis', data: '2026-01-01', pedido: '2026-07-01', outrosBens: 100000 });
  assert.equal(r.multa, 800); assert.equal(r.total, 4800);
});
test('doação: isenção até 2.500 UFESPs no ano, soma das doações e dedução do imposto já pago', () => {
  assert.equal(itcmdSP({ tipo: 'doacao', data: '2026-02-01', valorDoacao: 96050 }).imposto, 0);
  const r = itcmdSP({ tipo: 'doacao', data: '2026-08-01', valorDoacao: 60000, doacoesAnteriores: 50000, impostoAnterior: 0 });
  assert.equal(r.base, 110000); assert.equal(r.imposto, 4400);
  assert.equal(itcmdSP({ tipo: 'doacao', data: '2026-08-01', valorDoacao: 100000, doacoesAnteriores: 100000, impostoAnterior: 4000 }).imposto, 4000);
});
test('ano sem UFESP na tabela exige o valor; validações', () => {
  assert.equal(itcmdSP({ tipo: 'causa-mortis', data: '2019-01-01', outrosBens: 1 }).ok, false);
  assert.equal(itcmdSP({ tipo: 'causa-mortis', data: '2019-01-01', ufesp: 26.53, outrosBens: 1000 }).ok, true);
  assert.equal(itcmdSP({ tipo: 'causa-mortis', data: '', outrosBens: 1 }).ok, false);
  assert.equal(itcmdSP({ tipo: 'causa-mortis', data: '2026-01-01' }).ok, false);
  assert.equal(itcmdSP({ tipo: 'causa-mortis', data: '2026-01-01', outrosBens: -1 }).ok, false);
  assert.equal(itcmdSP({ tipo: 'causa-mortis', data: '2026-02-01', pedido: '2026-01-01', outrosBens: 1 }).ok, false);
});
test('móveis que guarnecem o imóvel único não afastam a isenção do art. 6º, I, "b" (alínea "c")', () => {
  const r = itcmdSP({ tipo: 'causa-mortis', data: '2026-05-01', outrosImoveis: 90000, qtdOutrosImoveis: 1, moveis: 5000 });
  assert.equal(r.base, 0);
  assert.ok(r.linhas.some((l) => l.regra === 'art. 6º, I, "c"'));
});
