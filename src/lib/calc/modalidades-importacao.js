// Comparador de modalidades de importação — dados estáticos e um indicador simples,
// testados em tests/ferramentas-5.test.mjs. Resumos com palavras próprias; cada linha
// cita o dispositivo conferido no texto oficial (Planalto e Normas da Receita) em 28/11/2026.

export const MODALIDADES = {
  propria: 'Importação própria (direta)',
  contaOrdem: 'Por conta e ordem de terceiro',
  encomenda: 'Por encomenda',
};

export const FONTES = {
  in1861: { label: 'IN RFB nº 1.861/2018 (conta e ordem e encomenda), com as alterações das IN RFB nº 1.937/2020 e nº 2.101/2022', href: 'https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=97727' },
  lei10637: { label: 'Lei nº 10.637/2002, art. 27 (presunção de conta e ordem)', href: 'https://www.planalto.gov.br/ccivil_03/leis/2002/l10637.htm' },
  lei11281: { label: 'Lei nº 11.281/2006, arts. 11 a 13 (importação por encomenda)', href: 'https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2006/lei/l11281.htm' },
  dl37: { label: 'Decreto-Lei nº 37/1966, arts. 31, 32 e 95 (com a redação da LC nº 227/2026)', href: 'https://www.planalto.gov.br/ccivil_03/decreto-lei/del0037.htm' },
};

/** Linhas da tabela. `ref` cita o dispositivo; texto entre as colunas é resumo do escritório. */
export const LINHAS = [
  {
    aspecto: 'Quem compra a mercadoria no exterior',
    propria: 'O próprio importador, para uso ou revenda a quem ele quiser.',
    contaOrdem: 'O adquirente (pessoa física ou jurídica), em seu nome e com recursos próprios.',
    encomenda: 'O importador, com recursos próprios, para revender a um encomendante já definido.',
    ref: 'IN RFB 1.861/2018, arts. 2º, § 1º, e 3º; Lei 11.281/2006, art. 11',
  },
  {
    aspecto: 'Quem registra a declaração de importação em seu nome',
    propria: 'O importador.',
    contaOrdem: 'A pessoa jurídica importadora contratada para promover o despacho.',
    encomenda: 'A pessoa jurídica importadora (importador por encomenda).',
    ref: 'IN RFB 1.861/2018, arts. 2º e 3º',
  },
  {
    aspecto: 'De quem são os recursos da operação',
    propria: 'Do importador.',
    contaOrdem: 'Do adquirente. A operação feita com recursos de terceiro presume-se por conta e ordem dele.',
    encomenda: 'Do importador, participe ou não o encomendante das negociações com o fornecedor.',
    ref: 'Lei 10.637/2002, art. 27; Lei 11.281/2006, art. 11, § 3º',
  },
  {
    aspecto: 'O que o contrato entre as partes tem como objeto',
    propria: 'Não há terceiro na importação.',
    contaOrdem: 'Prestação de serviço: o importador promove o despacho a pedido do adquirente (pode incluir cotação, intermediação e outros serviços ligados à importação).',
    encomenda: 'Compra e venda da mercadoria já nacionalizada, por contrato firmado antes da importação.',
    ref: 'IN RFB 1.861/2018, arts. 2º, § 2º, e 3º, § 2º',
  },
  {
    aspecto: 'Quem é considerado o importador para o Imposto de Importação',
    propria: 'O importador (quem promove a entrada da mercadoria).',
    contaOrdem: 'O adquirente: na conta e ordem, a lei passou a dizer que é ele quem promove a entrada dos bens.',
    encomenda: 'O importador por encomenda.',
    ref: 'DL 37/1966, art. 31, I e parágrafo único (incluído pela LC 227/2026)',
  },
  {
    aspecto: 'Responsável solidário pelo Imposto de Importação',
    propria: '—',
    contaOrdem: 'A pessoa que registra a declaração em seu nome para bens comprados no exterior por outra pessoa (o importador contratado).',
    encomenda: 'O encomendante predeterminado.',
    ref: 'DL 37/1966, art. 32, parágrafo único, III e IV (redação da LC 227/2026)',
  },
  {
    aspecto: 'Quem responde pelas infrações aduaneiras',
    propria: 'Quem promove o despacho e quem concorre para a infração ou dela se beneficia.',
    contaOrdem: 'Também o adquirente, conjunta ou isoladamente.',
    encomenda: 'Também o encomendante predeterminado, conjunta ou isoladamente.',
    ref: 'DL 37/1966, art. 95, I, IV, V e VI',
  },
  {
    aspecto: 'Habilitação no Siscomex e vínculo no Portal Único',
    propria: 'O importador precisa estar habilitado.',
    contaOrdem: 'O adquirente pessoa jurídica precisa estar habilitado e vinculado ao importador no Portal Único antes do registro da declaração. Pessoa física fica dispensada.',
    encomenda: 'O encomendante pessoa jurídica precisa estar habilitado e vinculado ao importador no Portal Único antes do registro. Pessoa física fica dispensada.',
    ref: 'IN RFB 1.861/2018, art. 4º (a habilitação segue a IN RFB 1.984/2020)',
  },
  {
    aspecto: 'O que vai na declaração',
    propria: 'Os dados da operação do próprio importador.',
    contaOrdem: 'O CNPJ ou CPF do adquirente, em campo próprio, e o contrato prévio anexado no Portal Único.',
    encomenda: 'O CNPJ ou CPF do encomendante, em campo próprio, e o contrato prévio anexado no Portal Único.',
    ref: 'IN RFB 1.861/2018, art. 5º',
  },
  {
    aspecto: 'IPI na revenda pelo adquirente ou encomendante',
    propria: 'Segue a regra geral do importador.',
    contaOrdem: 'O estabelecimento atacadista ou varejista que adquire o produto importado por sua conta e ordem é equiparado a industrial.',
    encomenda: 'O estabelecimento atacadista ou varejista que adquire o produto importado por encomenda é equiparado a industrial.',
    ref: 'Lei 11.281/2006, art. 13',
  },
  {
    aspecto: 'Se os requisitos não forem cumpridos',
    propria: 'Se os recursos forem de terceiro, a operação declarada como própria presume-se por conta e ordem desse terceiro.',
    contaOrdem: 'Os requisitos e condições são os da Receita Federal (IN RFB 1.861/2018).',
    encomenda: 'A operação feita em desacordo com os requisitos da Receita presume-se por conta e ordem de terceiro. A Receita pode exigir garantia quando o valor das importações for incompatível com o capital ou o patrimônio do importador ou do encomendante.',
    ref: 'Lei 10.637/2002, art. 27; Lei 11.281/2006, art. 11, §§ 1º e 2º',
  },
];

/**
 * Indica a modalidade que descreve a operação, pelas definições acima.
 * @param {{paraQuem:'proprio'|'terceiro', quemCompra:'importador'|'terceiro', recursos:'importador'|'terceiro'}} r
 * @returns {{modalidade: keyof MODALIDADES|null, motivo: string}}
 */
export function indicarModalidade({ paraQuem, quemCompra, recursos }) {
  if (!paraQuem || !quemCompra || !recursos) return { modalidade: null, motivo: 'Responda às três perguntas.' };
  if (paraQuem === 'proprio') {
    if (quemCompra === 'importador' && recursos === 'importador') return { modalidade: 'propria', motivo: 'O importador compra com recursos próprios e a mercadoria é dele.' };
    return { modalidade: null, motivo: 'Se a mercadoria é para o próprio importador, mas a compra ou os recursos são de outra pessoa, a operação precisa ser examinada: o uso de recursos de terceiro faz presumir conta e ordem.' };
  }
  if (recursos === 'terceiro' || quemCompra === 'terceiro') return { modalidade: 'contaOrdem', motivo: 'A mercadoria é comprada no exterior por outra pessoa ou com recursos dela; o importador só promove o despacho.' };
  return { modalidade: 'encomenda', motivo: 'O importador compra com recursos próprios para revender a um encomendante já definido.' };
}
