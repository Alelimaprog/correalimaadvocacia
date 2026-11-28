import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cronologiaImportacao } from '../src/lib/calc/cronologia-importacao.js';
import { LINHAS, MODALIDADES, FONTES, indicarModalidade } from '../src/lib/calc/modalidades-importacao.js';
import { estadiaCaminhao, VALOR_LEI, fmtDuracao } from '../src/lib/calc/estadia-caminhao.js';
import { clausulaPenal } from '../src/lib/calc/clausula-penal.js';

// --- Cronologia da importação ---
const D = { embarque: '2026-10-01', chegada: '2026-10-31', presenca: '2026-11-01', registro: '2026-11-03', parametrizacao: '2026-11-04', desembaraco: '2026-11-10', retirada: '2026-11-12', devolucao: '2026-11-20' };

test('cronologia: intervalos em dias corridos', () => {
  const r = cronologiaImportacao({ datas: D, hoje: '2026-11-28' });
  assert.equal(r.ok, true);
  const by = Object.fromEntries(r.intervalos.map((i) => [i.rotulo, i.dias]));
  assert.equal(by['Trânsito internacional'], 30);
  assert.equal(by['Do registro ao desembaraço'], 7);
  assert.equal(by['Da chegada ao desembaraço'], 10);
  assert.equal(by['Do embarque à retirada (ciclo total)'], 42);
  assert.equal(r.linha.length, 8); assert.equal(r.linha[7].diaDoCiclo, 50);
  assert.deepEqual(r.avisos, []);
});

test('cronologia: free time de 14 dias desde a chegada, devolução em 20/11 = 21 dias de uso, 7 excedentes', () => {
  const r = cronologiaImportacao({ datas: D, hoje: '2026-11-28', freeTime: 14 });
  assert.equal(r.conteiner.diasUso, 21); // 31/10 a 20/11, contando os dois
  assert.equal(r.conteiner.fimFreeTime, '2026-11-13');
  assert.equal(r.conteiner.diasExcedentes, 7);
  assert.equal(r.conteiner.primeiroDiaCobrado, '2026-11-14');
  assert.equal(r.conteiner.emCurso, false);
});

test('cronologia: sem devolução usa a data de referência e mostra dias restantes', () => {
  const r = cronologiaImportacao({ datas: { chegada: '2026-11-20' }, hoje: '2026-11-28', freeTime: 14 });
  assert.equal(r.conteiner.diasUso, 9); assert.equal(r.conteiner.emCurso, true);
  assert.equal(r.conteiner.diasExcedentes, 0); assert.equal(r.conteiner.diasRestantes, 5);
});

test('cronologia: contagem sem o dia inicial', () => {
  const r = cronologiaImportacao({ datas: D, hoje: '2026-11-28', freeTime: 14, inclusivo: false });
  assert.equal(r.conteiner.diasUso, 20); assert.equal(r.conteiner.fimFreeTime, '2026-11-14'); assert.equal(r.conteiner.diasExcedentes, 6);
});

test('cronologia: armazenagem desde a presença de carga, em períodos de 7 dias', () => {
  const r = cronologiaImportacao({ datas: D, hoje: '2026-11-28', periodoArmazenagem: 7 });
  assert.equal(r.armazenagem.dias, 12); // 01/11 a 12/11
  assert.equal(r.armazenagem.periodos, 2); assert.equal(r.armazenagem.fimPeriodoAtual, '2026-11-14');
  const r2 = cronologiaImportacao({ datas: { chegada: '2026-11-01', retirada: '2026-11-05' }, hoje: '2026-11-28' });
  assert.equal(r2.armazenagem.dias, 5); assert.ok(r2.avisos.some((a) => a.includes('desde a chegada')));
});

test('cronologia: datas fora de ordem geram aviso, não erro; intervalo negativo vira null', () => {
  const r = cronologiaImportacao({ datas: { chegada: '2026-11-10', registro: '2026-11-05', desembaraco: '2026-11-12' }, hoje: '2026-11-28' });
  assert.equal(r.ok, true);
  assert.ok(r.avisos.some((a) => a.includes('registro antecipado')));
  assert.equal(r.intervalos.find((i) => i.rotulo === 'Da chegada ao registro da declaração').dias, null);
});

test('cronologia: validações', () => {
  assert.equal(cronologiaImportacao({ datas: {}, hoje: '2026-11-28' }).ok, false);
  assert.equal(cronologiaImportacao({ datas: { chegada: '2026-13-40' }, hoje: '2026-11-28' }).ok, false);
  assert.equal(cronologiaImportacao({ datas: { chegada: '2026-11-01' }, hoje: '2026-11-28', freeTime: 2.5 }).ok, false);
  assert.equal(cronologiaImportacao({ datas: { chegada: '2026-11-01' }, hoje: '2026-11-28', periodoArmazenagem: 0 }).ok, false);
  const r = cronologiaImportacao({ datas: { presenca: '2026-11-01' }, hoje: '2026-11-28', freeTime: 7 });
  assert.equal(r.conteiner, null); assert.ok(r.avisos.some((a) => a.includes('free time')));
});

// --- Modalidades de importação ---
test('modalidades: todas as linhas têm as três colunas e a referência', () => {
  assert.ok(LINHAS.length >= 8);
  for (const l of LINHAS) for (const k of [...Object.keys(MODALIDADES), 'aspecto', 'ref']) assert.ok(typeof l[k] === 'string' && l[k].length > 0, `${l.aspecto} ${k}`);
  for (const f of Object.values(FONTES)) assert.match(f.href, /^https?:\/\/(www\.planalto\.gov\.br|normas\.receita\.fazenda\.gov\.br)\//);
  // Não cita as INs revogadas pela IN RFB 1.861/2018 como vigentes.
  assert.ok(!JSON.stringify(LINHAS).match(/IN SRF (n[ºo] )?(225|634)/));
});

test('modalidades: indicador', () => {
  assert.equal(indicarModalidade({ paraQuem: 'proprio', quemCompra: 'importador', recursos: 'importador' }).modalidade, 'propria');
  assert.equal(indicarModalidade({ paraQuem: 'terceiro', quemCompra: 'terceiro', recursos: 'terceiro' }).modalidade, 'contaOrdem');
  assert.equal(indicarModalidade({ paraQuem: 'terceiro', quemCompra: 'importador', recursos: 'terceiro' }).modalidade, 'contaOrdem');
  assert.equal(indicarModalidade({ paraQuem: 'terceiro', quemCompra: 'importador', recursos: 'importador' }).modalidade, 'encomenda');
  assert.equal(indicarModalidade({ paraQuem: 'proprio', quemCompra: 'importador', recursos: 'terceiro' }).modalidade, null);
  assert.equal(indicarModalidade({ paraQuem: 'proprio' }).modalidade, null);
});

// --- Estadia de caminhão ---
test('estadia: 8h10 de espera, 5 h de franquia, fração arredonda: 4 h × 30 t × 1,38 = 165,60', () => {
  const r = estadiaCaminhao({ chegada: '2026-11-28T06:00', saida: '2026-11-28T14:10', capacidadeT: 30 });
  assert.equal(r.ok, true); assert.equal(r.minutos, 490); assert.equal(r.minutosCobraveis, 190);
  assert.equal(r.horasCobradas, 4); assert.equal(r.valorHora, 41.4); assert.equal(r.total, 165.6);
  assert.equal(r.usouValorDaLei, true); assert.equal(VALOR_LEI, 1.38);
});

test('estadia: dentro da franquia não há valor; exatamente 5 h também não', () => {
  assert.equal(estadiaCaminhao({ horas: 4.5, capacidadeT: 30 }).total, 0);
  const r = estadiaCaminhao({ chegada: '2026-11-28T06:00', saida: '2026-11-28T11:00', capacidadeT: 30 });
  assert.equal(r.excedeu, false); assert.equal(r.total, 0);
});

test('estadia: leitura desde a chegada e valor informado pelo usuário', () => {
  const r = estadiaCaminhao({ horas: 7, capacidadeT: 27.5, desdeChegada: true, valorTonHora: 2 });
  assert.equal(r.horasCobradas, 7); assert.equal(r.total, 385); assert.equal(r.usouValorDaLei, false);
  const r2 = estadiaCaminhao({ chegada: '2026-11-28T22:00', saida: '2026-11-29T04:01', capacidadeT: 10 }); // atravessa a meia-noite: 6h01
  assert.equal(r2.horasCobradas, 2); assert.equal(r2.total, 27.6);
  assert.equal(fmtDuracao(361), '6 h 01 min');
});

test('estadia: validações', () => {
  assert.equal(estadiaCaminhao({ chegada: '2026-11-28T10:00', saida: '2026-11-28T09:00', capacidadeT: 30 }).ok, false);
  assert.equal(estadiaCaminhao({ capacidadeT: 30 }).ok, false);
  assert.equal(estadiaCaminhao({ horas: 6, capacidadeT: 0 }).ok, false);
  assert.equal(estadiaCaminhao({ horas: 6, capacidadeT: 30, valorTonHora: -1 }).ok, false);
});

// --- Cláusula penal ---
test('cláusula penal: percentual dentro do limite', () => {
  const r = clausulaPenal({ obrigacao: 100000, modo: 'percentual', percentual: 20 });
  assert.equal(r.multa, 20000); assert.equal(r.excede, false); assert.equal(r.exigivelAteLimite, 20000);
});

test('cláusula penal: multa fixa acima da obrigação (art. 412)', () => {
  const r = clausulaPenal({ obrigacao: 50000, modo: 'fixo', valorFixo: 80000 });
  assert.equal(r.excede, true); assert.equal(r.excesso, 30000); assert.equal(r.exigivelAteLimite, 50000); assert.equal(r.percentualDaObrigacao, 160);
});

test('cláusula penal: multa diária que ultrapassa o limite e referência do art. 413', () => {
  const r = clausulaPenal({ obrigacao: 10000, modo: 'periodica', percentual: 1, periodos: 150 });
  assert.equal(r.multa, 15000); assert.equal(r.excede, true); assert.equal(r.exigivelAteLimite, 10000);
  const p = clausulaPenal({ obrigacao: 10000, modo: 'periodica', percentual: 0.5, periodos: 30, baseParcial: 4000, cumprido: 60 });
  assert.equal(p.multa, 600); assert.equal(p.base, 4000); assert.equal(p.referenciaProporcional, 240);
});

test('cláusula penal: validações', () => {
  assert.equal(clausulaPenal({ obrigacao: 0, modo: 'percentual', percentual: 10 }).ok, false);
  assert.equal(clausulaPenal({ obrigacao: 1000, modo: 'x' }).ok, false);
  assert.equal(clausulaPenal({ obrigacao: 1000, modo: 'periodica', percentual: 1, periodos: 1.5 }).ok, false);
  assert.equal(clausulaPenal({ obrigacao: 1000, modo: 'percentual', percentual: 10, cumprido: 120 }).ok, false);
});
