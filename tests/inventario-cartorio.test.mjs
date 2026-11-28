// Testes do verificador "Meu inventário pode ser feito em cartório?" (FER-017).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avaliarInventario } from '../src/lib/calc/inventario-cartorio.js';

const base = { consenso: 'sim', incapaz: 'nao', testamento: 'nao', uniao: 'nao', exterior: 'nao' };
const ids = (r) => r.motivos.map((m) => m.id);

test('caso simples (CPC 610, § 1º): cartório, com nota do ITCMD da Res. 695', () => {
  const r = avaliarInventario(base);
  assert.equal(r.ok, true); assert.equal(r.via, 'cartorio'); assert.equal(r.motivos.length, 0);
  assert.match(r.itcmd, /não depende da prova de que o ITCMD foi pago antes/);
  assert.match(r.itcmd, /5 dias/); assert.match(r.itcmd, /continua devido/);
  assert.ok(r.proximos.some((p) => /art\. 611/.test(p) && /art\. 31/.test(p)));
  assert.ok(r.proximos.some((p) => /advogado ou defensor/.test(p)));
});
test('sem consenso: judicial, sem nota de ITCMD da escritura', () => {
  const r = avaliarInventario({ ...base, consenso: 'nao' });
  assert.equal(r.via, 'judicial'); assert.deepEqual(ids(r), ['sem-consenso']); assert.equal(r.itcmd, '');
  assert.ok(r.proximos.some((p) => /art\. 2º/.test(p)));
});
test('menor ou incapaz (art. 12-A): cartório com condições — parte ideal, MP, sem disposição', () => {
  const r = avaliarInventario({ ...base, incapaz: 'sim' });
  assert.equal(r.via, 'condicoes');
  const h = r.motivos[0].html;
  assert.match(h, /parte ideal de cada um dos bens/); assert.match(h, /Ministério Público/); assert.match(h, /impugnar/); assert.match(h, /art\. 12-A/);
});
test('nascituro (art. 12-A, § 2º): aguardar o nascimento', () => {
  const r = avaliarInventario({ ...base, incapaz: 'nascituro' });
  assert.equal(r.via, 'condicoes'); assert.match(r.motivos[0].html, /§ 2º/);
});
test('testamento sem sentença autorizando: etapa judicial antes (art. 12-B, II)', () => {
  const r = avaliarInventario({ ...base, testamento: 'sim', sentenca: 'nao', irrevogavel: 'nao' });
  assert.equal(r.via, 'etapa'); assert.ok(ids(r).includes('testamento-etapa'));
  assert.match(r.motivos.find((m) => m.id === 'testamento-etapa').html, /12-B, II/);
});
test('testamento com sentença transitada autorizando: cartório com condições', () => {
  const r = avaliarInventario({ ...base, testamento: 'sim', sentenca: 'sim', irrevogavel: 'nao' });
  assert.equal(r.via, 'condicoes'); assert.ok(ids(r).includes('testamento-ok'));
});
test('testamento que reconhece filho (art. 12-B, § 1º): judicial mesmo com sentença', () => {
  const r = avaliarInventario({ ...base, testamento: 'sim', sentenca: 'sim', irrevogavel: 'sim' });
  assert.equal(r.via, 'judicial'); assert.deepEqual(ids(r), ['testamento-irrevogavel']);
});
test('testamento revogado/caduco sem sentença: etapa judicial (art. 12-B, V)', () => {
  const r = avaliarInventario({ ...base, testamento: 'ineficaz', sentenca: 'nao', irrevogavel: 'naosei' });
  assert.equal(r.via, 'etapa'); assert.match(r.motivos[0].html, /12-B, V/); assert.ok(ids(r).includes('testamento-certidao'));
});
test('testamento + menor: condições dos dois artigos acumuladas', () => {
  const r = avaliarInventario({ ...base, incapaz: 'sim', testamento: 'sim', sentenca: 'sim', irrevogavel: 'nao' });
  assert.equal(r.via, 'condicoes'); assert.ok(ids(r).includes('incapaz') && ids(r).includes('testamento-ok'));
});
test('não sabe se há testamento: CENSEC e art. 21', () => {
  const r = avaliarInventario({ ...base, testamento: 'naosei' });
  assert.equal(r.via, 'condicoes'); assert.match(r.motivos[0].html, /CENSEC/); assert.match(r.motivos[0].html, /art\. 21/);
});
test('união estável (art. 18): reconhecida ou registrada -> cartório; sem registro ou controversa -> judicial', () => {
  assert.equal(avaliarInventario({ ...base, uniao: 'reconhecida' }).via, 'cartorio');
  assert.equal(avaliarInventario({ ...base, uniao: 'unico-registrada' }).via, 'cartorio');
  assert.equal(avaliarInventario({ ...base, uniao: 'unico-sem-registro' }).via, 'judicial');
  assert.equal(avaliarInventario({ ...base, uniao: 'controversa' }).via, 'judicial');
});
test('bens no exterior (art. 29): condições', () => {
  const r = avaliarInventario({ ...base, exterior: 'sim' });
  assert.equal(r.via, 'condicoes'); assert.match(r.motivos[0].html, /art\. 29/);
});
test('a via mais restritiva prevalece', () => {
  const r = avaliarInventario({ ...base, consenso: 'nao', incapaz: 'sim', testamento: 'sim', sentenca: 'nao', irrevogavel: 'nao' });
  assert.equal(r.via, 'judicial'); assert.ok(r.motivos.length >= 3);
});
test('respostas faltando ou inválidas geram erro', () => {
  assert.equal(avaliarInventario({}).ok, false);
  const r = avaliarInventario({ ...base, testamento: 'sim' });
  assert.equal(r.ok, false); assert.equal(r.erros.length, 2);
  assert.equal(avaliarInventario({ ...base, consenso: '<b>x</b>' }).ok, false);
  // sem testamento, sentenca/irrevogavel não são exigidas
  assert.equal(avaliarInventario(base).ok, true);
});
