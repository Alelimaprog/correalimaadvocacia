// Simulador de parcelamento (Price ou amortização constante com juros sobre o saldo).
// Função pura, testada em tests/parcelamento.test.mjs. Não reproduz regras de nenhum programa oficial.
import { r2 } from './comex.js';

/**
 * @param {object} p
 * @param {number} p.divida
 * @param {number} [p.entrada=0]
 * @param {number} p.parcelas  1 a 420
 * @param {number} p.taxa      % ao mês (0 a 30)
 * @param {'price'|'saldo'} p.sistema  price = parcelas iguais; saldo = amortização constante e juros simples do mês sobre o saldo devedor.
 */
export function parcelamento({ divida, entrada = 0, parcelas, taxa, sistema }) {
  const erros = [];
  if (!(divida > 0)) erros.push('Informe o valor da dívida (maior que zero).');
  if (!(entrada >= 0)) erros.push('Entrada inválida (use 0 se não houver).');
  else if (divida > 0 && entrada >= divida) erros.push('A entrada deve ser menor que a dívida.');
  if (!Number.isInteger(parcelas) || parcelas < 1 || parcelas > 420) erros.push('Número de parcelas: inteiro de 1 a 420.');
  if (!(taxa >= 0) || taxa > 30) erros.push('Taxa de juros mensal entre 0% e 30%.');
  if (sistema !== 'price' && sistema !== 'saldo') erros.push('Escolha o sistema de cálculo.');
  if (erros.length) return { ok: false, erros };

  const P = r2(divida - entrada);
  const i = taxa / 100;
  const linhas = [];
  let saldo = P;
  const pmt = sistema === 'price' ? (i === 0 ? P / parcelas : (P * i) / (1 - Math.pow(1 + i, -parcelas))) : 0;
  const amortConst = P / parcelas;
  for (let k = 1; k <= parcelas; k++) {
    const juros = r2(saldo * i);
    let amort = sistema === 'price' ? r2(r2(pmt) - juros) : r2(amortConst);
    if (k === parcelas) amort = saldo; // última parcela absorve o arredondamento
    const parcela = r2(amort + juros);
    saldo = r2(saldo - amort);
    linhas.push({ n: k, parcela, juros, amortizacao: amort, saldo });
  }
  const totalParcelas = r2(linhas.reduce((s, l) => s + l.parcela, 0));
  const totalJuros = r2(linhas.reduce((s, l) => s + l.juros, 0));
  return { ok: true, financiado: P, entrada: r2(entrada), linhas, totalParcelas, totalJuros, totalPago: r2(totalParcelas + entrada) };
}
