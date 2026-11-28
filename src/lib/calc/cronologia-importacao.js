// Cronologia da importação — função pura, testada em tests/ferramentas-5.test.mjs.
// Só aritmética de datas: não calcula prazo legal nenhum. Free time e períodos
// de armazenagem vêm do usuário (contrato com o armador e tabela do terminal).
import { diasCorridosInclusivos } from './comex.js';

const DIA = 86400000;
const ms = (iso) => Date.parse(iso + 'T00:00:00Z');
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const valida = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(ms(s));

/** Marcos na ordem habitual do fluxo. */
export const MARCOS = [
  { id: 'embarque', rotulo: 'Embarque no exterior' },
  { id: 'chegada', rotulo: 'Chegada / descarga no porto' },
  { id: 'presenca', rotulo: 'Presença de carga' },
  { id: 'registro', rotulo: 'Registro da DI/Duimp' },
  { id: 'parametrizacao', rotulo: 'Parametrização (canal)' },
  { id: 'desembaraco', rotulo: 'Desembaraço' },
  { id: 'retirada', rotulo: 'Retirada do terminal' },
  { id: 'devolucao', rotulo: 'Devolução do contêiner vazio' },
];

/** Intervalos mostrados na tabela (dias corridos entre as datas, sem contar o dia inicial). */
const INTERVALOS = [
  ['embarque', 'chegada', 'Trânsito internacional'],
  ['chegada', 'presenca', 'Da chegada à presença de carga'],
  ['chegada', 'registro', 'Da chegada ao registro da declaração'],
  ['registro', 'parametrizacao', 'Do registro à parametrização'],
  ['parametrizacao', 'desembaraco', 'Da parametrização ao desembaraço'],
  ['registro', 'desembaraco', 'Do registro ao desembaraço'],
  ['chegada', 'desembaraco', 'Da chegada ao desembaraço'],
  ['desembaraco', 'retirada', 'Do desembaraço à retirada'],
  ['retirada', 'devolucao', 'Da retirada à devolução do vazio'],
  ['embarque', 'retirada', 'Do embarque à retirada (ciclo total)'],
];

/**
 * @param {object} p
 * @param {Record<string,string>} p.datas  AAAA-MM-DD por marco (ids de MARCOS); campos vazios são ignorados.
 * @param {string} p.hoje  AAAA-MM-DD, usado para os períodos ainda em curso.
 * @param {number} [p.freeTime]  Dias livres do contêiner (opcional).
 * @param {'chegada'|'presenca'} [p.inicioFree='chegada']  Marco em que o free time começa.
 * @param {'chegada'|'presenca'} [p.inicioArmazenagem='presenca']  Marco em que a armazenagem começa.
 * @param {number} [p.periodoArmazenagem]  Duração de cada período da tabela do terminal, em dias (opcional).
 * @param {boolean} [p.inclusivo=true]  Conta o dia inicial e o final como dias inteiros (free time e armazenagem).
 */
export function cronologiaImportacao({ datas = {}, hoje, freeTime, inicioFree = 'chegada', inicioArmazenagem = 'presenca', periodoArmazenagem, inclusivo = true }) {
  const erros = [];
  const avisos = [];
  const d = {};
  for (const m of MARCOS) {
    const v = (datas[m.id] || '').trim();
    if (!v) continue;
    if (!valida(v)) erros.push(`${m.rotulo}: data inválida.`);
    else d[m.id] = v;
  }
  if (!valida(hoje || '')) erros.push('Data de referência (hoje) inválida.');
  if (Object.keys(d).length === 0) erros.push('Informe ao menos uma data.');
  const temFree = freeTime !== undefined && freeTime !== null && !Number.isNaN(freeTime);
  if (freeTime !== undefined && freeTime !== null && (!Number.isInteger(freeTime) || freeTime < 0 || freeTime > 365)) erros.push('Free time: número inteiro de dias, de 0 a 365.');
  const temPer = periodoArmazenagem !== undefined && periodoArmazenagem !== null && !Number.isNaN(periodoArmazenagem);
  if (periodoArmazenagem !== undefined && periodoArmazenagem !== null && (!Number.isInteger(periodoArmazenagem) || periodoArmazenagem < 1 || periodoArmazenagem > 365)) erros.push('Período de armazenagem: número inteiro de dias, de 1 a 365.');
  if (erros.length) return { ok: false, erros };

  // Ordem cronológica: só avisa (há registro antecipado da declaração, por exemplo).
  const presentes = MARCOS.filter((m) => d[m.id]);
  for (let i = 1; i < presentes.length; i++) {
    const a = presentes[i - 1], b = presentes[i];
    if (ms(d[b.id]) < ms(d[a.id])) avisos.push(`${b.rotulo} (${br(d[b.id])}) está antes de ${a.rotulo.toLowerCase()} (${br(d[a.id])}). Confira a data${b.id === 'registro' || b.id === 'parametrizacao' ? ' ou se houve registro antecipado' : ''}.`);
  }
  for (const m of presentes) if (ms(d[m.id]) > ms(hoje)) avisos.push(`${m.rotulo} (${br(d[m.id])}) está no futuro em relação à data de referência.`);

  const intervalos = [];
  for (const [a, b, rotulo] of INTERVALOS) {
    if (!d[a] || !d[b]) continue;
    const dias = Math.round((ms(d[b]) - ms(d[a])) / DIA);
    intervalos.push({ de: a, ate: b, rotulo, dias: dias >= 0 ? dias : null });
  }

  // Uso do contêiner: do início do free time até a devolução (ou hoje).
  let conteiner = null;
  if (temFree) {
    const ini = d[inicioFree];
    if (!ini) avisos.push(`Para calcular o free time, informe a data de ${inicioFree === 'chegada' ? 'chegada/descarga' : 'presença de carga'}.`);
    else {
      const fim = d.devolucao || hoje;
      const emCurso = !d.devolucao;
      const fimFree = iso(ms(ini) + (inclusivo ? freeTime - 1 : freeTime) * DIA);
      const total = periodo(ini, fim, inclusivo);
      if (total == null) avisos.push('A devolução (ou a data de referência) está antes do início do free time.');
      else {
        const excedentes = Math.max(0, total - freeTime);
        conteiner = {
          inicio: ini, fim, emCurso, diasUso: total, freeTime, fimFreeTime: freeTime === 0 ? null : fimFree,
          diasExcedentes: excedentes,
          primeiroDiaCobrado: excedentes > 0 ? iso(ms(ini) + (inclusivo ? freeTime : freeTime + 1) * DIA) : null,
          diasRestantes: emCurso && excedentes === 0 ? freeTime - total : null,
        };
      }
    }
  }

  // Armazenagem: do início escolhido até a retirada (ou hoje).
  let armazenagem = null;
  const iniA = d[inicioArmazenagem] || (inicioArmazenagem === 'presenca' ? d.chegada : undefined);
  if (inicioArmazenagem === 'presenca' && !d.presenca && d.chegada) avisos.push('Sem a data de presença de carga, a armazenagem foi contada desde a chegada.');
  if (iniA) {
    const fim = d.retirada || hoje;
    const total = periodo(iniA, fim, inclusivo);
    if (total == null) avisos.push('A retirada (ou a data de referência) está antes do início da armazenagem.');
    else {
      armazenagem = { inicio: iniA, fim, emCurso: !d.retirada, dias: total };
      if (temPer) {
        const n = Math.ceil(total / periodoArmazenagem);
        armazenagem.periodo = periodoArmazenagem;
        armazenagem.periodos = n;
        armazenagem.fimPeriodoAtual = iso(ms(iniA) + (n * periodoArmazenagem - (inclusivo ? 1 : 0)) * DIA);
      }
    }
  }

  const linha = presentes.map((m) => ({ id: m.id, rotulo: m.rotulo, data: d[m.id], diaDoCiclo: Math.round((ms(d[m.id]) - ms(d[presentes[0].id])) / DIA) }));
  return { ok: true, linha, intervalos, conteiner, armazenagem, avisos };
}

function periodo(a, b, inclusivo) {
  const n = diasCorridosInclusivos(a, b);
  if (Number.isNaN(n)) return null;
  return inclusivo ? n : n - 1;
}

export const br = (s) => s.split('-').reverse().join('/');
