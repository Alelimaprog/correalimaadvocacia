// Testes do modelo "precedente verificado" (OBR-003) e de src/data/jurisprudencia.json.
// Não acessam a internet: conferem estrutura, campos, número CNJ e domínio oficial.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validarJurisprudencia, urlOficial, numeroCnjValido, numeroStjValido, CAMPOS_OBRIGATORIOS } from '../src/lib/jurisprudencia.js';

const dados = JSON.parse(await readFile(new URL('../src/data/jurisprudencia.json', import.meta.url), 'utf8'));

test('jurisprudencia.json segue o modelo (todos os campos, URL oficial, CNJ válido)', () => {
  assert.deepEqual(validarJurisprudencia(dados), []);
  assert.ok(dados.decisoes.length > 0);
});

test('nenhuma decisão aparece como revisada pelo advogado sem data de revisão', () => {
  for (const d of dados.decisoes) {
    if (d.revisadoPeloAdvogado) assert.match(d.revisadoEm || '', /^\d{4}-\d{2}-\d{2}$/, d.id);
  }
});

test('urlOficial aceita só https em domínios de tribunais e órgãos', () => {
  assert.ok(urlOficial('https://esaj.tjsp.jus.br/cjsg/getArquivo.do?cdAcordao=1&cdForo=0'));
  assert.ok(urlOficial('https://scon.stj.jus.br/SCON/pesquisar.jsp?livre=demurrage'));
  assert.ok(urlOficial('https://acordaos.economia.gov.br/'));
  assert.ok(!urlOficial('http://esaj.tjsp.jus.br/cjsg/'));
  assert.ok(!urlOficial('https://www.jusbrasil.com.br/jurisprudencia/tj-sp/1'));
  assert.ok(!urlOficial('https://esaj.tjsp.jus.br.exemplo.com/'));
  assert.ok(!urlOficial('não é url'));
});

test('numeroCnjValido confere o dígito verificador', () => {
  assert.ok(numeroCnjValido('0027152-69.2012.8.26.0562'));
  assert.ok(!numeroCnjValido('0027152-68.2012.8.26.0562'));
  assert.ok(!numeroCnjValido('27152-69.2012.8.26.0562'));
});

test('validarJurisprudencia aponta campo faltando, URL não oficial e excesso de decisões', () => {
  const base = structuredClone(dados);
  const d0 = base.decisoes[0];
  for (const k of CAMPOS_OBRIGATORIOS) {
    const copia = structuredClone(base);
    delete copia.decisoes[0][k];
    assert.ok(validarJurisprudencia(copia).some((e) => e.includes(k)), `deveria acusar ${k}`);
  }
  const c2 = structuredClone(base);
  c2.decisoes[0].url = 'https://www.jusbrasil.com.br/x';
  assert.ok(validarJurisprudencia(c2).some((e) => e.includes('domínio oficial')));
  const c3 = structuredClone(base);
  c3.decisoes[0].revisadoPeloAdvogado = true;
  assert.ok(validarJurisprudencia(c3).some((e) => e.includes('revisadoEm')));
  const c4 = structuredClone(base);
  c4.decisoes[0].resumo = `"${'palavra '.repeat(16).trim()}"`;
  assert.ok(validarJurisprudencia(c4).some((e) => e.includes('15 palavras')));
  const c5 = structuredClone(base);
  for (let i = 0; i < 11; i++) c5.decisoes.push({ ...d0, id: `x${i}`, dataJulgamento: `2020-01-${String(i + 10).padStart(2, '0')}` });
  assert.ok(validarJurisprudencia(c5).some((e) => e.includes('máximo')));
});

test('numeroStjValido aceita número/UF do SCON com registro AAAA/NNNNNNN-D', () => {
  assert.ok(numeroStjValido({ numeroProcesso: '3.110.898/RS', registro: '2025/0455858-0' }));
  assert.ok(!numeroStjValido({ numeroProcesso: '3.110.898/RS' }));
  assert.ok(!numeroStjValido({ numeroProcesso: '3110898', registro: '2025/0455858-0' }));
  assert.ok(!numeroStjValido({ numeroProcesso: '3.110.898/RS', registro: '2025/455858-0' }));
});
