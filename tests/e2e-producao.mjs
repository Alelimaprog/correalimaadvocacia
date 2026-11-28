// Teste de fumaça do site EM PRODUÇÃO (AUDX-008), só leitura. Uso:
//   node tests/e2e-producao.mjs                       (contra https://correalimaadvocacia.com.br)
//   BASE_URL=http://localhost:4321 E2E_SEM_SERVIDOR=1 node tests/e2e-producao.mjs   (contra o preview)
// Variáveis:
//   BASE_URL           domínio a testar (padrão: https://correalimaadvocacia.com.br)
//   E2E_SEM_SERVIDOR=1 pula o que depende do Apache/.htaccess real (CSP, HSTS, /install/ 403, www -> apex);
//                      o `astro preview` não aplica o .htaccess
//   E2E_RELATORIO      arquivo Markdown para o relatório (usado pelo relatorio-semanal.yml)
//   CHROME_PATH        executável do Chrome, se o Playwright não tiver o próprio Chromium
//
// Nunca envia formulário de contato: toda requisição que não seja GET/HEAD é abortada, assim como
// qualquer requisição ao Formspree. As calculadoras só rodam no navegador (requestSubmit não faz
// rede: os scripts delas chamam preventDefault). Se alguma tentar POST, o teste acusa.
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const B = (process.env.BASE_URL || 'https://correalimaadvocacia.com.br').replace(/\/$/, '');
const semServidor = process.env.E2E_SEM_SERVIDOR === '1';
const out = [];
const ok = (teste, c, d = '') => out.push({ teste, ok: !!c, d: String(d).slice(0, 300) });
const tenta = async (teste, fn) => { try { await fn(); } catch (e) { ok(teste, false, e.message.split('\n')[0]); } };
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36 e2e-producao';
const get = (u, opt = {}) => fetch(u, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(30000), ...opt });

// 1) HTTP puro: cabeçalhos de segurança, /install/ bloqueado, www -> apex, sitemap.
await tenta('home responde 200', async () => {
  const r = await get(B + '/');
  ok('home responde 200', r.status === 200, r.status);
  if (!semServidor) {
    const csp = r.headers.get('content-security-policy') || '';
    ok('cabeçalho Content-Security-Policy presente', /default-src 'self'/.test(csp) && /frame-ancestors/.test(csp), csp.slice(0, 120) || 'ausente');
    const hsts = r.headers.get('strict-transport-security') || '';
    ok('cabeçalho Strict-Transport-Security presente (max-age >= 1 ano)', Number((hsts.match(/max-age=(\d+)/) || [])[1] || 0) >= 31536000, hsts || 'ausente');
    ok('cabeçalho X-Content-Type-Options nosniff', (r.headers.get('x-content-type-options') || '') === 'nosniff', r.headers.get('x-content-type-options') || 'ausente');
  }
});
if (!semServidor) {
  await tenta('/install/ bloqueado (403)', async () => {
    const r = await get(B + '/install/', { redirect: 'manual' });
    ok('/install/ bloqueado (403)', r.status === 403, r.status);
  });
  const u = new URL(B);
  if (!u.hostname.startsWith('www.')) {
    await tenta('www redireciona para o domínio sem www (301)', async () => {
      const r = await get(`${u.protocol}//www.${u.host}/`, { redirect: 'manual' });
      ok('www redireciona para o domínio sem www (301)', r.status === 301 && (r.headers.get('location') || '').startsWith(`https://${u.host}/`), `${r.status} ${r.headers.get('location')}`);
    });
  }
}
await tenta('sitemap.xml lista mais de 200 URLs', async () => {
  const r = await get(B + '/sitemap.xml');
  const n = (await r.text()).match(/<loc>/g)?.length || 0;
  ok('sitemap.xml lista mais de 200 URLs', r.status === 200 && n > 200, `${r.status}, ${n} URLs`);
});

// 2) Navegador.
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, userAgent: UA, locale: 'pt-BR' });
const bloqueadas = [];
await ctx.route('**/*', (route) => {
  const req = route.request();
  if (!['GET', 'HEAD'].includes(req.method()) || /formspree\.io/.test(req.url())) {
    bloqueadas.push(`${req.method()} ${req.url()}`);
    return route.abort();
  }
  return route.continue();
});
const p = await ctx.newPage();
p.setDefaultTimeout(20000);
const errs = [];
const avisos = [];
p.on('pageerror', (e) => errs.push(`${p.url()}: ${e}`));
p.on('console', (m) => {
  if (m.type() !== 'error') return;
  const t = m.text();
  if (/Content Security Policy/i.test(t)) avisos.push(`CSP em ${p.url()}: ${t.slice(0, 200)}`);
  else if (!/googletagmanager|google-analytics|clarity|bing\.com|ERR_|Failed to load resource/.test(t)) avisos.push(`${p.url()}: ${t.slice(0, 200)}`);
});
const abre = async (caminho) => { const r = await p.goto(B + caminho, { waitUntil: 'domcontentloaded' }); return r ? r.status() : 0; };
const envia = () => p.$eval('form#f', (f) => f.requestSubmit());

await tenta('home carrega', async () => {
  const s = await abre('/');
  const titulo = await p.title();
  const nome = await p.$eval('meta[property="og:site_name"]', (m) => m.content).catch(() => '');
  ok('home carrega com título, h1 e nome do escritório', s === 200 && titulo.length > 10 && /Corr[êe]a Lima/i.test(nome) && (await p.$$('h1')).length >= 1, `${s} ${titulo} | ${nome}`);
});

// Cinco ferramentas sem dependência de dados externos: o resultado tem de ser exato.
await tenta('ferramenta demurrage', async () => {
  await abre('/ferramentas/calculadora-de-demurrage/');
  await p.fill('[name=dias]', '30'); await p.fill('[name=free]', '7'); await p.fill('[name=qtd]', '2'); await p.fill('[name=cambio]', '5');
  await envia();
  const t = await p.textContent('#total');
  ok('ferramenta demurrage: US$ 7.100,00 = R$ 35.500,00', t.includes('7.100,00') && t.includes('35.500,00'), t);
});
await tenta('ferramenta tributos na importação', async () => {
  await abre('/ferramentas/simulador-de-tributos-na-importacao/');
  await p.fill('[name=fob]', '10.000,00'); await p.fill('[name=frete]', '1000'); await p.fill('[name=seguro]', '100');
  await p.fill('[name=cambio]', '5'); await p.fill('[name=aII]', '14'); await p.fill('[name=aIPI]', '10'); await p.fill('[name=qtd]', '100');
  await envia();
  const t = await p.textContent('#linhas');
  ok('ferramenta tributos na importação: ICMS 16.796,69', t.includes('16.796,69'), t.slice(0, 200));
});
await tenta('ferramenta validador de contêiner', async () => {
  await abre('/ferramentas/validador-de-conteiner/');
  await p.fill('[name=lista]', 'CSQU3054383\nCSQU3054384');
  await envia();
  const t = await p.textContent('#linhas');
  ok('ferramenta validador de contêiner: válido e dígito incorreto', t.includes('Válido') && t.includes('correto 3'), t.slice(0, 200));
});
await tenta('ferramenta cubagem', async () => {
  await abre('/ferramentas/calculadora-de-cubagem/');
  await p.fill('[name=c]', '100'); await p.fill('[name=l]', '100'); await p.fill('[name=a]', '100'); await p.fill('[name=v]', '2'); await p.fill('[name=p]', '150');
  await envia();
  const t = await p.textContent('#m3');
  ok('ferramenta cubagem: 2,000 m³', t.includes('2,000'), t);
});
await tenta('ferramenta atualização de dívida', async () => {
  await abre('/ferramentas/atualizacao-de-divida/');
  await p.fill('[name=valor]', '1.000,00'); await p.fill('[name=inicio]', '2026-01-01'); await p.fill('[name=fim]', '2026-04-01');
  await p.selectOption('[name=indice]', ''); await p.selectOption('[name=juros]', 'simples'); await p.fill('[name=taxa]', '1'); await p.fill('[name=multa]', '2');
  await envia();
  const t = await p.textContent('#total');
  ok('ferramenta atualização de dívida: 1.050,00', t.includes('1.050,00'), t);
});

// Busca interna (Pagefind).
await tenta('busca traz resultados', async () => {
  const s = await abre('/busca/?q=' + encodeURIComponent('drawback'));
  await p.waitForSelector('.pagefind-ui__result-link', { timeout: 20000 }).catch(() => {});
  const links = await p.$$eval('.pagefind-ui__result-link', (as) => as.map((a) => a.getAttribute('href')));
  ok('busca "drawback" traz resultados', s === 200 && links.length > 0 && links.every((h) => h.startsWith('/') && !h.includes('.html')), `${s} ${links.slice(0, 3).join(' ')}`);
  if (links[0]) {
    const r = await get(B + links[0].split('#')[0]);
    ok('1º resultado da busca abre (200)', r.status === 200, `${links[0]} ${r.status}`);
  }
});

// Páginas em inglês e espanhol: índice e a primeira página listada nele.
for (const lang of ['en', 'es']) {
  await tenta(`/${lang}/ carrega`, async () => {
    const s = await abre(`/${lang}/`);
    const htmlLang = await p.$eval('html', (h) => h.lang);
    ok(`/${lang}/ carrega (200, lang=${lang})`, s === 200 && htmlLang.startsWith(lang) && (await p.$$('h1')).length >= 1, `${s} lang=${htmlLang}`);
    const sub = await p.$$eval(`main a[href^="/${lang}/"]`, (as, l) => as.map((a) => a.getAttribute('href')).filter((h) => h !== `/${l}/`), lang);
    if (sub[0]) {
      const s2 = await abre(sub[0]);
      ok(`${sub[0]} carrega (200)`, s2 === 200 && (await p.$$('h1')).length >= 1, s2);
    } else ok(`/${lang}/ tem links para páginas no idioma`, false, 'nenhum link');
  });
}

ok('nenhuma requisição de envio (POST/Formspree) foi tentada', bloqueadas.length === 0, bloqueadas.join(' | '));
ok('sem erros de JavaScript nas páginas', errs.length === 0, errs.join(' | '));
await browser.close();

const falhas = out.filter((x) => !x.ok);
const resumo = { base: B, total: out.length, aprovados: out.length - falhas.length, falhas, avisos };
console.log(JSON.stringify(resumo, null, 1));
if (process.env.E2E_RELATORIO) {
  const md = [
    '## Teste de navegador em produção (e2e)', '',
    `${resumo.aprovados} de ${resumo.total} verificações aprovadas em ${B}.`, '',
    '| Verificação | Situação | Detalhe |', '|---|---|---|',
    ...out.map((x) => `| ${x.teste} | ${x.ok ? 'ok' : '**falhou**'} | ${x.ok ? '' : x.d.replace(/\|/g, '\\|').replace(/\n/g, ' ')} |`),
    '',
    ...(avisos.length ? ['### Avisos do console (não reprovam)', '', ...avisos.slice(0, 20).map((a) => `- ${a.replace(/\n/g, ' ')}`), ''] : []),
  ].join('\n');
  writeFileSync(process.env.E2E_RELATORIO, md + '\n');
}
process.exit(falhas.length ? 1 : 0);
