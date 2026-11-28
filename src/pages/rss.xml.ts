import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { site } from '@/lib/site.config';
import { montarItens, montarXml } from '@/lib/rss-feed.js';

/**
 * /rss.xml — feed de conteúdos (artigos e guias), gerado sem dependências
 * externas. Feeds por cluster: src/pages/rss/[cluster].xml.ts (NEW-001).
 */
export const GET: APIRoute = async () => {
  const base = site.url.replace(/\/$/, '');
  const itens = montarItens({ base, posts: await getCollection('blog'), guias: await getCollection('guias') });
  const xml = montarXml({
    titulo: `${site.name} — Conteúdos`,
    link: `${base}/`,
    descricao:
      'Artigos e guias sobre direito aduaneiro na importação, inventário em São Paulo, homologação de sentença e divórcio estrangeiro e advocacia empresarial.',
    self: `${base}/rss.xml`,
    itens,
  });
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
