// Armazenagem portuária por períodos — função pura, testada em tests/armazenagem.test.mjs.
// A tabela vem do usuário (cada terminal tem a sua). Nada aqui é tarifa real.
import { r2, diasCorridosInclusivos } from './comex.js';

const DIA = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

/**
 * @param {object} p
 * @param {string} p.entrada  AAAA-MM-DD (entrada da carga no recinto)
 * @param {string} p.saida    AAAA-MM-DD (saída/retirada)
 * @param {number} p.valor    Valor CIF/aduaneiro em R$ (base do percentual)
 * @param {{dias:number, percentual:number, minimo:number}[]} p.periodos  A última linha se repete até a saída.
 * @param {boolean} [p.fracaoInteira=true]  Período iniciado é cobrado inteiro; se false, proporcional aos dias usados.
 * @param {boolean} [p.inclusivo=true]  Conta o dia de entrada e o de saída.
 */
export function armazenagem({ entrada, saida, valor, periodos, fracaoInteira = true, inclusivo = true }) {
  const erros = [];
  let dias = diasCorridosInclusivos(entrada, saida);
  if (Number.isNaN(dias)) erros.push('Informe as datas de entrada e de saída (a saída não pode ser anterior à entrada).');
  else if (!inclusivo) dias = Math.max(1, dias - 1);
  if (!(valor > 0)) erros.push('Informe o valor CIF/aduaneiro (maior que zero).');
  if (!Array.isArray(periodos) || periodos.length === 0) erros.push('Informe ao menos um período da tabela.');
  else periodos.forEach((x, i) => {
    if (!Number.isInteger(x.dias) || x.dias < 1 || x.dias > 365) erros.push(`Período ${i + 1}: duração em dias inteiros, de 1 a 365.`);
    if (!(x.percentual >= 0) || x.percentual > 100) erros.push(`Período ${i + 1}: percentual entre 0 e 100.`);
    if (!(x.minimo >= 0)) erros.push(`Período ${i + 1}: mínimo inválido (use 0 se não houver).`);
  });
  if (!erros.length && dias > 3650) erros.push('Período maior que 10 anos: confira as datas.');
  if (erros.length) return { ok: false, erros };

  const ini = Date.parse(entrada + 'T00:00:00Z');
  const linhas = [];
  let usado = 0, n = 0, total = 0;
  while (usado < dias) {
    const t = periodos[Math.min(n, periodos.length - 1)];
    const diasNo = Math.min(t.dias, dias - usado);
    const pelaTaxa = r2(valor * t.percentual / 100);
    const cheio = Math.max(pelaTaxa, t.minimo);
    const aplicouMinimo = t.minimo > pelaTaxa;
    const v = fracaoInteira || diasNo === t.dias ? cheio : r2(cheio * diasNo / t.dias);
    linhas.push({
      periodo: n + 1, de: iso(ini + usado * DIA), ate: iso(ini + (usado + diasNo - 1) * DIA),
      diasTabela: t.dias, diasUsados: diasNo, percentual: t.percentual, minimo: t.minimo,
      pelaTaxa, aplicouMinimo, repetido: n >= periodos.length, valor: r2(v),
    });
    total = r2(total + v);
    usado += diasNo; n++;
  }
  return { ok: true, dias, linhas, total };
}

/** Tabela fictícia, só para mostrar o formato. NÃO é tarifa de nenhum terminal. */
export const EXEMPLO_ILUSTRATIVO = [
  { dias: 7, percentual: 0.3, minimo: 500 },
  { dias: 7, percentual: 0.5, minimo: 650 },
  { dias: 10, percentual: 0.8, minimo: 800 },
];
