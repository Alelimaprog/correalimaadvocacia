// Testes do painel de estatísticas portuárias (DAD-003), sem rede. Os arquivos
// de entrada são gerados aqui, com valores sintéticos, no layout oficial do
// Estatístico Aquaviário da ANTAQ: cabeçalhos copiados dos arquivos 2026Atracacao.txt
// e 2026Carga.txt e do dicionário MetadadosMovimentacao.zip (conferidos em
// 28/11/2026). Nada disso vai para src/data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createServer } from 'node:http';
import { deflateRawSync, crc32 } from 'node:zlib';
import { mesNumero, numeroBr, lerAtracacoes, acumularCargas, ultimoMesComum, montarPainel, linhasDoZip, janelaMeses } from '../scripts/lib/antaq.mjs';

const exec = promisify(execFile);

const CAB_AT = 'IDAtracacao;CDTUP;IDBerco;Berço;Porto Atracação;Coordenadas;Apelido Instalação Portuária;Complexo Portuário;Tipo da Autoridade Portuária;Data Atracação;Data Chegada;Data Desatracação;Data Início Operação;Data Término Operação;Ano;Mes;Tipo de Operação;Tipo de Navegação da Atracação;Nacionalidade do Armador;FlagMCOperacaoAtracacao;Terminal;Município;UF;SGUF;Região Geográfica;Região Hidrográfica;Instalação Portuária em Rio;Nº da Capitania;Nº do IMO';
const CAB_CA = 'IDCarga;IDAtracacao;Origem;Destino;CDMercadoria;Tipo Operação da Carga;Carga Geral Acondicionamento;ConteinerEstado;Tipo Navegação;FlagAutorizacao;FlagCabotagem;FlagCabotagemMovimentacao;FlagConteinerTamanho;FlagLongoCurso;FlagMCOperacaoCarga;FlagOffshore;FlagTransporteViaInterioir;Percurso Transporte em vias Interiores;Percurso Transporte Interiores;STNaturezaCarga;STSH2;STSH4;Natureza da Carga;Sentido;TEU;QTCarga;VLPesoCargaBruta';
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const PORTO = {
  BRSSZ: ['SSZ0112', 'IB BC', 'Santos', '-46.301939,-23.966053', '', 'Santos', 'Porto Organizado', 'Cais da Ilha Barnabé - Público', 'Santos', 'São Paulo', 'SP', 'Sudeste'],
  BRPNG: ['PNG0205', 'Berço 205', 'Paranaguá', '-48.505555,-25.502221', '', 'Paranaguá - Antonina', 'Porto Organizado', 'CAIS PÚBLICO', 'Paranaguá', 'Paraná', 'PR', 'Sul'],
  BRSP008: ['BRSP0085003', 'Berço 3', 'DP World Santos', '-46.318,-23.924', 'Ex-Embraport', 'Santos', 'Terminal Autorizado', '', 'Santos', 'São Paulo', 'SP', 'Sudeste'],
};
function linhaAt(id, cdtup, ano, mes) {
  const [berco, nomeBerco, porto, coord, apelido, complexo, tipo, terminal, mun, uf, sguf, reg] = PORTO[cdtup];
  const d = `10/${String(MESES.indexOf(mes) + 1).padStart(2, '0')}/${ano}`;
  return [id, cdtup, berco, nomeBerco, porto, coord, apelido, complexo, tipo, `${d} 13:00:00`, `${d} 12:10:00`, `${d} 23:05:00`, `${d} 13:00:00`, `${d} 23:00:00`, ano, mes, 'Movimentação da Carga', 'Longo Curso', '2', '1', terminal, mun, uf, sguf, reg, '', 'Não', '', '9114244'].join(';');
}
// natureza, sentido, TEU, peso, flag MC, flag autorização
function linhaCa(id, idAt, { nat = 'Granel Sólido', sentido = 'Embarcados', teu = '0', peso = '0', mc = '1', aut = 'S' } = {}) {
  return [id, idAt, 'BRSSZ', 'CNSHA', '1201', 'Longo Curso Exportação', nat === 'Carga Conteinerizada' ? 'Conteinerizada' : '', nat === 'Carga Conteinerizada' ? 'C' : '', 'Longo Curso', aut, '0', '0', nat === 'Carga Conteinerizada' ? "40'" : '', '1', mc, '0', '0', '', '', 'Exclusivo', 'Exclusivo', 'Exclusivo', nat, sentido, teu, nat === 'Carga Conteinerizada' ? '1' : '0', peso].join(';');
}

/** ZIP mínimo (deflate) com um só arquivo, como os da ANTAQ. */
function zip(nome, texto) {
  const dados = Buffer.from(texto, 'utf8');
  const comp = deflateRawSync(dados);
  const n = Buffer.from(nome);
  const crc = crc32(dados);
  const loc = Buffer.alloc(30); loc.writeUInt32LE(0x04034b50, 0); loc.writeUInt16LE(20, 4); loc.writeUInt16LE(8, 8); loc.writeUInt32LE(crc, 14); loc.writeUInt32LE(comp.length, 18); loc.writeUInt32LE(dados.length, 22); loc.writeUInt16LE(n.length, 26);
  const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(8, 10); cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(comp.length, 20); cen.writeUInt32LE(dados.length, 24); cen.writeUInt16LE(n.length, 28); cen.writeUInt32LE(0, 42);
  const off = loc.length + n.length + comp.length;
  const fim = Buffer.alloc(22); fim.writeUInt32LE(0x06054b50, 0); fim.writeUInt16LE(1, 8); fim.writeUInt16LE(1, 10); fim.writeUInt32LE(cen.length + n.length, 12); fim.writeUInt32LE(off, 16);
  return Buffer.concat([loc, n, comp, cen, n, fim]);
}

/**
 * Pasta com 2024, 2025 e 2026 (2026 só com jan e fev, como estava em 28/11/2026).
 * Por mês e porto: Santos 1.000.000,5 t de granel + contêiner de 20,25 t e 10 TEU;
 * Paranaguá 400.000 t + 4 TEU. Ruído que não pode entrar: operação com
 * FlagMCOperacaoCarga 0, registro com FlagAutorizacao N e terminal autorizado (BRSP008).
 */
function montarFixtures(dir, { anos = { 2024: MESES, 2025: MESES, 2026: ['jan', 'fev'] } } = {}) {
  let idAt = 1000, idCa = 50000;
  for (const [ano, meses] of Object.entries(anos)) {
    const at = [CAB_AT], ca = [CAB_CA];
    for (const mes of meses) {
      const s = String(idAt++), p = String(idAt++), t = String(idAt++);
      at.push(linhaAt(s, 'BRSSZ', ano, mes), linhaAt(p, 'BRPNG', ano, mes), linhaAt(t, 'BRSP008', ano, mes));
      ca.push(linhaCa(idCa++, s, { peso: '1000000,5' }));
      ca.push(linhaCa(idCa++, s, { nat: 'Carga Conteinerizada', sentido: 'Desembarcados', teu: '10', peso: '20,25' }));
      ca.push(linhaCa(idCa++, s, { peso: '777', mc: '0' }));
      ca.push(linhaCa(idCa++, s, { peso: '888', aut: 'N' }));
      ca.push(linhaCa(idCa++, p, { nat: 'Granel Líquido e Gasoso', peso: '400000' }));
      ca.push(linhaCa(idCa++, p, { nat: 'Carga Conteinerizada', teu: '4', peso: '0' }));
      ca.push(linhaCa(idCa++, t, { nat: 'Carga Conteinerizada', teu: '999', peso: '99999' }));
    }
    writeFileSync(join(dir, `${ano}Atracacao.zip`), zip(`${ano}Atracacao.txt`, at.join('\r\n') + '\r\n'));
    writeFileSync(join(dir, `${ano}Carga.zip`), zip(`${ano}Carga.txt`, ca.join('\r\n') + '\r\n'));
  }
}

test('mês abreviado e número com vírgula decimal', () => {
  assert.equal(mesNumero('jan'), '01'); assert.equal(mesNumero('dez'), '12'); assert.equal(mesNumero('3'), '03'); assert.equal(mesNumero('xyz'), null);
  assert.equal(numeroBr('3211,881'), 3211.881); assert.equal(numeroBr('59676'), 59676); assert.equal(numeroBr(''), 0); assert.equal(numeroBr('1.234,5'), 1234.5);
});

test('lê atracações e cargas no layout oficial: só porto organizado, MC = 1 e autorização S', async () => {
  const mapa = new Map();
  const n = await lerAtracacoes([CAB_AT, linhaAt('1', 'BRSSZ', '2026', 'jan'), linhaAt('2', 'BRSP008', '2026', 'jan'), linhaAt('3', 'BRPNG', '2026', 'fev')], mapa);
  assert.equal(n, 2);
  assert.deepEqual(mapa.get('1'), { porto: 'BRSSZ', mes: '2026-01' });
  assert.equal(mapa.has('2'), false);
  const acc = {};
  await acumularCargas([CAB_CA, linhaCa(1, '1', { peso: '3211,881' }), linhaCa(2, '1', { nat: 'Carga Conteinerizada', teu: '2', peso: '30,5' }), linhaCa(3, '1', { peso: '100', mc: '0' }), linhaCa(4, '1', { peso: '100', aut: 'N' }), linhaCa(5, '2', { peso: '100' }), linhaCa(6, '3', { peso: '5' })], mapa, acc);
  assert.ok(Math.abs(acc.BRSSZ['2026-01'].toneladas - 3242.381) < 1e-9);
  assert.equal(acc.BRSSZ['2026-01'].teu, 2);
  assert.deepEqual(acc.BRPNG, { '2026-02': { toneladas: 5, teu: 0 } });
  assert.equal(ultimoMesComum(acc), '2026-01');
});

test('cabeçalho diferente do oficial é recusado', async () => {
  await assert.rejects(lerAtracacoes(['IDAtracacao;Porto;Ano;Mes', '1;BRSSZ;2026;jan'], new Map()), /CDTUP/);
  await assert.rejects(acumularCargas([CAB_CA.replace('VLPesoCargaBruta', 'Peso'), ''], new Map(), {}), /VLPesoCargaBruta/);
});

test('montarPainel exige os 24 meses dos dois portos', () => {
  const acc = { BRSSZ: {}, BRPNG: {} };
  for (const m of janelaMeses('2026-02', 24)) { acc.BRSSZ[m] = { toneladas: 10.4, teu: 1 }; acc.BRPNG[m] = { toneladas: 5, teu: 0 }; }
  const p = montarPainel({ acc, fim: '2026-02', hoje: '2026-11-28' });
  assert.deepEqual(p.periodo, { inicio: '2024-03', fim: '2026-02' });
  assert.equal(p.portos[0].nome, 'Santos'); assert.equal(p.portos[0].mensal[0].toneladas, 10);
  delete acc.BRPNG['2025-07'];
  assert.throws(() => montarPainel({ acc, fim: '2026-02', hoje: '2026-11-28' }), /Paranaguá: meses sem carga: 2025-07/);
});

test('linhasDoZip descomprime o .txt do ZIP', async () => {
  const linhas = [];
  for await (const l of linhasDoZip(zip('2026Atracacao.txt', 'a;b\r\nç;2\r\n'))) linhas.push(l);
  assert.deepEqual(linhas, ['a;b', 'ç;2']);
  assert.throws(() => linhasDoZip(Buffer.from('não é zip, só texto')), /não é um ZIP/);
});

test('script: 2026 só com jan–fev; painel de mar/2024 a fev/2026 com somas certas', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'antaq-'));
  montarFixtures(dir);
  const saida = join(dir, 'antaq.json');
  await exec(process.execPath, ['scripts/atualizar-antaq.mjs'], { env: { ...process.env, ANTAQ_FIXTURE: dir, ANTAQ_HOJE: '2026-11-28', ANTAQ_SAIDA: saida } });
  const p = JSON.parse(readFileSync(saida, 'utf8'));
  assert.equal(p.atualizadoEm, '2026-11-28');
  assert.deepEqual(p.periodo, { inicio: '2024-03', fim: '2026-02' });
  assert.deepEqual(p.arquivos, ['2024Atracacao.zip', '2024Carga.zip', '2025Atracacao.zip', '2025Carga.zip', '2026Atracacao.zip', '2026Carga.zip']);
  const [santos, pgua] = p.portos;
  assert.equal(santos.codigo, 'BRSSZ'); assert.equal(santos.mensal.length, 24);
  assert.deepEqual(santos.mensal[23], { mes: '2026-02', toneladas: 1000021, teu: 10 });
  assert.deepEqual(pgua.mensal[0], { mes: '2024-03', toneladas: 400000, teu: 4 });
});

test('script: ano corrente ausente usa o anterior', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'antaq-'));
  montarFixtures(dir, { anos: { 2024: MESES, 2025: MESES } });
  const saida = join(dir, 'antaq.json');
  await exec(process.execPath, ['scripts/atualizar-antaq.mjs'], { env: { ...process.env, ANTAQ_FIXTURE: dir, ANTAQ_HOJE: '2026-01-10', ANTAQ_SAIDA: saida } });
  assert.deepEqual(JSON.parse(readFileSync(saida, 'utf8')).periodo, { inicio: '2024-01', fim: '2025-12' });
});

test('script: fonte fora do ar ou ano faltando mantém o arquivo anterior e sai com 0', async () => {
  const srv = createServer((req, res) => res.writeHead(503).end());
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  try {
    const dir = mkdtempSync(join(tmpdir(), 'antaq-'));
    const saida = join(dir, 'antaq.json');
    writeFileSync(saida, '{"anterior":true}\n');
    const env = { ...process.env, ANTAQ_URL: `http://127.0.0.1:${srv.address().port}/ea/`, ANTAQ_HOJE: '2026-11-28', ANTAQ_SAIDA: saida };
    delete env.ANTAQ_FIXTURE;
    const { stderr } = await exec(process.execPath, ['scripts/atualizar-antaq.mjs'], { env });
    assert.match(stderr, /HTTP 503/);
    assert.equal(readFileSync(saida, 'utf8'), '{"anterior":true}\n');
    // Só 2025 e 2026: falta 2024 para fechar a janela.
    const fx = mkdtempSync(join(tmpdir(), 'antaq-'));
    montarFixtures(fx, { anos: { 2025: MESES, 2026: ['jan', 'fev'] } });
    const r2 = await exec(process.execPath, ['scripts/atualizar-antaq.mjs'], { env: { ...env, ANTAQ_FIXTURE: fx } });
    assert.match(r2.stderr, /2024 indisponíveis/);
    assert.equal(readFileSync(saida, 'utf8'), '{"anterior":true}\n');
  } finally { srv.close(); }
});
