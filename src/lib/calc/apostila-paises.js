// Apostila ou legalização consular, por país (FER-034, 29/11/2026). Dados puros,
// testados em tests/ferramentas-7.test.mjs.
//
// Situação de cada país conferida na tabela oficial de status da Convenção da Apostila
// (HCCH, Convenção nº 12, https://www.hcch.net/en/instruments/conventions/status-table/?cid=41),
// em 29/11/2026; a tabela indicava "Last update: 30-VI-2026" e 130 Partes Contratantes.
// Campos: tipo (R = ratificação, A = adesão, Su = sucessão, A** = adesão com objeção de
// algum Estado) e EIF = entrada em vigor para o país, como aparecem na tabela.
// - Brasil: adesão em 2-XII-2015, em vigor em 14-VIII-2016 (tipo A, sem objeção) — o mesmo
//   que diz o Decreto 8.660/2016 no Planalto.
// - China: adesão em 8-III-2023, em vigor em 7-XI-2023 (A**): a única objeção registrada é da
//   Índia (08-09-2023), que não afeta a relação com o Brasil.
// - Índia: A** em 2005; objeções de Bélgica, Finlândia, Alemanha, Países Baixos e Espanha
//   (as de Bélgica, Finlândia, Países Baixos e Espanha foram retiradas). Nenhuma do Brasil,
//   que aderiu depois.
// - Emirados Árabes Unidos: NÃO constam da tabela (não são parte em 29/11/2026).
// Convenção (Decreto 8.660/2016): art. 1º (documentos abrangidos e excluídos), art. 3º
// (a apostila é a única formalidade exigível), art. 12 (adesão e objeção).

export const HCCH_STATUS = 'https://www.hcch.net/en/instruments/conventions/status-table/?cid=41';
export const CONFERIDO_EM = '2026-11-29';
export const HCCH_ATUALIZACAO = '2026-06-30';
export const BRASIL_EIF = '2016-08-14';

// [id, nome, tipo, entrada em vigor para o país (EIF)]; parte = false -> não consta da tabela.
export const PAISES = [
  ['alemanha', 'Alemanha', 'R', '1966-02-13'],
  ['arabia-saudita', 'Arábia Saudita', 'A', '2022-12-07'],
  ['argentina', 'Argentina', 'A', '1988-02-18'],
  ['australia', 'Austrália', 'A', '1995-03-16'],
  ['belgica', 'Bélgica', 'R', '1976-02-09'],
  ['canada', 'Canadá', 'A', '2024-01-11'],
  ['chile', 'Chile', 'A', '2016-08-30'],
  ['china', 'China', 'A**', '2023-11-07'],
  ['coreia-do-sul', 'Coreia do Sul', 'A', '2007-07-14'],
  ['emirados-arabes', 'Emirados Árabes Unidos', null, null],
  ['espanha', 'Espanha', 'R', '1978-09-25'],
  ['eua', 'Estados Unidos', 'A', '1981-10-15'],
  ['franca', 'França', 'R', '1965-01-24'],
  ['holanda', 'Holanda (Países Baixos)', 'R', '1965-10-08'],
  ['india', 'Índia', 'A**', '2005-07-14'],
  ['israel', 'Israel', 'A', '1978-08-14'],
  ['italia', 'Itália', 'R', '1978-02-11'],
  ['japao', 'Japão', 'R', '1970-07-27'],
  ['mexico', 'México', 'A', '1995-08-14'],
  ['paraguai', 'Paraguai', 'A', '2014-08-30'],
  ['portugal', 'Portugal', 'R', '1969-02-04'],
  ['reino-unido', 'Reino Unido', 'R', '1965-01-24'],
  ['russia', 'Rússia', 'Su', '1992-05-31'],
  ['suica', 'Suíça', 'R', '1973-03-11'],
  ['uruguai', 'Uruguai', 'A', '2012-10-14'],
].map(([id, nome, tipo, eif]) => ({ id, nome, tipo, eif, parte: !!eif }));

export const NOTAS = {
  china: 'A tabela registra uma objeção à adesão da China, feita pela Índia. Ela não afeta a relação com o Brasil.',
  india: 'Alguns países europeus se opuseram à adesão da Índia em 2005 (a maioria retirou a objeção depois). O Brasil não fez objeção.',
  'emirados-arabes': 'Os Emirados Árabes Unidos não constam da tabela de Partes da Convenção: o documento precisa de legalização consular.',
  russia: 'A Rússia aparece na tabela como Parte por sucessão (tipo Su), com entrada em vigor em 31/05/1992.',
};

const maior = (a, b) => (a > b ? a : b);
const br = (iso) => iso.split('-').reverse().join('/');

/** Situação do país para documentos entre ele e o Brasil. */
export function situacaoPais(id, hoje = CONFERIDO_EM) {
  const p = PAISES.find((x) => x.id === id);
  if (!p) return null;
  if (!p.parte) return { ...p, via: 'legalizacao', desde: null, texto: `${p.nome} não consta como Parte da Convenção da Apostila na tabela oficial da HCCH. Documento de lá para o Brasil (ou do Brasil para lá) precisa de legalização consular.`, nota: NOTAS[id] || '' };
  const desde = maior(p.eif, BRASIL_EIF);
  if (desde > hoje) return { ...p, via: 'legalizacao', desde, texto: `A Convenção só entra em vigor entre ${p.nome} e o Brasil em ${br(desde)}. Até lá, vale a legalização consular.`, nota: NOTAS[id] || '' };
  return { ...p, via: 'apostila', desde, texto: `${p.nome} é Parte da Convenção da Apostila (em vigor para o país desde ${br(p.eif)}). Entre ${p.nome} e o Brasil, a apostila vale desde ${br(desde)} e substitui a legalização consular.`, nota: NOTAS[id] || '' };
}

// Listas de documentos por uso. [id, texto, norma?]. A norma só aparece onde foi lida no
// texto oficial (as mesmas bases já conferidas em src/lib/calc/herdeiro-exterior.js e
// src/lib/calc/fluxos-internacionais.js).
export const USOS = [
  {
    id: 'sucessao', titulo: 'Sucessão (inventário no Brasil com documento estrangeiro)',
    itens: [
      ['obito', 'Certidão de óbito, se o falecimento ocorreu no exterior'],
      ['estado-civil', 'Certidões de casamento, divórcio ou nascimento emitidas no exterior que provam o vínculo dos herdeiros'],
      ['testamento', 'Testamento feito no exterior, se houver, com a prova de que foi registrado ou aberto conforme a lei do lugar'],
      ['procuracao-herdeiro', 'Procuração do herdeiro que mora fora: pública e com poderes especiais, para o inventário em cartório', 'Res. CNJ 35/2007, art. 12'],
      ['identidade', 'Documento de identidade e CPF de cada herdeiro', 'Res. CNJ 35/2007, art. 22, b'],
    ],
  },
  {
    id: 'homologacao', titulo: 'Homologação de decisão estrangeira no STJ',
    itens: [
      ['decisao', 'Cópia integral da decisão estrangeira (sentença de divórcio, guarda, alimentos, condenação)'],
      ['requisitos', 'Prova de que a decisão foi dada por autoridade competente, com citação regular (ou revelia), e de que é eficaz no país de origem', 'CPC, art. 963'],
      ['divorcio-consensual', 'Se for divórcio consensual simples, conferir se a homologação é mesmo necessária: ele produz efeitos no Brasil sem homologação pelo STJ', 'CPC, art. 961, § 5º'],
      ['procuracao-stj', 'Procuração para o advogado que vai ajuizar o pedido no STJ'],
      ['anuencia', 'Concordância da outra parte, se houver (pode dispensar a citação)', 'STJ, página oficial “Sentença estrangeira”'],
    ],
  },
  {
    id: 'procuracao', titulo: 'Procuração feita no exterior para usar no Brasil',
    itens: [
      ['consulado', 'Alternativa sem apostila: lavrar a procuração no consulado brasileiro, que pratica atos de tabelionato para brasileiros', 'LINDB, art. 18'],
      ['notario', 'Procuração no notário local: verificar se o país aderiu à Convenção e pedir a apostila à autoridade competente de lá', 'Decreto 8.660/2016, Convenção, art. 3º'],
      ['poderes', 'Conferir com quem vai usar a procuração no Brasil (cartório, juízo, banco) os poderes e a forma exigidos'],
      ['prazo', 'Perguntar se há prazo de emissão aceito para a procuração'],
    ],
  },
];

// Passos comuns a qualquer documento estrangeiro, conforme a via.
export const COMUNS = {
  apostila: [
    ['apostila', 'Pedir a apostila à autoridade competente do país que emitiu o documento (a apostila é feita lá, não no Brasil)', 'Decreto 8.660/2016, Convenção, arts. 3º e 6º'],
    ['apostila-confere', 'Conferir na apostila o país, o signatário, a data e o número; a autoridade emissora mantém registro e pode confirmar os dados', 'Decreto 8.660/2016, Convenção, art. 7º'],
  ],
  legalizacao: [
    ['legaliza', 'Legalizar o documento no consulado do Brasil com jurisdição sobre o lugar onde ele foi emitido (as etapas prévias no próprio país variam: consulte o consulado)'],
  ],
  depois: [
    ['traducao', 'Tradução para o português por tradutor e intérprete público habilitado no Brasil, inclusive da apostila, se estiver em outro idioma', 'Lei 14.195/2021, arts. 22 e 23'],
    ['traducao-processo', 'Em processo judicial, juntar a tradução com o documento', 'CPC, art. 192, parágrafo único'],
    ['rtd', 'Registro no Registro de Títulos e Documentos quando o documento precisar produzir efeitos perante repartições públicas ou terceiros', 'Lei 6.015/1973, arts. 129, 6º, e 148'],
  ],
};

/** Monta o checklist do país e do uso escolhidos. */
export function checklistDocumental(paisId, usoId, hoje = CONFERIDO_EM) {
  const s = situacaoPais(paisId, hoje);
  const uso = USOS.find((u) => u.id === usoId);
  if (!s || !uso) return null;
  return { situacao: s, uso, itens: [...uso.itens, ...COMUNS[s.via], ...COMUNS.depois] };
}
