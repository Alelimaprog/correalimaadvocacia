/**
 * Montagem dos feeds RSS (NEW-001): o geral (/rss.xml) e um por cluster
 * (/rss/<cluster>.xml). Funções puras, sem astro:content, para que os testes
 * (tests/rss.test.mjs) rodem em Node puro. As páginas em src/pages/rss* passam
 * as coleções já carregadas.
 */

/** Escapa texto para XML. */
export const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Caminho público do feed de um cluster. */
export const feedPath = (cluster) => `/rss/${cluster}.xml`;

/**
 * Converte entradas de blog e guias em itens de feed, do mais recente ao mais
 * antigo. Com `cluster`, só entram as entradas daquele cluster.
 * @param {{ base: string, posts: any[], guias: any[], cluster?: string, limite?: number }} o
 */
export function montarItens({ base, posts, guias, cluster, limite = 200 }) {
  const doCluster = (e) => !cluster || e.data.cluster === cluster;
  return [
    ...posts.filter(doCluster).map((p) => ({
      titulo: p.data.h1 ?? p.data.title,
      descricao: p.data.description,
      url: `${base}/blog/${p.id}/`,
      data: p.data.updatedDate ?? p.data.pubDate,
      categoria: 'Artigo',
    })),
    ...guias.filter(doCluster).map((g) => ({
      titulo: g.data.h1 ?? g.data.title,
      descricao: g.data.description,
      url: `${base}/guias/${g.id}/`,
      data: g.data.updatedDate,
      categoria: 'Guia',
    })),
  ]
    .sort((a, b) => (b.data ? b.data.getTime() : 0) - (a.data ? a.data.getTime() : 0))
    .slice(0, limite);
}

/** Clusters que têm ao menos uma entrada (só estes ganham feed próprio). */
export function clustersComConteudo(posts, guias) {
  const s = new Set();
  for (const e of [...posts, ...guias]) if (e.data.cluster) s.add(e.data.cluster);
  return [...s].sort();
}

/**
 * Documento RSS 2.0.
 * @param {{ titulo: string, link: string, descricao: string, self: string, itens: ReturnType<typeof montarItens> }} o
 */
export function montarXml({ titulo, link, descricao, self, itens }) {
  const body = itens
    .map(
      (i) => `    <item>
      <title>${esc(i.titulo)}</title>
      <link>${i.url}</link>
      <guid isPermaLink="true">${i.url}</guid>
      <description>${esc(i.descricao)}</description>
      <category>${i.categoria}</category>${
        i.data ? `\n      <pubDate>${i.data.toUTCString()}</pubDate>` : ''
      }
    </item>`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(titulo)}</title>
    <link>${link}</link>
    <description>${esc(descricao)}</description>
    <language>pt-BR</language>
    <atom:link href="${self}" rel="self" type="application/rss+xml" />
${body}
  </channel>
</rss>
`;
}
