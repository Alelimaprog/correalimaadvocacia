// PTAX do Banco Central (API Olinda, dados abertos). Funções puras + busca com fetch injetável,
// testadas em tests/ptax.test.mjs. A consulta é feita pelo navegador do usuário, direto ao BCB.

export const OLINDA = 'https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata';
export const MOEDAS = {
  USD: 'Dólar dos Estados Unidos', EUR: 'Euro', GBP: 'Libra esterlina', CHF: 'Franco suíço', JPY: 'Iene',
  CAD: 'Dólar canadense', AUD: 'Dólar australiano', DKK: 'Coroa dinamarquesa', NOK: 'Coroa norueguesa', SEK: 'Coroa sueca',
};

/** AAAA-MM-DD -> MM-DD-AAAA (formato do Olinda). */
export const dataOlinda = (iso) => { const [y, m, d] = iso.split('-'); return `${m}-${d}-${y}`; };
export const diaAnterior = (iso) => new Date(Date.parse(iso + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
export const ehFimDeSemana = (iso) => { const w = new Date(iso + 'T00:00:00Z').getUTCDay(); return w === 0 || w === 6; };

export function urlCotacao(moeda, iso) {
  const d = dataOlinda(iso);
  if (moeda === 'USD') return `${OLINDA}/CotacaoDolarDia(dataCotacao=@dataCotacao)?@dataCotacao='${d}'&$format=json`;
  return `${OLINDA}/CotacaoMoedaDia(moeda=@moeda,dataCotacao=@dataCotacao)?@moeda='${moeda}'&@dataCotacao='${d}'&$format=json`;
}

/** Escolhe o boletim de fechamento PTAX na resposta do Olinda (CotacaoDolarDia só traz o fechamento). */
export function fechamento(json) {
  const v = Array.isArray(json?.value) ? json.value : [];
  if (!v.length) return null;
  const f = v.find((x) => x.tipoBoletim === 'Fechamento PTAX') ?? (v.some((x) => 'tipoBoletim' in x) ? null : v[v.length - 1]);
  if (!f || !(f.cotacaoCompra > 0) || !(f.cotacaoVenda > 0)) return null;
  return { compra: f.cotacaoCompra, venda: f.cotacaoVenda, paridadeCompra: f.paridadeCompra, paridadeVenda: f.paridadeVenda, dataHora: f.dataHoraCotacao };
}

/**
 * Busca a PTAX de fechamento da data; sem boletim (fim de semana, feriado ou antes da publicação),
 * volta dia a dia até `maxDias`. Retorna { ok, data, pedida, voltou, compra, venda, ... }.
 */
export async function buscarPtax(fetchFn, moeda, iso, maxDias = 10) {
  if (!MOEDAS[moeda]) return { ok: false, erro: 'Moeda não disponível na PTAX.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '') || Number.isNaN(Date.parse(iso))) return { ok: false, erro: 'Escolha uma data válida.' };
  let d = iso;
  const pulados = [];
  for (let k = 0; k <= maxDias; k++) {
    const r = await fetchFn(urlCotacao(moeda, d));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const f = fechamento(await r.json());
    if (f) return { ok: true, moeda, pedida: iso, data: d, voltou: d !== iso, pulados, ...f };
    pulados.push(d);
    d = diaAnterior(d);
  }
  return { ok: false, erro: `Sem boletim de fechamento entre ${iso} e os ${maxDias} dias anteriores.` };
}

/** Converte usando a cotação (R$ por 1 unidade da moeda). sentido: 'para-real' | 'do-real'. */
export function converter(valor, cotacao, sentido) {
  if (!(valor >= 0) || !(cotacao > 0)) return NaN;
  const v = sentido === 'do-real' ? valor / cotacao : valor * cotacao;
  return Math.round((v + Number.EPSILON) * 100) / 100;
}
