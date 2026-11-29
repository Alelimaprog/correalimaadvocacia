# Automações do site

Nenhuma automação usa segredo novo. As que publicam ou escrevem algo usam só o `GITHUB_TOKEN` automático do GitHub Actions ou os segredos de FTP que já existiam.

## Onde cada workflow precisa estar

O GitHub só dispara gatilhos `schedule` a partir de arquivos de workflow que estão no ramo padrão (`main`). Por isso:

- `.github/workflows/relatorio-semanal.yml` precisa estar no `main` para rodar toda semana. Ele faz checkout de `fonte-2026-11` e usa os scripts desse ramo; o resto do `main` pode continuar desatualizado.
- `.github/workflows/publicar.yml` dispara com push no ramo `publicar` e roda a partir do arquivo que está nesse ramo. Não precisa estar no `main`.

## AUT-003 Relatório semanal (`relatorio-semanal.yml`)

Toda segunda às 09:17 UTC (06:17 em Brasília). Também pode ser disparado à mão em Actions > Relatório semanal do site > Run workflow, com a janela do radar em dias. Substitui o antigo `monitor.yml` (AUT-001).

Etapas, cada uma com `continue-on-error`, para que uma falha não impeça as outras:

1. `npm ci` e `npm run build` (o ramo-fonte compila?);
2. `node scripts/validar-jsonld.mjs dist` (dados estruturados do build);
3. `node scripts/monitor.mjs` contra `https://correalimaadvocacia.com.br` (sitemap, status 200, `<title>`, canonical e links internos);
4. `node scripts/conteudo-desatualizado.mjs` (RAD-002);
5. `node scripts/radar.mjs` (RAD-001);
6. `node tests/e2e-producao.mjs` (AUDX-008): teste de navegador, só leitura, contra o site real com o `.htaccess` de verdade. Confere a home, cinco ferramentas (demurrage, tributos na importação, contêiner, cubagem, atualização de dívida) com resultado exato, a busca, `/en/` e `/es/`, os cabeçalhos CSP, HSTS e nosniff, o 403 de `/install/`, o 301 de `www` e se o `sitemap.xml` tem mais de 200 URLs. Não envia o formulário de contato: o teste aborta qualquer requisição que não seja GET/HEAD e qualquer chamada ao Formspree, e reprova se alguma for tentada. Usa o Chromium do Playwright (`npx playwright install --with-deps chromium` no workflow). Para rodar contra o preview: `BASE_URL=http://localhost:4321 E2E_SEM_SERVIDOR=1 node tests/e2e-producao.mjs` (pula o que depende do Apache).

7. `node scripts/monitor-concorrentes.mjs` (OBR-008), `node scripts/pagespeed-campo.mjs` (OBR-011) e `node scripts/uso-actions.mjs` (OBR-009), descritos abaixo.

O resultado vai numa issue chamada `Relatório semanal do site — AAAA-MM-DD`. A issue aberta da semana anterior é fechada, com um comentário que aponta para a nova. Se o workflow rodar de novo no mesmo dia, o relatório entra como comentário na issue do dia. Quando o monitor encontra falha, o workflow também abre a issue `Monitor do site: falhas encontradas`, ou comenta nela se já estiver aberta, como fazia o `monitor.yml`. As permissões são só `contents: read` e `issues: write`.

## RAD-002 Detector de conteúdo desatualizado (`scripts/conteudo-desatualizado.mjs`)

Lê `src/content/blog` e `src/content/guias` e lista:

- (a) os textos cuja última revisão (`updatedDate`, ou `pubDate` se não houver) tem mais de 12 meses;
- (b) os textos que citam um dispositivo de `src/data/normas-alteradas.json` e não foram revistos depois da data da alteração. Um texto com `updatedDate` posterior à norma é ignorado. É o caso de `/blog/multa-1-por-cento-erro-ncm-revogada-lc-227/`.

Uma citação é um "art. N" ligado à norma mais próxima no mesmo parágrafo. Se outra norma estiver mais perto (CF, Decreto 70.235, outra lei), a citação não conta. Assim o "art. 150 da CF" não é confundido com o art. 150 do CTN.

Antes de incluir uma norma no JSON, confira-a na fonte oficial e anote a data da conferência no campo `conferido`. Em 28/11/2026, o texto da LC 236/2026 no Planalto alterava os arts. 150 (§§ 5º e 6º) e 174 do CTN, mas não o art. 173, que por isso ficou de fora.

```
node scripts/conteudo-desatualizado.mjs [--hoje AAAA-MM-DD] [--meses 12] [--saida arquivo.md]
```

## RAD-001 Radar normativo (`scripts/radar.mjs`)

Lê as fontes de `scripts/radar-fontes.json` e guarda os itens dos últimos 7 dias que têm alguma palavra-chave no título, na descrição ou nas tags. As palavras-chave são: aduan, alfândega, importação, Siscomex, DUIMP, AFRMM, demurrage, porto, ANTAQ, LC 214, IBS e CBS. O radar só monta uma fila de leitura na issue semanal e não publica nada no site.

Fontes, conferidas no navegador em 28/11/2026:

| Fonte | URL | Formato |
|---|---|---|
| Receita Federal, notícias | `https://www.gov.br/receitafederal/pt-br/assuntos/noticias` (30 por página, `?b_start:int=30`) | HTML do Plone clássico: `ul.noticias > li`, `h2.titulo > a`, `span.data` DD/MM/AAAA, `span.descricao`. Os feeds `RSS`, `rss.xml` e `atom.xml` dessa pasta listam o conteúdo da pasta, e não as últimas notícias, por isso não servem. |
| Siscomex Importação | `https://www.gov.br/siscomex/pt-br/noticias/noticias-siscomex-importacao/noticias-siscomex-importacao/rss.xml` | RSS 2.0 com 15 itens: `title`, `description`, `pubDate` e `guid`, sem `link` |
| Siscomex Exportação | `.../noticias-siscomex-exportacao/noticias-siscomex-exportacao/rss.xml` | RSS 2.0, igual ao anterior |
| Siscomex Sistemas | `.../noticias-siscomex-sistemas/noticias-siscomex-sistemas/rss.xml` | RSS 2.0, igual ao anterior |
| ANTAQ, notícias | `https://www.gov.br/antaq/++api++/pt-br/central-de-conteudos/noticias/@search?portal_type=News%20Item&sort_on=effective&sort_order=reverse&b_size=40&metadata_fields=effective&metadata_fields=Subject` | JSON da API REST do Plone 6. A página pública é montada por JavaScript e vem sem notícias no HTML. |
| Google Notícias, páginas oficiais (rota alternativa, 29/11/2026) | `https://news.google.com/rss/search?q=site:gov.br/receitafederal OR site:gov.br/siscomex OR site:gov.br/antaq OR site:in.gov.br` (codificado em `radar-fontes.json`) | RSS 2.0 público, sem conta. Entra porque o gov.br recusa conexões do GitHub Actions (execução 46200398829). Só aponta a notícia; o item precisa ser conferido na fonte oficial antes de qualquer uso. |

Se uma fonte falhar (rede, HTTP, formato mudado), o relatório mostra o aviso e as outras fontes seguem normalmente. Os testes usam os exemplos de `tests/fixtures/radar` (com `RADAR_FIXTURES`) e não acessam a internet.

## OBR-008 Monitor de concorrentes (`scripts/monitor-concorrentes.mjs`)

Lê os domínios de `scripts/concorrentes.txt` (sites públicos de escritórios concorrentes), procura os sitemaps declarados no `robots.txt` (ou `/sitemap.xml`, `/sitemap_index.xml`, `/wp-sitemap.xml`), segue índices de sitemap e lista as URLs que não estavam na leitura anterior. Não abre as páginas: lê só `robots.txt` e sitemaps, 4 domínios por vez, com 1 s de pausa entre pedidos ao mesmo domínio e no máximo 40 sitemaps por domínio. Na primeira leitura de cada domínio só registra a linha de base.

O estado (`concorrentes-estado.json`, com a data em que cada URL foi vista pela primeira vez) fica guardado como artefato `concorrentes-estado` do próprio workflow, com retenção de 90 dias. A execução seguinte baixa o artefato mais recente pela API (`actions: read`). Não se usou `actions/cache` porque o GitHub apaga caches sem acesso há 7 dias, que é justamente o intervalo do relatório. Se o artefato sumir, a próxima execução refaz a linha de base. Testes: `tests/monitoramento-semanal.test.mjs`.

## OBR-011 Dados de campo do PageSpeed (`scripts/pagespeed-campo.mjs`)

Chama `https://www.googleapis.com/pagespeedonline/v5/runPagespeed` (mobile, sem chave) para a home, `/blog/herdeiro-no-exterior-como-receber-heranca/` e `/ferramentas/calculadora-de-demurrage/`, e registra o p75 de LCP, INP e CLS do CrUX. Quando a URL não tem amostra, o relatório diz "sem amostra" (e não mostra o dado da origem como se fosse da URL). Sem chave a cota é compartilhada; em 29/11/2026 ela respondia `429 RESOURCE_EXHAUSTED` (limite 0 por dia) a partir do ambiente de desenvolvimento. Nesse caso o relatório registra a falha e o passo segue.

## OBR-009 Uso do GitHub Actions (`scripts/uso-actions.mjs`)

Soma a duração de relógio das execuções dos últimos 30 dias (`GET /repos/{owner}/{repo}/actions/runs`, com o `GITHUB_TOKEN`), por workflow. O repositório é público, então os minutos não são cobrados; o número serve para notar workflow em laço. Na primeira semana de cada mês, a issue traz também o checklist mensal de custos (Formspree, Cloudflare, hospedagem, faturamento do GitHub e do Google), que não têm API gratuita.

## AUT-002 IndexNow depois do deploy (`publicar.yml`)

Já está funcionando. O passo "Avisar buscadores (IndexNow)" roda depois do envio por FTP, exceto na simulação. Ele envia só as URLs de `scripts/indexnow-urls.txt`, por meio de `INDEXNOW_URLS`. A chave é o arquivo `public/<32 hex>.txt`, que o site publica e que não é segredo. O passo tem `continue-on-error`, então uma falha do IndexNow não desfaz a publicação. Conferido em 28/11/2026 na execução 46186650242 (commit "Retratos 480/760..."): 27 URLs enviadas e resposta `HTTP 200`.

Para avisar sobre páginas novas ou alteradas, ponha as URLs em `scripts/indexnow-urls.txt` antes de publicar. Um arquivo vazio pula o passo.

## DAD-003 Estatísticas portuárias (`scripts/atualizar-antaq.mjs`, `publicar.yml`)

Passo "Atualizar estatísticas portuárias..." do `publicar.yml`, depois do Comex Stat, com `continue-on-error`. Baixa `AAAAAtracacao.zip` e `AAAACarga.zip` de `https://download.antaq.gov.br/ea/` (recursos do conjunto `estatistico-aquaviario-ea` no dados.gov.br, licença ODbL) e grava `src/data/antaq.json` com toneladas e TEU por mês dos portos organizados de Santos (`BRSSZ`) e Paranaguá (`BRPNG`), 24 meses. Se algo falhar, mantém o arquivo anterior e sai com 0. Enquanto `atualizadoEm` for `null`, `/dados/estatisticas-portuarias/` fica `noindex` e fora do sitemap.

Conferido em 28/11/2026 no dicionário oficial (`MetadadosMovimentacao.zip`) e nos arquivos de 2025 e 2026: UTF-8, separador `;`, CRLF, decimal com vírgula, `Mes` abreviado (`jan`). Conta só `FlagMCOperacaoCarga = 1` e `FlagAutorizacao = S`, com o mês da desatracação (documentação do EA, `documentacao_ea_2026_v1-1.pdf`). Nessa data, os arquivos de 2026 (publicados em 06/10/2026) traziam só janeiro e fevereiro; o painel termina no último mês publicado. Os arquivos de carga de um ano têm cerca de 19 MB compactados. Testes: `tests/antaq.test.mjs` (`ANTAQ_FIXTURE`, `ANTAQ_URL`, `ANTAQ_HOJE`, `ANTAQ_SAIDA`).

## LNK-004 Links legados (`scripts/links-legados.mjs`, `relatorio-semanal.yml`)

Etapa do relatório semanal. Lista os endereços que o domínio já teve pela API pública CDX do Internet Archive (capturas com status 200, sem CSS, JS, imagens e caminhos do WordPress como `/wp-admin/`), pede cada um no site atual sem seguir redirecionamento automático e relata os que terminam em 404, 410 ou erro: são links de fora que se perdem e pedem um 301 para a página atual equivalente. Redirecionamentos com mais de um salto entram como aviso. `LEGADOS_EXTRA` aceita um arquivo com URLs extras, uma por linha (por exemplo, a exportação de backlinks do Ahrefs Webmaster Tools ou do Search Console). Menções sem link ficam com o Google Alerts da marca e do domínio (AUDX-022). Teste: `tests/links-legados.test.mjs`.

## DAD-003, rota alternativa (`src/data/alfandegas-portuarias.json`)

O download do Estatístico Aquaviário (`download.antaq.gov.br`) responde 403 ao GitHub Actions. Por decisão de 3 jurados (29/11/2026, unânime), o painel `/dados/comercio-exterior-santos-paranagua/` usa os CSV abertos do Comex Stat que `scripts/atualizar-comexstat.mjs` já baixa: soma por mês `KG_LIQUIDO` e `VL_FOB` das linhas com `CO_VIA` 1 (marítima) e `CO_URF` das alfândegas dos portos de Santos e de Paranaguá. Os códigos das URFs saem da tabela oficial `tabelas/URF.csv` pelo nome (exatamente uma por porto; se houver mais de uma, fica a alfândega); se a tabela falhar ou faltar mês, nada é gravado. A página diz o que o painel não é (sem cabotagem, transbordo nem TEU; não comparável à ANTAQ) e fica `noindex` e fora do sitemap até a revisão do texto (`REVISADO` na página). O código da ANTAQ continua no `publicar.yml`: se o download voltar a abrir, `/dados/estatisticas-portuarias/` se preenche sozinho.
