// Controle de inadimplência condominial — funções puras, testadas em tests/ferramentas-6.test.mjs.
// Reaproveita o cálculo da calculadora de condomínio atrasado (atualizarDivida, em divida.js):
// correção pelo índice escolhido, juros da convenção ou taxa legal do art. 406 do Código Civil
// (Selic menos IPCA, Lei 14.905/2024) e multa de até 2% (CC, art. 1.336, § 1º).
// O alerta de prescrição usa o prazo de 5 anos já conferido em prescricao.js (CC, art. 206, § 5º, I; STJ, Tema 949).
import { atualizarDivida } from './divida.js';
import { r2 } from './comex.js';
import { SITUACOES } from './prescricao.js';

export const MULTA_MAX = 2;
export const MAX_UNIDADES = 300;
export const MAX_COTAS = 120;

const valida = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s + 'T00:00:00Z'));

/** Vencimentos mensais a partir do primeiro (31/01 → 28 ou 29/02 → 31/03...). */
export function serieMensal(primeiro, quantidade) {
  const [y0, m0, d] = primeiro.split('-').map(Number);
  const out = [];
  for (let i = 0; i < quantidade; i++) {
    const tot = y0 * 12 + (m0 - 1) + i;
    const y = Math.floor(tot / 12), m = (tot % 12) + 1;
    const dd = Math.min(d, new Date(Date.UTC(y, m, 0)).getUTCDate());
    out.push(`${y}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}`);
  }
  return out;
}

/**
 * @param {object} p
 * @param {{ unidade: string, valor: number, primeira: string, quantidade: number }[]} p.unidades
 *        valor da cota mensal, vencimento da primeira cota em aberto e quantas cotas mensais seguidas estão em aberto.
 * @param {string} p.fim  data até a qual atualizar (AAAA-MM-DD)
 * @param {object|null} p.indice  série mensal de correção (ou null)
 * @param {object} p.juros  { tipo: 'taxaLegal', selic, ipca } | { tipo: 'simples', taxaMes } | { tipo: 'nenhum' }
 * @param {number} p.multaPct  até 2
 */
export function controleInadimplencia({ unidades, fim, indice = null, juros = { tipo: 'nenhum' }, multaPct = 0 }) {
  const erros = [];
  if (!valida(fim || '')) erros.push('Informe a data até a qual atualizar.');
  if (!(multaPct >= 0 && multaPct <= MULTA_MAX)) erros.push('Multa: o Código Civil limita a multa por atraso a 2% (art. 1.336, § 1º).');
  const preenchidas = (unidades || []).filter((u) => String(u.unidade || '').trim() || u.valor || u.primeira || u.quantidade);
  if (!preenchidas.length) erros.push('Informe ao menos uma unidade.');
  if (preenchidas.length > MAX_UNIDADES) erros.push(`Limite de ${MAX_UNIDADES} unidades.`);
  const nomes = new Set();
  preenchidas.forEach((u, i) => {
    const id = String(u.unidade || '').trim() || `linha ${i + 1}`;
    if (!String(u.unidade || '').trim()) erros.push(`Linha ${i + 1}: identifique a unidade.`);
    else if (nomes.has(id.toLowerCase())) erros.push(`Unidade ${id}: aparece mais de uma vez.`);
    nomes.add(id.toLowerCase());
    if (!(u.valor > 0)) erros.push(`Unidade ${id}: valor da cota maior que zero.`);
    if (!valida(u.primeira || '')) erros.push(`Unidade ${id}: vencimento da primeira cota em aberto inválido.`);
    if (!Number.isInteger(u.quantidade) || u.quantidade < 1 || u.quantidade > MAX_COTAS) erros.push(`Unidade ${id}: número de cotas inteiro, de 1 a ${MAX_COTAS}.`);
  });
  if (erros.length) return { ok: false, erros };

  const linhas = [];
  for (const u of preenchidas) {
    const vencs = serieMensal(u.primeira, u.quantidade);
    const futuras = vencs.filter((v) => v > fim);
    if (futuras.length) erros.push(`Unidade ${u.unidade.trim()}: ${futuras.length} cota(s) vencem depois de ${fim.split('-').reverse().join('/')}. Reduza a quantidade ou mude a data.`);
    const cotas = [];
    for (const v of vencs) {
      if (v > fim) break;
      const r = atualizarDivida({ valor: u.valor, inicio: v, fim, indice, juros, multaPct, honorariosPct: 0 });
      if (!r.ok) { erros.push(`Unidade ${u.unidade.trim()}, cota de ${v}: ${r.erros.join(' ')}`); continue; }
      const limite = SITUACOES.condominio.calc(v).limite;
      cotas.push({ vencimento: v, valor: u.valor, ...r, prescricao: limite, prescrita: limite < fim });
    }
    const s = (k) => r2(cotas.reduce((a, c) => a + c[k], 0));
    const proxPrescricao = cotas.filter((c) => !c.prescrita).map((c) => c.prescricao).sort()[0] || null;
    linhas.push({
      unidade: u.unidade.trim(), cotas: cotas.length, primeira: vencs[0], original: s('valor'), corrigido: s('corrigido'), juros: s('juros'), multa: s('multa'), total: s('total'),
      prescritas: cotas.filter((c) => c.prescrita).length, proxPrescricao,
      faltando: [...new Set(cotas.flatMap((c) => c.faltando))].sort(), detalhe: cotas,
    });
  }
  if (erros.length) return { ok: false, erros };
  linhas.sort((a, b) => b.total - a.total || a.unidade.localeCompare(b.unidade, 'pt-BR', { numeric: true }));
  const soma = (k) => r2(linhas.reduce((a, l) => a + l[k], 0));
  return {
    ok: true, linhas,
    totais: { unidades: linhas.length, cotas: linhas.reduce((a, l) => a + l.cotas, 0), original: soma('original'), corrigido: soma('corrigido'), juros: soma('juros'), multa: soma('multa'), total: soma('total'), prescritas: linhas.reduce((a, l) => a + l.prescritas, 0) },
    faltando: [...new Set(linhas.flatMap((l) => l.faltando))].sort(),
  };
}

const csvCampo = (v) => { if (typeof v === 'number') return v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); const s = String(v ?? ''); const t = /^[=+\-@\t\r]/.test(s) ? "'" + s : s; return /[;"\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
/** CSV (ponto e vírgula, valores com vírgula decimal) para planilha. */
export function inadimplenciaCSV(r) {
  const br = (s) => (s ? s.split('-').reverse().join('/') : '');
  const cab = ['Unidade', 'Cotas em aberto', 'Primeira cota', 'Valor original', 'Corrigido', 'Juros', 'Multa', 'Total', 'Cotas com mais de 5 anos', 'Próxima a completar 5 anos'];
  const rows = r.linhas.map((l) => [l.unidade, String(l.cotas), br(l.primeira), l.original, l.corrigido, l.juros, l.multa, l.total, String(l.prescritas), br(l.proxPrescricao)]);
  rows.push(['Total', String(r.totais.cotas), '', r.totais.original, r.totais.corrigido, r.totais.juros, r.totais.multa, r.totais.total, String(r.totais.prescritas), '']);
  return [cab, ...rows].map((x) => x.map(csvCampo).join(';')).join('\r\n') + '\r\n';
}

/** Checklist de execução de cotas. A norma só aparece onde foi lida no Planalto em 29/11/2026. */
export const CHECKLIST_EXECUCAO_COTAS = [
  ['convencao', 'Convenção do condomínio, com a regra de rateio, os juros e a multa de atraso, se previstos', 'CPC, art. 784, X; Código Civil, art. 1.336, I e § 1º'],
  ['ata-orcamento', 'Ata da assembleia que aprovou o orçamento ou a cota extraordinária cobrada', 'CPC, art. 784, X'],
  ['ata-sindico', 'Ata de eleição do síndico em vigor (ou contrato da administradora) para comprovar quem representa o condomínio', 'CPC, art. 75, XI'],
  ['comprovacao', 'Documentos que comprovam cada cota: boletos, demonstrativos de rateio e lançamentos', 'CPC, art. 784, X ("documentalmente comprovadas")'],
  ['demonstrativo', 'Demonstrativo do débito atualizado até a data da propositura, com índice, juros, multa, termo inicial e final', 'CPC, art. 798, I, b, e parágrafo único'],
  ['multa', 'Multa de atraso limitada a 2% e juros da convenção ou, se ela for omissa, a taxa legal', 'Código Civil, arts. 1.336, § 1º, e 406'],
  ['devedor', 'Nome completo e CPF ou CNPJ do devedor', 'CPC, art. 798, II, b'],
  ['matricula', 'Matrícula atualizada do imóvel para identificar o proprietário (e eventual compromissário comprador)'],
  ['adquirente', 'Se a unidade foi vendida, lembrar que o adquirente responde pelos débitos do vendedor com o condomínio, inclusive multa e juros', 'Código Civil, art. 1.345'],
  ['prescricao', 'Cotas com vencimento há mais de 5 anos conferidas na calculadora de prescrição antes de entrar na conta', 'Código Civil, art. 206, § 5º, I; STJ, Tema 949'],
  ['notificacao', 'Cópia das cobranças e notificações enviadas ao condômino (úteis para tentar acordo e para registro)'],
  ['acordo', 'Proposta de acordo aprovada nos limites que a assembleia ou a convenção autorizam para o síndico'],
  ['certidao', 'Depois de admitida a execução: pedido da certidão para averbar no registro do imóvel ou de outros bens', 'CPC, art. 828'],
  ['prazos', 'Ciência de que o devedor é citado para pagar em 3 dias, com honorários de 10% fixados de início, e pode embargar em 15 dias ou pedir o parcelamento (30% + até 6 parcelas)', 'CPC, arts. 827, 829, 915 e 916'],
];
