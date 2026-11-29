/**
 * Biblioteca de legislação (OBR-001): índice, por área, das normas citadas no próprio
 * conteúdo do site (blog, guias e ferramentas), gerado no build a partir da mesma
 * extração usada pelo registro de fontes (src/lib/registro-fontes.js).
 *
 * Para cada norma: o link para o texto oficial (só domínios oficiais; sem link quando
 * nenhuma página liga a norma a uma URL oficial confiável), os artigos citados, as
 * páginas que a citam e, a partir de src/data/normas-alteradas.json, os artigos
 * citados que foram alterados ou revogados (com a norma e a data).
 */
import { lerPaginas, ehOficial } from './registro-fontes.js';

export const AREAS = [
  { id: 'aduaneiro', titulo: 'Aduaneiro e tributário', nucleos: ['direito-aduaneiro-tributario'] },
  { id: 'maritimo', titulo: 'Marítimo, portuário e transporte', nucleos: ['direito-maritimo-portuario'] },
  { id: 'sucessoes', titulo: 'Inventário e sucessões', nucleos: ['inventario-e-patrimonio'] },
  { id: 'civel', titulo: 'Cível, empresarial e demais áreas', nucleos: ['recuperacao-de-credito', 'cobranca-condominial', 'direito-empresarial', 'direito-ambiental', 'trabalhista-empresarial'] },
  { id: 'internacional', titulo: 'Internacional e família', nucleos: ['direito-internacional'] },
];

/** Área de cada ferramenta (as páginas .astro não têm cluster no frontmatter). */
export const AREA_FERRAMENTA = {
  'simulador-de-tributos-na-importacao': 'aduaneiro', 'simulador-de-multas-aduaneiras': 'aduaneiro', 'consulta-ncm': 'aduaneiro',
  'conversor-de-cambio-ptax': 'aduaneiro', 'comparador-de-incoterms': 'aduaneiro', 'comparador-de-modalidades-de-importacao': 'aduaneiro',
  'comparador-de-regimes-aduaneiros-especiais': 'aduaneiro', 'cronologia-da-importacao': 'aduaneiro', 'checklists-imprimiveis': 'aduaneiro',
  'calculadora-de-demurrage': 'maritimo', 'calculadora-de-armazenagem-portuaria': 'maritimo', 'calculadora-de-estadia-de-caminhao': 'maritimo',
  'consulta-de-piso-minimo-de-frete': 'maritimo', 'calculadora-de-cubagem': 'maritimo', 'validador-de-conteiner': 'maritimo',
  'conversor-de-unidades-logisticas': 'maritimo', 'calculadora-de-custos-portuarios': 'maritimo',
  'calculadora-de-itcmd-sp': 'sucessoes', 'checklist-documentos-inventario': 'sucessoes', 'checklist-herdeiro-no-exterior': 'sucessoes',
  'estimador-de-custos-de-inventario': 'sucessoes', 'inventario-em-cartorio': 'sucessoes', 'organizador-de-bens-do-inventario': 'sucessoes',
  'simulador-de-partilha': 'sucessoes',
  'fluxogramas-de-procedimentos-internacionais': 'internacional', 'preciso-homologar-sentenca-estrangeira': 'internacional',
  'apostila-ou-legalizacao-por-pais': 'internacional',
  'atualizacao-de-divida': 'civel', 'calculadora-de-condominio-atrasado': 'civel', 'calculadora-de-multa-contratual': 'civel',
  'calculadora-de-prazos-de-prescricao': 'civel', 'calculadora-de-verbas-rescisorias-empregador': 'civel', 'checklists-empresariais': 'civel',
  'comparador-de-procedimentos-de-cobranca': 'civel', 'controle-de-inadimplencia-condominial': 'civel', 'organizador-de-obrigacoes-contratuais': 'civel',
  'simulador-de-parcelamento': 'civel',
};

const AREA_PADRAO = 'civel';

export function areaDaPagina(p) {
  if (p.colecao === 'ferramentas') {
    const slug = p.url.replace(/^\/ferramentas\//, '').replace(/\/$/, '');
    return AREA_FERRAMENTA[slug] || AREA_PADRAO;
  }
  return AREAS.find((a) => a.nucleos.includes(p.cluster))?.id || AREA_PADRAO;
}

// Hosts de texto normativo (o link vale mesmo quando a norma vem do contexto do link).
const HOST_LEGIS = /(^|\.)(planalto\.gov\.br|normas\.receita\.fazenda\.gov\.br|atos\.cnj\.jus\.br|legis\.senado\.leg\.br|camara\.leg\.br|legislacao\.fazenda\.sp\.gov\.br|in\.gov\.br)$/i;
const PREF_HOST = [/planalto\.gov\.br$/, /normas\.receita\.fazenda\.gov\.br$/, /atos\.cnj\.jus\.br$/, /legis\.senado\.leg\.br$/, /legislacao\.fazenda\.sp\.gov\.br$/];

const normalizaUrl = (u) => u.replace(/[.,;:]+$/, '').replace(/^http:\/\/(www\.planalto)/i, 'https://$1');
const digitos = (rotulo) => (rotulo.match(/(\d{1,3}(?:\.\d{3})+|\d+)/) || [''])[0].replace(/\D/g, '');

/**
 * O link serve como texto oficial da norma? Só domínio oficial, nunca notícia ou
 * pesquisa de jurisprudência; no Planalto, o número da norma tem de estar na URL;
 * fora dos hosts de legislação, a norma tem de vir do próprio texto do link.
 */
export function linkDaNorma(link, norma, normasNoRotulo = 1) {
  const url = normalizaUrl(link.url);
  if (!ehOficial(url)) return null;
  let u;
  try { u = new URL(url); } catch { return null; }
  if (/noticias|jurisprudencia|portal\.stf|scon\.stj/i.test(u.hostname + u.pathname)) return null;
  const legis = HOST_LEGIS.test(u.hostname);
  if (!legis && !link.normaDoRotulo) return null;
  // Em outros sites oficiais, só página de ato normativo (não a página inicial do órgão
  // nem notícia ou publicação sobre o ato).
  if (!legis && !/legisla|resolu|portaria|instru[cç]|normas?\b|atos?-normativ|\.pdf$/i.test(u.pathname)) return null;
  if (/planalto\.gov\.br$/i.test(u.hostname)) {
    const n = digitos(norma.rotulo);
    // Códigos citados pelo nome: a chave traz o número entre parênteses.
    const n2 = digitos((norma.chave.match(/\(([^)]+)\)/) || [, norma.chave])[1]);
    const caminho = u.pathname.replace(/\D/g, ' ');
    const ok = [n, n2].filter(Boolean).some((x) => new RegExp(`(^|\\D)0*${x}(\\D|$)`).test(caminho));
    if (!ok && !/constituicao\/constituicao/i.test(u.pathname)) return null;
    if (/constituicao\/constituicao/i.test(u.pathname) && !/Constitui/.test(norma.rotulo)) return null;
  } else if (normasNoRotulo > 1) return null;
  return url;
}

const rankUrl = (url, usos) => {
  const h = new URL(url).hostname;
  const i = PREF_HOST.findIndex((re) => re.test(h));
  return [(i < 0 ? PREF_HOST.length : i), /compilad/i.test(url) ? 0 : 1, -usos];
};
const cmpRank = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };

const ORDEM_TIPO = ['Constituição', 'EC', 'Código', 'LC', 'Lei', 'Decreto-Lei', 'Decreto', 'MP', 'Resolução', 'Provimento', 'IN', 'Portaria'];
function ordemNorma(rotulo) {
  if (/^Constitui/.test(rotulo)) return 0;
  if (/^(CTN|CPC|CDC|CLT|C[óo]digo|Regulamento Aduaneiro)/.test(rotulo)) return 2;
  const t = rotulo.split(' ')[0];
  const i = ORDEM_TIPO.indexOf(t);
  return i < 0 ? ORDEM_TIPO.length : i;
}
const anoDe = (r) => Number((r.match(/\/(\d{4})\b/) || [, 0])[1]);

/** O artigo citado (ex.: "138", "165-A", "757 a 802") alcança o artigo alterado? */
export function artigoCoberto(citado, alvo) {
  const c = String(citado).toUpperCase(), a = String(alvo).toUpperCase();
  const f = c.match(/^(\d+)(?:-[A-Z])?\s+A\s+(\d+)(?:-[A-Z])?$/);
  if (f) { const n = parseInt(a, 10); return n >= Number(f[1]) && n <= Number(f[2]); }
  return c === a;
}

/** Alterações de normas-alteradas.json que atingem artigos citados de uma norma. */
export function alteracoesDaNorma(norma, artigos, normasAlteradas = []) {
  const out = [];
  for (const n of normasAlteradas) {
    let re;
    try { re = new RegExp(n.diploma, 'i'); } catch { continue; }
    if (!re.test(norma.rotulo) && !re.test(norma.chave)) continue;
    const atingidos = n.artigos.filter((alvo) => artigos.some((c) => artigoCoberto(c, alvo)));
    if (!atingidos.length) continue;
    out.push({ id: n.id, artigos: atingidos, alteracao: n.alteracao, por: n.por, data: n.data, fonte: n.fonte, conferido: n.conferido, rotulo: n.rotulo });
  }
  return out.sort((a, b) => a.data.localeCompare(b.data));
}

const juntaArtigos = (lista) => {
  const k = (s) => parseInt(s, 10) || 0;
  return [...new Set(lista)].sort((a, b) => k(a) - k(b) || a.localeCompare(b));
};

/** Junta "Resolução 35" a "Resolução CNJ 35" quando só há um órgão com esse número. */
function unificaChaves(mapa) {
  for (const chave of [...mapa.keys()]) {
    const m = chave.match(/^(Resolução|Provimento|IN|Portaria) (\S+)$/);
    if (!m) continue;
    const alvos = [...mapa.keys()].filter((k) => k !== chave && k.startsWith(m[1] + ' ') && k.endsWith(' ' + m[2]) && k.split(' ').length === 3);
    if (alvos.length !== 1) continue;
    const de = mapa.get(chave), para = mapa.get(alvos[0]);
    para.rotulos.push(...de.rotulos.map((r) => (r.includes(alvos[0].split(' ')[1]) ? r : r.replace(m[1], `${m[1]} ${alvos[0].split(' ')[1]}`))));
    for (const [u, n] of de.urls) para.urls.set(u, (para.urls.get(u) || 0) + n);
    for (const [area, x] of de.porArea) {
      const y = para.porArea.get(area) || { artigos: [], paginas: new Map() };
      y.artigos.push(...x.artigos);
      for (const [u, t] of x.paginas) y.paginas.set(u, t);
      para.porArea.set(area, y);
    }
    mapa.delete(chave);
  }
}

/**
 * Monta a biblioteca. `paginas` (opcional) substitui a leitura do disco, para testes.
 * Devolve { areas: [{id, titulo, normas: [...]}], totalNormas, totalPaginas, comLink, semLink }.
 */
export async function montarBiblioteca({ raiz = '.', normasAlteradas = [], paginas } = {}) {
  const lidas = paginas || (await lerPaginas(raiz));
  const mapa = new Map(); // chave -> {rotulos[], urls Map(url->usos), porArea Map(area -> {artigos[], paginas Map(url->titulo)})}
  const entrada = (n) => {
    if (!mapa.has(n.chave)) mapa.set(n.chave, { chave: n.chave, rotulos: [], urls: new Map(), porArea: new Map() });
    return mapa.get(n.chave);
  };
  const usoNaArea = (e, area) => {
    if (!e.porArea.has(area)) e.porArea.set(area, { artigos: [], paginas: new Map() });
    return e.porArea.get(area);
  };
  for (const p of lidas) {
    const area = areaDaPagina(p);
    for (const l of p.links) {
      if (!l.norma) continue;
      const e = entrada(l.norma);
      e.rotulos.push(l.norma.rotulo);
      const qtd = l.normaDoRotulo ? new Set((l.normasRotulo || [l.norma]).map((x) => x.chave)).size : 1;
      const url = linkDaNorma(l, l.norma, qtd);
      if (url) e.urls.set(url, (e.urls.get(url) || 0) + 1);
      // Só conta a página quando o link é de fato da norma (ou de host normativo).
      if (url || l.normaDoRotulo) {
        const u = usoNaArea(e, area);
        u.artigos.push(...l.artigos);
        u.paginas.set(p.url, p.titulo || p.url);
      }
    }
    for (const c of p.citacoes) {
      const e = entrada(c);
      e.rotulos.push(c.rotulo);
      const u = usoNaArea(e, area);
      u.artigos.push(...c.artigos);
      u.paginas.set(p.url, p.titulo || p.url);
    }
  }
  unificaChaves(mapa);
  const areas = AREAS.map((a) => ({ id: a.id, titulo: a.titulo, normas: [] }));
  let comLink = 0, semLink = 0, total = 0;
  for (const e of mapa.values()) {
    if (!e.porArea.size) continue;
    total++;
    const cont = {};
    for (const r of e.rotulos) cont[r] = (cont[r] || 0) + 1;
    const rotulo = Object.entries(cont).sort((a, b) => Number(/\/\d{4}|\(/.test(b[0])) - Number(/\/\d{4}|\(/.test(a[0])) || b[1] - a[1] || b[0].length - a[0].length)[0][0];
    const urls = [...e.urls].sort((a, b) => cmpRank(rankUrl(a[0], a[1]), rankUrl(b[0], b[1])));
    const url = urls.length ? urls[0][0] : null;
    if (url) comLink++; else semLink++;
    // Lei estadual de SP ligada ao portal da Sefaz-SP: deixa claro que não é lei federal.
    const rotuloFinal = url && /fazenda\.sp\.gov\.br$/i.test(new URL(url).hostname) && /^Lei \d/.test(rotulo) ? rotulo.replace(/^Lei /, 'Lei estadual (SP) ') : rotulo;
    for (const [areaId, uso] of e.porArea) {
      const artigos = juntaArtigos(uso.artigos);
      const norma = { chave: e.chave, rotulo: rotuloFinal, url, artigos,
        paginas: [...uso.paginas].map(([href, titulo]) => ({ href, titulo })).sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR')) };
      norma.alteracoes = alteracoesDaNorma(norma, artigos, normasAlteradas);
      areas.find((a) => a.id === areaId).normas.push(norma);
    }
  }
  for (const a of areas) {
    a.normas.sort((x, y) => ordemNorma(x.rotulo) - ordemNorma(y.rotulo) || anoDe(x.rotulo) - anoDe(y.rotulo) || x.rotulo.localeCompare(y.rotulo, 'pt-BR', { numeric: true }));
  }
  return { areas: areas.filter((a) => a.normas.length), totalNormas: total, totalPaginas: lidas.length, comLink, semLink };
}

/** Âncora da área na página /legislacao/ para um núcleo (slug de área de atuação). */
export const ancoraDoNucleo = (nucleo) => AREAS.find((a) => a.nucleos.includes(nucleo))?.id || null;
