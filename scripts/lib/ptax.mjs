/**
 * Funções puras do painel de câmbio (DAD-002).
 *
 * Fonte: API Olinda do Banco Central, serviço PTAX, recurso
 * CotacaoMoedaPeriodo(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao),
 * datas no formato 'MM-DD-AAAA'; campos paridadeCompra, paridadeVenda,
 * cotacaoCompra, cotacaoVenda, dataHoraCotacao e tipoBoletim (Abertura,
 * Intermediário, Fechamento Interbancário ou Fechamento). Conferido no documento
 * oficial do BCB "Taxas de Câmbio - todos os boletins diários" (PDF do portal de
 * dados abertos, consultado em 28/11/2026). A PTAX é o boletim de fechamento.
 *
 * Reserva: séries diárias do SGS (api.bcb.gov.br/dados/serie/bcdata.sgs.N/dados),
 * resposta [{ data: 'DD/MM/AAAA', valor: '5.2079' }]. Série 1 = "Taxa de câmbio -
 * Livre - Dólar americano (venda) - diário"; série 21619 = euro (venda). Conferido
 * em 28/11/2026: a média de outubro/2026 das duas séries (21 dias úteis) bate com
 * a do boletim de fechamento do Olinda (USD 5,1294; EUR 5,7437).
 */
import { janelaMeses } from './comexstat.mjs';

export const OLINDA = 'https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/';

const mmddaaaa = (iso) => { const [a, m, d] = iso.split('-'); return `${m}-${d}-${a}`; };

/** URL da consulta de uma moeda entre duas datas ISO (AAAA-MM-DD). */
export function urlPeriodo(moeda, inicioIso, fimIso) {
  return `${OLINDA}CotacaoMoedaPeriodo(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)` +
    `?%40moeda='${moeda}'&%40dataInicial='${mmddaaaa(inicioIso)}'&%40dataFinalCotacao='${mmddaaaa(fimIso)}'` +
    `&%24format=json&%24select=cotacaoVenda,dataHoraCotacao,tipoBoletim&%24top=20000`;
}

export const SGS = 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.';
export const SERIES_SGS = { USD: 1, EUR: 21619 };

const ddmmaaaa = (iso) => iso.split('-').reverse().join('/');

/** URL da série SGS (PTAX de venda) de uma moeda entre duas datas ISO. */
export function urlSgs(moeda, inicioIso, fimIso) {
  const codigo = SERIES_SGS[moeda];
  if (!codigo) throw new Error(`moeda sem série SGS: ${moeda}`);
  return `${SGS}${codigo}/dados?formato=json&dataInicial=${ddmmaaaa(inicioIso)}&dataFinal=${ddmmaaaa(fimIso)}`;
}

/**
 * Converte a resposta do SGS para o formato do Olinda aceito por mediasMensais
 * (cada valor do SGS já é a PTAX de venda do dia, isto é, o fechamento).
 */
export function sgsParaValores(lista) {
  if (!Array.isArray(lista)) throw new Error('resposta do SGS não é uma lista');
  return lista.map((r) => {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(r?.data || ''));
    if (!m) throw new Error(`data inválida no SGS: ${r?.data}`);
    return { cotacaoVenda: Number(String(r.valor).replace(',', '.')), dataHoraCotacao: `${m[3]}-${m[2]}-${m[1]}`, tipoBoletim: 'Fechamento' };
  });
}

/** Boletim de fechamento (PTAX); o "Fechamento Interbancário" não entra. */
export const ehFechamento = (t) => /^fechamento/i.test(String(t || '').trim()) && !/interbanc/i.test(String(t));

/** Os 24 meses completos que terminam no mês anterior a `hoje` (AAAA-MM-DD). */
export function janelaPtax(hoje) {
  let [a, m] = hoje.split('-').map(Number);
  if (--m === 0) { m = 12; a--; }
  const meses = janelaMeses(`${a}-${String(m).padStart(2, '0')}`, 24);
  const [fa, fm] = meses[23].split('-').map(Number);
  const ultimoDia = new Date(Date.UTC(fa, fm, 0)).getUTCDate();
  return { meses, inicio: `${meses[0]}-01`, fim: `${meses[23]}-${String(ultimoDia).padStart(2, '0')}` };
}

/** Média mensal da cotação de venda do boletim de fechamento. */
export function mediasMensais(valores, meses) {
  const soma = {}; const dias = {};
  const vistos = new Set();
  for (const v of valores || []) {
    if (!ehFechamento(v.tipoBoletim)) continue;
    const dia = String(v.dataHoraCotacao || '').slice(0, 10);
    const venda = Number(v.cotacaoVenda);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || !(venda > 0) || vistos.has(dia)) continue;
    vistos.add(dia);
    const mes = dia.slice(0, 7);
    soma[mes] = (soma[mes] || 0) + venda; dias[mes] = (dias[mes] || 0) + 1;
  }
  return meses.map((mes) => {
    if (!(dias[mes] >= 10)) throw new Error(`mês ${mes} com poucos boletins (${dias[mes] || 0})`);
    return { mes, media: Math.round((soma[mes] / dias[mes]) * 10000) / 10000, dias: dias[mes] };
  });
}

export function montarPtax({ dolar, euro, meses, hoje, metodo = 'olinda' }) {
  return {
    fonte: metodo === 'sgs' ? 'Banco Central do Brasil — PTAX de venda (SGS, séries 1 e 21619)' : 'Banco Central do Brasil — PTAX (API Olinda, CotacaoMoedaPeriodo)',
    metodo,
    atualizadoEm: hoje,
    periodo: { inicio: meses[0], fim: meses[meses.length - 1] },
    mensal: meses.map((mes, i) => ({ mes, dolar: dolar[i].media, euro: euro[i].media, diasDolar: dolar[i].dias, diasEuro: euro[i].dias })),
  };
}
