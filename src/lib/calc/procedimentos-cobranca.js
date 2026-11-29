// Comparador de procedimentos de cobrança — dados estáticos e um indicador simples,
// testados em tests/ferramentas-6.test.mjs. Resumos com palavras próprias; cada linha
// cita o dispositivo conferido no texto oficial publicado no Planalto em 29/11/2026
// (CPC, Lei 13.105/2015; Lei 9.492/1997; Código Civil).

const P = 'https://www.planalto.gov.br/ccivil_03/';

export const PROCEDIMENTOS = {
  extrajudicial: 'Cobrança extrajudicial (notificação e protesto)',
  monitoria: 'Ação monitória',
  execucao: 'Execução de título extrajudicial',
  cumprimento: 'Cumprimento de sentença',
};

export const FONTES = {
  cpc: { label: 'Código de Processo Civil (Lei 13.105/2015), arts. 219, 515, 517, 523, 525, 700 a 702, 784, 798, 824, 827 a 829 e 914 a 917 (Planalto)', href: P + '_ato2015-2018/2015/lei/l13105.htm' },
  protesto: { label: 'Lei 9.492/1997 (protesto de títulos e outros documentos de dívida), arts. 1º, 9º, 12, 14, 19 e 26 (Planalto)', href: P + 'leis/l9492.htm' },
  cc: { label: 'Código Civil, arts. 202 e 397 (Planalto)', href: P + 'leis/2002/l10406compilada.htm' },
};

/** Linhas da tabela. `ref` cita o dispositivo; o texto das colunas é resumo do escritório. */
export const LINHAS = [
  {
    aspecto: 'Documento de que o credor precisa',
    extrajudicial: 'Para notificar, qualquer prova da dívida. Para protestar, um título ou outro documento de dívida (cheque, nota promissória, duplicata, contrato, confissão de dívida, sentença).',
    monitoria: 'Prova escrita da dívida sem força de título executivo (por exemplo, um documento assinado pelo devedor sem as duas testemunhas). A prova escrita pode ser prova oral documentada, produzida antecipadamente.',
    execucao: 'Título executivo extrajudicial previsto em lei: cheque, nota promissória, duplicata, escritura pública, documento particular assinado pelo devedor e por duas testemunhas, cotas de condomínio, entre outros. No título eletrônico vale qualquer assinatura eletrônica prevista em lei, sem testemunhas quando a integridade é conferida por provedor de assinatura.',
    cumprimento: 'Título executivo judicial: sentença que reconhece a obrigação de pagar, decisão que homologa acordo, decisão monitória não embargada, entre outros.',
    ref: 'Lei 9.492/1997, art. 1º; CPC, arts. 700, caput e § 1º, 784, caput e § 4º, e 515',
  },
  {
    aspecto: 'Como começa',
    extrajudicial: 'Carta ou notificação ao devedor. No protesto, o credor apresenta o documento ao tabelionato, que examina só a forma (não investiga prescrição) e intima o devedor.',
    monitoria: 'Petição inicial com a prova escrita e, se for dinheiro, a memória de cálculo do valor devido.',
    execucao: 'Petição inicial com o título e o demonstrativo do débito atualizado (índice, juros, termo inicial e final).',
    cumprimento: 'Requerimento do credor no próprio processo em que a decisão foi dada; o devedor é intimado para pagar.',
    ref: 'Lei 9.492/1997, arts. 9º e 14; CPC, arts. 700, § 2º, I, 798, I, b, e 523',
  },
  {
    aspecto: 'Primeiro prazo do devedor',
    extrajudicial: 'No protesto, o registro é feito em até três dias úteis contados da protocolização; o devedor pode pagar no próprio tabelionato até lá.',
    monitoria: '15 dias para pagar (com honorários de 5% do valor da causa e isenção de custas se cumprir) ou apresentar embargos.',
    execucao: '3 dias, contados da citação, para pagar. O juiz fixa de início honorários de 10%.',
    cumprimento: '15 dias para pagar. Sem pagamento, somam-se multa de 10% e honorários de 10%.',
    ref: 'Lei 9.492/1997, arts. 12 e 19; CPC, arts. 701, caput e § 1º, 827, 829 e 523, § 1º',
  },
  {
    aspecto: 'Defesa do devedor',
    extrajudicial: 'Não há defesa formal no tabelionato. O devedor discute o débito ou o protesto na Justiça, inclusive pedindo a sustação judicial do protesto (Lei 9.492/1997, art. 17), se for o caso.',
    monitoria: 'Embargos à monitória, nos próprios autos, no prazo de 15 dias, sem garantir o juízo. Pode alegar tudo o que alegaria no procedimento comum. Os embargos suspendem a ordem de pagamento até o julgamento em primeiro grau.',
    execucao: 'Embargos à execução, em 15 dias, sem precisar de penhora, depósito ou caução. Pode alegar, entre outros, inexequibilidade do título, excesso de execução e qualquer defesa do processo de conhecimento.',
    cumprimento: 'Impugnação, em 15 dias contados do fim do prazo para pagar, nos próprios autos e sem penhora. As matérias são limitadas (por exemplo, excesso de execução e pagamento ou prescrição posteriores à sentença).',
    ref: 'Lei 9.492/1997, art. 17; CPC, arts. 702, caput, §§ 1º e 4º, 914, 915, 917 e 525, caput e § 1º',
  },
  {
    aspecto: 'Se o devedor não paga nem se defende',
    extrajudicial: 'O protesto é registrado. A cobrança extrajudicial não leva, por si, à penhora de bens: é preciso ir à Justiça.',
    monitoria: 'Forma-se de pleno direito o título executivo judicial e a cobrança segue como cumprimento de sentença. O mesmo vale se os embargos forem rejeitados.',
    execucao: 'Penhora e avaliação de bens pelo oficial de justiça e, depois, expropriação para pagar o credor.',
    cumprimento: 'Penhora e expropriação de bens. A decisão transitada em julgado também pode ser levada a protesto.',
    ref: 'CPC, arts. 701, § 2º, 702, § 8º, 824, 829, § 1º, e 517',
  },
  {
    aspecto: 'Outros pontos',
    extrajudicial: 'Sem termo de vencimento, a notificação é o que constitui o devedor em mora. O protesto cambial interrompe a prescrição. Pago o débito, o cancelamento do protesto é pedido no tabelionato.',
    monitoria: 'Se o juiz tiver dúvida sobre a prova, pode mandar adaptar o pedido ao procedimento comum. Cabe contra a Fazenda Pública.',
    execucao: 'O credor pode obter certidão de que a execução foi admitida, para averbar em registros de bens. No prazo dos embargos, o devedor pode depositar 30% e pedir o parcelamento do resto em até 6 meses, o que importa renúncia aos embargos.',
    cumprimento: 'O parcelamento de 30% + 6 parcelas da execução não se aplica ao cumprimento de sentença.',
    ref: 'Código Civil, arts. 397, parágrafo único, e 202, III; Lei 9.492/1997, art. 26; CPC, arts. 700, §§ 5º e 6º, 828 e 916, caput e §§ 6º e 7º',
  },
];

/**
 * Indicador de caminho. Respostas: 'sim' | 'nao' | ''.
 * @param {{ sentenca?: string, titulo?: string, provaEscrita?: string }} r
 * @returns {{ procedimento: keyof PROCEDIMENTOS | 'comum' | null, motivo: string, protesto: boolean }}
 */
export function indicarProcedimento({ sentenca = '', titulo = '', provaEscrita = '' } = {}) {
  if (sentenca === 'sim') return { procedimento: 'cumprimento', protesto: true, motivo: 'Já existe decisão judicial que reconhece a dívida: a cobrança segue como cumprimento de sentença, no mesmo processo (CPC, arts. 515 e 523). Passado o prazo para pagamento voluntário, a decisão transitada em julgado pode ser protestada (art. 517).' };
  if (sentenca !== 'nao') return { procedimento: null, protesto: false, motivo: '' };
  if (titulo === 'sim') return { procedimento: 'execucao', protesto: true, motivo: 'O documento está na lista de títulos executivos extrajudiciais (CPC, art. 784): o credor pode pedir direto a execução, sem uma fase para discutir se a dívida existe. Antes, a notificação e o protesto continuam possíveis.' };
  if (titulo !== 'nao') return { procedimento: null, protesto: false, motivo: '' };
  if (provaEscrita === 'sim') return { procedimento: 'monitoria', protesto: true, motivo: 'Há prova escrita, mas sem força de título executivo: a ação monitória é o caminho mais curto na Justiça (CPC, art. 700). Se o devedor não pagar nem embargar, forma-se o título judicial (art. 701, § 2º). O protesto pode caber se o documento for um documento de dívida (Lei 9.492/1997, art. 1º).' };
  if (provaEscrita === 'nao') return { procedimento: 'comum', protesto: false, motivo: 'Sem título e sem prova escrita, a cobrança judicial segue o procedimento comum (ação de cobrança), em que a dívida é provada no processo, inclusive por testemunhas. A notificação extrajudicial continua útil para registrar a cobrança e, se a obrigação não tiver vencimento certo, constituir o devedor em mora (Código Civil, art. 397, parágrafo único).' };
  return { procedimento: null, protesto: false, motivo: '' };
}
