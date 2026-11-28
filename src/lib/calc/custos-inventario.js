// Estimador de custos do inventário — função pura, testada em tests/custos-inventario.test.mjs.
// Só soma o que o usuário informa (emolumentos, certidões, tradução, apostila...).
// O ITCMD pode vir da calculadora de ITCMD SP (itcmd-sp.js). Honorários não entram.
import { r2 } from './comex.js';

/**
 * @param {{grupo:string, item:string, quantidade?:number, unitario?:number, valor?:number}[]} itens
 *   Cada item tem `valor` ou `quantidade` × `unitario`.
 */
export function estimarCustos(itens) {
  const erros = [];
  if (!Array.isArray(itens)) return { ok: false, erros: ['Lista de custos inválida.'] };
  const linhas = [];
  for (const it of itens) {
    const temQ = it.quantidade !== undefined && it.quantidade !== null;
    if (temQ) {
      if (!(Number.isInteger(it.quantidade) && it.quantidade >= 0 && it.quantidade <= 1000)) { erros.push(`${it.item}: quantidade em número inteiro, de 0 a 1.000.`); continue; }
      if (it.quantidade > 0 && !(it.unitario >= 0)) { erros.push(`${it.item}: informe o valor unitário.`); continue; }
      const v = r2(it.quantidade * (it.unitario || 0));
      if (v > 0) linhas.push({ grupo: it.grupo, item: it.item, quantidade: it.quantidade, unitario: it.unitario, valor: v });
    } else if (it.valor !== undefined && it.valor !== null) {
      if (!(it.valor >= 0)) { erros.push(`${it.item}: valor inválido.`); continue; }
      if (it.valor > 0) linhas.push({ grupo: it.grupo, item: it.item, valor: r2(it.valor) });
    }
  }
  if (erros.length) return { ok: false, erros };
  if (!linhas.length) return { ok: false, erros: ['Informe ao menos um custo.'] };
  const total = r2(linhas.reduce((s, l) => s + l.valor, 0));
  const grupos = {};
  for (const l of linhas) grupos[l.grupo] = r2((grupos[l.grupo] || 0) + l.valor);
  const porGrupo = Object.entries(grupos).map(([grupo, valor]) => ({ grupo, valor, pct: r2(valor / total * 100) }));
  return { ok: true, linhas, porGrupo, total };
}
