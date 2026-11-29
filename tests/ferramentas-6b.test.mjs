// Testes das ferramentas de família internacional (FER-032, FER-033, FER-035).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIAS, novoItem, totais, paraCsv, campoCsv, lerSalvo, valorDoFalecido, MAX_ITENS } from '../src/lib/calc/organizador-bens.js';
import { CHECKLIST_EXTERIOR, TOTAL_ITENS_EXTERIOR } from '../src/lib/calc/herdeiro-exterior.js';
import { FLUXOS, basesCitadas } from '../src/lib/calc/fluxos-internacionais.js';

const it = (categoria, descricao, valor, percentual, obs) => { const r = novoItem({ categoria, descricao, valor, percentual, obs }); assert.equal(r.ok, true, JSON.stringify(r)); return r.item; };

// --- FER-032: organizador de bens ---
test('organizador: categorias pedidas, com VGBL/PGBL "a verificar"', () => {
  const ids = CATEGORIAS.map((c) => c.id);
  for (const id of ['imovel', 'veiculo', 'conta', 'investimento', 'previdencia', 'divida']) assert.ok(ids.includes(id), id);
  assert.equal(CATEGORIAS.find((c) => c.id === 'previdencia').grupo, 'verificar');
  assert.equal(CATEGORIAS.find((c) => c.id === 'divida').grupo, 'divida');
});

test('organizador: valida tipo, descrição, valor e percentual', () => {
  assert.equal(novoItem({ descricao: 'x' }).ok, false);
  assert.equal(novoItem({ categoria: 'imovel', descricao: '  ' }).ok, false);
  assert.match(novoItem({ categoria: 'imovel', descricao: 'Casa', valor: 'abc' }).erros.join(), /Valor inválido/);
  assert.match(novoItem({ categoria: 'imovel', descricao: 'Casa', valor: '-5' }).erros.join(), /Valor inválido/);
  assert.match(novoItem({ categoria: 'imovel', descricao: 'Casa', percentual: '150' }).erros.join(), /entre 0 e 100/);
  assert.match(novoItem({ categoria: 'imovel', descricao: 'Casa', percentual: '0' }).erros.join(), /entre 0 e 100/);
  const r = it('imovel', 'Apartamento', '350.000,00', '50');
  assert.deepEqual(r, { categoria: 'imovel', descricao: 'Apartamento', valor: 350000, percentual: 50, obs: '' });
  assert.equal(valorDoFalecido(r), 175000);
  assert.equal(it('conta', 'Poupança', '').valor, null); // valor pode ficar em branco
});

test('organizador: totais com meação, dívida e previdência fora do saldo', () => {
  const itens = [
    it('imovel', 'Apartamento', '400.000,00', '50'),
    it('veiculo', 'Carro', '60.000'),
    it('conta', 'Conta corrente', '12.345,67'),
    it('investimento', 'CDB', ''),
    it('previdencia', 'VGBL', '100.000,00'),
    it('divida', 'Financiamento', '20.000,00'),
  ];
  const t = totais(itens);
  assert.equal(t.bens, 272345.67);
  assert.equal(t.dividas, 20000);
  assert.equal(t.saldo, 252345.67);
  assert.equal(t.aVerificar, 100000);
  assert.equal(t.semValor, 1);
  assert.equal(t.quantidade, 6);
  assert.equal(t.porCategoria.imovel.total, 200000);
  assert.equal(t.porCategoria.investimento.semValor, 1);
});

test('organizador: CSV com ponto e vírgula, BOM, vírgula decimal e totais', () => {
  const csv = paraCsv([it('imovel', 'Casa; com "aspas"', '1.000,50', '100', 'matrícula 123'), it('divida', 'Cartão', '200')]);
  assert.ok(csv.startsWith('﻿Tipo;Grupo;Descrição'));
  assert.ok(csv.includes('Imóvel;Bem;"Casa; com ""aspas""";1000,50;100;1000,50;matrícula 123'));
  assert.ok(csv.includes('Saldo estimado (bens menos dívidas);;;;;800,50;'));
  assert.ok(csv.includes('VGBL, PGBL e seguros (a verificar, fora do saldo);;;;;0,00;'));
});

test('organizador: CSV neutraliza fórmulas de planilha', () => {
  assert.equal(campoCsv('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  assert.equal(campoCsv('+1'), "'+1");
  assert.equal(campoCsv('@soma'), "'@soma");
  assert.equal(campoCsv('normal'), 'normal');
});

test('organizador: lê o salvo do navegador descartando lixo', () => {
  assert.deepEqual(lerSalvo('não é json'), []);
  assert.deepEqual(lerSalvo('{"a":1}'), []);
  const salvo = JSON.stringify([{ categoria: 'imovel', descricao: 'Casa', valor: 1000, percentual: 100, obs: '' }, { categoria: 'hacker', descricao: '<script>' }, null, { categoria: 'conta', descricao: 'Poupança', valor: null, percentual: 100 }]);
  const l = lerSalvo(salvo);
  assert.equal(l.length, 2); assert.equal(l[0].valor, 1000); assert.equal(l[1].valor, null);
  assert.equal(lerSalvo(JSON.stringify(Array.from({ length: MAX_ITENS + 10 }, () => ({ categoria: 'conta', descricao: 'c' })))).length, MAX_ITENS);
});

// --- FER-033: checklist do herdeiro no exterior ---
test('herdeiro no exterior: grupos e itens com ids únicos', () => {
  const ids = CHECKLIST_EXTERIOR.flatMap((g) => g.itens.map((i) => i[0]));
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids.length, TOTAL_ITENS_EXTERIOR);
  assert.deepEqual(CHECKLIST_EXTERIOR.map((g) => g.id), ['cpf', 'procuracao', 'apostila', 'traducao', 'remoto', 'outros']);
});

test('herdeiro no exterior: normas conferidas e numeração atual do e-Notariado', () => {
  const txt = JSON.stringify(CHECKLIST_EXTERIOR);
  for (const n of ['Decreto 8.660/2016', 'Res. CNJ 228/2016', 'Res. CNJ 35/2007, art. 12', 'LINDB, art. 18', 'CPC, art. 192', 'Lei 6.015/1973, art. 148', 'Lei 14.195/2021', 'Provimento CNJ 149/2023, art. 286']) assert.ok(txt.includes(n), n);
  // Provimento 100/2020 foi revogado pelo 149/2023: só pode aparecer como revogado.
  assert.ok(!/Provimento CNJ 100\/2020, art/.test(txt));
  assert.match(txt, /revogou o Provimento 100\/2020/);
});

// --- FER-035: fluxogramas ---
test('fluxos: três procedimentos, cada passo com título, texto e base legal', () => {
  assert.deepEqual(FLUXOS.map((f) => f.id), ['homologacao', 'rogatoria', 'auxilio']);
  for (const f of FLUXOS) {
    const passos = [...f.passos, ...(f.ativa ? f.ativa.passos : [])];
    assert.ok(passos.length >= 3, f.id);
    for (const p of passos) { assert.ok(p.titulo && p.texto, f.id); assert.ok(Array.isArray(p.base) && p.base.length > 0, `${f.id}: ${p.titulo}`); }
  }
});

test('fluxos: só bases da lista conferida (CF, CPC, RISTJ indicado pelo STJ, Decreto 8.660, página do STJ)', () => {
  const ok = /^(Constituição, art\. 10[59]|CPC, arts?\. |RISTJ, arts\. 216-[ACD]|Decreto 8\.660\/2016$|STJ, página oficial)/;
  for (const b of basesCitadas()) assert.match(b, ok, b);
  const txt = JSON.stringify(FLUXOS);
  for (const a of ['CPC, art. 28', 'CPC, art. 36', 'CPC, arts. 960', 'CPC, art. 963', 'CPC, art. 965', 'CPC, arts. 33 e 34']) assert.ok(txt.includes(a), a);
  assert.ok(!/216-O/.test(txt), 'artigo do RISTJ não conferido');
});

test('organizador: valor com ponto de milhar sem vírgula e com R$', async () => {
  const { parseValor } = await import('../src/lib/calc/organizador-bens.js');
  assert.equal(parseValor('60.000'), 60000);
  assert.equal(parseValor('1.234.567'), 1234567);
  assert.equal(parseValor('R$ 1.500,25'), 1500.25);
  assert.equal(parseValor('10.5'), 10.5);
  assert.ok(Number.isNaN(parseValor('1,2,3')));
});
