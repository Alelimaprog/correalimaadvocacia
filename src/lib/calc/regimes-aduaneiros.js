// Comparador informativo de regimes aduaneiros especiais (FER-025). Dados estáticos, testados em
// tests/ferramentas-6.test.mjs. Resumos com palavras próprias; cada linha cita só dispositivos lidos
// no texto oficial em 29/11/2026: Decreto 6.759/2009, Lei 11.945/2009 e Lei 12.350/2010 no Planalto
// e Resolução Gecex 512/2023 (compilada) no portal do MDIC.

export const FONTES = {
  ra: { label: 'Decreto nº 6.759/2009 (Regulamento Aduaneiro), arts. 353, 358, 367, 373, 383, 386, 388, 404 a 409 e 420 a 423 (Planalto)', href: 'https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2009/decreto/d6759.htm' },
  lei11945: { label: 'Lei nº 11.945/2009, art. 12 (drawback suspensão) (Planalto)', href: 'https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2009/lei/l11945.htm' },
  lei12350: { label: 'Lei nº 12.350/2010, art. 31 (drawback isenção) (Planalto)', href: 'https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2010/lei/l12350.htm' },
  gecex512: { label: 'Resolução Gecex nº 512/2023, compilada, arts. 1º, 2º, 3º e 7º (ex-tarifário) (MDIC)', href: 'https://www.gov.br/mdic/pt-br/assuntos/camex/resolucoes/gecex/resolucoes-compiladas/resolucao-gecex-no-512-de-16-agosto-de-2023' },
};

export const OBJETIVOS = {
  exportar: 'Fabricar para exportar',
  armazenar: 'Armazenar mercadoria estrangeira antes de decidir o destino',
  temporario: 'Trazer um bem que vai voltar ao exterior',
  maquina: 'Importar máquina ou equipamento sem similar nacional',
};

/** Cada regime: resumo do escritório + `base` com os dispositivos conferidos. */
export const REGIMES = [
  {
    id: 'drawback-suspensao',
    nome: 'Drawback suspensão',
    objetivo: 'exportar',
    oQueE: 'Compra no mercado interno ou importação, combinadas ou não, de insumo que será empregado ou consumido na industrialização de produto a ser exportado.',
    quem: 'Só a pessoa jurídica habilitada pela Secretaria de Comércio Exterior (Secex). A concessão é feita pela Secex, caso a caso, pelo Siscomex.',
    beneficio: 'Suspensão do Imposto de Importação, do IPI, do PIS/Pasep e da Cofins e do PIS/Pasep-Importação e da Cofins-Importação sobre o insumo.',
    obrigacao: 'Usar o insumo no produto e exportá-lo. O Regulamento Aduaneiro prevê vigência de um ano, com uma prorrogação por igual período (até cinco anos para bem de capital de longo ciclo de fabricação); confira o prazo do ato concessório.',
    base: 'Lei 11.945/2009, art. 12, caput e § 2º; Decreto 6.759/2009, arts. 383, I, 386 e 388',
    artigo: { href: '/blog/drawback-suspensao-isencao-como-funciona/', titulo: 'Drawback suspensão e isenção' },
  },
  {
    id: 'drawback-isencao',
    nome: 'Drawback isenção',
    objetivo: 'exportar',
    oQueE: 'Reposição: compra no mercado interno ou importação de mercadoria equivalente à que foi empregada ou consumida na industrialização de produto já exportado.',
    quem: 'Quem já exportou produto fabricado com insumo adquirido ou importado com pagamento dos tributos.',
    beneficio: 'Isenção do Imposto de Importação e redução a zero do IPI, do PIS/Pasep e da Cofins e do PIS/Pasep-Importação e da Cofins-Importação na reposição.',
    obrigacao: 'A mercadoria reposta tem de ser equivalente à usada no produto exportado: da mesma espécie, qualidade e quantidade. A mercadoria usada deve ter sido adquirida ou importada sem esses benefícios.',
    base: 'Lei 12.350/2010, art. 31, caput e §§ 3º e 4º; Decreto 6.759/2009, art. 383, II',
    artigo: { href: '/blog/drawback-suspensao-isencao-como-funciona/', titulo: 'Drawback suspensão e isenção' },
  },
  {
    id: 'recof',
    nome: 'RECOF (entreposto industrial sob controle aduaneiro informatizado)',
    objetivo: 'exportar',
    oQueE: 'Importação, com ou sem cobertura cambial, de mercadoria que, depois de industrializada, será exportada, sob controle aduaneiro informatizado. Parte dela pode ser despachada para consumo.',
    quem: 'Empresa habilitada pela Receita Federal, que fixa em ato normativo as mercadorias admitidas, as operações de industrialização autorizadas e as demais condições.',
    beneficio: 'Suspensão do pagamento dos tributos incidentes na importação.',
    obrigacao: 'Cumprir os termos, limites e condições da habilitação. A suspensão vale por até um ano, prorrogável por período não superior a um ano.',
    base: 'Decreto 6.759/2009, arts. 420, caput e § 1º, 421, 422 e 423',
    artigo: null,
  },
  {
    id: 'entreposto',
    nome: 'Entreposto aduaneiro na importação',
    objetivo: 'armazenar',
    oQueE: 'Armazenagem de mercadoria estrangeira em recinto alfandegado de uso público. Também vale para feira, congresso ou mostra em recinto alfandegado para esse fim e para outros locais previstos no regulamento.',
    quem: 'Em regra, o consignatário da mercadoria entrepostada. Em feiras e eventos, o promotor; em casos específicos, o contratado por empresa sediada no exterior.',
    beneficio: 'Suspensão dos impostos federais, do PIS/Pasep-Importação e da Cofins-Importação. A mercadoria pode entrar com ou sem cobertura cambial.',
    obrigacao: 'Respeitar o prazo (até um ano, prorrogável até dois no total e, em situações especiais, até três) e dar destino em até 45 dias do fim da vigência: despacho para consumo, reexportação, exportação ou transferência de regime. Sem isso, a mercadoria é considerada abandonada.',
    base: 'Decreto 6.759/2009, arts. 404 a 409 (o art. 404 indica como base o Decreto-Lei 1.455/1976, art. 9º)',
    artigo: { href: '/blog/entreposto-aduaneiro-importacao-quando-compensa/', titulo: 'Entreposto aduaneiro na importação' },
  },
  {
    id: 'admissao-temporaria',
    nome: 'Admissão temporária',
    objetivo: 'temporario',
    oQueE: 'Importação de bem que deve permanecer no País por prazo fixado (por exemplo, um equipamento para uma feira ou um teste).',
    quem: 'Quem importa o bem em caráter temporário, sem cobertura cambial e para finalidade compatível com o bem (condições cumulativas).',
    beneficio: 'Suspensão total dos tributos. Na utilização econômica (prestação de serviços a terceiros ou produção de bens para venda), pagamento proporcional: 1% ao mês de permanência sobre os tributos originalmente devidos.',
    obrigacao: 'Antes de terminar o prazo: reexportar, entregar à Fazenda Nacional (se aceito), destruir, transferir para outro regime ou despachar para consumo.',
    base: 'Decreto 6.759/2009, arts. 353, 358, 367 e 373, §§ 1º e 2º (o art. 353 indica como base o Decreto-Lei 37/1966, art. 75)',
    artigo: { href: '/blog/admissao-temporaria-prazos-pagamento-proporcional/', titulo: 'Admissão temporária: prazos e pagamento proporcional' },
  },
  {
    id: 'ex-tarifario',
    nome: 'Ex-tarifário (não é regime aduaneiro especial)',
    objetivo: 'maquina',
    oQueE: 'Redução temporária da alíquota do Imposto de Importação de bem de capital (BK) ou de informática e telecomunicações (BIT), e de suas partes, peças e componentes, sem produção nacional equivalente.',
    quem: 'Empresa ou associação de classe com personalidade jurídica brasileira, que apresenta o pleito pelo SEI do MDIC.',
    beneficio: 'Alíquota reduzida do Imposto de Importação, nos termos e pelo prazo da resolução que concede cada ex-tarifário.',
    obrigacao: 'Usar a redução nos termos e no prazo da resolução de concessão. Ela pode ser revogada antes do prazo, entre outros casos, se houver produção nacional equivalente.',
    base: 'Resolução Gecex 512/2023, arts. 1º, 2º, 3º, § 1º, e 7º',
    artigo: { href: '/blog/ex-tarifario-reducao-imposto-de-importacao/', titulo: 'Ex-tarifário: redução do Imposto de Importação' },
  },
];

export const COLUNAS = [
  ['oQueE', 'O que é'],
  ['quem', 'Quem pode usar'],
  ['beneficio', 'Principal benefício'],
  ['obrigacao', 'Principal obrigação'],
  ['base', 'Base legal'],
];

/** Ids dos regimes ligados ao objetivo escolhido; vazio ou desconhecido = todos. */
export function filtrarRegimes(objetivo) {
  if (!objetivo || !OBJETIVOS[objetivo]) return REGIMES.map((r) => r.id);
  return REGIMES.filter((r) => r.objetivo === objetivo).map((r) => r.id);
}
