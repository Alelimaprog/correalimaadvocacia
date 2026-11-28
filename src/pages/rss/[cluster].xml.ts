import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { site } from '@/lib/site.config';
import { getNucleo } from '@/lib/nucleos';
import { clustersComConteudo, feedPath, montarItens, montarXml } from '@/lib/rss-feed.js';

/**
 * /rss/<cluster>.xml — feed por cluster temático (NEW-001). Só os clusters com
 * ao menos um artigo ou guia ganham feed; a página-pilar e as subpáginas do
 * núcleo anunciam o feed com <link rel="alternate">.
 */
export const getStaticPaths: GetStaticPaths = async () => {
  const clusters = clustersComConteudo(await getCollection('blog'), await getCollection('guias'));
  return clusters.map((cluster) => ({ params: { cluster } }));
};

export const GET: APIRoute = async ({ params }) => {
  const cluster = params.cluster as string;
  const base = site.url.replace(/\/$/, '');
  const itens = montarItens({ base, posts: await getCollection('blog'), guias: await getCollection('guias'), cluster });
  const n = getNucleo(cluster);
  const nome = n?.label ?? cluster;
  const xml = montarXml({
    titulo: `${site.name} — ${nome}`,
    link: n ? `${base}${n.href}` : `${base}/`,
    descricao: `Artigos e guias de ${nome}.`,
    self: `${base}${feedPath(cluster)}`,
    itens,
  });
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
