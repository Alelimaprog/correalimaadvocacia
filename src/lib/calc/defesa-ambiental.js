// Auto de infração ambiental federal: prazo de defesa, checklist, organizador de documentos
// e calendário de obrigações federais recorrentes (FER-037, 29/11/2026). Funções puras,
// testadas em tests/ferramentas-7.test.mjs. Normas lidas no texto oficial:
// - Decreto 6.514/2008 (planalto, texto compilado, 29/11/2026): art. 113 (20 dias da ciência
//   para defesa ou impugnação; parágrafo único: desconto de 30% no pagamento à vista), e os
//   arts. 96, § 5º, 97-B, 114 a 117, 122, 127, 128 e 142 já conferidos no artigo
//   /blog/auto-de-infracao-ambiental-federal-prazos-etapas/ (28/11/2026), cujos pontos são
//   reaproveitados aqui sem acréscimo. A audiência de conciliação foi revogada pelo
//   Decreto 11.373/2023 (art. 3º, I, "c"), como registra /blog/recebi-auto-de-infracao-ambiental-o-que-fazer/.
// - Lei 9.605/1998, art. 71, I (20 dias para defesa).
// - Lei 9.784/1999, art. 66 (exclui o dia do começo, inclui o do vencimento; prorroga para o
//   1º dia útil se o vencimento cair em dia sem expediente; dias contínuos) e art. 69
//   (aplicação subsidiária aos processos com lei própria).
// - Lei 6.938/1981: art. 17, II (CTF/APP obrigatório), art. 17-C, § 1º (relatório anual até
//   31 de março) e § 2º (multa de 20% da TCFA devida), art. 17-G (TCFA devida no último dia
//   útil de cada trimestre, recolhida até o 5º dia útil do mês seguinte).
// - gov.br, serviço "Entregar o Relatório Anual de Atividades Potencialmente Poluidoras e
//   Utilizadoras de Recursos Ambientais (Rapp)" (Ibama, última modificação 20/10/2026):
//   período regular de 1º de fevereiro a 31 de março, dados do ano anterior; obrigatório para
//   quem está sujeito à TCFA; regulamentado pela IN Ibama nº 22, de 22/12/2021.
// - Feriados nacionais: Lei 662/1949, art. 1º (redação da Lei 10.607/2002), Lei 6.802/1980
//   (12 de outubro) e Lei 14.759/2023 (20 de novembro). Feriados estaduais, municipais e
//   pontos facultativos não entram: a data é estimativa.

const DIA = 86400000;
const ms = (iso) => Date.parse(iso + 'T00:00:00Z');
const iso = (t) => new Date(t).toISOString().slice(0, 10);
export const somaDias = (d, n) => iso(ms(d) + n * DIA);
const valida = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !Number.isNaN(ms(d)) && iso(ms(d)) === d;

/** Feriados nacionais fixos (sem móveis, estaduais ou municipais). */
export function feriadosNacionais(ano) {
  return new Set(['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'].map((md) => `${ano}-${md}`));
}
export function ehDiaUtil(d) {
  const w = new Date(ms(d)).getUTCDay();
  return w !== 0 && w !== 6 && !feriadosNacionais(d.slice(0, 4)).has(d);
}
export function proximoDiaUtil(d) { let x = d; while (!ehDiaUtil(x)) x = somaDias(x, 1); return x; }

/** Prazo de defesa: 20 dias contínuos da ciência, excluído o dia do começo; prorroga se cair em dia sem expediente. */
export function prazoDefesa(ciencia, dias = 20) {
  if (!valida(ciencia)) return { ok: false, erro: 'Informe a data da ciência da autuação.' };
  const nominal = somaDias(ciencia, dias);
  const final = proximoDiaUtil(nominal);
  return { ok: true, ciencia, nominal, final, prorrogado: final !== nominal };
}

/** Quantos dias faltam (negativo = passou). */
export const diasAte = (de, ate) => Math.round((ms(ate) - ms(de)) / DIA);

/** N-ésimo dia útil de um mês (mes 1-12). */
export function enesimoDiaUtil(ano, mes, n) {
  let d = `${ano}-${String(mes).padStart(2, '0')}-01`; let k = 0;
  for (;;) { if (ehDiaUtil(d)) { k++; if (k === n) return d; } d = somaDias(d, 1); }
}

/** Calendário federal recorrente do ano (CTF/APP, RAPP e TCFA). */
export function calendarioAmbiental(ano) {
  const a = Number(ano);
  if (!(Number.isInteger(a) && a >= 2022 && a <= 2100)) return { ok: false, erro: 'Informe um ano entre 2022 e 2100.' };
  const ev = [
    { data: `${a}-02-01`, titulo: `Abre o prazo do RAPP ${a} (dados de ${a - 1})`, base: 'gov.br/Ibama, serviço RAPP; IN Ibama 22/2021', tipo: 'rapp' },
    { data: `${a}-03-31`, titulo: `Último dia para entregar o RAPP ${a} (dados de ${a - 1})`, base: 'Lei 6.938/1981, art. 17-C, § 1º', tipo: 'rapp' },
  ];
  // TCFA do trimestre anterior: até o 5º dia útil de janeiro, abril, julho e outubro.
  for (const [mes, tri, anoTri] of [[1, 4, a - 1], [4, 1, a], [7, 2, a], [10, 3, a]]) {
    ev.push({ data: enesimoDiaUtil(a, mes, 5), titulo: `Recolher a TCFA do ${tri}º trimestre de ${anoTri} (5º dia útil, estimado)`, base: 'Lei 6.938/1981, art. 17-G', tipo: 'tcfa' });
  }
  ev.sort((x, y) => (x.data < y.data ? -1 : x.data > y.data ? 1 : 0));
  return { ok: true, ano: a, eventos: ev };
}

export const CHECKLIST_DEFESA = [
  ['def-orgao', 'Confirmar que o auto é de órgão federal (Ibama ou ICMBio). Órgão estadual ou municipal segue a própria legislação e pode ter outro prazo'],
  ['def-ciencia', 'Registrar a data e a forma da ciência (pessoal, carta com AR, edital ou acesso ao processo eletrônico): é dela que o prazo corre', 'Decreto 6.514/2008, art. 96'],
  ['def-prazo', 'Anotar o último dia dos 20 dias para defesa ou impugnação', 'Decreto 6.514/2008, art. 113; Lei 9.605/1998, art. 71, I'],
  ['def-escolha', 'Decidir, dentro dos 20 dias, entre defender e aderir a uma solução legal (pagamento com desconto, parcelamento ou conversão da multa)', 'Decreto 6.514/2008, art. 96, § 5º'],
  ['def-confissao', 'Saber que aderir a uma solução legal exige confissão irrevogável do débito e renúncia a discutir o auto', 'Decreto 6.514/2008, art. 97-B'],
  ['def-desconto', 'Pagamento da multa à vista na fase de defesa: desconto de 30%', 'Decreto 6.514/2008, art. 113, parágrafo único'],
  ['def-auto', 'Ler o auto: identificação do autuado, descrição da conduta e dispositivos indicados', 'Decreto 6.514/2008, art. 97'],
  ['def-relatorio', 'Pedir e ler o relatório de fiscalização (fotos, imagens, critérios da multa acima do mínimo)', 'Decreto 6.514/2008, art. 98, parágrafo único'],
  ['def-escrita', 'Defesa por escrito, com fatos, fundamentos e as provas que se pretende produzir', 'Decreto 6.514/2008, art. 115'],
  ['def-procuracao', 'Defesa por advogado: juntar procuração (pode-se pedir até 15 dias para isso)', 'Decreto 6.514/2008, art. 116'],
  ['def-protocolo', 'Protocolar em unidade do órgão autuante e guardar o comprovante', 'Decreto 6.514/2008, art. 114'],
  ['def-conversao', 'Se interessar, pedir a conversão da multa em serviços ambientais até as alegações finais', 'Decreto 6.514/2008, art. 142'],
  ['def-recurso', 'Depois do julgamento, prazo de 20 dias para recurso; quanto à multa, o recurso tem efeito suspensivo', 'Decreto 6.514/2008, arts. 127 e 128'],
];

export const DOCUMENTOS = [
  ['doc-auto', 'Auto de infração'],
  ['doc-termos', 'Termos de embargo, apreensão ou interdição, se houver'],
  ['doc-notificacao', 'Notificação ou comprovante da data de ciência'],
  ['doc-relatorio', 'Relatório de fiscalização e demais peças do processo'],
  ['doc-societario', 'Contrato social ou estatuto e documentos de quem representa a empresa'],
  ['doc-procuracao', 'Procuração para o advogado'],
  ['doc-licencas', 'Licenças, autorizações e protocolos de pedido junto ao órgão ambiental'],
  ['doc-ctf', 'Comprovante de inscrição no CTF/APP e certificado de regularidade, se a atividade exigir'],
  ['doc-rapp', 'Comprovantes de entrega do RAPP dos últimos anos, se a atividade exigir'],
  ['doc-imovel', 'Matrícula do imóvel, CAR e documentos de posse, quando o auto tratar de área'],
  ['doc-tecnicos', 'Laudos, fotos datadas, imagens e pareceres técnicos'],
  ['doc-pagamentos', 'Comprovantes de TCFA e de outras taxas ambientais'],
];

export const SITUACOES = { '': 'Ainda não vi', tenho: 'Tenho', pedir: 'Falta (pedir)', nao: 'Não se aplica' };

/** Resumo do organizador: quantos documentos em cada situação. */
export function resumoDocumentos(estado = {}) {
  const r = { tenho: 0, pedir: 0, nao: 0, pendente: 0, faltam: [] };
  for (const [id, nome] of DOCUMENTOS) {
    const s = estado[id] || '';
    if (s === 'tenho') r.tenho++; else if (s === 'pedir') { r.pedir++; r.faltam.push(nome); } else if (s === 'nao') r.nao++; else r.pendente++;
  }
  return r;
}
