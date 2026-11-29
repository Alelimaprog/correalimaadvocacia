// Organizador de bens do inventário (FER-032, 29/11/2026). Funções puras, testadas
// em tests/ferramentas-6b.test.mjs. Rodam no navegador: a lista fica só no aparelho
// de quem usa (memória da página e, se a pessoa quiser, o armazenamento local do
// navegador). Nada é enviado.
//
// Única norma citada: Lei 15.040/2024, art. 116 (capital segurado por morte não é
// herança; equipara-se a garantia de risco de morte dos planos de previdência
// complementar), conferida no Planalto em 29/11/2026. O Código Civil, art. 794,
// que tratava do tema, foi revogado por essa lei. Por isso VGBL e PGBL entram como
// "a verificar", fora do total: o tratamento no inventário e no ITCMD depende do
// tipo de plano, do contrato e do estado.

import { num, r2 } from './comex.js';

export const CATEGORIAS = [
  { id: 'imovel', rotulo: 'Imóvel', grupo: 'ativo', dica: 'Casa, apartamento, terreno, imóvel rural. Anote a matrícula e o cartório de registro.' },
  { id: 'veiculo', rotulo: 'Veículo', grupo: 'ativo', dica: 'Carro, moto, caminhão, embarcação. Anote placa ou RENAVAM.' },
  { id: 'conta', rotulo: 'Conta bancária', grupo: 'ativo', dica: 'Conta corrente, poupança, saldo em carteira digital. Anote banco e agência.' },
  { id: 'investimento', rotulo: 'Investimento', grupo: 'ativo', dica: 'CDB, fundos, ações, tesouro direto. Anote a instituição.' },
  { id: 'empresa', rotulo: 'Participação em empresa', grupo: 'ativo', dica: 'Quotas ou ações. Anote o CNPJ e o percentual.' },
  { id: 'outro', rotulo: 'Outro bem ou crédito', grupo: 'ativo', dica: 'Joias, obras de arte, créditos a receber, restituição de imposto.' },
  { id: 'previdencia', rotulo: 'VGBL, PGBL ou seguro de vida', grupo: 'verificar', dica: 'Fica fora do total: pode não entrar no inventário. Verifique o contrato e os beneficiários indicados.' },
  { id: 'divida', rotulo: 'Dívida', grupo: 'divida', dica: 'Financiamento, empréstimo, cartão, impostos atrasados. Anote o credor.' },
];
const POR_ID = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c]));
export const MAX_ITENS = 300;
const MAX_TEXTO = 200;

/** Valor em reais digitado: aceita 350.000,00, 350000, 350000.5 e 60.000 (ponto de milhar sem vírgula). */
export function parseValor(v) {
  const t = String(v ?? '').trim().replace(/^R\$\s*/i, '');
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ''));
  return num(t);
}

const limpa = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, MAX_TEXTO);

/**
 * Valida e normaliza um item digitado.
 * @param {{categoria:string, descricao?:string, valor?:string|number, percentual?:string|number, obs?:string}} e
 * @returns {{ok:true, item:object} | {ok:false, erros:string[]}}
 */
export function novoItem(e = {}) {
  const erros = [];
  const cat = POR_ID[e.categoria];
  if (!cat) erros.push('Escolha o tipo do bem ou da dívida.');
  const descricao = limpa(e.descricao);
  if (!descricao) erros.push('Descreva o bem ou a dívida (ex.: "Apartamento na Rua X" ou "Financiamento do carro").');
  const vTxt = String(e.valor ?? '').trim();
  let valor = null;
  if (vTxt !== '') {
    valor = parseValor(vTxt);
    if (!Number.isFinite(valor) || valor < 0) { erros.push('Valor inválido. Use números, por exemplo 350.000,00. Deixe em branco se ainda não sabe.'); valor = null; }
  }
  const pTxt = String(e.percentual ?? '').trim();
  let percentual = 100;
  if (pTxt !== '') {
    percentual = num(pTxt);
    if (!Number.isFinite(percentual) || percentual <= 0 || percentual > 100) { erros.push('A parte do falecido deve ser um percentual entre 0 e 100 (ex.: 50 se o bem era metade dele).'); percentual = 100; }
  }
  if (erros.length) return { ok: false, erros };
  return { ok: true, item: { categoria: cat.id, descricao, valor: valor == null ? null : r2(valor), percentual, obs: limpa(e.obs) } };
}

/** Valor que conta para o falecido: valor x percentual. Sem valor informado, null. */
export const valorDoFalecido = (it) => (it.valor == null ? null : r2((it.valor * it.percentual) / 100));

/**
 * Totais da lista. VGBL/PGBL/seguro ficam em `aVerificar`, fora do saldo.
 * @param {object[]} itens itens já normalizados por novoItem
 */
export function totais(itens = []) {
  const porCategoria = Object.fromEntries(CATEGORIAS.map((c) => [c.id, { quantidade: 0, total: 0, semValor: 0 }]));
  let bens = 0, dividas = 0, aVerificar = 0, semValor = 0;
  for (const it of itens) {
    const c = porCategoria[it.categoria];
    if (!c) continue;
    c.quantidade += 1;
    const v = valorDoFalecido(it);
    if (v == null) { c.semValor += 1; semValor += 1; continue; }
    c.total = r2(c.total + v);
    const g = POR_ID[it.categoria].grupo;
    if (g === 'ativo') bens = r2(bens + v);
    else if (g === 'divida') dividas = r2(dividas + v);
    else aVerificar = r2(aVerificar + v);
  }
  return { bens, dividas, saldo: r2(bens - dividas), aVerificar, semValor, quantidade: itens.length, porCategoria };
}

const fmtNum = (n) => (n == null ? '' : n.toFixed(2).replace('.', ','));
/** Campo CSV: aspas duplicadas e proteção contra fórmulas em planilhas (=, +, -, @, tab). */
export function campoCsv(v) {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * CSV separado por ponto e vírgula, com vírgula decimal (abre direto no Excel em
 * português). Começa com BOM para manter os acentos.
 */
export function paraCsv(itens = []) {
  const cab = ['Tipo', 'Grupo', 'Descrição', 'Valor estimado (R$)', 'Parte do falecido (%)', 'Valor da parte do falecido (R$)', 'Observações'];
  const grupoTxt = { ativo: 'Bem', divida: 'Dívida', verificar: 'A verificar (fora do total)' };
  const linhas = itens.map((it) => [POR_ID[it.categoria]?.rotulo ?? it.categoria, grupoTxt[POR_ID[it.categoria]?.grupo] ?? '', it.descricao, fmtNum(it.valor), String(it.percentual).replace('.', ','), fmtNum(valorDoFalecido(it)), it.obs]);
  const t = totais(itens);
  const rodape = [[], ['Total de bens', '', '', '', '', fmtNum(t.bens), ''], ['Total de dívidas', '', '', '', '', fmtNum(t.dividas), ''], ['Saldo estimado (bens menos dívidas)', '', '', '', '', fmtNum(t.saldo), ''], ['VGBL, PGBL e seguros (a verificar, fora do saldo)', '', '', '', '', fmtNum(t.aVerificar), '']];
  return '﻿' + [cab, ...linhas, ...rodape].map((l) => l.map(campoCsv).join(';')).join('\r\n') + '\r\n';
}

/** Lê a lista salva no navegador, descartando o que não for um item válido. */
export function lerSalvo(json) {
  let d;
  try { d = JSON.parse(json || '[]'); } catch { return []; }
  if (!Array.isArray(d)) return [];
  const out = [];
  for (const x of d.slice(0, MAX_ITENS)) {
    if (!x || typeof x !== 'object') continue;
    const r = novoItem({ categoria: x.categoria, descricao: x.descricao, valor: x.valor == null ? '' : x.valor, percentual: x.percentual, obs: x.obs });
    if (r.ok) out.push(r.item);
  }
  return out;
}
