# Modelo: precedente verificado comentado em tese (OBR-003)

Páginas de jurisprudência do site seguem um único modelo. O objetivo é mostrar, por tese, decisões reais que o leitor pode abrir no site do tribunal, sem análise de mérito e sem dar a entender que a amostra esgota o tema.

## Regras inegociáveis

1. **Só decisão aberta na fonte oficial.** Cada decisão é aberta no site do próprio tribunal ou órgão (TJSP e-SAJ, STJ SCON, STF, TRFs, CARF, Tribunal Marítimo). Não se usa agregador privado, notícia ou citação de terceiros como fonte.
2. **Nada inventado.** Número, órgão julgador, relator e datas são copiados da fonte. O número CNJ tem o dígito verificador conferido pelo teste.
3. **Resumo neutro de 1 a 2 frases** do que diz a ementa ("a ementa considera…", "segundo a ementa…"). Sem adjetivos de valor, sem "vitória", "tese vencedora" ou promessa de resultado. Citação literal só com até 15 palavras, entre aspas.
4. **Amostra declarada.** A página diz que é amostra, não levantamento exaustivo, informa a data da pesquisa, os termos usados e o número de resultados naquela data.
5. **Revisão.** `revisadoPeloAdvogado` começa `false`. Só muda para `true`, com `revisadoEm`, depois de revisão real do lote em `lotes-revisao/` (pasta privada). Autor exibido: Equipe Corrêa Lima Advocacia.
6. **Fonte bloqueada não se contorna.** Se o site pedir CAPTCHA, login ou bloquear o acesso, a fonte é pulada e o bloqueio é registrado no lote.
7. Máximo de 10 decisões por coleção (página).

## Dados: `src/data/jurisprudencia.json`

- `colecoes[]`: uma por página. Campos: `id`, `titulo`, `tribunal`, `fonte`, `fonteUrl` (domínio oficial), `dataPesquisa` (AAAA-MM-DD), `buscas[]` (`campo`, `termos`, `resultados`), `criterio`, `teses[]` (`id`, `titulo`, `pergunta`).
- `decisoes[]`, campos obrigatórios:

| Campo | Conteúdo |
| --- | --- |
| `id` | identificador estável (ex.: `tjsp-0027152-69-2012`) |
| `colecao`, `tese` | ligam a decisão à página e ao grupo |
| `tribunal`, `classe` | ex.: TJSP, Apelação Cível |
| `numeroProcesso` | número CNJ completo (ou número do acórdão, no CARF) |
| `orgaoJulgador`, `relator` | como constam na fonte |
| `dataJulgamento` | AAAA-MM-DD; `dataPublicacao` opcional |
| `url` | https, domínio oficial (lista em `src/lib/jurisprudencia.js`) |
| `resumo` | 1–2 frases, até 420 caracteres, sem citação acima de 15 palavras |
| `verificadoEm` | data em que a decisão foi aberta na fonte |
| `revisadoPeloAdvogado` | booleano; `true` exige `revisadoEm` |

Opcionais: `registro`, `comarca`, `resultado`.

O teste `tests/jurisprudencia.test.mjs` (em `npm test`) reprova o build se faltar campo, se a URL não for de domínio oficial, se o número CNJ não fechar o dígito verificador, se houver revisão sem data ou mais de 10 decisões por coleção. A própria página também valida os dados e interrompe o build se houver erro.

## Estrutura fixa da página (`/observatorio/<tema>/`)

1. Trilha: Início › área de atuação do tema › Observatório.
2. Título, descrição curta, "Por Equipe Corrêa Lima Advocacia · Pesquisa feita em DD/MM/AAAA".
3. Aviso de amostra (não exaustiva, pode haver decisões em sentido diferente, não substitui a leitura do acórdão nem a análise do caso).
4. Índice das teses com a contagem.
5. Um bloco por tese: pergunta, e para cada decisão: tribunal, classe e número (link oficial), órgão, relator, comarca, datas, resultado e resumo.
6. "Como esta amostra foi feita": fonte, termos, número de resultados, critério de escolha.
7. Rodapé informativo com links internos (área, ferramenta, guia). Sem CTA de captação.
8. JSON-LD: `CollectionPage` com `ItemList` (cada item com a URL oficial) e `BreadcrumbList`; autor `Organization` "Equipe Corrêa Lima Advocacia".

## Como acrescentar ou atualizar

1. Pesquisar na fonte oficial; anotar termos e total de resultados.
2. Abrir cada decisão (inteiro teor) e conferir número, órgão, relator e datas.
3. Escrever o resumo neutro a partir da ementa.
4. Registrar no JSON, rodar `npm test` e `npm run build`.
5. Listar as decisões novas em um lote de revisão na pasta privada; incluir a URL em `scripts/indexnow-urls.txt` se a página for nova.
6. Refazer a pesquisa ao menos a cada seis meses e atualizar `dataPesquisa`.
