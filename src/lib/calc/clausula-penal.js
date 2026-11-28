// Cláusula penal (multa contratual) com a checagem do limite do art. 412 do Código Civil.
// CC arts. 408 a 416 conferidos no Planalto (texto compilado) em 28/11/2026.
// O art. 413 (redução equitativa pelo juiz) entra só como informação: não há fórmula na lei.
import { r2 } from './comex.js';

/**
 * @param {object} p
 * @param {number} p.obrigacao  Valor da obrigação principal (R$).
 * @param {'percentual'|'fixo'|'periodica'} p.modo
 *        percentual: % sobre a obrigação; fixo: valor em R$; periodica: % por dia (ou por mês) de atraso × períodos.
 * @param {number} [p.percentual]  % (modo percentual ou periodica).
 * @param {number} [p.valorFixo]   R$ (modo fixo).
 * @param {number} [p.periodos]    Dias ou meses de atraso (modo periodica).
 * @param {number} [p.baseParcial] Base da multa periódica, se for só a parcela em atraso (padrão: a obrigação).
 * @param {number} [p.cumprido]    % da obrigação já cumprida (0 a 100), só para a referência aritmética do art. 413.
 */
export function clausulaPenal({ obrigacao, modo, percentual, valorFixo, periodos, baseParcial, cumprido }) {
  const erros = [];
  if (!(obrigacao > 0)) erros.push('Informe o valor da obrigação principal (maior que zero).');
  if (!['percentual', 'fixo', 'periodica'].includes(modo)) erros.push('Escolha como a multa foi prevista.');
  if (modo === 'percentual' && !(percentual >= 0 && percentual <= 1000)) erros.push('Percentual da multa: de 0 a 1.000.');
  if (modo === 'fixo' && !(valorFixo >= 0)) erros.push('Informe o valor fixo da multa.');
  if (modo === 'periodica') {
    if (!(percentual >= 0 && percentual <= 100)) erros.push('Percentual por período: de 0 a 100.');
    if (!Number.isInteger(periodos) || periodos < 0 || periodos > 36500) erros.push('Períodos de atraso: número inteiro (0 ou mais).');
    if (baseParcial !== undefined && baseParcial !== null && !Number.isNaN(baseParcial) && !(baseParcial > 0)) erros.push('Base da multa por atraso: valor maior que zero.');
  }
  if (cumprido !== undefined && cumprido !== null && !Number.isNaN(cumprido) && !(cumprido >= 0 && cumprido <= 100)) erros.push('Parte cumprida: de 0% a 100%.');
  if (erros.length) return { ok: false, erros };

  let multa;
  let base = obrigacao;
  if (modo === 'percentual') multa = r2(obrigacao * percentual / 100);
  else if (modo === 'fixo') multa = r2(valorFixo);
  else {
    base = baseParcial > 0 ? baseParcial : obrigacao;
    multa = r2(base * percentual / 100 * periodos);
  }
  const limite = r2(obrigacao);
  const excede = multa > limite;
  const excesso = excede ? r2(multa - limite) : 0;
  const exigivelAteLimite = Math.min(multa, limite);
  const percentualDaObrigacao = r2(multa / obrigacao * 100);
  const temCumprido = cumprido !== undefined && cumprido !== null && !Number.isNaN(cumprido) && cumprido > 0;
  // Só aritmética, para dar escala: o art. 413 manda reduzir "equitativamente", não proporcionalmente.
  const referenciaProporcional = temCumprido ? r2(exigivelAteLimite * (1 - cumprido / 100)) : null;
  return { ok: true, multa, base, limite, excede, excesso, exigivelAteLimite, percentualDaObrigacao, referenciaProporcional, cumprido: temCumprido ? cumprido : null };
}
