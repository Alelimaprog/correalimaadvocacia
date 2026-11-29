// Custo da rescisão para o empregador — função pura, testada em tests/rescisao.test.mjs.
// Regras lidas em 28/11/2026 no Planalto:
//   CLT arts. 137 (férias fora do prazo em dobro), 146 e 147 (férias na cessação),
//   477, § 6º (pagamento em 10 dias), 484-A (acordo), 487 (aviso prévio; § 1º
//   integração ao tempo de serviço; § 2º desconto do aviso não dado pelo empregado);
//   Lei 12.506/2011 (aviso proporcional); Lei 4.090/1962, art. 1º, §§ 1º e 2º, e
//   art. 3º (13º); Decreto 10.854/2021, art. 82 (13º na extinção, salvo justa causa);
//   Lei 8.036/1990, arts. 15 (8%) e 18 (depósito do mês e multa de 40%);
//   Constituição, art. 7º, XVII (terço de férias).
// Não calcula INSS, IRRF nem contribuições do empregador.
import { r2 } from './comex.js';

export const MODALIDADES = {
  'sem-justa-causa': 'Dispensa sem justa causa',
  'pedido': 'Pedido de demissão',
  'justa-causa': 'Dispensa por justa causa',
  'acordo': 'Acordo (CLT, art. 484-A)',
};

const DIA = 86400000;
const P = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return null;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCMonth() === m - 1 ? dt : null;
};
const iso = (d) => d.toISOString().slice(0, 10);
const addDias = (d, n) => new Date(d.getTime() + n * DIA);
const fimDoMes = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
/** Soma meses mantendo o dia (ajusta para o último dia do mês, se preciso). */
function addMeses(d, n) {
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + n;
  const ny = y + Math.floor(m / 12), nm = ((m % 12) + 12) % 12;
  return new Date(Date.UTC(ny, nm, Math.min(d.getUTCDate(), fimDoMes(ny, nm))));
}

/** Anos completos de serviço entre a admissão e a data (inclusive). */
export function anosCompletos(adm, fim) {
  let n = 0;
  while (addDias(addMeses(adm, 12 * (n + 1)), -1) <= fim) n++;
  return n;
}

/** Aviso prévio: 30 dias + 3 por ano completo, até 90 (Lei 12.506/2011). */
export const diasAviso = (anos) => Math.min(90, 30 + 3 * anos);

/** Avos de 13º no ano do desligamento: mês com 15 dias ou mais de trabalho conta inteiro (Lei 4.090/1962, art. 1º, § 2º). */
export function avos13(adm, fim) {
  const y = fim.getUTCFullYear();
  let n = 0;
  for (let m = 0; m <= fim.getUTCMonth(); m++) {
    const ini = new Date(Date.UTC(y, m, 1)), ult = new Date(Date.UTC(y, m, fimDoMes(y, m)));
    const a = adm > ini ? adm : ini, b = fim < ult ? fim : ult;
    if (b < a) continue;
    if (Math.round((b - a) / DIA) + 1 >= 15) n++;
  }
  return n;
}

/** Período aquisitivo em curso: avos de férias proporcionais (1/12 por mês ou fração superior a 14 dias — CLT, art. 146, parágrafo único). */
export function avosFerias(adm, fim) {
  const anos = anosCompletos(adm, fim);
  const inicio = addMeses(adm, 12 * anos);
  let meses = 0;
  while (addDias(addMeses(inicio, meses + 1), -1) <= fim) meses++;
  const resto = Math.round((fim - addMeses(inicio, meses)) / DIA) + 1;
  const avos = Math.min(12, meses + (resto > 14 ? 1 : 0));
  return { avos, inicioPeriodo: iso(inicio), periodosCompletos: anos };
}

/**
 * @param {object} p
 * @param {keyof MODALIDADES} p.modalidade
 * @param {string} p.admissao  AAAA-MM-DD
 * @param {string} p.desligamento  AAAA-MM-DD (último dia trabalhado)
 * @param {number} p.salario  Remuneração mensal (R$)
 * @param {'indenizado'|'trabalhado'} [p.aviso='indenizado']  Dispensa sem justa causa e acordo.
 * @param {boolean} [p.descontarAviso=false]  Pedido de demissão sem cumprir o aviso (art. 487, § 2º).
 * @param {number} [p.feriasVencidas=0]  Períodos vencidos e não gozados.
 * @param {number} [p.feriasEmDobro=0]  Desses, quantos com prazo de concessão esgotado (art. 137).
 * @param {number} [p.adiantamento13=0]  13º já adiantado no ano.
 * @param {number} [p.saldoFgts=0]  Depósitos do contrato, atualizados (base da multa do art. 18, § 1º).
 * @param {boolean} [p.fgtsSobreAviso=false]  Incluir o aviso indenizado na base do depósito do mês.
 * @param {boolean} [p.feriasPropPedidoMenos12=false]  Pagar férias proporcionais no pedido de demissão antes de 12 meses.
 */
export function rescisaoEmpregador(p) {
  const erros = [];
  const adm = P(p.admissao), fim = P(p.desligamento);
  if (!MODALIDADES[p.modalidade]) erros.push('Escolha a modalidade de desligamento.');
  if (!adm || !fim) erros.push('Informe as datas de admissão e de desligamento.');
  else if (fim < adm) erros.push('O desligamento não pode ser anterior à admissão.');
  else if (fim - adm > 60 * 366 * DIA) erros.push('Contrato com mais de 60 anos: confira as datas.');
  if (!(p.salario > 0)) erros.push('Informe a remuneração mensal (maior que zero).');
  const fv = p.feriasVencidas ?? 0, fd = p.feriasEmDobro ?? 0;
  if (!Number.isInteger(fv) || fv < 0 || fv > 5) erros.push('Férias vencidas: informe um número inteiro de períodos (0 a 5).');
  if (!Number.isInteger(fd) || fd < 0 || fd > fv) erros.push('Férias em dobro: no máximo o número de períodos vencidos.');
  for (const [k, n] of [['adiantamento13', '13º adiantado'], ['saldoFgts', 'Saldo do FGTS']]) if (p[k] !== undefined && !(p[k] >= 0)) erros.push(`${n}: valor inválido.`);
  if (erros.length) return { ok: false, erros };

  const mod = p.modalidade, sal = p.salario, dia = sal / 30;
  const avisoTipo = mod === 'sem-justa-causa' || mod === 'acordo' ? (p.aviso === 'trabalhado' ? 'trabalhado' : 'indenizado') : null;
  const anos = anosCompletos(adm, fim);
  const dAviso = diasAviso(anos);
  // Aviso indenizado integra o tempo de serviço (art. 487, § 1º): projeta a data de saída.
  const projetado = avisoTipo === 'indenizado' ? addDias(fim, dAviso) : fim;
  const linhas = [];
  const avisos = [];
  const add = (item, valor, base, fgts = false) => { valor = r2(valor); if (valor !== 0) linhas.push({ item, valor, base, fgts }); };

  // Saldo de salário: dias trabalhados no mês do desligamento (mês comercial de 30 dias).
  const mesmoMes = adm.getUTCFullYear() === fim.getUTCFullYear() && adm.getUTCMonth() === fim.getUTCMonth();
  // Mês comercial de 30 dias: o mês trabalhado inteiro (inclusive fevereiro) vale o salário cheio.
  const mesInteiro = !mesmoMes && fim.getUTCDate() === fimDoMes(fim.getUTCFullYear(), fim.getUTCMonth());
  const diasMes = mesInteiro ? 30 : Math.min(30, fim.getUTCDate() - (mesmoMes ? adm.getUTCDate() - 1 : 0));
  add(`Saldo de salário (${diasMes} dia${diasMes > 1 ? 's' : ''})`, dia * diasMes, 'salário ÷ 30 × dias', true);

  if (avisoTipo === 'indenizado') {
    const v = mod === 'acordo' ? dia * dAviso / 2 : dia * dAviso;
    add(`Aviso prévio indenizado (${dAviso} dias${mod === 'acordo' ? ', pela metade' : ''})`, v, mod === 'acordo' ? 'CLT, art. 484-A, I, "a"' : 'CLT, art. 487, § 1º; Lei 12.506/2011', !!p.fgtsSobreAviso);
  }
  if (mod === 'pedido' && p.descontarAviso) add('Desconto do aviso prévio não cumprido (30 dias)', -sal, 'CLT, art. 487, § 2º');

  if (mod !== 'justa-causa') {
    const a13 = avos13(adm, projetado);
    add(`13º salário proporcional (${a13}/12)`, sal * a13 / 12, 'Lei 4.090/1962, arts. 1º e 3º; Decreto 10.854/2021, art. 82', true);
    if (p.adiantamento13 > 0) add('(−) 13º já adiantado', -p.adiantamento13, 'compensação do adiantamento');
  }

  for (let i = 0; i < fv; i++) {
    const dobro = i < fd;
    add(`Férias vencidas${fv > 1 ? ` (${i + 1}º período)` : ''}${dobro ? ' em dobro' : ''} + 1/3`, sal * (dobro ? 2 : 1) * 4 / 3, dobro ? 'CLT, arts. 137 e 146; CF, art. 7º, XVII' : 'CLT, art. 146; CF, art. 7º, XVII');
  }

  const fp = avosFerias(adm, projetado);
  const temDoze = anosCompletos(adm, projetado) >= 1;
  let pagaProp = false;
  if (mod === 'sem-justa-causa' || mod === 'acordo') pagaProp = true; // arts. 146, p. ú., e 147; 484-A, II
  else if (mod === 'pedido') pagaProp = temDoze || !!p.feriasPropPedidoMenos12;
  if (pagaProp && fp.avos > 0) add(`Férias proporcionais (${fp.avos}/12) + 1/3`, sal * fp.avos / 12 * 4 / 3, temDoze ? 'CLT, art. 146, parágrafo único' : 'CLT, art. 147');
  if (mod === 'pedido' && !temDoze && !p.feriasPropPedidoMenos12 && fp.avos > 0) avisos.push('Pedido de demissão antes de 12 meses: a CLT (art. 147) prevê férias proporcionais só na dispensa sem justa causa e no fim de contrato a prazo. A jurisprudência trabalhista costuma estendê-las ao pedido de demissão; marque a opção para incluir.');
  if (mod === 'justa-causa') avisos.push('Na justa causa a ferramenta inclui só o saldo de salário e as férias vencidas com 1/3 (art. 146). Não há aviso prévio, 13º proporcional, férias proporcionais nem multa do FGTS.');

  const verbas = r2(linhas.reduce((s, l) => s + l.valor, 0));
  const baseFgts = r2(linhas.filter((l) => l.fgts && l.valor > 0).reduce((s, l) => s + l.valor, 0));
  const fgtsMes = mod === 'justa-causa' || mod === 'pedido' || mod === 'sem-justa-causa' || mod === 'acordo' ? r2(baseFgts * 0.08) : 0;
  const pctMulta = mod === 'sem-justa-causa' ? 40 : mod === 'acordo' ? 20 : 0;
  const baseMulta = r2((p.saldoFgts || 0) + fgtsMes);
  const multaFgts = r2(baseMulta * pctMulta / 100);
  if (pctMulta && !(p.saldoFgts > 0)) avisos.push('Sem o saldo do FGTS do contrato, a multa foi calculada só sobre o depósito do mês. Informe o total de depósitos (extrato da conta vinculada) para a multa completa.');
  const prazo = iso(addDias(fim, 10));

  return {
    ok: true, modalidade: mod, anosCompletos: anos, diasAviso: avisoTipo || mod === 'pedido' ? (mod === 'pedido' ? 30 : dAviso) : 0,
    avisoTipo, dataProjetada: iso(projetado), linhas, verbas, baseFgts, fgtsMes, pctMulta, baseMulta, multaFgts,
    total: r2(verbas + fgtsMes + multaFgts), prazoPagamento: prazo, avisos,
  };
}
