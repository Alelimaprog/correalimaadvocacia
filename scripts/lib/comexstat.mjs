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
export async function acumularArquivo(linhas, { porCapitulo = false, urfs = null } = {}) {
  let idx = null;
  const porMes = {};
  const porMesCapitulo = {};
  // DAD-003 (rota alternativa): só via marítima (CO_VIA 1) nas URFs pedidas.
  const porUrf = {};
  for await (const linha of linhas) {
    if (!linha.trim()) continue;
    if (!idx) { idx = indicesCabecalho(linha, ['CO_ANO', 'CO_MES', 'CO_NCM', 'VL_FOB', ...(urfs ? ['CO_VIA', 'CO_URF', 'KG_LIQUIDO'] : [])]); continue; }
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
    if (urfs && Number(f[idx.CO_VIA]) === 1) {
      const urf = String(f[idx.CO_URF]).padStart(7, '0');
      const kg = Number(f[idx.KG_LIQUIDO]);
      if (urfs.has(urf) && Number.isFinite(kg)) {
        const u = ((porUrf[urf] ||= {})[chave] ||= { kg: 0, fob: 0 });
        u.kg += kg; u.fob += fob;
      }
    }
  }
  if (!idx) throw new Error('arquivo vazio');
  return { porMes, porMesCapitulo, porUrf };
}

/**
 * DAD-003, rota alternativa: códigos das alfândegas dos portos de Santos e de
 * Paranaguá, achados pelo nome na tabela oficial URF.csv (colunas CO_URF e
 * NO_URF), para não depender de código digitado à mão. Exige exatamente uma URF
 * por porto; senão lança erro e nada é gravado.
 */
export const ALFANDEGAS = [
  { chave: 'santos', nome: 'Alfândega do Porto de Santos', padrao: /PORTO DE SANTOS/i },
  { chave: 'paranagua', nome: 'Alfândega do Porto de Paranaguá', padrao: /PARANAGU/i },
];
export async function urfsAlfandegas(linhas) {
  let idx = null;
  const achadas = Object.fromEntries(ALFANDEGAS.map((a) => [a.chave, []]));
  const amostra = []; // diagnóstico: unidades da 9ª Região Fiscal (código 09...), onde fica Paranaguá
  let total = 0;
  for await (const linha of linhas) {
    if (!linha.trim()) continue;
    if (!idx) { idx = indicesCabecalho(linha, ['CO_URF', 'NO_URF']); continue; }
    const f = campos(linha);
    const nome = f[idx.NO_URF] || '';
    total++;
    if (/^0?9/.test(String(f[idx.CO_URF])) && amostra.length < 60) amostra.push(`${f[idx.CO_URF]} ${nome}`);
    for (const a of ALFANDEGAS) if (a.padrao.test(nome)) achadas[a.chave].push({ codigo: String(f[idx.CO_URF]).padStart(7, '0'), nomeOficial: nome });
  }
  // Se o nome casar com mais de uma unidade (ex.: inspetoria ou aeroporto), fica a alfândega do porto.
  // A tabela oficial traz códigos antigos com o mesmo nome e sem "ALF" (execução 46270830125:
  // 0910700 PARANAGUA, 0917600 e 0917800 PORTO DE PARANAGUA). Nesse caso ficam todos os
  // candidatos e a escolha é feita pelos dados (escolherPorVolume), nunca por código digitado.
  for (const a of ALFANDEGAS) if (achadas[a.chave].length > 1) {
    const semAeroporto = achadas[a.chave].filter((x) => !/AEROP/i.test(x.nomeOficial));
    const alf = semAeroporto.filter((x) => /\bALF/i.test(x.nomeOficial));
    const doPorto = alf.filter((x) => /PORTO/i.test(x.nomeOficial));
    achadas[a.chave] = doPorto.length ? doPorto : alf.length ? alf : semAeroporto;
  }
  for (const a of ALFANDEGAS) if (achadas[a.chave].length === 0) throw new Error(`URF de ${a.nome}: 0 correspondências em ${total} linhas da tabela URF.csv [unidades 09: ${amostra.join(' | ')}]`);
  return ALFANDEGAS.map((a) => ({ chave: a.chave, nome: a.nome, ...achadas[a.chave][0], candidatos: achadas[a.chave] }));
}

/**
 * Quando a tabela URF deixou mais de um candidato para o mesmo porto, fica o que teve o maior
 * valor FOB (exportação + importação, via marítima) na janela de meses; códigos desativados têm
 * movimento zero. Sem movimento em nenhum candidato, lança erro e nada é gravado.
 */
export function escolherPorVolume(urfs, { expUrf, impUrf, meses }) {
  return urfs.map((u) => {
    const cands = u.candidatos || [{ codigo: u.codigo, nomeOficial: u.nomeOficial }];
    const total = (cod) => meses.reduce((s, m) => s + (expUrf[cod]?.[m]?.fob || 0) + (impUrf[cod]?.[m]?.fob || 0), 0);
    const ordem = cands.map((c) => ({ ...c, fob: total(c.codigo) })).sort((a, b) => b.fob - a.fob);
    if (!(ordem[0].fob > 0)) throw new Error(`${u.nome}: nenhum candidato com movimento (${cands.map((c) => c.codigo).join(', ')})`);
    return { chave: u.chave, nome: u.nome, codigo: ordem[0].codigo, nomeOficial: ordem[0].nomeOficial, candidatos: ordem };
  });
}

/** Monta src/data/alfandegas-portuarias.json (24 meses terminando em fim). */
export function montarAlfandegas({ urfs, expUrf, impUrf, fim, hoje }) {
  const meses = janelaMeses(fim, 24);
  const saida = urfs.map((u) => ({
    chave: u.chave,
    codigo: u.codigo,
    nome: u.nome,
    nomeOficial: u.nomeOficial,
    mensal: meses.map((mes) => {
      const e = expUrf[u.codigo]?.[mes]; const i = impUrf[u.codigo]?.[mes];
      return { mes, expKg: Math.round(e?.kg ?? NaN), expFob: Math.round(e?.fob ?? NaN), impKg: Math.round(i?.kg ?? NaN), impFob: Math.round(i?.fob ?? NaN) };
    }),
  }));
  for (const u of saida) {
    const falta = u.mensal.filter((m) => !(m.expFob > 0) || !(m.impFob > 0)).map((m) => m.mes);
    if (falta.length) throw new Error(`${u.nome}: meses sem dados: ${falta.join(', ')}`);
  }
  return {
    fonte: 'Comex Stat — Ministério do Desenvolvimento, Indústria, Comércio e Serviços (MDIC/Secex)',
    recorte: 'via de transporte marítima (CO_VIA 1), por unidade da Receita Federal de despacho (CO_URF)',
    atualizadoEm: hoje,
    periodo: { inicio: meses[0], fim },
    alfandegas: saida,
  };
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
