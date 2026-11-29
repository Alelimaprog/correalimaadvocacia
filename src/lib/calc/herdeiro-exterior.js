// Checklist do herdeiro que mora no exterior (FER-033, 29/11/2026). Dados puros,
// testados em tests/ferramentas-6b.test.mjs. A norma ao lado do item foi lida no
// texto oficial em 29/11/2026:
// - CPF no exterior: página oficial do serviço "Inscrever no CPF no exterior"
//   (gov.br/Receita Federal): brasileiro no exterior pede por e-mail à Receita, sem
//   ir ao consulado; estrangeiro no exterior pede em posto consular.
// - Res. CNJ 35/2007 (atos.cnj.jus.br/atos/detalhar/179): art. 12 (procuração
//   pública com poderes especiais) e art. 22, b (identidade e CPF das partes).
// - LINDB (Decreto-Lei 4.657/1942), art. 18: consulado brasileiro pratica atos de
//   tabelionato para brasileiros.
// - Decreto 8.660/2016 (Convenção da Apostila, em vigor para o Brasil desde
//   14/08/2016), art. 3º da Convenção; Res. CNJ 228/2016 (detalhar/2299), arts. 2º e 6º.
// - CPC, art. 192, parágrafo único; Lei 6.015/1973, arts. 129, 6º, e 148;
//   Lei 14.195/2021, Capítulo VII (tradutor e intérprete público, art. 22 e ss.).
// - e-Notariado: o Provimento CNJ 100/2020 foi REVOGADO pelo Provimento CNJ
//   149/2023 (Código Nacional de Normas, Foro Extrajudicial, detalhar/5243), que
//   trata dos atos notariais eletrônicos nos arts. 284 e seguintes (requisitos no
//   art. 286; competência para escrituras remotas com imóvel no art. 302).

export const CHECKLIST_EXTERIOR = [
  {
    id: 'cpf', titulo: '1. CPF',
    intro: 'O herdeiro precisa de CPF para assinar a escritura ou ser parte no processo.',
    itens: [
      ['cpf-ativo', 'Conferir se o CPF existe e está regular (situação cadastral na Receita Federal)'],
      ['cpf-brasileiro', 'Brasileiro no exterior sem CPF: pedir a inscrição à Receita Federal pelo e-mail indicado na página oficial do serviço, sem precisar ir ao consulado', 'gov.br, serviço “Inscrever no CPF no exterior”'],
      ['cpf-estrangeiro', 'Herdeiro estrangeiro morando fora: pedir a inscrição em um posto consular do Brasil', 'gov.br, serviço “Inscrever no CPF no exterior”'],
      ['cpf-doc', 'Ter em mãos o documento de identidade usado na inscrição, que será apresentado no inventário', 'Res. CNJ 35/2007, art. 22, b'],
    ],
  },
  {
    id: 'procuracao', titulo: '2. Procuração para ser representado no Brasil',
    intro: 'Quem não vem ao Brasil assina por procurador. Para o inventário em cartório, a procuração deve ser pública e com poderes especiais.',
    itens: [
      ['proc-texto', 'Pedir ao advogado do inventário a minuta da procuração, com os poderes especiais necessários (aceitar herança, concordar com a partilha, assinar a escritura, receber valores, se for o caso)', 'Res. CNJ 35/2007, art. 12'],
      ['proc-consulado', 'Opção A: lavrar a procuração pública no consulado brasileiro (o consulado faz atos de tabelionato para brasileiros)', 'LINDB, art. 18'],
      ['proc-local', 'Opção B: lavrar a procuração no notário do país onde mora e apostilá-la (ou legalizá-la no consulado, se o país não aderiu à Convenção da Apostila)', 'Decreto 8.660/2016, Convenção, art. 3º'],
      ['proc-traduz', 'Procuração em língua estrangeira: providenciar tradução juramentada no Brasil e o registro da tradução no Registro de Títulos e Documentos', 'Lei 6.015/1973, art. 148'],
      ['proc-original', 'Confirmar com o cartório ou o juízo em que forma a procuração deve chegar (via original em papel ou documento eletrônico) e enviá-la a tempo'],
      ['proc-validade', 'Confirmar com o cartório ou com o advogado se há prazo de emissão aceito para a procuração'],
    ],
  },
  {
    id: 'apostila', titulo: '3. Documentos estrangeiros: Apostila da Haia',
    intro: 'Certidões emitidas fora do Brasil (casamento, nascimento, óbito, divórcio) precisam da apostila do país de origem para valer aqui.',
    itens: [
      ['ap-lista', 'Listar as certidões estrangeiras que entram no inventário (casamento do herdeiro, nascimento de filhos, divórcio, óbito ocorrido no exterior)'],
      ['ap-pais', 'Verificar se o país emissor faz parte da Convenção da Apostila. Se fizer, a apostila substitui a legalização consular', 'Res. CNJ 228/2016, art. 2º'],
      ['ap-emitir', 'Pedir a apostila à autoridade competente do país que emitiu o documento', 'Decreto 8.660/2016, Convenção, art. 3º'],
      ['ap-nao', 'País fora da Convenção: legalizar o documento no consulado do Brasil'],
      ['ap-brasil', 'Documento brasileiro que vai ser usado no exterior: a apostila é feita em cartório no Brasil', 'Res. CNJ 228/2016, art. 6º'],
    ],
  },
  {
    id: 'traducao', titulo: '4. Tradução juramentada',
    intro: 'Documento em língua estrangeira só produz efeito no Brasil traduzido para o português por tradutor público (juramentado).',
    itens: [
      ['tr-quais', 'Separar os documentos em língua estrangeira que precisam de tradução (inclusive a apostila, quando estiver em outro idioma)'],
      ['tr-tradutor', 'Contratar tradutor e intérprete público habilitado no Brasil para o idioma', 'Lei 14.195/2021, arts. 22 e 23'],
      ['tr-processo', 'No inventário judicial, juntar a tradução com o documento', 'CPC, art. 192, parágrafo único'],
      ['tr-rtd', 'Registrar no Registro de Títulos e Documentos quando o documento precisar produzir efeitos perante repartições públicas ou terceiros', 'Lei 6.015/1973, arts. 129, 6º, e 148'],
    ],
  },
  {
    id: 'remoto', titulo: '5. Assinatura a distância (e-Notariado)',
    intro: 'Escrituras podem ser feitas de forma eletrônica, com videoconferência e assinatura digital pelo e-Notariado. A regra está hoje no Código Nacional de Normas do CNJ (Provimento 149/2023), que revogou o Provimento 100/2020.',
    itens: [
      ['en-cartorio', 'Perguntar ao tabelionato escolhido se ele faz a escritura de inventário de forma eletrônica e quais documentos pede de quem está no exterior'],
      ['en-certificado', 'Obter o certificado digital notarizado do e-Notariado: ele depende de identificação presencial por um tabelião. Pergunte ao cartório como fazer isso estando no exterior', 'Provimento CNJ 149/2023, art. 285, II'],
      ['en-video', 'Combinar a videoconferência notarial, em que o tabelião confere identidade, capacidade e vontade de cada parte', 'Provimento CNJ 149/2023, art. 286'],
      ['en-imovel', 'Se houver imóvel: confirmar a competência do tabelião para o ato remoto (cartório da circunscrição do imóvel ou do domicílio do adquirente)', 'Provimento CNJ 149/2023, art. 302'],
      ['en-fuso', 'Combinar horário considerando o fuso de cada herdeiro e testar a conexão antes'],
    ],
  },
  {
    id: 'outros', titulo: '6. Outros pontos para conferir',
    intro: 'Itens que costumam atrasar o inventário quando um herdeiro mora fora.',
    itens: [
      ['ou-endereco', 'Endereço completo no exterior e e-mail para contato do cartório ou do juízo'],
      ['ou-conta', 'Conta bancária para receber a parte em dinheiro (no Brasil ou no exterior) e as regras do banco para remessa'],
      ['ou-imposto', 'Verificar com contador as obrigações fiscais no Brasil e no país onde mora (imposto sobre herança, declaração de saída definitiva, se for o caso)'],
      ['ou-bens-fora', 'Se houver bens do falecido no exterior: a escritura brasileira não pode incluí-los; eles dependem de procedimento próprio no país onde estão', 'Res. CNJ 35/2007, art. 29'],
    ],
  },
];

export const TOTAL_ITENS_EXTERIOR = CHECKLIST_EXTERIOR.reduce((n, g) => n + g.itens.length, 0);
