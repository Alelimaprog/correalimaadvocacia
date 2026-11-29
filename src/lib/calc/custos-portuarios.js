// Calculadora de custos portuários (FER-024, 29/11/2026). Funções puras, testadas em
// tests/ferramentas-7.test.mjs. Não há preço padrão de nenhum terminal: o usuário digita
// cada cobrança com o valor da tabela pública do próprio terminal (THC, armazenagem,
// scanner, SSE/THC2 e outras). A conversão de moeda usa a taxa digitada ou a PTAX de
// venda buscada no Banco Central pelo navegador (src/lib/calc/ptax.js).
import { r2 } from './comex.js';

/** Linhas sugeridas, sem valor. Só os nomes das cobranças mais comuns. */
export const ITENS_SUGERIDOS = [
  { descricao: 'THC (movimentação no terminal)', base: 'conteiner' },
  { descricao: 'Armazenagem', base: 'processo' },
  { descricao: 'Scanner / inspeção não invasiva', base: 'conteiner' },
  { descricao: 'SSE / THC2 (segregação e entrega)', base: 'conteiner' },
  { descricao: 'Outras cobranças do terminal', base: 'processo' },
];

export const BASES = { conteiner: 'por contêiner', processo: 'total do processo' };

/**
 * Soma as cobranças em reais.
 * @param {{ itens: {descricao:string, valor:number, moeda:string, base:'conteiner'|'processo'}[],
 *           conteineres:number, pesoKg?:number, taxas: Record<string, number> }} p
 *   taxas: reais por 1 unidade de cada moeda estrangeira usada.
 */
export function custosPortuarios({ itens = [], conteineres = 1, pesoKg = 0, taxas = {} }) {
  const erros = [];
  if (!(Number.isInteger(conteineres) && conteineres >= 1)) erros.push('Informe a quantidade de contêineres (número inteiro, 1 ou mais).');
  if (!(pesoKg >= 0)) erros.push('Peso bruto inválido.');
  itens.forEach((i, k) => { if (!(i.valor >= 0)) erros.push(`Linha ${k + 1}: valor inválido.`); });
  const comValor = itens.filter((i) => i.valor > 0); // linha com valor vazio (0) fica de fora
  if (!comValor.length && !erros.length) erros.push('Informe o valor de ao menos uma cobrança.');
  const faltaTaxa = [...new Set(comValor.filter((i) => i.moeda !== 'BRL' && !(taxas[i.moeda] > 0)).map((i) => i.moeda))];
  for (const m of faltaTaxa) erros.push(`Informe a taxa de câmbio de ${m} (reais por 1 ${m}) ou busque a PTAX.`);
  if (erros.length) return { ok: false, erros };

  const linhas = comValor.map((i) => {
    const mult = i.base === 'conteiner' ? conteineres : 1;
    const taxa = i.moeda === 'BRL' ? 1 : taxas[i.moeda];
    const original = r2(i.valor * mult);
    return { descricao: (i.descricao || '').trim() || 'Cobrança sem nome', moeda: i.moeda, base: i.base, unitario: i.valor, mult, original, taxa, brl: r2(original * taxa) };
  });
  const total = r2(linhas.reduce((s, l) => s + l.brl, 0));
  const porMoeda = {};
  for (const l of linhas) porMoeda[l.moeda] = r2((porMoeda[l.moeda] || 0) + l.original);
  return {
    ok: true, linhas, total, porMoeda,
    porConteiner: r2(total / conteineres),
    porKg: pesoKg > 0 ? Math.round((total / pesoKg + Number.EPSILON) * 10000) / 10000 : null,
    porTonelada: pesoKg > 0 ? r2((total / pesoKg) * 1000) : null,
  };
}
