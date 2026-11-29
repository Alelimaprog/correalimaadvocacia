// Organizador de obrigações e cronologia contratual — funções puras, testadas em tests/ferramentas-6.test.mjs.
// Só organiza datas que o usuário informa: não calcula prazo legal nem interpreta cláusula.

const DIA = 86400000;
const ms = (iso) => Date.parse(iso + 'T00:00:00Z');
const isoDe = (t) => new Date(t).toISOString().slice(0, 10);
export const dataValida = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(ms(s)) && isoDe(ms(s)) === s;
export const br = (s) => s.split('-').reverse().join('/');

/** Soma n meses, preservando o dia quando possível (31/01 + 1 mês = 28 ou 29/02). */
export function somaMeses(s, n) {
  const [y, m, d] = s.split('-').map(Number);
  const tot = y * 12 + (m - 1) + n;
  const ny = Math.floor(tot / 12), nm = (tot % 12) + 1;
  const ult = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${String(nm).padStart(2, '0')}-${String(Math.min(d, ult)).padStart(2, '0')}`;
}

export const LIMITE = 500;

/**
 * Expande obrigações recorrentes e valida. Cada obrigação:
 * { descricao, contrato?, responsavel?, vencimento: 'AAAA-MM-DD', repetir?: 'nao'|'mensal'|'trimestral'|'anual', vezes?: n, cumprida?: boolean }
 * @returns {{ ok: true, itens: object[] } | { ok: false, erros: string[] }}
 */
export function expandirObrigacoes(lista) {
  const erros = []; const itens = [];
  const passo = { mensal: 1, trimestral: 3, anual: 12 };
  (lista || []).forEach((o, i) => {
    const n = i + 1;
    const descricao = String(o.descricao || '').trim();
    const vazio = !descricao && !o.vencimento;
    if (vazio) return;
    if (!descricao) erros.push(`Obrigação ${n}: descreva a obrigação.`);
    if (!dataValida(o.vencimento || '')) erros.push(`Obrigação ${n}: data de vencimento inválida.`);
    const rep = o.repetir || 'nao';
    let vezes = 1;
    if (rep !== 'nao') {
      if (!passo[rep]) erros.push(`Obrigação ${n}: periodicidade desconhecida.`);
      vezes = Number(o.vezes);
      if (!Number.isInteger(vezes) || vezes < 1 || vezes > 120) erros.push(`Obrigação ${n}: número de repetições inteiro, de 1 a 120.`);
    }
    if (erros.length) return;
    for (let k = 0; k < vezes; k++) {
      itens.push({
        descricao: descricao.slice(0, 200), contrato: String(o.contrato || '').trim().slice(0, 120), responsavel: String(o.responsavel || '').trim().slice(0, 120),
        vencimento: k === 0 ? o.vencimento : somaMeses(o.vencimento, passo[rep] * k),
        cumprida: !!o.cumprida, parcela: vezes > 1 ? `${k + 1}/${vezes}` : '', origem: i,
      });
    }
  });
  if (!erros.length && itens.length === 0) erros.push('Informe ao menos uma obrigação com descrição e vencimento.');
  if (!erros.length && itens.length > LIMITE) erros.push(`São ${itens.length} vencimentos; o limite é ${LIMITE}. Reduza as repetições.`);
  return erros.length ? { ok: false, erros } : { ok: true, itens };
}

/**
 * Linha do tempo ordenada por vencimento, com situação em relação a `hoje`.
 * @param {object} p { obrigacoes, hoje, alertaDias = 15 }
 */
export function cronologiaObrigacoes({ obrigacoes, hoje, alertaDias = 15 }) {
  if (!dataValida(hoje || '')) return { ok: false, erros: ['Data de referência inválida.'] };
  if (!Number.isInteger(alertaDias) || alertaDias < 0 || alertaDias > 365) return { ok: false, erros: ['Aviso antecipado: número inteiro de dias, de 0 a 365.'] };
  const e = expandirObrigacoes(obrigacoes);
  if (!e.ok) return e;
  const linha = e.itens
    .map((o) => {
      const dias = Math.round((ms(o.vencimento) - ms(hoje)) / DIA);
      const situacao = o.cumprida ? 'cumprida' : dias < 0 ? 'vencida' : dias === 0 ? 'hoje' : dias <= alertaDias ? 'proxima' : 'futura';
      return { ...o, dias, situacao };
    })
    .sort((a, b) => (a.vencimento < b.vencimento ? -1 : a.vencimento > b.vencimento ? 1 : a.origem - b.origem));
  const conta = (s) => linha.filter((l) => l.situacao === s).length;
  return { ok: true, linha, resumo: { total: linha.length, vencidas: conta('vencida'), hoje: conta('hoje'), proximas: conta('proxima'), futuras: conta('futura'), cumpridas: conta('cumprida') } };
}

export const ROTULO_SITUACAO = { vencida: 'Vencida', hoje: 'Vence hoje', proxima: 'Próxima', futura: 'Futura', cumprida: 'Cumprida' };

// --- Exportação ---
const csvCampo = (v) => { if (typeof v === 'number') return String(v); const s = String(v ?? ''); const t = /^[=+\-@\t\r]/.test(s) ? "'" + s : s; return /[;"\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };

/** CSV com ponto e vírgula (abre direto no Excel em português). Neutraliza fórmulas (=, +, -, @). */
export function paraCSV(linha) {
  const cab = ['Vencimento', 'Obrigação', 'Parcela', 'Contrato', 'Responsável', 'Situação', 'Dias até o vencimento'];
  const rows = linha.map((l) => [br(l.vencimento), l.descricao, l.parcela, l.contrato, l.responsavel, ROTULO_SITUACAO[l.situacao] || '', l.dias]);
  return [cab, ...rows].map((r) => r.map(csvCampo).join(';')).join('\r\n') + '\r\n';
}

const icsTexto = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
/** Dobra linhas em 75 octetos (RFC 5545, 3.1), sem partir caracteres UTF-8. */
export function dobrar(linha) {
  const enc = new TextEncoder(); const out = []; let atual = ''; let tam = 0; let limite = 75;
  for (const ch of linha) {
    const b = enc.encode(ch).length;
    if (tam + b > limite) { out.push(atual); atual = ' ' + ch; tam = 1 + b; limite = 75; } else { atual += ch; tam += b; }
  }
  out.push(atual);
  return out.join('\r\n');
}
const compacta = (iso) => iso.replace(/-/g, '');
const hash = (s) => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };

/**
 * Calendário .ics com um evento de dia inteiro por vencimento (obrigações cumpridas ficam de fora)
 * e, se `alertaDias` > 0, um lembrete (VALARM) antes.
 * @param {object[]} linha  saída de cronologiaObrigacoes
 * @param {{ agora: string, alertaDias?: number }} o  agora: carimbo UTC AAAAMMDDTHHMMSSZ
 */
export function paraICS(linha, { agora, alertaDias = 0 }) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Correa Lima Advocacia//Organizador de obrigacoes//PT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const l of linha) {
    if (l.situacao === 'cumprida') continue;
    const titulo = l.descricao + (l.parcela ? ` (${l.parcela})` : '');
    const desc = [l.contrato && `Contrato: ${l.contrato}`, l.responsavel && `Responsável: ${l.responsavel}`].filter(Boolean).join('\n');
    L.push('BEGIN:VEVENT',
      `UID:${compacta(l.vencimento)}-${hash(titulo + '|' + l.contrato + '|' + l.origem)}@organizador-obrigacoes`,
      `DTSTAMP:${agora}`,
      `DTSTART;VALUE=DATE:${compacta(l.vencimento)}`,
      `DTEND;VALUE=DATE:${compacta(isoDe(ms(l.vencimento) + DIA))}`,
      `SUMMARY:${icsTexto(titulo)}`);
    if (desc) L.push(`DESCRIPTION:${icsTexto(desc)}`);
    L.push('TRANSP:TRANSPARENT');
    if (alertaDias > 0) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsTexto(titulo)}`, `TRIGGER:-P${alertaDias}D`, 'END:VALARM');
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(dobrar).join('\r\n') + '\r\n';
}
