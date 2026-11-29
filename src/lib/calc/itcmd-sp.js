// ITCMD de São Paulo — função pura, testada em tests/itcmd-sp.test.mjs.
// Regras lidas em 28/11/2026 no texto consolidado da Lei SP 10.705/2000
// (legislacao.fazenda.sp.gov.br/Paginas/lei10705.aspx e al.sp.gov.br):
//   art. 6º (isenções em UFESP), art. 9º (base: valor venal = valor de mercado na
//   data do óbito ou da doação; § 3º soma das doações no ano civil), art. 13
//   (imóvel: base não inferior ao valor do IPTU/ITR), art. 16 (alíquota de 4%,
//   redação da Lei 10.992/2001) e art. 21, I (multa de 10% ou 20% por atraso
//   no requerimento do inventário).
// UFESP: Comunicados DICAR publicados pela Sefaz-SP (tabela "Valores da UFESP").
import { r2, diasCorridosInclusivos } from './comex.js';

export const ALIQUOTA_SP = 4; // % — Lei 10.705/2000, art. 16

/** Valores oficiais da UFESP por ano civil (Sefaz-SP, página "Valores da UFESP", lida em 28/11/2026). */
export const UFESP = {
  2022: { valor: 31.97, ato: 'Comunicado DICAR-89/21' },
  2023: { valor: 34.26, ato: 'Comunicado DICAR-90/22' },
  2024: { valor: 35.36, ato: 'Comunicado DICAR-93/23' },
  2025: { valor: 37.02, ato: 'Comunicado DICAR-88/24' },
  2026: { valor: 38.42, ato: 'Comunicado DICAR-88/25' },
};

/** Limites de isenção em UFESP (art. 6º). */
export const LIMITES = {
  residencia: 5000, // I, a
  imovelUnico: 2500, // I, b
  moveisGuarnecem: 1500, // I, c
  depositos: 1000, // I, d
  doacao: 2500, // II, a
};

const nn = (v) => (v === undefined || v === null || Number.isNaN(v) ? 0 : v);

/** Multa do art. 21, I: inventário requerido depois de 60 dias da abertura da sucessão. */
export function multaAtraso(obitoISO, pedidoISO) {
  if (!pedidoISO) return { dias: null, percentual: 0 };
  const d = diasCorridosInclusivos(obitoISO, pedidoISO);
  if (Number.isNaN(d)) return { erro: true };
  const dias = d - 1; // dias decorridos depois do óbito
  return { dias, percentual: dias > 180 ? 20 : dias > 60 ? 10 : 0 };
}

/**
 * @param {object} p
 * @param {'causa-mortis'|'doacao'} p.tipo
 * @param {string} p.data  AAAA-MM-DD do óbito ou da doação (define a UFESP).
 * @param {number} [p.ufesp]  Valor da UFESP; se omitido, usa a tabela oficial do ano da data.
 * Causa mortis (valores da parte transmitida, sem a meação):
 * @param {number} [p.residencia]  Imóvel de residência da família.
 * @param {boolean} [p.residenciaCondicoes]  Os familiares beneficiados moram nele e não têm outro imóvel.
 * @param {number} [p.outrosImoveis]  Soma dos demais imóveis.
 * @param {number} [p.qtdOutrosImoveis]
 * @param {number} [p.moveis]  Bens móveis que guarnecem a residência.
 * @param {number} [p.depositos]  Depósitos bancários e aplicações financeiras.
 * @param {number} [p.fgts]  FGTS, PIS-PASEP e verbas trabalhistas/previdenciárias não recebidas em vida.
 * @param {number} [p.outrosBens]  Veículos, quotas, ações e demais bens e direitos.
 * @param {string} [p.pedido]  AAAA-MM-DD do requerimento do inventário (multa do art. 21, I).
 * Doação:
 * @param {number} [p.valorDoacao]
 * @param {number} [p.doacoesAnteriores]  Doações do mesmo doador ao mesmo donatário no mesmo ano civil.
 * @param {number} [p.impostoAnterior]  ITCMD já recolhido sobre essas doações.
 */
export function itcmdSP(p) {
  const erros = [];
  const ano = /^\d{4}-\d{2}-\d{2}$/.test(p.data || '') ? Number(p.data.slice(0, 4)) : NaN;
  if (Number.isNaN(ano)) erros.push(p.tipo === 'doacao' ? 'Informe a data da doação.' : 'Informe a data do óbito.');
  let ufesp = p.ufesp;
  if (!(ufesp > 0)) ufesp = UFESP[ano]?.valor;
  if (!Number.isNaN(ano) && !(ufesp > 0)) erros.push(`Não há UFESP de ${ano} na tabela da ferramenta (2022 a 2026). Informe o valor da UFESP do ano no campo próprio, conforme o comunicado da Sefaz-SP.`);
  const campos = p.tipo === 'doacao'
    ? ['valorDoacao', 'doacoesAnteriores', 'impostoAnterior']
    : ['residencia', 'outrosImoveis', 'moveis', 'depositos', 'fgts', 'outrosBens'];
  for (const c of campos) if (p[c] !== undefined && !Number.isNaN(p[c]) && p[c] < 0) erros.push('Os valores não podem ser negativos.');
  for (const c of campos) if (Number.isNaN(p[c])) erros.push('Há um valor em formato inválido (use, por exemplo, 250.000,00).');
  if (p.tipo !== 'doacao' && !(nn(p.qtdOutrosImoveis) >= 0 && Number.isInteger(nn(p.qtdOutrosImoveis)))) erros.push('Quantidade de outros imóveis inválida.');
  if (erros.length) return { ok: false, erros: [...new Set(erros)] };

  const U = (n) => r2(n * ufesp);
  const linhas = [];
  const avisos = [];

  if (p.tipo === 'doacao') {
    const atual = nn(p.valorDoacao);
    if (!(atual > 0)) return { ok: false, erros: ['Informe o valor da doação.'] };
    const anteriores = nn(p.doacoesAnteriores);
    const soma = r2(atual + anteriores);
    const isenta = soma <= U(LIMITES.doacao);
    linhas.push({ item: 'Doação atual', valor: atual, isento: isenta });
    if (anteriores > 0) linhas.push({ item: 'Doações anteriores no mesmo ano (art. 9º, § 3º)', valor: anteriores, isento: isenta });
    const base = isenta ? 0 : soma;
    const bruto = r2(base * ALIQUOTA_SP / 100);
    const imposto = Math.max(0, r2(bruto - nn(p.impostoAnterior)));
    if (isenta) avisos.push(`Soma das doações no ano até ${LIMITES.doacao.toLocaleString('pt-BR')} UFESPs (R$ ${U(LIMITES.doacao).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}): isenção do art. 6º, II, "a".`);
    return { ok: true, tipo: 'doacao', ufesp, ano, base, aliquota: ALIQUOTA_SP, impostoBruto: bruto, deducao: nn(p.impostoAnterior), imposto, multa: 0, total: imposto, linhas, avisos };
  }

  const res = nn(p.residencia), outros = nn(p.outrosImoveis), qtdOutros = nn(p.qtdOutrosImoveis);
  const moveis = nn(p.moveis), dep = nn(p.depositos), fgts = nn(p.fgts), demais = nn(p.outrosBens);
  if (res + outros + moveis + dep + fgts + demais <= 0) return { ok: false, erros: ['Informe o valor de ao menos um bem.'] };
  if (outros > 0 && qtdOutros < 1) return { ok: false, erros: ['Informe quantos são os outros imóveis.'] };

  const isResid = res > 0 && !!p.residenciaCondicoes && res <= U(LIMITES.residencia);
  const qtdImoveis = (res > 0 ? 1 : 0) + qtdOutros;
  // "desde que seja o único transmitido": leitura conservadora — o imóvel é o único bem tributável da herança,
  // além dos móveis que o guarnecem (a alínea "c" isenta os móveis dos imóveis das alíneas "a" e "b").
  const unico = qtdImoveis === 1 && dep + demais === 0;
  const valorUnico = res > 0 ? res : outros;
  const isUnico = !isResid && unico && valorUnico <= U(LIMITES.imovelUnico);
  const isMoveis = moveis > 0 && (isResid || isUnico) && moveis <= U(LIMITES.moveisGuarnecem);
  const isDep = dep > 0 && dep <= U(LIMITES.depositos);

  if (res > 0) linhas.push({ item: 'Imóvel de residência', valor: res, isento: isResid || (isUnico && res > 0), regra: isResid ? 'art. 6º, I, "a"' : isUnico ? 'art. 6º, I, "b"' : '' });
  if (outros > 0) linhas.push({ item: qtdOutros > 1 ? `Outros imóveis (${qtdOutros})` : 'Outro imóvel', valor: outros, isento: isUnico && res === 0, regra: isUnico && res === 0 ? 'art. 6º, I, "b"' : '' });
  if (moveis > 0) linhas.push({ item: 'Bens móveis que guarnecem o imóvel', valor: moveis, isento: isMoveis, regra: isMoveis ? 'art. 6º, I, "c"' : '' });
  if (dep > 0) linhas.push({ item: 'Depósitos bancários e aplicações', valor: dep, isento: isDep, regra: isDep ? 'art. 6º, I, "d"' : '' });
  if (fgts > 0) linhas.push({ item: 'FGTS, PIS-PASEP e verbas não recebidas em vida', valor: fgts, isento: true, regra: 'art. 6º, I, "e"' });
  if (demais > 0) linhas.push({ item: 'Demais bens e direitos', valor: demais, isento: false, regra: '' });

  if (res > 0 && !p.residenciaCondicoes) avisos.push('A isenção do imóvel de residência (até 5.000 UFESPs) só vale se os familiares beneficiados morarem nele e não tiverem outro imóvel. Como a condição não foi marcada, o imóvel foi tributado.');
  if (res > 0 && p.residenciaCondicoes && !isResid) avisos.push(`O imóvel de residência passa de 5.000 UFESPs (R$ ${U(LIMITES.residencia).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}); pela redação do art. 6º, I, "a", a isenção não se aplica e o valor inteiro é tributado.`);
  if (dep > 0 && !isDep) avisos.push(`Depósitos e aplicações acima de 1.000 UFESPs (R$ ${U(LIMITES.depositos).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}): o total foi tributado, porque a lei isenta só quando o valor total não ultrapassa o limite.`);
  if (qtdImoveis >= 1) avisos.push('Para imóvel, a base não pode ser menor que o valor usado no IPTU (urbano) ou o declarado no ITR (rural) — art. 13. Informe o maior entre esse valor e o de mercado.');

  const base = r2(linhas.filter((l) => !l.isento).reduce((s, l) => s + l.valor, 0));
  const imposto = r2(base * ALIQUOTA_SP / 100);
  const m = multaAtraso(p.data, p.pedido);
  if (m.erro) return { ok: false, erros: ['A data do pedido do inventário não pode ser anterior à do óbito.'] };
  const multa = r2(imposto * m.percentual / 100);
  if (m.percentual) avisos.push(`Inventário requerido ${m.dias} dias depois do óbito: multa de ${m.percentual}% sobre o imposto (art. 21, I). Juros de mora não estão incluídos.`);
  return { ok: true, tipo: 'causa-mortis', ufesp, ano, base, aliquota: ALIQUOTA_SP, impostoBruto: imposto, deducao: 0, imposto, multa, multaPercentual: m.percentual, diasAtePedido: m.dias, total: r2(imposto + multa), linhas, avisos };
}
