import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compactar, indexar, buscar, normalizar } from '../src/lib/calc/ncm.js';

// Amostra no formato oficial (estrutura conferida em 28/11/2026). Os 6.000 itens "99xx" são
// fictícios e só existem para passar do mínimo de tamanho que a validação exige.
const L = (Codigo, Descricao, Data_Fim = '31/12/9999') => ({ Codigo, Descricao, Data_Inicio: '01/04/2022', Data_Fim, Tipo_Ato_Ini: 'Res Gecex', Numero_Ato_Ini: '272', Ano_Ato_Ini: '2021' });
function oficial() {
  const n = [L('01', 'Animais vivos.'), L('01.01', 'Cavalos, asininos e muares, vivos.'), L('0101.2', '- Cavalos:'), L('0101.21.00', '-- Reprodutores de <i>raça</i> pura'), L('0101.29.00', '-- Outros'), L('0101.30.00', '- Asininos', '31/12/2025')];
  for (let i = 0; i < 6000; i++) n.push(L(`99${String(Math.floor(i / 100) % 100).padStart(2, '0')}.${String(i % 100).padStart(2, '0')}.00`, `-- Item fictício ${i}`));
  return { Data_Ultima_Atualizacao_NCM: 'Vigente em 28/11/2026', Ato: 'Resolução Gecex nº 926/2026', Nomenclaturas: n };
}

test('compactar: tira marcação, descarta código fora de vigência e guarda vigência e ato', () => {
  const c = compactar(oficial(), '2026-11-28');
  assert.equal(c.estado, 'carregado'); assert.equal(c.vigencia, 'Vigente em 28/11/2026'); assert.equal(c.ato, 'Resolução Gecex nº 926/2026');
  assert.deepEqual(c.itens[3], ['0101.21.00', '-- Reprodutores de raça pura']);
  assert.equal(c.itens.some(([x]) => x === '0101.30.00'), false);
});
test('compactar recusa formato inesperado', () => {
  assert.throws(() => compactar({ foo: [] }, '2026-11-28'));
  assert.throws(() => compactar({ Nomenclaturas: Array(2000).fill(L('01', 'x')) }, '2026-11-28'), /poucos/);
  const o = oficial(); o.Nomenclaturas[0].Codigo = '<script>'; assert.throws(() => compactar(o, '2026-11-28'), /código/);
});
test('busca por código com e sem pontos, e por texto sem acento usando a hierarquia', () => {
  const idx = indexar(compactar(oficial(), '2026-11-28').itens);
  assert.deepEqual(buscar(idx, '0101.21').resultados.map((x) => x.c), ['0101.21.00']);
  assert.deepEqual(buscar(idx, '01012100').resultados.map((x) => x.c), ['0101.21.00']);
  const r = buscar(idx, 'cavalos reprodutores RACA');
  assert.equal(r.tipo, 'texto'); assert.deepEqual(r.resultados.map((x) => x.c), ['0101.21.00']);
  assert.deepEqual(r.resultados[0].pais.map((p) => p.c), ['01', '01.01', '0101.2']);
  assert.equal(buscar(idx, 'cavalos', { soItens: true }).total, 2);
  assert.equal(buscar(idx, 'x').tipo, 'vazia');
  assert.equal(buscar(idx, 'item', { limite: 10 }).resultados.length, 10);
  assert.equal(normalizar('Ração ÁGUA'), 'racao agua');
});
test('script grava o arquivo com fixture e mantém o anterior se a fonte falhar', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ncm-'));
  const fx = join(dir, 'oficial.json'), saida = join(dir, 'ncm.json');
  writeFileSync(fx, JSON.stringify(oficial()));
  execFileSync('node', ['scripts/atualizar-ncm.mjs'], { env: { ...process.env, NCM_FIXTURE: fx, NCM_SAIDA: saida, NCM_HOJE: '2026-11-28' }, stdio: 'pipe' });
  const a = JSON.parse(readFileSync(saida, 'utf8'));
  assert.equal(a.estado, 'carregado'); assert.equal(a.baixadoEm, '2026-11-28');
  writeFileSync(fx, '{"quebrado":true}');
  execFileSync('node', ['scripts/atualizar-ncm.mjs'], { env: { ...process.env, NCM_FIXTURE: fx, NCM_SAIDA: saida }, stdio: 'pipe' });
  assert.deepEqual(JSON.parse(readFileSync(saida, 'utf8')), a);
});
test('arquivo versionado está no estado "ainda não carregado" ou é uma tabela válida, nunca inventada', () => {
  const v = JSON.parse(readFileSync(new URL('../public/dados/ncm.json', import.meta.url), 'utf8'));
  if (v.estado === 'nao-carregado') assert.equal(v.itens.length, 0);
  else { assert.equal(v.estado, 'carregado'); assert.match(v.url, /^https:\/\/portalunico\.siscomex\.gov\.br\//); assert.ok(v.itens.length > 5000); }
});
