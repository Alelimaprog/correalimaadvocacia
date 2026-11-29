import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rescisaoEmpregador, diasAviso, avos13, avosFerias, anosCompletos } from '../src/lib/calc/rescisao-empregador.js';

const D = (s) => new Date(s + 'T00:00:00Z');
test('aviso prévio proporcional: 30 + 3 por ano completo, até 90', () => {
  assert.equal(diasAviso(0), 30); assert.equal(diasAviso(1), 33); assert.equal(diasAviso(5), 45); assert.equal(diasAviso(25), 90);
  assert.equal(anosCompletos(D('2020-03-01'), D('2026-02-28')), 6); assert.equal(anosCompletos(D('2020-03-01'), D('2026-02-27')), 5);
});
test('avos de 13º (15 dias contam o mês) e de férias (fração > 14 dias)', () => {
  assert.equal(avos13(D('2020-01-01'), D('2026-03-14')), 2);
  assert.equal(avos13(D('2020-01-01'), D('2026-03-15')), 3);
  assert.equal(avos13(D('2026-02-20'), D('2026-05-31')), 3); // fev com 9 dias não conta
  assert.deepEqual(avosFerias(D('2025-01-10'), D('2026-03-23')), { avos: 2, inicioPeriodo: '2026-01-10', periodosCompletos: 1 }); // 2 meses + 14 dias
  assert.equal(avosFerias(D('2025-01-10'), D('2026-03-24')).avos, 3); // 2 meses + 15 dias
});
test('dispensa sem justa causa com aviso indenizado projeta a saída', () => {
  // 3 anos completos: aviso 39 dias; saída 15/06/2026 projetada para 24/07/2026.
  const r = rescisaoEmpregador({ modalidade: 'sem-justa-causa', admissao: '2023-01-02', desligamento: '2026-06-15', salario: 3000, saldoFgts: 10000 });
  assert.equal(r.ok, true); assert.equal(r.diasAviso, 39); assert.equal(r.dataProjetada, '2026-07-24');
  const v = Object.fromEntries(r.linhas.map((l) => [l.item.split(' (')[0], l.valor]));
  assert.equal(v['Saldo de salário'], 1500);
  assert.equal(v['Aviso prévio indenizado'], 3900);
  assert.equal(v['13º salário proporcional'], 1750); // 7/12
  assert.equal(v['Férias proporcionais'], 2333.33); // 7/12 + 1/3 (02/01 a 24/07: 6 meses e 23 dias)
  assert.equal(r.fgtsMes, 260); // 8% de (1.500 + 1.750)
  assert.equal(r.multaFgts, 4104); // 40% de (10.000 + 260)
  assert.equal(r.total, r.verbas + 260 + 4104); assert.equal(r.prazoPagamento, '2026-06-25');
});
test('acordo do art. 484-A: aviso e multa pela metade', () => {
  const r = rescisaoEmpregador({ modalidade: 'acordo', admissao: '2023-01-02', desligamento: '2026-06-15', salario: 3000, saldoFgts: 10000 });
  assert.equal(r.linhas.find((l) => l.item.startsWith('Aviso')).valor, 1950);
  assert.equal(r.pctMulta, 20); assert.equal(r.multaFgts, 2052);
});
test('pedido de demissão: sem aviso nem multa; desconto opcional; férias proporcionais antes de 12 meses só com a opção', () => {
  const r = rescisaoEmpregador({ modalidade: 'pedido', admissao: '2026-01-05', desligamento: '2026-07-20', salario: 3000, descontarAviso: true });
  assert.equal(r.multaFgts, 0); assert.ok(r.linhas.some((l) => l.valor === -3000));
  assert.equal(r.linhas.some((l) => l.item.startsWith('Férias proporcionais')), false);
  assert.ok(r.avisos.some((a) => a.includes('art. 147')));
  const s = rescisaoEmpregador({ modalidade: 'pedido', admissao: '2026-01-05', desligamento: '2026-07-20', salario: 3000, feriasPropPedidoMenos12: true });
  assert.equal(s.linhas.find((l) => l.item.startsWith('Férias proporcionais')).valor, 2333.33); // 7/12 + 1/3 (05/01 a 20/07: 6 meses e 16 dias)
});
test('justa causa: saldo e férias vencidas (simples e em dobro) com 1/3, nada mais', () => {
  const r = rescisaoEmpregador({ modalidade: 'justa-causa', admissao: '2022-01-10', desligamento: '2026-04-10', salario: 3000, feriasVencidas: 2, feriasEmDobro: 1 });
  assert.deepEqual(r.linhas.map((l) => l.valor), [1000, 8000, 4000]);
  assert.equal(r.multaFgts, 0); assert.equal(r.fgtsMes, 80);
});
test('validações', () => {
  assert.equal(rescisaoEmpregador({ modalidade: 'x', admissao: '2026-01-01', desligamento: '2026-02-01', salario: 1 }).ok, false);
  assert.equal(rescisaoEmpregador({ modalidade: 'pedido', admissao: '2026-03-01', desligamento: '2026-02-01', salario: 1 }).ok, false);
  assert.equal(rescisaoEmpregador({ modalidade: 'pedido', admissao: '2026-01-01', desligamento: '2026-02-01', salario: 0 }).ok, false);
  assert.equal(rescisaoEmpregador({ modalidade: 'pedido', admissao: '2026-01-01', desligamento: '2026-02-01', salario: 1, feriasVencidas: 1, feriasEmDobro: 2 }).ok, false);
});
test('fevereiro trabalhado inteiro gera saldo de salário cheio (mês comercial de 30 dias)', () => {
  const r = rescisaoEmpregador({ modalidade: 'sem-justa-causa', admissao: '2024-03-01', desligamento: '2026-02-28', salario: 3000, aviso: 'indenizado' });
  const linha = (r.linhas || r.itens || []).find((l) => /Saldo de salário/.test(l.item || l.rotulo || ''));
  assert.ok(linha, JSON.stringify(r).slice(0, 300));
  assert.match(linha.item || linha.rotulo, /30 dias/);
});
