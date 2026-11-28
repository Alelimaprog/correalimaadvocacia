// Consulta NCM — funções puras usadas pela página, pelo script de atualização
// (scripts/atualizar-ncm.mjs) e pelos testes (tests/ncm.test.mjs).
// Fonte: arquivo JSON público da NCM vigente no sistema Classif do Portal Único
// Siscomex, indicado pela Receita Federal na página "Download NCM". Formato
// conferido em 28/11/2026: { Data_Ultima_Atualizacao_NCM, Ato, Nomenclaturas:
// [{ Codigo, Descricao, Data_Inicio, Data_Fim, Tipo_Ato_Ini, Numero_Ato_Ini, Ano_Ato_Ini }] }.

export const URL_NCM = 'https://portalunico.siscomex.gov.br/classif/api/publico/nomenclatura/download/json';
export const PAGINA_RFB = 'https://www.gov.br/receitafederal/pt-br/assuntos/aduana-e-comercio-exterior/classificacao-fiscal-de-mercadorias/download-ncm-nomenclatura-comum-do-mercosul';

const semTags = (s) => String(s ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
export const digitos = (c) => String(c ?? '').replace(/\D/g, '');
export const normalizar = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Converte o JSON oficial para o arquivo compacto servido em /dados/ncm.json. Lança erro se o formato mudou. */
export function compactar(oficial, hoje) {
  const lista = oficial?.Nomenclaturas;
  if (!Array.isArray(lista) || lista.length < 1000) throw new Error('formato inesperado: "Nomenclaturas" ausente ou curto');
  const itens = [];
  for (const o of lista) {
    const c = String(o?.Codigo ?? '').trim();
    if (!/^[\d.]{2,10}$/.test(c) || digitos(c).length < 2 || digitos(c).length > 8) throw new Error('código inesperado: ' + c.slice(0, 20));
    if (o.Data_Fim && !/9999$/.test(o.Data_Fim)) {
      const [d, m, y] = o.Data_Fim.split('/');
      if (`${y}-${m}-${d}` < hoje) continue; // fora de vigência
    }
    itens.push([c, semTags(o.Descricao)]);
  }
  const oito = itens.filter(([c]) => digitos(c).length === 8).length;
  if (oito < 5000) throw new Error('poucos códigos de 8 dígitos: ' + oito);
  return {
    estado: 'carregado',
    fonte: 'Portal Único Siscomex — sistema Classif (tabela NCM vigente)',
    url: URL_NCM,
    vigencia: semTags(oficial.Data_Ultima_Atualizacao_NCM),
    ato: semTags(oficial.Ato),
    baixadoEm: hoje,
    total: itens.length,
    itens,
  };
}

/** Prepara o índice: para cada código, a descrição com a hierarquia (capítulo > posição > ...). */
export function indexar(itens) {
  const porDig = new Map(itens.map(([c, d]) => [digitos(c), { c, d }]));
  return itens.map(([c, d]) => {
    const dg = digitos(c);
    const pais = [];
    for (const n of [2, 4, 5, 6, 7]) if (n < dg.length) { const p = porDig.get(dg.slice(0, n)); if (p) pais.push(p); }
    const caminho = pais.map((p) => p.d).concat(d).join(' ');
    return { c, d, dg, pais, busca: normalizar(caminho) };
  });
}

/**
 * Busca por código (prefixo, com ou sem pontos) ou por palavras da descrição
 * (todas precisam aparecer na descrição ou na hierarquia). Sem acentos e sem caixa.
 */
export function buscar(indice, consulta, { limite = 50, soItens = false } = {}) {
  const q = String(consulta ?? '').trim();
  if (q.length < 2) return { tipo: 'vazia', total: 0, resultados: [] };
  let achados;
  let tipo;
  if (/^[\d.\s-]+$/.test(q)) {
    tipo = 'codigo';
    const dq = digitos(q);
    achados = indice.filter((x) => x.dg.startsWith(dq));
  } else {
    tipo = 'texto';
    const termos = normalizar(q).split(/[^a-z0-9]+/).filter((t) => t.length >= 2);
    if (!termos.length) return { tipo: 'vazia', total: 0, resultados: [] };
    achados = indice.filter((x) => termos.every((t) => x.busca.includes(t)));
  }
  if (soItens) achados = achados.filter((x) => x.dg.length === 8);
  return { tipo, total: achados.length, resultados: achados.slice(0, limite) };
}
