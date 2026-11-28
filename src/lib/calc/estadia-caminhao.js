// Estadia (tempo de espera) do caminhão na carga e descarga — Lei 11.442/2007, art. 11, §§ 5º a 8º
// (redação da Lei 13.103/2015), conferida no Planalto em 28/11/2026. Função pura, testada em
// tests/ferramentas-5.test.mjs.
import { r2 } from './comex.js';

/** Valor que está no texto do § 5º. O § 6º manda atualizar anualmente pelo INPC: o usuário pode trocar. */
export const VALOR_LEI = 1.38;
export const FRANQUIA_HORAS = 5;

const HORA = 3600000;
const parse = (s) => (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s) ? Date.parse(s + ':00Z') : NaN);

/**
 * @param {object} p
 * @param {string} [p.chegada]  AAAA-MM-DDTHH:MM (chegada do veículo ao endereço)
 * @param {string} [p.saida]    AAAA-MM-DDTHH:MM (fim da carga ou descarga / liberação)
 * @param {number} [p.horas]    Ou o tempo total em horas, se não houver datas.
 * @param {number} p.capacidadeT  Capacidade total de transporte do veículo, em toneladas (§ 7º).
 * @param {number} [p.valorTonHora=VALOR_LEI]
 * @param {number} [p.franquia=FRANQUIA_HORAS]
 * @param {boolean} [p.desdeChegada=false]  Leitura alternativa do § 8º: passada a franquia, conta todas as horas desde a chegada.
 */
export function estadiaCaminhao({ chegada, saida, horas, capacidadeT, valorTonHora = VALOR_LEI, franquia = FRANQUIA_HORAS, desdeChegada = false }) {
  const erros = [];
  let minutos;
  if (horas !== undefined && horas !== null && !Number.isNaN(horas)) {
    if (!(horas >= 0) || horas > 24 * 60) erros.push('Tempo total: informe as horas (de 0 a 1.440).');
    else minutos = Math.round(horas * 60);
  } else {
    const a = parse(chegada), b = parse(saida);
    if (!Number.isFinite(a) || !Number.isFinite(b)) erros.push('Informe a data e a hora de chegada e de saída, ou o tempo total em horas.');
    else if (b < a) erros.push('A saída não pode ser anterior à chegada.');
    else if (b - a > 60 * 24 * HORA) erros.push('Período maior que 60 dias: confira as datas.');
    else minutos = Math.round((b - a) / 60000);
  }
  if (!(capacidadeT > 0) || capacidadeT > 200) erros.push('Capacidade do veículo: toneladas, maior que zero (até 200).');
  if (!(valorTonHora >= 0) || valorTonHora > 1000) erros.push('Valor por tonelada/hora inválido.');
  if (!(franquia >= 0) || franquia > 72) erros.push('Franquia: horas entre 0 e 72.');
  if (erros.length) return { ok: false, erros };

  const excedeu = minutos > franquia * 60;
  const minutosCobraveis = !excedeu ? 0 : desdeChegada ? minutos : minutos - franquia * 60;
  // "por tonelada/hora ou fração": fração de hora conta como hora inteira.
  const horasCobradas = Math.ceil(minutosCobraveis / 60);
  const valorHora = r2(capacidadeT * valorTonHora);
  const total = r2(horasCobradas * capacidadeT * valorTonHora);
  return {
    ok: true, minutos, horasDecimais: r2(minutos / 60), franquia, excedeu,
    minutosCobraveis, horasCobradas, valorHora, total,
    usouValorDaLei: valorTonHora === VALOR_LEI,
  };
}

/** "7 h 05 min" */
export const fmtDuracao = (min) => `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
