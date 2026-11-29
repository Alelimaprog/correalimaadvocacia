/**
 * Apoio aos painéis de /dados/ (DAD-001, DAD-002, DAD-004): metadados das
 * fontes e formatação. Os números vêm de src/data/*.json, gravados no CI pelos
 * scripts scripts/atualizar-comexstat.mjs e scripts/atualizar-ptax.mjs.
 */

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** '2026-10' → 'out/2026' */
export const mesCurto = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(0, 4)}`;
/** '2026-10' → 'outubro de 2026' */
export const mesLongo = (m: string) => `${MESES_LONGOS[Number(m.slice(5, 7)) - 1]} de ${m.slice(0, 4)}`;
/** '2026-11-28' → '28/11/2026' */
export const dataBr = (d: string) => d.split('-').reverse().join('/');

export const num = (n: number, casas = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
/** US$ em bilhões, curto: 'US$ 25,3 bi' */
export const usdBi = (n: number) => `US$ ${num(n / 1e9, 1)} bi`;
/** US$ em milhões, para tabelas */
export const usdMi = (n: number) => num(n / 1e6, 1);
export const brl = (n: number, casas = 4) => `R$ ${num(n, casas)}`;

/** Marcas "redondas" do eixo Y entre min e max. */
export function marcasEixo(min: number, max: number, alvo = 5): number[] {
  const bruto = (max - min) / Math.max(1, alvo - 1) || 1;
  const pot = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((f) => f * pot).find((p) => p >= bruto) ?? 10 * pot;
  const ini = Math.floor(min / passo) * passo;
  const out: number[] = [];
  for (let v = ini; v <= max + passo * 0.999; v += passo) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}

export interface FichaFonte {
  fonte: string;
  fonteHref: string;
  termos: { texto: string; href?: string }[];
  frequenciaFonte: string;
  frequenciaSite: string;
}

export const fichaComex: FichaFonte = {
  fonte: 'Comex Stat — Secretaria de Comércio Exterior (Secex) do Ministério do Desenvolvimento, Indústria, Comércio e Serviços (MDIC). Arquivos abertos da “Base de dados bruta”.',
  fonteHref: 'https://www.gov.br/mdic/pt-br/assuntos/comercio-exterior/estatisticas/base-de-dados-bruta',
  termos: [
    { texto: 'Dados públicos de acesso livre, publicados pelo MDIC. A página da base de dados não declara licença própria; aplicam-se os Termos de Uso do portal gov.br.', href: 'https://www.gov.br/pt-br/termos-de-uso' },
    { texto: 'Os números aqui são somas dos arquivos oficiais, sem ajuste. Cite a fonte original (Comex Stat/MDIC) ao reutilizá-los.' },
  ],
  frequenciaFonte: 'mensal; o arquivo do ano corrente recebe um novo mês a cada atualização da base.',
  frequenciaSite: 'a cada publicação do site, os dados são baixados de novo da fonte. Se a fonte estiver fora do ar, o painel mantém a versão anterior.',
};

/** DAD-003, rota alternativa: mesmos arquivos do Comex Stat, recortados por via marítima e alfândega. */
export const fichaComexAlfandegas: FichaFonte = {
  ...fichaComex,
  termos: [
    fichaComex.termos[0],
    { texto: 'Os números aqui são somas dos arquivos oficiais filtradas por via de transporte marítima (CO_VIA) e unidade da Receita Federal de despacho (CO_URF), sem outro ajuste. Cite a fonte original (Comex Stat/MDIC) ao reutilizá-los.' },
  ],
};

export const fichaPtax: FichaFonte = {
  fonte: 'Banco Central do Brasil — taxas PTAX (boletim de fechamento), serviço PTAX da API Olinda, recurso “CotacaoMoedaPeriodo”.',
  fonteHref: 'https://dadosabertos.bcb.gov.br/dataset/taxas-de-cambio-todos-os-boletins-diarios',
  termos: [
    { texto: 'Conjunto publicado no Portal de Dados Abertos do Banco Central sob a licença Open Data Commons Open Database License (ODbL).', href: 'https://opendatacommons.org/licenses/odbl/' },
    { texto: 'A média mensal é calculada por este site a partir das cotações diárias de venda do boletim de fechamento.' },
  ],
  frequenciaFonte: 'diária; a PTAX é divulgada em todo dia útil.',
  frequenciaSite: 'a cada publicação do site, os 24 meses completos mais recentes são baixados de novo. Se a fonte estiver fora do ar, o painel mantém a versão anterior.',
};

/** Mesma PTAX, quando o CI precisou usar a reserva (séries SGS 1 e 21619). */
export const fichaPtaxSgs: FichaFonte = {
  ...fichaPtax,
  fonte: 'Banco Central do Brasil — PTAX de venda, Sistema Gerenciador de Séries Temporais (SGS): série 1 (dólar americano, venda, diário) e série 21619 (euro, venda, diário).',
  fonteHref: 'https://dadosabertos.bcb.gov.br/dataset/1-taxa-de-cambio---livre---dolar-americano-venda---diario',
};

export const fichaAntaq: FichaFonte = {
  fonte: 'Estatístico Aquaviário (EA) — Agência Nacional de Transportes Aquaviários (ANTAQ). Arquivos anuais de atracação e de carga publicados no catálogo de dados abertos.',
  fonteHref: 'https://dados.gov.br/dados/conjuntos-dados/estatistico-aquaviario-ea',
  termos: [
    { texto: 'Conjunto publicado pela ANTAQ no Portal de Dados Abertos (dados.gov.br) sob a licença Open Data Commons Open Database License (ODbL).', href: 'https://opendatacommons.org/licenses/odbl/' },
    { texto: 'Os totais mensais são somas feitas por este site a partir dos arquivos oficiais, com os critérios de movimentação descritos na documentação do Estatístico Aquaviário. Cite a fonte original (ANTAQ) ao reutilizá-los.' },
  ],
  frequenciaFonte: 'mensal, segundo o catálogo; os arquivos do ano corrente podem trazer só os primeiros meses do ano.',
  frequenciaSite: 'a cada publicação do site, os arquivos anuais são baixados de novo da fonte. Se a fonte estiver fora do ar, o painel mantém a versão anterior.',
};

export const paineis = [
  {
    titulo: 'Comércio exterior do Brasil',
    desc: 'Exportações e importações mensais em US$ FOB nos últimos 24 meses e os 10 capítulos do Sistema Harmonizado mais importados no último ano, com dados do Comex Stat (MDIC).',
    href: '/dados/comercio-exterior/',
    tag: 'Painel',
    icon: 'globe',
  },
  {
    titulo: 'Câmbio PTAX: dólar e euro',
    desc: 'Média mensal da PTAX de venda do dólar e do euro nos últimos 24 meses, com dados do Banco Central.',
    href: '/dados/cambio-ptax/',
    tag: 'Painel',
    icon: 'coins',
  },
  {
    titulo: 'Comércio exterior nas alfândegas de Santos e Paranaguá',
    desc: 'Importações e exportações mensais por via marítima despachadas nas alfândegas dos portos de Santos e Paranaguá, em US$ FOB e toneladas, nos últimos 24 meses, com dados do Comex Stat (MDIC).',
    href: '/dados/comercio-exterior-santos-paranagua/',
    tag: 'Painel',
    icon: 'package',
  },
];
