import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LINHAS, PROCEDIMENTOS, FONTES, indicarProcedimento } from '../src/lib/calc/procedimentos-cobranca.js';
import { CHECKLISTS_EMPRESARIAIS } from '../src/lib/calc/checklists-empresariais.js';
import { expandirObrigacoes, cronologiaObrigacoes, paraCSV, paraICS, dobrar, somaMeses } from '../src/lib/calc/obrigacoes-contratuais.js';
import { controleInadimplencia, serieMensal, inadimplenciaCSV, CHECKLIST_EXECUCAO_COTAS } from '../src/lib/calc/inadimplencia-condominial.js';
import { atualizarDivida } from '../src/lib/calc/divida.js';

// --- FER-029: comparador de procedimentos de cobrança ---
test('procedimentos: toda linha tem as 4 colunas e cita dispositivo', () => {
  const cols = Object.keys(PROCEDIMENTOS);
  assert.equal(cols.length, 4);
  assert.ok(LINHAS.length >= 6);
  for (const l of LINHAS) {
    for (const c of cols) assert.ok(l[c] && l[c].length > 10, `${l.aspecto} / ${c}`);
    assert.match(l.ref, /(CPC|Lei 9\.492|Código Civil)/);
  }
  for (const f of Object.values(FONTES)) assert.match(f.href, /^https:\/\/www\.planalto\.gov\.br\//);
});

test('procedimentos: prazos conferidos no texto do CPC', () => {
  const prazo = LINHAS.find((l) => l.aspecto === 'Primeiro prazo do devedor');
  assert.match(prazo.execucao, /3 dias/); assert.match(prazo.execucao, /10%/);
  assert.match(prazo.monitoria, /15 dias/); assert.match(prazo.monitoria, /5%/);
  assert.match(prazo.cumprimento, /multa de 10% e honorários de 10%/);
  assert.match(prazo.extrajudicial, /três dias úteis/);
  const def = LINHAS.find((l) => l.aspecto === 'Defesa do devedor');
  for (const c of ['monitoria', 'execucao', 'cumprimento']) assert.match(def[c], /15 dias/);
});

test('procedimentos: indicador', () => {
  assert.equal(indicarProcedimento({ sentenca: 'sim' }).procedimento, 'cumprimento');
  assert.equal(indicarProcedimento({ sentenca: 'nao', titulo: 'sim' }).procedimento, 'execucao');
  assert.equal(indicarProcedimento({ sentenca: 'nao', titulo: 'nao', provaEscrita: 'sim' }).procedimento, 'monitoria');
  const c = indicarProcedimento({ sentenca: 'nao', titulo: 'nao', provaEscrita: 'nao' });
  assert.equal(c.procedimento, 'comum'); assert.match(c.motivo, /art\. 397/);
  assert.equal(indicarProcedimento({ sentenca: 'nao' }).procedimento, null);
  assert.equal(indicarProcedimento({}).procedimento, null);
});

// --- FER-030: checklists contratual e de compliance ---
test('checklists empresariais: ids únicos, 15 parâmetros do art. 57 e itens de cláusula penal', () => {
  assert.deepEqual(CHECKLISTS_EMPRESARIAIS.map((c) => c.id), ['contrato', 'compliance']);
  for (const c of CHECKLISTS_EMPRESARIAIS) assert.equal(new Set(c.itens.map((i) => i[0])).size, c.itens.length, c.id);
  const comp = CHECKLISTS_EMPRESARIAIS[1].itens.map((i) => i[2]).filter((n) => /art\. 57, [IVX]+$/.test(n || ''));
  assert.equal(comp.length, 15);
  const contrato = CHECKLISTS_EMPRESARIAIS[0].itens.map((i) => i[2] || '').join(' | ');
  for (const n of ['arts. 412 e 413', 'art. 416', 'MP 2.200-2/2001, art. 10', 'Lei 14.063/2020, art. 4º', 'CPC, art. 63', 'CPC, art. 784, III e § 4º']) assert.ok(contrato.includes(n), n);
});

// --- FER-031: organizador de obrigações ---
test('obrigações: somaMeses ajusta fim de mês', () => {
  assert.equal(somaMeses('2026-01-31', 1), '2026-02-28');
  assert.equal(somaMeses('2027-11-30', 3), '2028-02-29');
  assert.equal(somaMeses('2026-12-15', 1), '2027-01-15');
});

test('obrigações: expande recorrência e valida', () => {
  const r = expandirObrigacoes([{ descricao: 'Aluguel', vencimento: '2026-01-31', repetir: 'mensal', vezes: 3 }, { descricao: '', vencimento: '' }]);
  assert.equal(r.ok, true);
  assert.deepEqual(r.itens.map((i) => i.vencimento), ['2026-01-31', '2026-02-28', '2026-03-31']);
  assert.equal(r.itens[2].parcela, '3/3');
  assert.equal(expandirObrigacoes([]).ok, false);
  assert.equal(expandirObrigacoes([{ descricao: 'x', vencimento: '2026-02-30' }]).ok, false);
  assert.equal(expandirObrigacoes([{ descricao: 'x', vencimento: '2026-02-01', repetir: 'anual', vezes: 0 }]).ok, false);
  assert.equal(expandirObrigacoes([{ descricao: 'x', vencimento: '2026-02-01', repetir: 'mensal', vezes: 120 }, { descricao: 'y', vencimento: '2026-02-01', repetir: 'mensal', vezes: 120 }, { descricao: 'z', vencimento: '2026-02-01', repetir: 'mensal', vezes: 120 }, { descricao: 'w', vencimento: '2026-02-01', repetir: 'mensal', vezes: 120 }, { descricao: 'v', vencimento: '2026-02-01', repetir: 'mensal', vezes: 120 }]).ok, false);
});

test('obrigações: cronologia ordena e classifica', () => {
  const r = cronologiaObrigacoes({
    hoje: '2026-11-29', alertaDias: 15,
    obrigacoes: [
      { descricao: 'Entrega final', vencimento: '2027-03-01' },
      { descricao: 'Pagamento 1', vencimento: '2026-11-20' },
      { descricao: 'Relatório', vencimento: '2026-12-10' },
      { descricao: 'Assinatura do aditivo', vencimento: '2026-11-29' },
      { descricao: 'Sinal', vencimento: '2026-11-01', cumprida: true },
    ],
  });
  assert.equal(r.ok, true);
  assert.deepEqual(r.linha.map((l) => l.descricao), ['Sinal', 'Pagamento 1', 'Assinatura do aditivo', 'Relatório', 'Entrega final']);
  assert.deepEqual(r.linha.map((l) => l.situacao), ['cumprida', 'vencida', 'hoje', 'proxima', 'futura']);
  assert.equal(r.linha[1].dias, -9); assert.equal(r.linha[3].dias, 11);
  assert.deepEqual(r.resumo, { total: 5, vencidas: 1, hoje: 1, proximas: 1, futuras: 1, cumpridas: 1 });
  assert.equal(cronologiaObrigacoes({ hoje: 'x', obrigacoes: [] }).ok, false);
});

test('obrigações: CSV com ponto e vírgula, aspas e neutralização de fórmula', () => {
  const r = cronologiaObrigacoes({ hoje: '2026-11-29', obrigacoes: [{ descricao: '=HYPERLINK("x")', contrato: 'Contrato; nº 1', vencimento: '2026-11-20' }] });
  const csv = paraCSV(r.linha);
  const [cab, l1] = csv.trim().split('\r\n');
  assert.ok(cab.startsWith('Vencimento;Obrigação;'));
  assert.ok(l1.startsWith(`20/11/2026;"'=HYPERLINK(""x"")";;"Contrato; nº 1";;Vencida;-9`), l1);
});

test('obrigações: ICS de dia inteiro, escapado, sem as cumpridas, com alarme e linhas de até 75 octetos', () => {
  const r = cronologiaObrigacoes({ hoje: '2026-11-29', obrigacoes: [
    { descricao: 'Pagar, conferir; enviar', contrato: 'Fornecimento', vencimento: '2026-12-31' },
    { descricao: 'Já feita', vencimento: '2026-11-01', cumprida: true },
    { descricao: 'Ação ' + 'é'.repeat(60), vencimento: '2027-01-05' },
  ] });
  const ics = paraICS(r.linha, { agora: '20261129T120000Z', alertaDias: 3 });
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'));
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 2);
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101'));
  assert.ok(ics.includes('SUMMARY:Pagar\\, conferir\\; enviar'));
  assert.ok(ics.includes('TRIGGER:-P3D'));
  assert.ok(!ics.includes('Já feita'));
  const enc = new TextEncoder();
  for (const linha of ics.split('\r\n')) assert.ok(enc.encode(linha).length <= 75, linha);
  assert.equal(dobrar('a'.repeat(80)).split('\r\n')[1], ' ' + 'a'.repeat(5));
  const uids = ics.match(/UID:.*/g); assert.equal(new Set(uids).size, uids.length);
});

// --- FER-038: controle de inadimplência condominial ---
test('inadimplência: série mensal com fim de mês', () => {
  assert.deepEqual(serieMensal('2026-01-31', 3), ['2026-01-31', '2026-02-28', '2026-03-31']);
  assert.deepEqual(serieMensal('2026-11-10', 3), ['2026-11-10', '2026-12-10', '2027-01-10']);
});

test('inadimplência: reaproveita atualizarDivida e ordena pelo maior débito', () => {
  const r = controleInadimplencia({
    fim: '2026-04-10', juros: { tipo: 'simples', taxaMes: 1 }, multaPct: 2,
    unidades: [
      { unidade: 'Apto 12', valor: 500, primeira: '2026-01-10', quantidade: 3 },
      { unidade: 'Apto 101', valor: 800, primeira: '2026-03-10', quantidade: 1 },
      { unidade: '', valor: 0, primeira: '', quantidade: 0 },
    ],
  });
  assert.equal(r.ok, true);
  assert.deepEqual(r.linhas.map((l) => l.unidade), ['Apto 12', 'Apto 101']);
  // Cada cota dá o mesmo que a calculadora de condomínio atrasado.
  const esperado = ['2026-01-10', '2026-02-10', '2026-03-10'].map((v) => atualizarDivida({ valor: 500, inicio: v, fim: '2026-04-10', indice: null, juros: { tipo: 'simples', taxaMes: 1 }, multaPct: 2, honorariosPct: 0 }).total);
  assert.equal(r.linhas[0].total, Math.round(esperado.reduce((a, b) => a + b, 0) * 100) / 100);
  assert.equal(r.linhas[0].cotas, 3); assert.equal(r.linhas[0].original, 1500); assert.equal(r.linhas[0].multa, 30);
  assert.equal(r.linhas[1].total, 824.27); // 800 + 1% × 31/30 + 2%
  assert.equal(r.totais.unidades, 2); assert.equal(r.totais.cotas, 4);
  assert.equal(r.totais.total, Math.round((r.linhas[0].total + r.linhas[1].total) * 100) / 100);
});

test('inadimplência: taxa legal e correção vêm das séries do Banco Central', () => {
  const selic = { '2026-01': 1.2, '2026-02': 1.0 }; const ipca = { '2026-01': 0.4, '2026-02': 1.5 };
  const r = controleInadimplencia({ fim: '2026-03-10', indice: ipca, juros: { tipo: 'taxaLegal', selic, ipca }, multaPct: 2, unidades: [{ unidade: 'Casa 3', valor: 1000, primeira: '2026-01-10', quantidade: 1 }] });
  const d = r.linhas[0].detalhe[0];
  assert.equal(d.corrigido, 1019.06); // 1000 × 1,004 × 1,015
  assert.equal(d.jurosPct, 0.8); // (1,2 − 0,4) + max(0, 1,0 − 1,5)
});

test('inadimplência: recusa multa acima de 2%, unidade repetida e cota futura; alerta 5 anos', () => {
  const base = { fim: '2026-11-29', juros: { tipo: 'nenhum' } };
  assert.equal(controleInadimplencia({ ...base, multaPct: 5, unidades: [{ unidade: 'A', valor: 1, primeira: '2026-01-01', quantidade: 1 }] }).ok, false);
  assert.match(controleInadimplencia({ ...base, multaPct: 2, unidades: [{ unidade: 'A', valor: 1, primeira: '2026-01-01', quantidade: 1 }, { unidade: 'a', valor: 1, primeira: '2026-01-01', quantidade: 1 }] }).erros.join(), /mais de uma vez/);
  assert.match(controleInadimplencia({ ...base, multaPct: 2, unidades: [{ unidade: 'A', valor: 1, primeira: '2026-10-01', quantidade: 3 }] }).erros.join(), /vencem depois/);
  const r = controleInadimplencia({ ...base, multaPct: 0, unidades: [{ unidade: 'B', valor: 100, primeira: '2021-10-10', quantidade: 3 }] });
  assert.equal(r.linhas[0].prescritas, 2); // 10/10 e 10/11/2021 passaram de 5 anos em 29/11/2026
  assert.equal(r.linhas[0].proxPrescricao, '2026-12-10');
  const csv = inadimplenciaCSV(r);
  assert.ok(csv.includes('B;3;10/10/2021;300,00;300,00;0,00;0,00;300,00;2;10/12/2026'), csv);
});

test('inadimplência: checklist de execução cita o art. 784, X, e o art. 1.336, § 1º', () => {
  const normas = CHECKLIST_EXECUCAO_COTAS.map((i) => i[2] || '').join(' | ');
  assert.ok(normas.includes('CPC, art. 784, X')); assert.ok(normas.includes('1.336, § 1º'));
  assert.equal(new Set(CHECKLIST_EXECUCAO_COTAS.map((i) => i[0])).size, CHECKLIST_EXECUCAO_COTAS.length);
});
