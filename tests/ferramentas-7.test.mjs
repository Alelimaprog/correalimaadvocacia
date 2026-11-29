import { test } from 'node:test';
import assert from 'node:assert/strict';
import { custosPortuarios, ITENS_SUGERIDOS } from '../src/lib/calc/custos-portuarios.js';
import { PAISES, situacaoPais, checklistDocumental, USOS, BRASIL_EIF, HCCH_STATUS } from '../src/lib/calc/apostila-paises.js';
import { CHECKLISTS_TRABALHISTAS } from '../src/lib/calc/checklists-trabalhistas.js';
import { prazoDefesa, enesimoDiaUtil, calendarioAmbiental, ehDiaUtil, CHECKLIST_DEFESA, DOCUMENTOS, resumoDocumentos } from '../src/lib/calc/defesa-ambiental.js';

// --- FER-024: custos portuários ---
test('custos portuários: sem preço padrão nas linhas sugeridas', () => {
  assert.equal(ITENS_SUGERIDOS.length, 5);
  for (const i of ITENS_SUGERIDOS) assert.equal('valor' in i, false);
});
test('custos portuários: soma por contêiner e por processo, converte moeda, por kg', () => {
  const r = custosPortuarios({
    itens: [
      { descricao: 'THC', valor: 1000, moeda: 'BRL', base: 'conteiner' },
      { descricao: 'Armazenagem', valor: 2500, moeda: 'BRL', base: 'processo' },
      { descricao: 'Taxa em dólar', valor: 100, moeda: 'USD', base: 'conteiner' },
      { descricao: '', valor: 0, moeda: 'BRL', base: 'processo' },
    ],
    conteineres: 2, pesoKg: 20000, taxas: { USD: 5.5 },
  });
  assert.ok(r.ok);
  assert.equal(r.linhas.length, 3);
  assert.equal(r.linhas[2].brl, 1100);
  assert.equal(r.total, 2000 + 2500 + 1100);
  assert.equal(r.porConteiner, 2800);
  assert.equal(r.porKg, 0.28);
  assert.equal(r.porTonelada, 280);
  assert.deepEqual(r.porMoeda, { BRL: 4500, USD: 200 });
});
test('custos portuários: erros de taxa, quantidade e valor', () => {
  const r = custosPortuarios({ itens: [{ descricao: 'x', valor: 10, moeda: 'EUR', base: 'processo' }], conteineres: 1, taxas: {} });
  assert.equal(r.ok, false); assert.match(r.erros.join(), /EUR/);
  assert.equal(custosPortuarios({ itens: [{ valor: 10, moeda: 'BRL', base: 'processo' }], conteineres: 0 }).ok, false);
  assert.equal(custosPortuarios({ itens: [{ valor: NaN, moeda: 'BRL', base: 'processo' }], conteineres: 1 }).ok, false);
  assert.match(custosPortuarios({ itens: [{ valor: 0, moeda: 'BRL', base: 'processo' }], conteineres: 1 }).erros.join(), /ao menos uma/);
  const semPeso = custosPortuarios({ itens: [{ valor: 10, moeda: 'BRL', base: 'processo' }], conteineres: 1 });
  assert.equal(semPeso.porKg, null);
});

// --- FER-034: apostila por país ---
test('apostila: 25 países, ids únicos, datas no formato ISO', () => {
  assert.equal(PAISES.length, 25);
  assert.equal(new Set(PAISES.map((p) => p.id)).size, 25);
  for (const p of PAISES) if (p.parte) assert.match(p.eif, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(BRASIL_EIF, '2016-08-14');
  assert.match(HCCH_STATUS, /^https:\/\/www\.hcch\.net\/.*cid=41$/);
});
test('apostila: datas conferidas na tabela HCCH', () => {
  const g = (id) => PAISES.find((p) => p.id === id);
  assert.equal(g('china').eif, '2023-11-07'); assert.equal(g('china').tipo, 'A**');
  assert.equal(g('canada').eif, '2024-01-11');
  assert.equal(g('arabia-saudita').eif, '2022-12-07');
  assert.equal(g('eua').eif, '1981-10-15');
  assert.equal(g('emirados-arabes').parte, false);
});
test('apostila: relação com o Brasil começa na data mais recente das duas', () => {
  assert.equal(situacaoPais('portugal').desde, BRASIL_EIF);
  assert.equal(situacaoPais('chile').desde, '2016-08-30');
  assert.equal(situacaoPais('canada').via, 'apostila');
  assert.equal(situacaoPais('canada', '2023-12-01').via, 'legalizacao');
  assert.equal(situacaoPais('emirados-arabes').via, 'legalizacao');
  assert.match(situacaoPais('china').nota, /Índia/);
  assert.equal(situacaoPais('xx'), null);
});
test('apostila: checklist junta uso, via e tradução', () => {
  const c = checklistDocumental('italia', 'sucessao');
  const ids = c.itens.map((i) => i[0]);
  assert.ok(ids.includes('apostila') && ids.includes('traducao') && !ids.includes('legaliza'));
  const d = checklistDocumental('emirados-arabes', 'procuracao');
  assert.ok(d.itens.some((i) => i[0] === 'legaliza') && !d.itens.some((i) => i[0] === 'apostila'));
  assert.equal(USOS.length, 3);
  assert.equal(checklistDocumental('italia', 'nada'), null);
});

// --- FER-036: checklists trabalhistas ---
test('trabalhista: seis listas, ids únicos e normas só das fontes conferidas', () => {
  assert.equal(CHECKLISTS_TRABALHISTAS.length, 6);
  const ids = CHECKLISTS_TRABALHISTAS.flatMap((c) => c.itens.map((i) => i[0]));
  assert.equal(new Set(ids).size, ids.length);
  const permitidas = /^(CLT, art\. (14|29|41|74|134|135|137|145|157|168|200|459|464|477|484)\b|Lei 8\.036\/1990, art\. (15|18)\b|Lei 8\.213\/1991, art\. (22|58)\b|Decreto 8\.373\/2014|NR-(1|5|6|7|9)\b)/;
  for (const c of CHECKLISTS_TRABALHISTAS) for (const [, , norma] of c.itens) if (norma) for (const parte of norma.split('; ')) assert.match(parte, permitidas, parte);
});
test('trabalhista: pontos-chave conferidos no texto', () => {
  const txt = JSON.stringify(CHECKLISTS_TRABALHISTAS);
  assert.match(txt, /mais de 20 trabalhadores/);
  assert.match(txt, /até o dia 20/);
  assert.match(txt, /1º dia útil seguinte/);
  assert.match(txt, /5 dias úteis/);
  assert.match(txt, /até 2 dias antes/);
  assert.doesNotMatch(txt, /passivo estimado|R\$/);
});

// --- FER-037: auto de infração ambiental ---
test('ambiental: prazo de 20 dias, exclui o dia da ciência', () => {
  const r = prazoDefesa('2026-11-27');
  assert.equal(r.final, '2026-12-17'); assert.equal(r.prorrogado, false);
});
test('ambiental: prorroga do domingo e do Natal para o dia útil seguinte', () => {
  assert.equal(prazoDefesa('2026-11-30').final, '2026-12-21');
  const n = prazoDefesa('2026-12-05');
  assert.equal(n.nominal, '2026-12-25'); assert.equal(n.final, '2026-12-28'); assert.ok(n.prorrogado);
  assert.equal(prazoDefesa('2026-02-30').ok, false);
});
test('ambiental: feriados nacionais (Lei 662/1949, 6.802/1980, 14.759/2023)', () => {
  for (const d of ['2027-01-01', '2027-04-21', '2027-10-12', '2027-11-20', '2027-11-02']) assert.equal(ehDiaUtil(d), false, d);
  assert.equal(ehDiaUtil('2027-01-04'), true);
});
test('ambiental: calendário com RAPP e TCFA', () => {
  assert.equal(enesimoDiaUtil(2027, 1, 5), '2027-01-08');
  const c = calendarioAmbiental(2027);
  assert.ok(c.ok);
  assert.deepEqual(c.eventos.map((e) => e.data), ['2027-01-08', '2027-02-01', '2027-03-31', '2027-04-07', '2027-07-07', '2027-10-07']);
  assert.match(c.eventos[0].titulo, /4º trimestre de 2026/);
  assert.match(c.eventos[2].base, /17-C, § 1º/);
  assert.equal(calendarioAmbiental('abc').ok, false);
});
test('ambiental: checklist e organizador de documentos', () => {
  assert.ok(CHECKLIST_DEFESA.some(([, t, n]) => /20 dias/.test(t) && /art\. 113/.test(n)));
  assert.ok(!JSON.stringify(CHECKLIST_DEFESA).includes('audiência de conciliação'));
  const r = resumoDocumentos({ 'doc-auto': 'tenho', 'doc-procuracao': 'pedir', 'doc-imovel': 'nao' });
  assert.equal(r.tenho, 1); assert.equal(r.pedir, 1); assert.equal(r.nao, 1); assert.equal(r.pendente, DOCUMENTOS.length - 3);
  assert.deepEqual(r.faltam, ['Procuração para o advogado']);
});
