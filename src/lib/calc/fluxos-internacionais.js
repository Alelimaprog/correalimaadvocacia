// Fluxogramas acessíveis de procedimentos de cooperação internacional (FER-035,
// 29/11/2026). Dados puros, testados em tests/ferramentas-6b.test.mjs; a página
// os mostra como listas ordenadas (<ol>), não como imagem.
//
// Bases conferidas no texto oficial em 29/11/2026:
// - Constituição, art. 105, I, "i" (STJ: homologação e exequatur) e art. 109, X
//   (juiz federal executa a rogatória após o exequatur e a sentença após a
//   homologação) (planalto.gov.br).
// - CPC (Lei 13.105/2015): arts. 23, 26, 27, 28 a 34, 36, 37, 38, 40, 41, 192,
//   260, 960, 961, 962, 963, 964 e 965 (planalto.gov.br).
// - STJ, página oficial "Sentença estrangeira" (stj.jus.br): procedimento nos
//   arts. 216-A a 216-X do RISTJ (Emenda Regimental 18); requisitos nos arts. 216-C
//   e 216-D; petição eletrônica assinada por advogado e endereçada ao Presidente;
//   custas; anuência da outra parte pode dispensar a citação; citação por carta
//   rogatória (réu no exterior) ou carta de ordem (réu no Brasil); Portaria
//   Interministerial 501/2012 (transmissão de cartas rogatórias).
// NÃO conferido: o texto integral do RISTJ (a biblioteca digital do STJ exigiu
// verificação anti-robô, que não foi contornada). Por isso a página não cita
// artigo específico do RISTJ para a carta rogatória: só o intervalo e os
// arts. 216-C e 216-D que o próprio STJ indica na página oficial.

export const FLUXOS = [
  {
    id: 'homologacao',
    titulo: 'Homologação de decisão estrangeira no STJ',
    quando: 'Para que uma sentença ou outra decisão definitiva proferida no exterior (divórcio com partilha, guarda ou alimentos; condenação; sentença arbitral) produza efeitos no Brasil.',
    passos: [
      { titulo: 'Verificar se a homologação é necessária', texto: 'A decisão estrangeira só tem eficácia no Brasil depois de homologada, salvo disposição em contrário de lei ou tratado. O divórcio consensual estrangeiro produz efeitos sem homologação pelo STJ.', base: ['CPC, art. 961, caput e § 5º'] },
      { titulo: 'Verificar se a matéria pode ser homologada', texto: 'Não se homologa decisão sobre matéria de competência exclusiva da Justiça brasileira, como ações sobre imóveis situados no Brasil e o inventário e a partilha de bens situados no Brasil.', base: ['CPC, arts. 23 e 964'] },
      { titulo: 'Reunir a decisão e as provas dos requisitos', texto: 'A decisão deve ter sido proferida por autoridade competente, precedida de citação regular (ainda que tenha havido revelia), ser eficaz no país de origem, não ofender coisa julgada brasileira nem a ordem pública e estar acompanhada de tradução oficial, salvo dispensa em tratado.', base: ['CPC, art. 963', 'RISTJ, arts. 216-C e 216-D'] },
      { titulo: 'Apostilar e traduzir os documentos', texto: 'Documentos estrangeiros recebem a apostila do país de origem (ou legalização consular, se o país não aderiu à Convenção) e tradução por tradutor juramentado no Brasil.', base: ['Decreto 8.660/2016', 'CPC, art. 192, parágrafo único'] },
      { titulo: 'Ajuizar a ação de homologação no STJ', texto: 'A ação é ajuizada por petição eletrônica assinada por advogado, endereçada ao Presidente do STJ, com pagamento de custas. Não se exige reciprocidade do país de origem.', base: ['Constituição, art. 105, I, "i"', 'CPC, arts. 960 e 26, § 2º', 'RISTJ, arts. 216-A a 216-X'] },
      { titulo: 'Anuência ou citação da outra parte', texto: 'Se a outra parte assinar a concordância, a citação pode ser dispensada. Sem ela, a parte contrária é citada por carta rogatória, se mora no exterior, ou por carta de ordem, se mora no Brasil.', base: ['STJ, página oficial “Sentença estrangeira”'] },
      { titulo: 'Defesa e decisão', texto: 'O STJ não reexamina o mérito da causa estrangeira: verifica os requisitos, e a revisão do mérito do pronunciamento estrangeiro é vedada. A decisão pode ser homologada em parte, e o STJ pode deferir pedidos de urgência e atos de execução provisória no processo.', base: ['CPC, art. 36, § 2º', 'CPC, art. 961, §§ 2º e 3º', 'CPC, art. 963'] },
      { titulo: 'Cumprir a decisão homologada', texto: 'O cumprimento é pedido ao juízo federal competente, conforme as regras do cumprimento de decisão nacional, com cópia autenticada da decisão homologatória.', base: ['Constituição, art. 109, X', 'CPC, art. 965'] },
    ],
  },
  {
    id: 'rogatoria',
    titulo: 'Carta rogatória: exequatur no STJ',
    quando: 'Quando um juiz estrangeiro pede que se pratique um ato no Brasil (por exemplo, citar alguém, ouvir testemunha ou cumprir decisão interlocutória, inclusive de urgência), e o pedido decorre de decisão dele que precisa passar pelo juízo de delibação do STJ.',
    passos: [
      { titulo: 'Pedido do juiz estrangeiro', texto: 'A carta rogatória chega ao Brasil pela autoridade central ou por via diplomática. Na falta de designação específica, o Ministério da Justiça é a autoridade central. Documentos que chegam por essas vias são considerados autênticos, sem necessidade de legalização.', base: ['CPC, arts. 26, § 4º, e 41'] },
      { titulo: 'Exequatur pelo STJ', texto: 'Cabe ao STJ conceder o exequatur, que autoriza o cumprimento da carta no Brasil. Decisões interlocutórias estrangeiras, inclusive medidas de urgência, são executadas por carta rogatória.', base: ['Constituição, art. 105, I, "i"', 'CPC, arts. 960, § 1º, e 962, § 1º'] },
      { titulo: 'Contraditório limitado', texto: 'O procedimento é de jurisdição contenciosa, com as garantias do devido processo legal. A defesa só discute se estão atendidos os requisitos para que a decisão estrangeira produza efeitos no Brasil; é vedado rever o mérito.', base: ['CPC, art. 36, caput e §§ 1º e 2º'] },
      { titulo: 'Requisitos verificados', texto: 'Valem os mesmos pressupostos da homologação (autoridade competente, citação regular, eficácia, coisa julgada, tradução, ordem pública). Medida de urgência concedida sem ouvir o réu pode ser cumprida, se o contraditório for garantido depois. Não se concede exequatur em matéria de competência exclusiva da Justiça brasileira.', base: ['CPC, art. 963, parágrafo único', 'CPC, art. 962, § 2º', 'CPC, art. 964, parágrafo único'] },
      { titulo: 'Cumprimento pelo juiz federal', texto: 'Concedido o exequatur, a carta é cumprida pelo juiz federal.', base: ['Constituição, art. 109, X'] },
      { titulo: 'Devolução ao país de origem', texto: 'Cumprida (ou não) a diligência, a resposta volta ao Estado estrangeiro pela autoridade central.', base: ['CPC, art. 26, IV'] },
    ],
    ativa: {
      titulo: 'E quando é o juiz brasileiro que pede ato no exterior?',
      passos: [
        { titulo: 'Expedição da carta pelo juiz brasileiro', texto: 'A carta indica os juízes de origem e de cumprimento, traz o inteiro teor da petição, do despacho e da procuração do advogado, o ato pedido e a assinatura do juiz.', base: ['CPC, art. 260'] },
        { titulo: 'Tradução para a língua do país requerido', texto: 'O pedido e os documentos que o instruem seguem para a autoridade central acompanhados de tradução para a língua oficial do Estado requerido.', base: ['CPC, arts. 37 e 38'] },
        { titulo: 'Envio e cumprimento no exterior', texto: 'A autoridade central envia o pedido ao Estado requerido, para que ele lhe dê andamento. As normas gerais de transmissão estão na Portaria Interministerial 501/2012.', base: ['CPC, art. 37', 'STJ, página oficial “Sentença estrangeira”'] },
      ],
    },
  },
  {
    id: 'auxilio',
    titulo: 'Auxílio direto',
    quando: 'Quando o pedido estrangeiro não decorre diretamente de decisão de autoridade judicial estrangeira a ser submetida a juízo de delibação no Brasil: por exemplo, obter informações sobre o direito brasileiro, colher provas ou outra medida não proibida pela lei brasileira.',
    passos: [
      { titulo: 'Verificar o cabimento', texto: 'Cabe auxílio direto quando a medida não decorre diretamente de decisão jurisdicional estrangeira a ser submetida a juízo de delibação no Brasil.', base: ['CPC, art. 28'] },
      { titulo: 'Pedido pela autoridade central', texto: 'O órgão estrangeiro interessado encaminha a solicitação à autoridade central brasileira, e o Estado requerente responde pela autenticidade e clareza do pedido. A autoridade central se comunica diretamente com as congêneres estrangeiras.', base: ['CPC, arts. 29 e 31'] },
      { titulo: 'Objeto do pedido', texto: 'Além do previsto em tratados: informações sobre o ordenamento jurídico e sobre processos; colheita de provas (salvo em processo estrangeiro sobre matéria de competência exclusiva brasileira); outra medida judicial ou extrajudicial não proibida pela lei brasileira.', base: ['CPC, art. 30'] },
      { titulo: 'Ato sem necessidade de juiz', texto: 'Se o ato não precisa de prestação jurisdicional segundo a lei brasileira, a própria autoridade central toma as providências para cumpri-lo.', base: ['CPC, art. 32'] },
      { titulo: 'Ato que precisa de juiz', texto: 'A autoridade central encaminha o pedido à Advocacia-Geral da União, que requer a medida em juízo; quando o Ministério Público for a autoridade central, é ele quem requer. Competente é o juízo federal do lugar em que a medida deve ser executada.', base: ['CPC, arts. 33 e 34'] },
      { titulo: 'Recusa por ordem pública', texto: 'O pedido passivo de cooperação é recusado se configurar manifesta ofensa à ordem pública.', base: ['CPC, art. 39'] },
    ],
  },
];

/** Todas as bases citadas, sem repetição (para conferência e para o lote de revisão). */
export function basesCitadas() {
  const s = new Set();
  const add = (ps) => ps.forEach((p) => p.base.forEach((b) => s.add(b)));
  for (const f of FLUXOS) { add(f.passos); if (f.ativa) add(f.ativa.passos); }
  return [...s].sort();
}
