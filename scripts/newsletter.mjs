/**
 * Newsletter (NEW-002) — monta a edição e conversa com public/newsletter/api/enviar.php.
 *
 *   node scripts/newsletter.mjs --saude
 *   node scripts/newsletter.mjs --edicao 2026-12 --modo teste
 *   node scripts/newsletter.mjs --edicao 2026-12 --modo todos
 *   node scripts/newsletter.mjs --edicao 2026-12 --previa     # só imprime o texto, não envia
 *
 * Chave: NEWSLETTER_KEY no ambiente (o workflow a deriva do segredo FTP_PASSWORD,
 * do mesmo jeito que o publicar.yml grava config.php no servidor).
 * Envio a todos em lotes de 20 com 4 minutos de pausa (até ~300 por hora),
 * abaixo do limite por hora da hospedagem compartilhada, para não prejudicar
 * o e-mail do escritório que sai do mesmo servidor.
 */
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';

const SITE = process.env.SITE_URL ?? 'https://correalimaadvocacia.com.br';
const args = process.argv.slice(2);
const arg = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const LOTE = Number(process.env.NL_LOTE ?? 20);
const PAUSA = Number(process.env.NL_PAUSA_S ?? 240);

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const abs = (u) => (u.startsWith('http') ? u : SITE + u);
const utm = (u, slug) => `${abs(u)}${u.includes('?') ? '&' : '?'}utm_source=newsletter&utm_medium=email&utm_campaign=${slug}`;

export function montar(ed) {
  for (const k of ['slug', 'assunto', 'titulo', 'itens']) if (!ed[k]) throw new Error(`edição sem "${k}"`);
  if (!/^[a-z0-9-]{3,80}$/.test(ed.slug)) throw new Error('slug inválido');
  if (!ed.itens.length) throw new Error('edição sem itens');
  for (const it of ed.itens) {
    if (!it.titulo || !it.url) throw new Error('item sem título ou url');
    if (!it.url.startsWith('/') && !it.url.startsWith(SITE)) throw new Error(`link fora do site: ${it.url}`);
  }
  const texto = [
    ed.titulo, '', ...(ed.intro ? [ed.intro, ''] : []),
    ...ed.itens.flatMap((it) => [`• ${it.titulo}`, ...(it.resumo ? [`  ${it.resumo}`] : []), `  ${utm(it.url, ed.slug)}`, '']),
    'Para não receber mais: {{DESCADASTRO}}',
  ].join('\n');
  const html = [
    `<h1 style="font-size:24px;line-height:1.3;margin:0 0 16px;color:#10233b">${esc(ed.titulo)}</h1>`,
    ed.intro ? `<p style="font-size:16px;line-height:1.6;margin:0 0 24px">${esc(ed.intro)}</p>` : '',
    ...ed.itens.map((it) => `<div style="margin:0 0 22px"><a href="${esc(utm(it.url, ed.slug))}" style="font-size:18px;line-height:1.35;color:#10233b;font-weight:bold">${esc(it.titulo)}</a>`
      + (it.resumo ? `<p style="font-size:15px;line-height:1.6;margin:6px 0 0;color:#2c3134">${esc(it.resumo)}</p>` : '') + '</div>'),
    '<p style="font-size:13px;color:#5f6462;margin:24px 0 0">Para não receber mais: <a href="{{DESCADASTRO}}" style="color:#5f6462">cancelar a inscrição</a>.</p>',
  ].join('');
  return { edicao: ed.slug, assunto: ed.assunto, texto, html };
}

async function chamar(corpoObj) {
  const chave = process.env.NEWSLETTER_KEY;
  if (!chave) throw new Error('NEWSLETTER_KEY ausente');
  const corpo = JSON.stringify({ ts: Math.floor(Date.now() / 1000), ...corpoObj });
  const r = await fetch(`${SITE}/newsletter/api/enviar.php`, {
    method: 'POST', body: corpo,
    headers: { 'content-type': 'application/json', 'x-assinatura': createHmac('sha256', chave).update(corpo).digest('hex') },
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(`enviar.php respondeu ${r.status}: ${JSON.stringify(j)}`);
  return j;
}

async function main() {
  if (args.includes('--saude')) { console.log(JSON.stringify(await chamar({ acao: 'saude' }), null, 2)); return; }
  const slug = arg('--edicao');
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) throw new Error('use --edicao AAAA-MM');
  const ed = JSON.parse(readFileSync(new URL(`../src/data/newsletter/${slug}.json`, import.meta.url), 'utf8'));
  const msg = montar(ed);
  if (args.includes('--previa')) { console.log(msg.assunto + '\n\n' + msg.texto); return; }
  const modo = arg('--modo');
  if (modo === 'teste') { console.log(await chamar({ acao: 'enviar', modo, ...msg })); return; }
  if (modo !== 'todos') throw new Error('use --modo teste|todos');
  if (ed.aprovada !== true) throw new Error('edição sem "aprovada": true. O envio a todos depende da leitura do Alexandre.');
  if (ed.enviada === true) throw new Error('edição já marcada como enviada.');
  let total = 0, falhas = 0;
  for (;;) {
    const r = await chamar({ acao: 'enviar', modo, lote: LOTE, ...msg });
    total += r.enviados; falhas += r.falhas;
    console.log(`lote: ${r.enviados} enviados, ${r.falhas} falhas, ${r.restantes} restantes`);
    if (r.restantes === 0 || r.enviados + r.falhas === 0) break;
    await new Promise((res) => setTimeout(res, PAUSA * 1000));
  }
  console.log(`fim: ${total} enviados, ${falhas} falhas`);
  if (falhas) process.exitCode = 1;
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e.message); process.exit(1); });
