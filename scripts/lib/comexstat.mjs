/**
 * Funções puras do painel de comércio exterior (DAD-001), separadas do download
 * para poderem ser testadas sem rede (tests/dados.test.mjs).
 *
 * Formato dos arquivos abertos, conferido na página oficial "Base de dados bruta"
 * do MDIC (gov.br/mdic/.../estatisticas/base-de-dados-bruta, consultada em
 * 28/11/2026): CSV anual por NCM, separador ";", cabeçalho na 1ª linha,
 * EXP: CO_ANO;CO_MES;CO_NCM;CO_UNID;CO_PAIS;SG_UF_NCM;CO_VIA;CO_URF;QT_ESTAT;KG_LIQUIDO;VL_FOB
 * IMP: as mesmas colunas + VL_FRETE;VL_SEGURO. VL_FOB em US$.
 * O capítulo do SH são os dois primeiros dígitos da NCM.
 */

/** Mês anterior ao de `hoje` (AAAA-MM-DD), isto é, o último mês que pode estar completo. */
export function mesAnterior(hoje) {
  let [a, m] = hoje.split('-').map(Number);
  if (--m === 0) { m = 12; a--; }
  return `${a}-${String(m).padStart(2, '0')}`;
}

/**
 * Período de um ano civil para a API (POST /general), sem meses futuros: a API
 * respondeu HTTP 500 no CI para o pedido de jan–dez do ano corrente. Devolve
 * null se o ano ainda não tem mês completo.
 */
export function periodoAno(ano, hoje) {
  const teto = mesAnterior(hoje);
  const from = `${ano}-01`;
  if (from > teto) return null;
  const to = `${ano}-12` < teto ? `${ano}-12` : teto;
  return { from, to };
}

/** Mês anterior a 'AAAA-MM'. */
export const mesAntes = (m) => mesAnterior(`${m}-01`);

/** Divide uma linha "a";"b";3 em campos, sem aspas. */
export function campos(linha) {
  return linha.replace(/\r$/, '').split(';').map((c) => c.trim().replace(/^"(.*)"$/, '$1'));
}

/** Índices das colunas exigidas; lança erro se o cabeçalho não for o esperado. */
export function indicesCabecalho(linha, exigidas) {
  const nomes = campos(linha).map((n) => n.replace(/^﻿/, '').toUpperCase());
  const idx = {};
  for (const c of exigidas) {
    const i = nomes.indexOf(c);
    if (i < 0) throw new Error(`coluna ${c} ausente no cabeçalho (${nomes.join(';').slice(0, 120)})`);
    idx[c] = i;
  }
  return idx;
}

/**
 * Acumula um arquivo anual (EXP_AAAA ou IMP_AAAA) a partir de um iterador de linhas.
 * Retorna { porMes: { 'AAAA-MM': fob }, porMesCapitulo: { 'AAAA-MM': { '84': fob } } }.
 */
export async function acumularArquivo(linhas, { porCapitulo = false } = {}) {
  let idx = null;
  const porMes = {};
  const porMesCapitulo = {};
  for await (const linha of linhas) {
    if (!linha.trim()) continue;
    if (!idx) { idx = indicesCabecalho(linha, ['CO_ANO', 'CO_MES', 'CO_NCM', 'VL_FOB']); continue; }
    const f = campos(linha);
    const ano = f[idx.CO_ANO];
    const mes = String(f[idx.CO_MES]).padStart(2, '0');
    const fob = Number(f[idx.VL_FOB]);
    if (!/^\d{4}$/.test(ano) || !/^(0[1-9]|1[0-2])$/.test(mes) || !Number.isFinite(fob)) continue;
    const chave = `${ano}-${mes}`;
    porMes[chave] = (porMes[chave] || 0) + fob;
    if (porCapitulo) {
      const cap = String(f[idx.CO_NCM]).padStart(8, '0').slice(0, 2);
      const m = (porMesCapitulo[chave] ||= {});
      m[cap] = (m[cap] || 0) + fob;
    }
  }
  if (!idx) throw new Error('arquivo vazio');
  return { porMes, porMesCapitulo };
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

/** Nomes dos capítulos a partir da tabela NCM_SH.csv (colunas CO_SH2 e NO_SH2_POR). */
export async function nomesCapitulos(linhas) {
  let idx = null;
  const nomes = {};
  for await (const linha of linhas) {
    if (!linha.trim()) continue;
    if (!idx) { idx = indicesCabecalho(linha, ['CO_SH2', 'NO_SH2_POR']); continue; }
    const f = campos(linha);
    const cod = String(f[idx.CO_SH2]).padStart(2, '0');
    if (/^\d{2}$/.test(cod) && f[idx.NO_SH2_POR] && !nomes[cod]) nomes[cod] = f[idx.NO_SH2_POR];
  }
  return nomes;
}

/**
 * Monta o objeto final a partir das somas por mês.
 * exp/imp: { 'AAAA-MM': fob }; capImp: { 'AAAA-MM': { cap: fob } }.
 */
export function montarPainel({ exp, imp, capImp, nomes = {}, fim, metodo, hoje }) {
  const meses = janelaMeses(fim, 24);
  const mensal = meses.map((mes) => ({ mes, exportacoes: Math.round(exp[mes] ?? NaN), importacoes: Math.round(imp[mes] ?? NaN) }));
  const faltando = mensal.filter((x) => !(x.exportacoes > 0) || !(x.importacoes > 0)).map((x) => x.mes);
  if (faltando.length) throw new Error(`meses sem dados: ${faltando.join(', ')}`);
  const ultimos12 = meses.slice(-12);
  const somaCap = {};
  for (const mes of ultimos12) for (const [cap, v] of Object.entries(capImp[mes] || {})) somaCap[cap] = (somaCap[cap] || 0) + v;
  const totalImportado = ultimos12.reduce((s, m) => s + imp[m], 0);
  const itens = Object.entries(somaCap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([codigo, fob]) => ({ codigo, nome: nomes[codigo] || `Capítulo ${codigo}`, fob: Math.round(fob) }));
  if (itens.length < 10) throw new Error('menos de 10 capítulos importados');
  return {
    fonte: 'Comex Stat — Ministério do Desenvolvimento, Indústria, Comércio e Serviços (MDIC/Secex)',
    metodo,
    atualizadoEm: hoje,
    periodo: { inicio: meses[0], fim },
    mensal,
    capitulosImportados: { inicio: ultimos12[0], fim, totalImportado: Math.round(totalImportado), itens },
  };
}
