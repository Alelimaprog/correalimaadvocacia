/**
 * Funções puras do painel de estatísticas portuárias (DAD-003), separadas do
 * download para poderem ser testadas sem rede (tests/antaq.test.mjs).
 *
 * Fonte: Estatístico Aquaviário (EA) da ANTAQ, conjunto "estatistico-aquaviario-ea"
 * do catálogo dados.gov.br (licença ODbL, periodicidade mensal). Arquivos anuais
 * em https://download.antaq.gov.br/ea/AAAAAtracacao.zip e AAAACarga.zip, cada um
 * com um único .txt (AAAAAtracacao.txt, AAAACarga.txt).
 *
 * Formato conferido em 28/11/2026 no dicionário oficial (MetadadosMovimentacao.zip:
 * MetadadosAtracacao.txt e MetadadosCarga.txt) e no cabeçalho dos arquivos de
 * 2025 e 2026: UTF-8, separador ";", linhas CRLF, cabeçalho na 1ª linha, decimal
 * com vírgula ("3211,881"), sem aspas.
 *   Atracação: IDAtracacao;CDTUP;...;Porto Atracação;...;Complexo Portuário;
 *     Tipo da Autoridade Portuária;...;Ano;Mes;... — Ano e Mes são os da
 *     desatracação; Mes vem abreviado ("jan", "fev"...).
 *   Carga: IDCarga;IDAtracacao;...;FlagAutorizacao;...;FlagMCOperacaoCarga;...;
 *     Natureza da Carga;Sentido;TEU;QTCarga;VLPesoCargaBruta — VLPesoCargaBruta
 *     em toneladas (contêiner cheio: tara + carga); TEU só para contêiner.
 * Movimentação, pela documentação do EA (documentacao_ea_2026_v1-1.pdf, ANTAQ):
 * só operações com FlagMCOperacaoCarga = 1 e registros com FlagAutorizacao = "S".
 */
import { Readable } from 'node:stream';
import { createInflateRaw } from 'node:zlib';
import readline from 'node:readline';

/** Portos organizados do painel, pelo CDTUP (código do porto informante no SDP). */
export const PORTOS = [
  { codigo: 'BRSSZ', nome: 'Santos' },
  { codigo: 'BRPNG', nome: 'Paranaguá' },
];

const MESES = { jan: '01', fev: '02', mar: '03', abr: '04', mai: '05', jun: '06', jul: '07', ago: '08', set: '09', out: '10', nov: '11', dez: '12' };

/** Mês do arquivo ("jan", "Jan", "1", "01") → "01"; null se não reconhecer. */
export function mesNumero(v) {
  const s = String(v ?? '').trim().toLowerCase();
  if (MESES[s.slice(0, 3)]) return MESES[s.slice(0, 3)];
  if (/^\d{1,2}$/.test(s) && Number(s) >= 1 && Number(s) <= 12) return s.padStart(2, '0');
  return null;
}

/** "3211,881" → 3211.881; "59676" → 59676; vazio → 0. */
export function numeroBr(v) {
  const s = String(v ?? '').trim();
  if (!s) return 0;
  return Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
}

const semAcento = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const chaveCol = (s) => semAcento(String(s).replace(/^﻿/, '').trim()).toLowerCase();

/** Divide a linha em campos (sem aspas no formato oficial; tira aspas se vierem). */
export function campos(linha) {
  return linha.replace(/\r$/, '').split(';').map((c) => c.trim().replace(/^"(.*)"$/, '$1'));
}

/** Índices das colunas exigidas (comparação sem acento e sem caixa); erro se faltar. */
export function indicesCabecalho(linha, exigidas) {
  const nomes = campos(linha).map(chaveCol);
  const idx = {};
  for (const c of exigidas) {
    const i = nomes.indexOf(chaveCol(c));
    if (i < 0) throw new Error(`coluna ${c} ausente no cabeçalho (${linha.slice(0, 120)})`);
    idx[c] = i;
  }
  return idx;
}

/**
 * Lê AAAAAtracacao.txt e guarda, em `mapa`, só as atracações dos portos pedidos:
 * IDAtracacao → { porto, mes: 'AAAA-MM' }. Devolve o número de atracações guardadas.
 */
export async function lerAtracacoes(linhas, mapa, codigos = PORTOS.map((p) => p.codigo)) {
  const alvo = new Set(codigos);
  let idx = null;
  let n = 0;
  for await (const linha of linhas) {
    if (!linha.trim()) continue;
    if (!idx) { idx = indicesCabecalho(linha, ['IDAtracacao', 'CDTUP', 'Ano', 'Mes']); continue; }
    const f = campos(linha);
    const porto = f[idx.CDTUP];
    if (!alvo.has(porto)) continue;
    const ano = f[idx.Ano];
    const mes = mesNumero(f[idx.Mes]);
    if (!/^\d{4}$/.test(ano) || !mes) continue;
    mapa.set(f[idx.IDAtracacao], { porto, mes: `${ano}-${mes}` });
    n++;
  }
  if (!idx) throw new Error('arquivo de atracação vazio');
  return n;
}

/**
 * Lê AAAACarga.txt e soma, em `acc[porto][mes]`, toneladas (VLPesoCargaBruta) e
 * TEU das cargas ligadas às atracações de `mapa`, só com FlagMCOperacaoCarga = 1
 * e FlagAutorizacao = S. Devolve o número de linhas somadas.
 */
export async function acumularCargas(linhas, mapa, acc) {
  let idx = null;
  let n = 0;
  for await (const linha of linhas) {
    if (!linha.trim()) continue;
    if (!idx) { idx = indicesCabecalho(linha, ['IDAtracacao', 'FlagAutorizacao', 'FlagMCOperacaoCarga', 'TEU', 'VLPesoCargaBruta']); continue; }
    const f = campos(linha);
    const at = mapa.get(f[idx.IDAtracacao]);
    if (!at) continue;
    if (f[idx.FlagMCOperacaoCarga] !== '1' || f[idx.FlagAutorizacao].toUpperCase() !== 'S') continue;
    const t = numeroBr(f[idx.VLPesoCargaBruta]);
    const teu = numeroBr(f[idx.TEU]);
    if (!Number.isFinite(t) || !Number.isFinite(teu)) continue;
    const o = ((acc[at.porto] ||= {})[at.mes] ||= { toneladas: 0, teu: 0 });
    o.toneladas += t;
    o.teu += teu;
    n++;
  }
  if (!idx) throw new Error('arquivo de carga vazio');
  return n;
}

/** Último mês com dados em todos os portos (o menor dos últimos meses), ou null. */
export function ultimoMesComum(acc, codigos = PORTOS.map((p) => p.codigo)) {
  const ults = codigos.map((c) => Object.keys(acc[c] || {}).filter((m) => acc[c][m].toneladas > 0).sort().pop());
  if (ults.some((m) => !m)) return null;
  return ults.sort()[0];
}

/** Lista de 'AAAA-MM' com n meses terminando em fim (inclusive). */
export function janelaMeses(fim, n) {
  let [a, m] = fim.split('-').map(Number);
  const out = [];
  for (let i = 0; i < n; i++) {
    out.unshift(`${a}-${String(m).padStart(2, '0')}`);
    if (--m === 0) { m = 12; a--; }
  }
  return out;
}

/**
 * Monta o objeto final. Lança erro se algum mês da janela não tiver carga em
 * algum porto (arquivo incompleto ou formato mudado): nesse caso nada é gravado.
 */
export function montarPainel({ acc, fim, hoje, arquivos = [], meses = 24 }) {
  const janela = janelaMeses(fim, meses);
  const portos = PORTOS.map(({ codigo, nome }) => {
    const mensal = janela.map((mes) => {
      const o = acc[codigo]?.[mes];
      return { mes, toneladas: o ? Math.round(o.toneladas) : null, teu: o ? Math.round(o.teu) : null };
    });
    const faltando = mensal.filter((x) => !(x.toneladas > 0)).map((x) => x.mes);
    if (faltando.length) throw new Error(`${nome}: meses sem carga: ${faltando.join(', ')}`);
    return { codigo, nome, mensal };
  });
  return {
    fonte: 'Estatístico Aquaviário — Agência Nacional de Transportes Aquaviários (ANTAQ)',
    atualizadoEm: hoje,
    periodo: { inicio: janela[0], fim },
    arquivos,
    portos,
  };
}

/**
 * Abre o primeiro .txt de um ZIP (diretório central, com ZIP64) e devolve um
 * iterador de linhas, descomprimindo em fluxo (o .txt de carga passa de 400 MB).
 */
export function linhasDoZip(buf, nome = 'zip') {
  let e = buf.length - 22;
  const minimo = Math.max(0, buf.length - 22 - 65535);
  while (e >= minimo && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < minimo) throw new Error(`${nome}: não é um ZIP`);
  let total = buf.readUInt16LE(e + 10);
  let cd = buf.readUInt32LE(e + 16);
  if (cd === 0xffffffff && e >= 20 && buf.readUInt32LE(e - 20) === 0x07064b50) {
    const z64 = Number(buf.readBigUInt64LE(e - 20 + 8));
    total = Number(buf.readBigUInt64LE(z64 + 32));
    cd = Number(buf.readBigUInt64LE(z64 + 48));
  }
  for (let i = 0, p = cd; i < total; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error(`${nome}: diretório central inválido`);
    const metodo = buf.readUInt16LE(p + 10);
    let csz = buf.readUInt32LE(p + 20);
    let usz = buf.readUInt32LE(p + 24);
    const nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32);
    let off = buf.readUInt32LE(p + 42);
    const arq = buf.subarray(p + 46, p + 46 + nl).toString('utf8');
    // Campo extra ZIP64 (0x0001): tamanhos e deslocamento de 8 bytes, na ordem usz, csz, off.
    for (let x = p + 46 + nl; x < p + 46 + nl + xl; ) {
      const id = buf.readUInt16LE(x), tam = buf.readUInt16LE(x + 2);
      if (id === 1) {
        let q = x + 4;
        if (usz === 0xffffffff) { usz = Number(buf.readBigUInt64LE(q)); q += 8; }
        if (csz === 0xffffffff) { csz = Number(buf.readBigUInt64LE(q)); q += 8; }
        if (off === 0xffffffff) { off = Number(buf.readBigUInt64LE(q)); }
      }
      x += 4 + tam;
    }
    p += 46 + nl + xl + cl;
    if (!/\.txt$/i.test(arq)) continue;
    if (buf.readUInt32LE(off) !== 0x04034b50) throw new Error(`${nome}: cabeçalho local inválido`);
    const ini = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
    const dados = buf.subarray(ini, ini + csz);
    let fluxo = Readable.from([dados]);
    if (metodo === 8) fluxo = fluxo.pipe(createInflateRaw());
    else if (metodo !== 0) throw new Error(`${nome}: compressão ${metodo} não suportada`);
    fluxo.setEncoding('utf8');
    return readline.createInterface({ input: fluxo, crlfDelay: Infinity });
  }
  throw new Error(`${nome}: nenhum .txt no ZIP`);
}
