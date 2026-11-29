// Teste de navegador das calculadoras (desktop e celular). Uso:
//   npm run build && npx astro preview --port 4321 &  node tests/e2e-ferramentas.mjs
// CHROME_PATH aponta o executável do Chrome se o Playwright não tiver o próprio navegador.
import { chromium, devices } from 'playwright';
import { readFile } from 'node:fs/promises';

const B = process.env.BASE_URL || 'http://localhost:4321';
const out = [];
const ok = (n, c, d = '') => out.push({ teste: n, ok: !!c, d });
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});

for (const [nome, ctxOpt] of [['desktop', { viewport: { width: 1366, height: 900 } }], ['mobile', devices['Pixel 7']]]) {
  const ctx = await browser.newContext(ctxOpt);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/googletagmanager|clarity|ERR_TUNNEL_CONNECTION_FAILED|ERR_NAME_NOT_RESOLVED/.test(m.text())) errs.push(m.text()); });

  await p.goto(B + '/ferramentas/calculadora-de-demurrage/');
  await p.fill('[name=dias]', '30'); await p.fill('[name=free]', '7'); await p.fill('[name=qtd]', '2'); await p.fill('[name=cambio]', '5');
  await p.$eval('form#f', (f) => f.requestSubmit());
  const tot = await p.textContent('#total');
  ok(`${nome} demurrage total`, tot.includes('7.100,00') && tot.includes('35.500,00'), tot);
  await p.fill('[name=dias]', ''); await p.fill('[name=inicio]', '2026-03-10'); await p.fill('[name=fim]', '2026-03-01');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} demurrage datas invertidas gera erro`, await p.isVisible('#erros'));
  await p.fill('[name=inicio]', '2026-03-01'); await p.fill('[name=fim]', '2026-03-30');
  await p.$eval('form#f', (f) => f.requestSubmit());
  const resumo = await p.textContent('#resumo');
  ok(`${nome} demurrage por datas (30 dias)`, resumo.startsWith('30 dias'), resumo);
  await p.fill('[name=free]', 'abc'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} demurrage free time inválido gera erro`, await p.isVisible('#erros'));

  await p.goto(B + '/ferramentas/simulador-de-tributos-na-importacao/');
  await p.fill('[name=fob]', '10.000,00'); await p.fill('[name=frete]', '1000'); await p.fill('[name=seguro]', '100');
  await p.fill('[name=cambio]', '5'); await p.fill('[name=aII]', '14'); await p.fill('[name=aIPI]', '10'); await p.fill('[name=qtd]', '100');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} tributos ICMS 16.796,69`, (await p.textContent('#linhas')).includes('16.796,69'));
  await p.fill('[name=fob]', ''); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} tributos FOB vazio gera erro`, await p.isVisible('#erros'));

  await p.goto(B + '/ferramentas/validador-de-conteiner/');
  await p.fill('[name=lista]', 'CSQU3054383\nCSQU3054384\n<img src=x onerror=alert(1)>\nCSQU305438');
  await p.$eval('form#f', (f) => f.requestSubmit());
  const t = await p.textContent('#linhas');
  ok(`${nome} contêiner válido, incorreto, inválido e cálculo do dígito`, t.includes('Válido') && t.includes('correto 3') && t.includes('Formato inválido') && t.includes('Dígito calculado: 3'), t.slice(0, 200));
  ok(`${nome} contêiner não injeta HTML`, (await p.$$('#linhas img')).length === 0);

  await p.goto(B + '/ferramentas/calculadora-de-cubagem/');
  await p.fill('[name=c]', '100'); await p.fill('[name=l]', '100'); await p.fill('[name=a]', '100'); await p.fill('[name=v]', '2'); await p.fill('[name=p]', '150');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} cubagem 2 m³`, (await p.textContent('#m3')).includes('2,000'));

  await p.goto(B + '/ferramentas/atualizacao-de-divida/');
  await p.fill('[name=valor]', '1.000,00'); await p.fill('[name=inicio]', '2026-01-01'); await p.fill('[name=fim]', '2026-04-01');
  await p.selectOption('[name=indice]', ''); await p.selectOption('[name=juros]', 'simples'); await p.fill('[name=taxa]', '1'); await p.fill('[name=multa]', '2');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} dívida: 1.000 + 3% juros + 2% multa = 1.050,00`, (await p.textContent('#total')).includes('1.050,00'), await p.textContent('#total'));
  await p.goto(B + '/ferramentas/calculadora-de-condominio-atrasado/');
  await p.fill('[name=venc]', '2026-01-10'); await p.fill('[name=val]', '500'); await p.fill('[name=fim]', '2026-04-10');
  await p.selectOption('[name=indice]', '');
  await p.$eval('#serie', (b) => b.click());
  ok(`${nome} condomínio gera 3 cotas mensais`, (await p.$$('[data-cota]')).length === 3, String((await p.$$('[data-cota]')).length));
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} condomínio soma total`, await p.isVisible('#res'), await p.textContent('#tt'));
  await p.fill('[name=multa]', '5'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} condomínio recusa multa acima de 2%`, await p.isVisible('#erros'));
  await p.goto(B + '/ferramentas/simulador-de-multas-aduaneiras/');
  await p.fill('[name=va]', '100.000,00'); await p.fill('[name=dif]', '10.000,00');
  await p.$eval('input[value=oficio]', (i) => { i.checked = true; }); await p.$eval('input[value=substitutiva]', (i) => { i.checked = true; });
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} multas: 7.500 + 100.000 = 107.500,00`, (await p.textContent('#total')).includes('107.500,00'), await p.textContent('#total'));
  await p.$eval('input[value=oficio]', (i) => { i.checked = false; }); await p.$eval('input[value=substitutiva]', (i) => { i.checked = false; }); await p.$eval('input[value=informacao]', (i) => { i.checked = true; });
  await p.selectOption('[name=regime]', 'lc227'); await p.fill('[name=va]', '500.000,00');
  await p.$eval('form#f', (f) => f.requestSubmit());
  const t2 = await p.textContent('#total');
  ok(`${nome} multas LC 227 mostra faixa piso/teto`, t2.includes('5.000,00') && t2.includes('10.000,00') && (await p.textContent('#linhas')).includes('em discussão'), t2);
  await p.goto(B + '/ferramentas/calculadora-de-prazos-de-prescricao/');
  await p.selectOption('[name=situacao]', 'condominio'); await p.fill('[name=data]', '2022-01-10'); await p.fill('[name=hoje]', '2026-11-28');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} prescrição condomínio 10/01/2027`, (await p.textContent('#limite')) === '10/01/2027' && (await p.textContent('#status')).includes('43 dia'), await p.textContent('#limite'));
  ok(`${nome} prescrição mostra aviso de interrupção`, (await p.textContent('#notas')).includes('Suspensão e interrupção'));
  await p.selectOption('[name=situacao]', 'cheque');
  ok(`${nome} prescrição cheque mostra campo de praça`, await p.isVisible('[name=praca]'));
  await p.selectOption('[name=praca]', 'outra'); await p.fill('[name=data]', '2026-03-01');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} prescrição cheque outra praça 30/10/2026`, (await p.textContent('#limite')) === '30/10/2026', await p.textContent('#limite'));
  await p.fill('[name=data]', ''); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} prescrição sem data gera erro`, await p.isVisible('#erros'));

  await p.goto(B + '/ferramentas/simulador-de-partilha/');
  await p.selectOption('[name=conjuge]', 'casamento'); await p.selectOption('[name=regime]', 'parcial');
  await p.fill('[name=comuns]', '600.000,00'); await p.fill('[name=particulares]', '300.000,00'); await p.fill('[name=filhos]', '2');
  await p.$eval('form#f', (f) => f.requestSubmit());
  const rp = await p.textContent('#resumo'); const lp = await p.textContent('#linhas');
  ok(`${nome} partilha: meação 300 mil, cônjuge 100 mil, filhos 250 mil`, rp.includes('300.000,00') && rp.includes('100.000,00') && lp.includes('250.000,00'), rp + ' | ' + lp);
  ok(`${nome} partilha mostra controvérsia da comunhão parcial`, (await p.textContent('#avisos')).includes('controvertido'));
  await p.fill('[name=filhos]', '0'); await p.$eval('[name=pai]', (i) => { i.checked = true; }); await p.$eval('[name=mae]', (i) => { i.checked = true; });
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} partilha com pais: 1/3 cada (200.000,00)`, (await p.textContent('#linhas')).includes('200.000,00'), await p.textContent('#linhas'));
  await p.fill('[name=netos]', '<b>x</b>'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} partilha recusa lista inválida sem injetar HTML`, (await p.isVisible('#erros')) && (await p.$$('#erros b')).length === 0);
  await p.fill('[name=netos]', ''); await p.fill('[name=comuns]', ''); await p.fill('[name=particulares]', '');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} partilha sem bens gera erro`, await p.isVisible('#erros'));

  // Armazenagem portuária (FER-006): tabela de exemplo, 20 dias, CIF 200.000.
  await p.goto(B + '/ferramentas/calculadora-de-armazenagem-portuaria/');
  ok(`${nome} armazenagem rotula o exemplo como ilustrativo`, (await p.textContent('.aviso-ex')).includes('Exemplo ilustrativo'));
  await p.fill('[name=entrada]', '2026-11-01'); await p.fill('[name=saida]', '2026-11-20'); await p.fill('[name=valor]', '200.000,00');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} armazenagem 600 + 1.000 + 1.600 = 3.200,00`, (await p.textContent('#total')).includes('3.200,00') && (await p.$$('#linhas tr')).length === 3, await p.textContent('#total'));
  await p.$eval('#add', (b) => b.click());
  ok(`${nome} armazenagem adiciona linha de período`, (await p.$$('[data-per]')).length === 4);
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} armazenagem recusa período vazio`, await p.isVisible('#erros'));
  await p.$$eval('[data-per] button', (bs) => bs[bs.length - 1].click());
  ok(`${nome} armazenagem tira a linha`, (await p.$$('[data-per]')).length === 3);
  await p.fill('[name=saida]', '2026-10-01'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} armazenagem datas invertidas gera erro`, await p.isVisible('#erros'));

  // Parcelamento (FER-018).
  await p.goto(B + '/ferramentas/simulador-de-parcelamento/');
  await p.fill('[name=divida]', '10.000,00'); await p.fill('[name=n]', '12'); await p.fill('[name=taxa]', '1');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} parcelamento Price 12x de 888,49`, (await p.textContent('#total')).includes('888,49') && (await p.$$('#linhas tr')).length === 12, await p.textContent('#total'));
  await p.selectOption('[name=sistema]', 'saldo'); await p.fill('[name=divida]', '12.000,00'); await p.fill('[name=data1]', '2027-01-31');
  await p.$eval('form#f', (f) => f.requestSubmit());
  const lin = await p.textContent('#linhas');
  ok(`${nome} parcelamento juros sobre o saldo 1.120 a 1.010, juros 780`, (await p.textContent('#total')).includes('1.120,00') && (await p.textContent('#total')).includes('1.010,00') && (await p.textContent('#tj')).includes('780,00') && lin.includes('28/02/2027'), await p.textContent('#total'));
  await p.fill('[name=entrada]', '12.000,00'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} parcelamento recusa entrada igual à dívida`, await p.isVisible('#erros'));

  // Comparador de Incoterms (FER-012).
  await p.goto(B + '/ferramentas/comparador-de-incoterms/');
  ok(`${nome} incoterms mostra os 11 termos`, (await p.$$('#tabela tbody tr')).length === 11);
  await p.selectOption('[name=modal]', 'maritimo');
  ok(`${nome} incoterms filtro marítimo deixa 4`, (await p.$$('#tabela tbody tr:not([hidden])')).length === 4 && (await p.textContent('#contagem')).includes('4 de 11'));
  await p.selectOption('[name=modal]', 'todos'); await p.selectOption('[name=transporte]', 'C');
  ok(`${nome} incoterms comprador contrata frete: EXW, FCA, FAS, FOB`, (await p.$$eval('#tabela tbody tr:not([hidden])', (rs) => rs.map((r) => r.dataset.sigla).join())) === 'EXW,FCA,FAS,FOB');
  await p.selectOption('[name=termo]', 'CIF');
  ok(`${nome} incoterms detalha CIF com seguro do vendedor`, (await p.isVisible('#det')) && (await p.textContent('#det')).includes('Vendedor (cobertura mínima'));
  ok(`${nome} incoterms cita a ICC e linka o artigo`, (await p.content()).includes('Incoterms® 2020, ICC') && (await p.$$('a[href="/blog/incoterms-responsabilidade-contratual-importadores/"]')).length > 0);

  // Conversor PTAX (FER-016): a rede do BCB é simulada com page.route no formato do Olinda.
  const pedidas = [];
  await p.route('https://olinda.bcb.gov.br/**', (route) => {
    const u = decodeURIComponent(route.request().url()); pedidas.push(u);
    const val = u.includes("'11-27-2026'")
      ? (u.includes('CotacaoDolarDia') ? [{ cotacaoCompra: 5.5424, cotacaoVenda: 5.543, dataHoraCotacao: '2026-11-27 13:21:50.538' }]
        : [{ paridadeCompra: 1.0965, paridadeVenda: 1.0966, cotacaoCompra: 6.0316, cotacaoVenda: 6.0328, dataHoraCotacao: '2026-11-27 10:10:12.442', tipoBoletim: 'Abertura' }, { paridadeCompra: 1.094, paridadeVenda: 1.0941, cotacaoCompra: 6.0634, cotacaoVenda: 6.0646, dataHoraCotacao: '2026-11-27 13:21:50.538', tipoBoletim: 'Fechamento PTAX' }])
      : [];
    route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ '@odata.context': 'x', value: val }) });
  });
  await p.goto(B + '/ferramentas/conversor-de-cambio-ptax/');
  await p.selectOption('[name=moeda]', 'USD'); await p.fill('[name=data]', '2026-11-27'); await p.fill('[name=valor]', '1.000,00');
  await p.$eval('form#f', (f) => f.requestSubmit());
  await p.waitForSelector('#res:not([hidden])', { timeout: 5000 }).catch(() => {});
  ok(`${nome} PTAX dólar 27/11: compra 5,5424, venda 5,5430, R$ 5.543,00`, (await p.textContent('#pc')) === '5,5424' && (await p.textContent('#pv')) === '5,5430' && (await p.textContent('#linhas')).includes('5.543,00') && pedidas.some((u) => u.includes('CotacaoDolarDia')), await p.textContent('#linhas'));
  await p.selectOption('[name=moeda]', 'EUR'); await p.fill('[name=data]', '2026-11-29');
  await p.$eval('form#f', (f) => f.requestSubmit());
  await p.waitForFunction(() => (document.querySelector('#aviso')?.textContent || '').includes('29/11/2026'), null, { timeout: 5000 }).catch(() => {});
  ok(`${nome} PTAX euro no domingo volta à sexta e avisa; usa o fechamento`, (await p.textContent('#aviso')).includes('27/11/2026') && (await p.textContent('#pv')) === '6,0646' && pedidas.some((u) => u.includes("@moeda='EUR'")), await p.textContent('#aviso'));
  await p.unroute('https://olinda.bcb.gov.br/**');
  // Resposta inválida (sem derrubar a requisição, para não sujar o console): cai no mesmo tratamento de falha.
  await p.route('https://olinda.bcb.gov.br/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<html>fora do ar</html>' }));
  await p.$eval('form#f', (f) => f.requestSubmit());
  await p.waitForSelector('#erros:not([hidden])', { timeout: 5000 }).catch(() => {});
  ok(`${nome} PTAX sem rede mostra erro amigável`, (await p.textContent('#erros')).includes('Não foi possível consultar'));
  await p.unroute('https://olinda.bcb.gov.br/**');

  // Checklists imprimíveis (FER-013/023): marcação salva só no navegador.
  await p.goto(B + '/ferramentas/checklists-imprimiveis/');
  ok(`${nome} checklists: 11 listas`, (await p.$$('[data-lista]')).length === 11);
  ok(`${nome} checklists: lista do auto aduaneiro traz 20 dias úteis`, (await p.textContent('#auto')).includes('20 dias úteis'));
  await p.$eval('#demurrage input[data-item=bl]', (i) => i.click());
  await p.$eval('#avaria input[data-item=vistoria]', (i) => i.click());
  ok(`${nome} checklists conta marcados`, (await p.textContent('#demurrage [data-conta]')) === '1');
  await p.reload();
  ok(`${nome} checklists recupera marcação do localStorage`, (await p.$eval('#demurrage input[data-item=bl]', (i) => i.checked)) && (await p.$eval('#avaria input[data-item=vistoria]', (i) => i.checked)) && (await p.evaluate(() => localStorage.getItem('clc-checklists-v1') || '')).includes('vistoria'));
  await p.$eval('[data-limpar=demurrage]', (b) => b.click());
  ok(`${nome} checklists limpa só a lista escolhida`, !(await p.$eval('#demurrage input[data-item=bl]', (i) => i.checked)) && (await p.$eval('#avaria input[data-item=vistoria]', (i) => i.checked)));
  await p.evaluate(() => { window.print = () => { window.__impresso = [...document.querySelectorAll('[data-lista]')].filter((s) => !s.classList.contains('ck-fora')).map((s) => s.id); }; });
  await p.$eval('[data-imprimir=avaria]', (b) => b.click());
  ok(`${nome} checklists imprime só a lista escolhida`, (await p.evaluate(() => (window.__impresso || []).join())) === 'avaria');
  await p.emulateMedia({ media: 'print' });
  ok(`${nome} checklists esconde botões na impressão`, !(await p.isVisible('[data-imprimir=avaria]')) && (await p.isVisible('#avaria .ck')));
  await p.emulateMedia({ media: 'screen' });
  // ITCMD SP (FER-008).
  await p.goto(B + '/ferramentas/calculadora-de-itcmd-sp/');
  ok(`${nome} ITCMD mostra aviso da EC 132 e a situação em SP`, (await p.textContent('.aviso-ec')).includes('Emenda Constitucional 132') && (await p.textContent('.aviso-ec')).includes('4%'));
  await p.fill('[name=data]', '2026-01-01'); await p.fill('[name=outrosImoveis]', '800.000,00'); await p.fill('[name=qtdOutrosImoveis]', '1'); await p.fill('[name=outrosBens]', '200.000,00'); await p.fill('[name=pedido]', '2026-07-01');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} ITCMD 4% de 1.000.000 + multa 20% = 48.000,00`, (await p.textContent('#total')).includes('48.000,00') && (await p.textContent('#resumo')).includes('38,42'), await p.textContent('#total'));
  await p.fill('[name=residencia]', '190.000,00'); await p.$eval('[name=residenciaCondicoes]', (i) => { i.checked = true; });
  await p.fill('[name=outrosImoveis]', ''); await p.fill('[name=qtdOutrosImoveis]', ''); await p.fill('[name=outrosBens]', ''); await p.fill('[name=pedido]', '');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} ITCMD residência até 5.000 UFESPs isenta`, (await p.textContent('#total')) === 'R$ 0,00' && (await p.textContent('#linhas')).includes('Isento'), await p.textContent('#linhas'));
  await p.$eval('input[name=tipo][value=doacao]', (i) => { i.checked = true; i.dispatchEvent(new Event('change', { bubbles: true })); });
  ok(`${nome} ITCMD troca para doação`, (await p.isVisible('[name=valorDoacao]')) && !(await p.isVisible('[name=residencia]')));
  await p.fill('[name=valorDoacao]', '110.000,00'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} ITCMD doação 110.000 = 4.400,00`, (await p.textContent('#total')).includes('4.400,00'), await p.textContent('#total'));
  await p.fill('[name=data]', '2019-05-01'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} ITCMD ano sem UFESP pede o valor`, (await p.isVisible('#erros')) && (await p.textContent('#erros')).includes('UFESP'));
  ok(`${nome} ITCMD linka VGBL/PGBL e partilha`, (await p.$$('a[href="/blog/vgbl-pgbl-inventario-itcmd-sao-paulo/"]')).length > 0 && (await p.$$('a[href="/ferramentas/simulador-de-partilha/"]')).length > 0);

  // Custos do inventário (FER-022).
  await p.goto(B + '/ferramentas/estimador-de-custos-de-inventario/');
  ok(`${nome} custos diz que não informa honorários`, (await p.textContent('.lead')).includes('não informa honorários'));
  await p.fill('[name=baseItcmd]', '800.000,00'); await p.fill('[name=obito]', '2026-06-01'); await p.fill('[name=emolumentos]', '8.000,00'); await p.fill('[name=certQtd]', '10'); await p.fill('[name=certUnit]', '50');
  ok(`${nome} custos esconde campos do exterior`, !(await p.isVisible('[name=tradPag]')));
  await p.$eval('[name=exterior]', (i) => i.click());
  await p.fill('[name=apoQtd]', '3'); await p.fill('[name=apoUnit]', '500'); await p.fill('[name=tradPag]', '10'); await p.fill('[name=tradUnit]', '100');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} custos 32.000 + 8.000 + 500 + 1.000 + 1.500 = 43.000,00`, (await p.textContent('#total')).includes('43.000,00') && (await p.$$('#grupos tr')).length === 4, await p.textContent('#total'));
  await p.fill('[name=certQtd]', '1,5'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} custos recusa quantidade fracionada`, await p.isVisible('#erros'));

  // Rescisão, visão do empregador (FER-014).
  await p.goto(B + '/ferramentas/calculadora-de-verbas-rescisorias-empregador/');
  await p.selectOption('[name=modalidade]', 'sem-justa-causa'); await p.fill('[name=admissao]', '2023-01-02'); await p.fill('[name=desligamento]', '2026-06-15'); await p.fill('[name=salario]', '3.000,00'); await p.fill('[name=saldoFgts]', '10.000,00');
  await p.$eval('form#f', (f) => f.requestSubmit());
  const rl = await p.textContent('#linhas');
  ok(`${nome} rescisão: aviso 39 dias 3.900, multa 40% 4.104,00`, rl.includes('3.900,00') && rl.includes('4.104,00') && (await p.textContent('#resumo')).includes('24/07/2026'), rl.slice(0, 300));
  ok(`${nome} rescisão avisa que não calcula INSS/IRRF`, (await p.textContent('#resumo')).includes('Sem INSS e IRRF'));
  await p.selectOption('[name=modalidade]', 'acordo'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} rescisão acordo: aviso 1.950 e multa 20%`, (await p.textContent('#linhas')).includes('1.950,00') && (await p.textContent('#linhas')).includes('20%'));
  await p.selectOption('[name=modalidade]', 'pedido');
  ok(`${nome} rescisão pedido mostra desconto do aviso e esconde o tipo de aviso`, (await p.isVisible('[name=descontarAviso]')) && !(await p.isVisible('[name=aviso]')));
  await p.$eval('[name=descontarAviso]', (i) => { i.checked = true; }); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} rescisão pedido desconta 30 dias e sem multa`, (await p.textContent('#linhas')).includes('− R$ 3.000,00') && !(await p.textContent('#linhas')).includes('Multa do FGTS'));
  await p.selectOption('[name=modalidade]', 'justa-causa'); await p.fill('[name=feriasVencidas]', '1'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} rescisão justa causa sem 13º proporcional`, !(await p.textContent('#linhas')).includes('13º') && (await p.textContent('#linhas')).includes('Férias vencidas'));
  await p.fill('[name=desligamento]', '2022-01-01'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} rescisão datas invertidas gera erro`, await p.isVisible('#erros'));

  // Consulta NCM (FER-015): primeiro o arquivo publicado (estado "não carregado" ou tabela), depois uma amostra simulada.
  await p.goto(B + '/ferramentas/consulta-ncm/');
  await p.waitForFunction(() => !!document.querySelector('#meta')?.dataset.estado, null, { timeout: 5000 }).catch(() => {});
  const est = await p.$eval('#meta', (m) => m.dataset.estado);
  ok(`${nome} NCM trata o arquivo publicado (${est})`, est === 'vazio' ? (await p.textContent('#meta')).includes('ainda não foi carregada') : est === 'pronto', await p.textContent('#meta'));
  if (est === 'vazio') { await p.fill('[name=q]', 'cavalo'); await p.$eval('form#f', (f) => f.requestSubmit()); ok(`${nome} NCM sem tabela avisa na busca`, (await p.isVisible('#erros')) && !(await p.isVisible('#res'))); }
  await p.route('**/dados/ncm.json', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ estado: 'carregado', fonte: 'x', url: 'x', vigencia: 'Vigente em 28/11/2026', ato: 'Resolução Gecex nº 926/2026', baixadoEm: '2026-11-28', total: 6, itens: [['01', 'Animais vivos.'], ['01.01', 'Cavalos, asininos e muares, vivos.'], ['0101.2', '- Cavalos:'], ['0101.21.00', '-- Reprodutores de raça pura'], ['0101.29.00', '-- Outros'], ['0102.21.10', '<img src=x onerror=alert(1)> Prenhes']] }) }));
  await p.goto(B + '/ferramentas/consulta-ncm/');
  await p.waitForFunction(() => document.querySelector('#meta')?.dataset.estado === 'pronto', null, { timeout: 5000 }).catch(() => {});
  ok(`${nome} NCM mostra data e ato da tabela`, (await p.textContent('#meta')).includes('Vigente em 28/11/2026') && (await p.textContent('#meta')).includes('926/2026'));
  await p.fill('[name=q]', 'cavalos RACA'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} NCM busca por texto sem acento acha 0101.21.00 com hierarquia`, (await p.$$eval('#lista li', (ls) => ls.map((l) => l.dataset.ncm).join())) === '0101.21.00' && (await p.textContent('#lista')).includes('Animais vivos'));
  await p.fill('[name=q]', '0101'); await p.$eval('[name=itens]', (i) => { i.checked = true; }); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} NCM busca por código, só 8 dígitos`, (await p.$$('#lista li')).length === 2);
  await p.fill('[name=q]', '0102'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} NCM não injeta HTML da tabela`, (await p.$$('#lista img')).length === 0 && (await p.textContent('#lista')).includes('<img'));
  ok(`${nome} NCM avisa sobre RGI e consulta formal`, (await p.textContent('.calc-info')).includes('Regras Gerais de Interpretação') && (await p.textContent('.calc-info')).includes('consulta formal'));
  await p.unroute('**/dados/ncm.json');

  // AUDX-018: cronologia, modalidades, estadia de caminhão e multa contratual.
  await p.goto(B + '/ferramentas/cronologia-da-importacao/');
  for (const [n, v] of [['embarque', '2026-10-01'], ['chegada', '2026-10-31'], ['presenca', '2026-11-01'], ['registro', '2026-11-03'], ['parametrizacao', '2026-11-04'], ['desembaraco', '2026-11-10'], ['retirada', '2026-11-12'], ['devolucao', '2026-11-20'], ['hoje', '2026-11-28']]) await p.fill(`[name=${n}]`, v);
  await p.fill('[name=free]', '14'); await p.fill('[name=periodo]', '7');
  await p.$eval('form#f', (f) => f.requestSubmit());
  const cf = await p.textContent('#free-res');
  ok(`${nome} cronologia: free time até 13/11 e 7 dias além`, cf.includes('13/11/2026') && cf.includes('7 dia(s) além'), cf);
  const ar = await p.textContent('#arm-res');
  ok(`${nome} cronologia: 12 dias de armazenagem em 2 períodos`, ar.includes('12 dias') && ar.includes('2 período'), ar);
  ok(`${nome} cronologia: registro ao desembaraço 7 dias e 8 marcos`, (await p.textContent('#linhas')).includes('Do registro ao desembaraço7') && (await p.$$('#linha li')).length === 8, await p.textContent('#linhas'));
  await p.fill('[name=registro]', '2026-10-20'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} cronologia: registro antes da chegada gera aviso`, (await p.textContent('#avisos')).includes('registro antecipado'));
  for (const n of ['embarque', 'chegada', 'presenca', 'registro', 'parametrizacao', 'desembaraco', 'retirada', 'devolucao']) await p.fill(`[name=${n}]`, '');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} cronologia: sem datas gera erro`, await p.isVisible('#erros'));

  await p.goto(B + '/ferramentas/comparador-de-modalidades-de-importacao/');
  ok(`${nome} modalidades: tabela com 3 modalidades`, (await p.$$('#tabela thead th[data-col]')).length === 3 && (await p.$$('#tabela tbody tr')).length >= 8);
  await p.selectOption('[name=paraQuem]', 'terceiro'); await p.selectOption('[name=quemCompra]', 'importador'); await p.selectOption('[name=recursos]', 'importador');
  ok(`${nome} modalidades: indica encomenda e destaca a coluna`, (await p.textContent('#mod')) === 'Por encomenda' && (await p.$$('#tabela td.destaque[data-col=encomenda]')).length > 0, await p.textContent('#mod'));
  await p.selectOption('[name=recursos]', 'terceiro');
  ok(`${nome} modalidades: recursos de terceiro indica conta e ordem`, (await p.textContent('#mod')) === 'Por conta e ordem de terceiro');
  ok(`${nome} modalidades: cita IN RFB 1.861/2018 e marca as INs antigas como revogadas`, (await p.textContent('.calc-info')).includes('1.861/2018') && (await p.textContent('.calc-info')).includes('revogadas'));

  await p.goto(B + '/ferramentas/calculadora-de-estadia-de-caminhao/');
  await p.fill('[name=chegada]', '2026-11-28T06:00'); await p.fill('[name=saida]', '2026-11-28T14:10'); await p.fill('[name=cap]', '30');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} estadia: 4 h × 30 t × 1,38 = 165,60`, (await p.textContent('#total')).includes('165,60') && (await p.textContent('#aviso')).includes('INPC'), await p.textContent('#total'));
  await p.fill('[name=valor]', '2'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} estadia: valor informado pelo usuário (240,00)`, (await p.textContent('#total')).includes('240,00'), await p.textContent('#total'));
  await p.fill('[name=saida]', '2026-11-28T05:00'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} estadia: saída antes da chegada gera erro`, await p.isVisible('#erros'));

  // FER-020: piso mínimo de frete (Portaria SUROC 22/2026).
  await p.goto(B + '/ferramentas/consulta-de-piso-minimo-de-frete/');
  await p.selectOption('[name=tipo]', 'granel-solido'); await p.fill('[name=eixos]', '5'); await p.fill('[name=distancia]', '500');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} piso frete: 500 km × 6,8548 + 664,83 = 4.092,23`, (await p.textContent('#total')).includes('4.092,23') && (await p.textContent('#aviso')).includes('SUROC'), await p.textContent('#total'));
  await p.fill('[name=contratado]', '4.000,00'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} piso frete: contratado 92,23 abaixo do piso`, (await p.textContent('#aviso')).includes('92,23'), await p.textContent('#aviso'));
  await p.fill('[name=contratado]', ''); await p.selectOption('[name=tipo]', 'conteinerizada'); await p.fill('[name=eixos]', '2');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} piso frete: célula em branco da norma gera erro`, (await p.isVisible('#erros')) && (await p.textContent('#erros')).includes('em branco'));
  await p.fill('[name=eixos]', '8'); await p.selectOption('[name=contratacao]', 'tracao'); await p.fill('[name=retorno]', '500');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} piso frete: 8 eixos usa 7 (Tabela B) e mostra retorno vazio`, (await p.textContent('#linhas')).includes('Tabela B') && (await p.textContent('#linhas')).includes('informados 8') && (await p.textContent('#linhas')).includes('92%'), await p.textContent('#linhas'));

  await p.goto(B + '/ferramentas/calculadora-de-multa-contratual/');
  await p.fill('[name=obrig]', '10.000,00'); await p.selectOption('[name=modo]', 'periodica');
  ok(`${nome} multa: campos do atraso aparecem`, (await p.isVisible('[name=periodos]')) && !(await p.isVisible('[name=fixo]')));
  await p.fill('[name=pct]', '1'); await p.fill('[name=periodos]', '150');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} multa: 15.000 passa do limite de 10.000 (art. 412)`, (await p.textContent('#total')).includes('15.000,00') && (await p.textContent('#tag')).includes('Acima') && (await p.textContent('#linhas')).includes('5.000,00'), await p.textContent('#total'));
  await p.selectOption('[name=modo]', 'percentual'); await p.fill('[name=pct]', '10'); await p.fill('[name=cumprido]', '60');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} multa: 10% dentro do limite e referência do art. 413`, (await p.textContent('#total')).includes('1.000,00') && (await p.textContent('#tag')).includes('Dentro') && (await p.textContent('#reducao')).includes('400,00'), await p.textContent('#reducao'));
  await p.fill('[name=obrig]', ''); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} multa: sem obrigação gera erro`, await p.isVisible('#erros'));

  // FER-017: inventário em cartório (Res. CNJ 35/2007 com as Res. 571/2024 e 695/2026).
  await p.goto(B + '/ferramentas/inventario-em-cartorio/');
  const marca = async (pares) => { for (const [n, v] of pares) await p.check(`input[name=${n}][value="${v}"]`); await p.$eval('form#quiz', (f) => f.requestSubmit()); };
  ok(`${nome} cartório: perguntas do testamento escondidas no início`, !(await p.isVisible('#fs-testamento')));
  await marca([['consenso', 'sim'], ['incapaz', 'nao'], ['testamento', 'nao'], ['uniao', 'nao'], ['exterior', 'nao']]);
  ok(`${nome} cartório: caso simples dá via extrajudicial e nota da Res. 695`, (await p.textContent('#rtag')).includes('extrajudicial') && (await p.textContent('#ritcmd')).includes('695/2026') && (await p.$$('#rpassos li')).length >= 3, await p.textContent('#rtag'));
  await marca([['incapaz', 'sim']]);
  ok(`${nome} cartório: menor dá condições (parte ideal e MP)`, (await p.textContent('#rtag')).includes('condições') && (await p.textContent('#rbody')).includes('Ministério Público'), await p.textContent('#rtag'));
  await p.check('input[name=testamento][value="sim"]');
  ok(`${nome} cartório: testamento mostra as perguntas extras`, await p.isVisible('#fs-testamento'));
  await p.$eval('form#quiz', (f) => f.requestSubmit());
  ok(`${nome} cartório: testamento sem responder as extras gera erro`, (await p.isVisible('#erros')) && (await p.textContent('#erros')).includes('testamento'));
  await marca([['sentenca', 'nao'], ['irrevogavel', 'nao']]);
  ok(`${nome} cartório: testamento sem sentença pede etapa judicial antes`, (await p.textContent('#rtag')).includes('Etapa judicial') && (await p.textContent('#rbody')).includes('12-B, II'), await p.textContent('#rtag'));
  await marca([['sentenca', 'sim'], ['irrevogavel', 'sim']]);
  ok(`${nome} cartório: testamento que reconhece filho dá via judicial`, (await p.textContent('#rtag')).includes('judicial') && (await p.textContent('#ritcmd')) === '', await p.textContent('#rtag'));
  await marca([['irrevogavel', 'nao'], ['incapaz', 'nao'], ['testamento', 'nao'], ['uniao', 'controversa']]);
  ok(`${nome} cartório: união estável não reconhecida dá via judicial`, (await p.textContent('#rtag')).includes('judicial') && (await p.textContent('#rbody')).includes('art. 18'));
  await marca([['uniao', 'nao'], ['exterior', 'sim']]);
  ok(`${nome} cartório: bens no exterior citam o art. 29`, (await p.textContent('#rbody')).includes('art. 29'));
  const ldInv = await p.$$eval('script[type="application/ld+json"]', (s) => s.map((x) => x.textContent).join(''));
  ok(`${nome} cartório: JSON-LD com autor Organization e dateModified`, ldInv.includes('"Equipe Corrêa Lima Advocacia"') && !ldInv.includes('"Person"') && ldInv.includes('"dateModified"'));
  ok(`${nome} cartório: fontes oficiais listadas`, (await p.$$('.info a[href*="atos.cnj.jus.br/atos/detalhar/7010"]')).length === 1 && (await p.$$('.info a[href*="l13105"]')).length === 1);
  await p.goto(B + '/ferramentas/checklist-documentos-inventario/');
  const ldChk = await p.$$eval('script[type="application/ld+json"]', (s) => s.map((x) => x.textContent).join(''));
  const txtChk = await p.textContent('main');
  ok(`${nome} checklist inventário: itens de testamento e CCIR, autor Organization`, txtChk.includes('CCIR') && txtChk.includes('abertura e cumprimento') && ldChk.includes('"Equipe Corrêa Lima Advocacia"') && !ldChk.includes('"Person"'));

  // FER-025: comparador de regimes aduaneiros especiais.
  await p.goto(B + '/ferramentas/comparador-de-regimes-aduaneiros-especiais/');
  ok(`${nome} regimes: seis linhas na tabela`, (await p.$$('#tabela tbody tr')).length === 6);
  await p.selectOption('[name=objetivo]', 'exportar');
  ok(`${nome} regimes: filtro exportar deixa drawback e RECOF`, (await p.$$eval('#tabela tbody tr:not([hidden])', (rs) => rs.map((r) => r.dataset.regime).join())) === 'drawback-suspensao,drawback-isencao,recof' && (await p.textContent('#contagem')).includes('3 de 6'));
  await p.selectOption('[name=objetivo]', '');
  ok(`${nome} regimes: linka os artigos e cita as fontes oficiais`, (await p.$$('a[href="/blog/entreposto-aduaneiro-importacao-quando-compensa/"]')).length > 0 && (await p.$$('.calc-info a[href*="l11945"]')).length === 1 && (await p.$$('.calc-info a[href*="resolucao-gecex-no-512"]')).length === 1);
  const ldReg = await p.$$eval('script[type="application/ld+json"]', (s) => s.map((x) => x.textContent).join(''));
  ok(`${nome} regimes: JSON-LD com autor Organization`, ldReg.includes('"Equipe Corrêa Lima Advocacia"') && !ldReg.includes('"Person"'));

  // FER-028: conversor de unidades logísticas.
  await p.goto(B + '/ferramentas/conversor-de-unidades-logisticas/');
  await p.fill('[name=valor]', '1.000'); await p.selectOption('[name=de]', 'kg');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} conversor: 1.000 kg = 1 t e 2.204,622622 lb`, (await p.textContent('[data-unidade=t]')).includes('1') && (await p.textContent('[data-unidade=lb]')).includes('2.204,622622'), await p.textContent('#linhas'));
  await p.selectOption('[name=grandeza]', 'temperatura');
  ok(`${nome} conversor: troca as unidades ao trocar a grandeza`, (await p.$$eval('[name=de] option', (os) => os.map((o) => o.value).join())) === 'C,F');
  await p.fill('[name=valor]', '-18'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} conversor: −18 °C = −0,4 °F`, (await p.textContent('[data-unidade=F]')).includes('-0,4'), await p.textContent('#linhas'));
  await p.fill('[name=valor]', '<b>x</b>'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} conversor: valor inválido gera erro sem injetar HTML`, (await p.isVisible('#erros')) && (await p.$$('#erros b')).length === 0);
  await p.goto(B + '/ferramentas/checklists-imprimiveis/');
  ok(`${nome} checklists: listas de exportação e DU-E`, (await p.$$('#exportacao-documentos input[data-item]')).length > 5 && (await p.textContent('#exportacao-due')).includes('IN RFB 1.702/2017, art. 58'));

  // FER-032: organizador de bens do inventário (só no navegador; guardar é opcional).
  const CH_ORG = 'clc-organizador-bens-v1';
  await p.goto(B + '/ferramentas/organizador-de-bens-do-inventario/');
  await p.evaluate((k) => localStorage.removeItem(k), CH_ORG);
  await p.reload();
  const addItem = async (cat, desc, valor, pct = '') => { await p.selectOption('#f [name=categoria]', cat); await p.fill('#f [name=descricao]', desc); await p.fill('#f [name=valor]', valor); await p.fill('#f [name=percentual]', pct); await p.$eval('form#f', (f) => f.requestSubmit()); };
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} organizador: sem tipo e descrição gera erro`, (await p.isVisible('#erros')) && (await p.textContent('#erros')).includes('Escolha o tipo'));
  await addItem('imovel', 'Apartamento <img src=x onerror=alert(1)>', '400.000,00', '50');
  await addItem('veiculo', 'Carro', '60.000');
  await addItem('previdencia', 'VGBL', '100.000,00');
  await addItem('divida', 'Financiamento', '20.000,00');
  ok(`${nome} organizador: totais (bens 260.000, dívidas 20.000, saldo 240.000, VGBL fora)`, (await p.textContent('#t-bens')).includes('260.000,00') && (await p.textContent('#t-saldo')).includes('240.000,00') && (await p.textContent('#t-aver')).includes('100.000,00'), await p.textContent('#t-saldo'));
  ok(`${nome} organizador: descrição não injeta HTML`, (await p.$$('#linhas img')).length === 0 && (await p.textContent('#linhas')).includes('<img'));
  ok(`${nome} organizador: não guarda sem pedir`, (await p.evaluate((k) => localStorage.getItem(k), CH_ORG)) === null);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#csv')]);
  const fsP = await import('node:fs/promises');
  const csvTxt = await fsP.readFile(await dl.path(), 'utf8');
  ok(`${nome} organizador: CSV baixado com totais`, dl.suggestedFilename() === 'bens-do-inventario.csv' && csvTxt.includes('Saldo estimado') && csvTxt.includes('240000,00'), csvTxt.slice(0, 120));
  await p.check('#guardar');
  ok(`${nome} organizador: guarda no navegador quando marcado`, ((await p.evaluate((k) => localStorage.getItem(k), CH_ORG)) || '').includes('Financiamento'));
  await p.reload();
  ok(`${nome} organizador: recupera a lista guardada`, (await p.$$('#linhas tr')).length === 4 && (await p.isChecked('#guardar')));
  await p.click('#linhas [data-rm="1"]');
  ok(`${nome} organizador: remove item`, (await p.$$('#linhas tr')).length === 3 && (await p.textContent('#t-bens')).includes('200.000,00'));
  p.once('dialog', (d) => d.accept());
  await p.click('#apagar');
  ok(`${nome} organizador: apagar limpa lista e armazenamento`, (await p.$$('#linhas tr')).length === 0 && (await p.evaluate((k) => localStorage.getItem(k), CH_ORG)) === null && !(await p.isChecked('#guardar')));
  const ldOrg = await p.$$eval('script[type="application/ld+json"]', (s) => s.map((x) => x.textContent).join(''));
  ok(`${nome} organizador: autor Equipe e aviso de que nada é enviado`, ldOrg.includes('"Equipe Corrêa Lima Advocacia"') && !ldOrg.includes('"Person"') && (await p.textContent('.calc-meta')).includes('nada do que você digita é enviado'));

  // FER-033: checklist do herdeiro no exterior.
  const CH_EXT = 'clc-herdeiro-exterior-v1';
  await p.goto(B + '/ferramentas/checklist-herdeiro-no-exterior/');
  await p.evaluate((k) => localStorage.removeItem(k), CH_EXT);
  await p.reload();
  const txtExt = await p.textContent('main');
  ok(`${nome} herdeiro exterior: 6 grupos e normas atuais (Prov. 149/2023, Decreto 8.660, Res. 228)`, (await p.$$('[data-lista]')).length === 6 && txtExt.includes('Provimento CNJ 149/2023, art. 286') && txtExt.includes('Decreto 8.660/2016') && txtExt.includes('Res. CNJ 228/2016') && txtExt.includes('revogado pelo Provimento CNJ 149/2023'));
  await p.$eval('input[data-item="cpf:cpf-ativo"]', (i) => i.click());
  await p.$eval('input[data-item="apostila:ap-emitir"]', (i) => i.click());
  ok(`${nome} herdeiro exterior: conta marcados`, (await p.textContent('#conta-total')) === '2');
  await p.reload();
  ok(`${nome} herdeiro exterior: recupera marcações`, (await p.isChecked('input[data-item="cpf:cpf-ativo"]')) && (await p.textContent('#conta-total')) === '2');
  await p.click('#limpar');
  ok(`${nome} herdeiro exterior: limpa marcações`, (await p.textContent('#conta-total')) === '0' && (await p.evaluate((k) => localStorage.getItem(k), CH_EXT)) === null);
  await p.emulateMedia({ media: 'print' });
  ok(`${nome} herdeiro exterior: impressão esconde botões e mostra a lista`, !(await p.isVisible('#limpar')) && (await p.isVisible('#procuracao .ck')));
  await p.emulateMedia({ media: 'screen' });

  // FER-035: fluxogramas acessíveis (listas ordenadas, sem imagem).
  await p.goto(B + '/ferramentas/fluxogramas-de-procedimentos-internacionais/');
  const fx = await p.evaluate(() => [...document.querySelectorAll('section.fx')].map((s) => ({ id: s.id, h2: !!s.querySelector('h2'), passos: s.querySelectorAll('ol.fx-passos > li').length, semBase: [...s.querySelectorAll('ol.fx-passos > li')].filter((li) => !li.querySelector('.fx-base') || !li.querySelector('h3, h4')).length })));
  ok(`${nome} fluxos: 3 fluxogramas em listas ordenadas, toda etapa com título e base legal`, fx.map((x) => x.id).join() === 'homologacao,rogatoria,auxilio' && fx.every((x) => x.h2 && x.passos >= 3 && x.semBase === 0), JSON.stringify(fx));
  ok(`${nome} fluxos: sem imagens no conteúdo e bases citadas`, (await p.$$('main .fx img, main .fx svg')).length === 0 && (await p.textContent('#homologacao')).includes('CPC, art. 963') && (await p.textContent('#auxilio')).includes('CPC, art. 28') && (await p.textContent('#rogatoria')).includes('CPC, art. 36'));

  // FER-029: comparador de procedimentos de cobrança.
  await p.goto(B + '/ferramentas/comparador-de-procedimentos-de-cobranca/');
  ok(`${nome} cobrança: tabela com 4 procedimentos`, (await p.$$('#tabela thead th[data-col]')).length === 4 && (await p.$$('#tabela tbody tr')).length >= 6);
  ok(`${nome} cobrança: só a 1ª pergunta aparece no início`, !(await p.isVisible('[name=titulo]')) && !(await p.isVisible('#res')));
  await p.selectOption('[name=sentenca]', 'sim');
  ok(`${nome} cobrança: sentença indica cumprimento`, (await p.textContent('#proc')) === 'Cumprimento de sentença' && (await p.$$('#tabela td.destaque[data-col=cumprimento]')).length > 0);
  await p.selectOption('[name=sentenca]', 'nao');
  ok(`${nome} cobrança: sem sentença pergunta do título`, (await p.isVisible('[name=titulo]')) && !(await p.isVisible('#res')));
  await p.selectOption('[name=titulo]', 'sim');
  ok(`${nome} cobrança: título indica execução (art. 784)`, (await p.textContent('#proc')) === 'Execução de título extrajudicial' && (await p.textContent('#motivo')).includes('art. 784'));
  await p.selectOption('[name=titulo]', 'nao'); await p.selectOption('[name=provaEscrita]', 'sim');
  ok(`${nome} cobrança: prova escrita indica monitória`, (await p.textContent('#proc')) === 'Ação monitória' && (await p.$$('#tabela td.destaque[data-col=monitoria]')).length > 0);
  await p.selectOption('[name=provaEscrita]', 'nao');
  ok(`${nome} cobrança: sem prova indica procedimento comum`, (await p.textContent('#proc')).includes('procedimento comum') && (await p.$$('#tabela td.destaque')).length === 0);
  ok(`${nome} cobrança: cita Lei 9.492/1997 e linka monitória`, (await p.textContent('.calc-info')).includes('9.492/1997') && (await p.$$('a[href="/blog/acao-monitoria-como-funciona-prazos-embargos/"]')).length > 0);

  // FER-030: checklists empresariais.
  await p.goto(B + '/ferramentas/checklists-empresariais/');
  ok(`${nome} checklists empresariais: 2 listas, compliance com 17 itens`, (await p.$$('[data-lista]')).length === 2 && (await p.$$('#compliance input[data-item]')).length === 17);
  ok(`${nome} checklists empresariais: cita art. 412, MP 2.200-2 e art. 57, XV`, (await p.textContent('#contrato')).includes('arts. 412 e 413') && (await p.textContent('#contrato')).includes('MP 2.200-2/2001') && (await p.textContent('#compliance')).includes('art. 57, XV'));
  await p.$eval('#contrato input[data-item=foro]', (i) => i.click());
  await p.reload();
  ok(`${nome} checklists empresariais: marcação salva em chave própria`, (await p.$eval('#contrato input[data-item=foro]', (i) => i.checked)) && (await p.evaluate(() => localStorage.getItem('clc-checklists-empresariais-v1') || '')).includes('foro') && (await p.textContent('#contrato [data-conta]')) === '1');
  await p.evaluate(() => { window.print = () => { window.__impresso = [...document.querySelectorAll('[data-lista]')].filter((s) => !s.classList.contains('ck-fora')).map((s) => s.id); }; });
  await p.$eval('[data-imprimir=compliance]', (b) => b.click());
  ok(`${nome} checklists empresariais: imprime só a lista escolhida`, (await p.evaluate(() => (window.__impresso || []).join())) === 'compliance');

  // FER-031: organizador de obrigações contratuais.
  await p.goto(B + '/ferramentas/organizador-de-obrigacoes-contratuais/');
  await p.$eval('#limpar', (b) => b.click());
  await p.fill('[data-ob] [name=descricao]', 'Entrega final <b>x</b>'); await p.fill('[data-ob] [name=vencimento]', '2027-03-01');
  await p.$eval('#add', (b) => b.click());
  const ob2 = (await p.$$('[data-ob]'))[1];
  await (await ob2.$('[name=descricao]')).fill('Parcela'); await (await ob2.$('[name=vencimento]')).fill('2026-10-31');
  await (await ob2.$('[name=repetir]')).selectOption('mensal'); await (await ob2.$('[name=vezes]')).fill('3');
  await p.fill('[name=hoje]', '2026-11-29');
  await p.$eval('form#f', (f) => f.requestSubmit());
  const datasOb = await p.$$eval('#linhas tr td:first-child', (t) => t.map((x) => x.textContent).join());
  ok(`${nome} obrigações: 4 vencimentos em ordem, fim de mês ajustado`, datasOb === '31/10/2026,30/11/2026,31/12/2026,01/03/2027', datasOb);
  ok(`${nome} obrigações: situação vencida e próxima`, (await p.$$eval('#linhas tr', (t) => t.map((x) => x.dataset.sit).join())) === 'vencida,proxima,futura,futura' && (await p.textContent('#resumo')).startsWith('1 vencida'));
  ok(`${nome} obrigações: não injeta HTML`, (await p.$$('#linhas b')).length === 0 && (await p.textContent('#linhas')).includes('<b>x</b>'));
  const [dlIcs] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), p.$eval('#ics', (b) => b.click())]);
  const icsTxt = await readFile(await dlIcs.path(), 'utf8');
  ok(`${nome} obrigações: baixa .ics com 4 eventos`, dlIcs.suggestedFilename() === 'obrigacoes-contratuais.ics' && (icsTxt.match(/BEGIN:VEVENT/g) || []).length === 4 && icsTxt.includes('DTSTART;VALUE=DATE:20261130'));
  const [dl2] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), p.$eval('#csv', (b) => b.click())]);
  const csvOb = await readFile(await dl2.path(), 'utf8');
  ok(`${nome} obrigações: baixa CSV com cabeçalho`, csvOb.includes('Vencimento;Obrigação;Parcela') && csvOb.includes('30/11/2026;Parcela;2/3'));
  await p.reload();
  ok(`${nome} obrigações: lista salva no navegador`, (await p.$$('[data-ob]')).length === 2 && (await p.inputValue('[data-ob] [name=descricao]')) === 'Entrega final <b>x</b>');
  await p.$eval('#limpar', (b) => b.click());
  ok(`${nome} obrigações: apaga a lista`, (await p.$$('[data-ob]')).length === 1 && (await p.evaluate(() => localStorage.getItem('clc-obrigacoes-v1'))) === null);
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} obrigações: lista vazia gera erro`, await p.isVisible('#erros'));

  // FER-038: controle de inadimplência condominial.
  await p.goto(B + '/ferramentas/controle-de-inadimplencia-condominial/');
  await p.fill('[data-un] [name=unidade]', 'Apto 101'); await p.fill('[data-un] [name=valor]', '800'); await p.fill('[data-un] [name=primeira]', '2026-03-10'); await p.fill('[data-un] [name=quantidade]', '1');
  await p.$eval('#add', (b) => b.click());
  const un2 = (await p.$$('[data-un]'))[1];
  await (await un2.$('[name=unidade]')).fill('Apto 12'); await (await un2.$('[name=valor]')).fill('500'); await (await un2.$('[name=primeira]')).fill('2026-01-10'); await (await un2.$('[name=quantidade]')).fill('3');
  await p.fill('[name=fim]', '2026-04-10'); await p.selectOption('[name=indice]', ''); await p.selectOption('[name=jtipo]', 'simples'); await p.fill('[name=juros]', '1');
  await p.$eval('form#f', (f) => f.requestSubmit());
  const unOrd = await p.$$eval('#linhas tr td:first-child', (t) => t.map((x) => x.textContent).join());
  ok(`${nome} inadimplência: ordena pelo maior débito e soma 4 cotas`, unOrd === 'Apto 12,Apto 101' && (await p.textContent('#tq')) === '4' && (await p.textContent('#to')) === '2.300,00', unOrd);
  ok(`${nome} inadimplência: Apto 101 = 824,27`, (await p.$$eval('#linhas tr', (t) => t[1].lastElementChild.textContent)) === '824,27');
  await p.fill('[name=multa]', '5'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} inadimplência: recusa multa acima de 2%`, (await p.isVisible('#erros')) && (await p.textContent('#erros')).includes('2%'));
  await p.fill('[name=multa]', '2'); await (await un2.$('[name=primeira]')).fill('2021-03-10'); await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} inadimplência: alerta cota com mais de 5 anos`, (await p.textContent('#avisos')).includes('mais de 5 anos') && (await p.textContent('#linhas')).includes('1 cota(s) com mais de 5 anos'));
  ok(`${nome} inadimplência: checklist cita art. 784, X`, (await p.textContent('#execucao')).includes('art. 784, X') && (await p.$$('#execucao input[data-item]')).length >= 10);

  // FER-024: calculadora de custos portuários (PTAX simulada no formato do Olinda).
  await p.route('https://olinda.bcb.gov.br/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ value: [{ cotacaoCompra: 5.49, cotacaoVenda: 5.5, dataHoraCotacao: '2026-11-27 13:21:50.538' }] }) }));
  await p.goto(B + '/ferramentas/calculadora-de-custos-portuarios/');
  const custosVazios = await p.$$eval('[data-it] [name=valor]', (is) => is.every((i) => i.value === ''));
  ok(`${nome} custos portuários: 5 linhas sugeridas sem preço padrão`, (await p.$$('[data-it]')).length === 5 && custosVazios);
  const cpRows = await p.$$('[data-it]');
  await (await cpRows[0].$('[name=valor]')).fill('1.000,00');
  await (await cpRows[1].$('[name=valor]')).fill('2500');
  await (await cpRows[2].$('[name=valor]')).fill('100'); await (await cpRows[2].$('[name=moeda]')).selectOption('USD');
  await (await cpRows[4].$('[name=descricao]')).fill('Taxa <b>x</b>'); await (await cpRows[4].$('[name=valor]')).fill('50');
  await p.fill('[name=qtd]', '2'); await p.fill('[name=peso]', '20000');
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} custos portuários: pede a taxa do USD`, (await p.isVisible('#erros')) && (await p.textContent('#erros')).includes('USD'));
  await p.fill('[name=dataPtax]', '2026-11-27');
  await p.$eval('#ptax', (b) => b.click());
  await p.waitForFunction(() => (document.querySelector('input[data-moeda=USD]')?.value || '') !== '', null, { timeout: 5000 }).catch(() => {});
  ok(`${nome} custos portuários: PTAX de venda preenche a taxa`, (await p.inputValue('input[data-moeda=USD]')) === '5,5', await p.inputValue('input[data-moeda=USD]'));
  await p.$eval('form#f', (f) => f.requestSubmit());
  ok(`${nome} custos portuários: total 5.650,00 (THC×2 + armazenagem + USD×2 + outra)`, (await p.textContent('#total')) === 'R$ 5.650,00', await p.textContent('#total'));
  ok(`${nome} custos portuários: por contêiner e por kg`, (await p.textContent('#unit')).includes('R$ 2.825,00 por contêiner') && (await p.textContent('#unit')).includes('0,2825 por kg'), await p.textContent('#unit'));
  ok(`${nome} custos portuários: não injeta HTML da descrição`, (await p.$$('#linhas b')).length === 0 && (await p.textContent('#linhas')).includes('<b>x</b>'));
  ok(`${nome} custos portuários: liga à calculadora de armazenagem`, (await p.$$('a[href="/ferramentas/calculadora-de-armazenagem-portuaria/"]')).length > 0);
  await p.unroute('https://olinda.bcb.gov.br/**');

  // FER-034: apostila ou legalização por país.
  await p.goto(B + '/ferramentas/apostila-ou-legalizacao-por-pais/');
  await p.evaluate(() => localStorage.setItem('clc-apostila-por-pais-v1', '{}'));
  await p.reload();
  ok(`${nome} apostila: 25 países na tabela e nada mostrado antes da escolha`, (await p.$$('#tabela-paises tbody tr')).length === 25 && !(await p.isVisible('#res')));
  await p.selectOption('[name=pais]', 'china');
  ok(`${nome} apostila: China = apostila desde 07/11/2023, nota da Índia`, (await p.textContent('#via')) === 'Basta a apostila' && (await p.textContent('#texto')).includes('07/11/2023') && (await p.textContent('#nota')).includes('Índia'));
  await p.selectOption('[name=pais]', 'emirados-arabes'); await p.selectOption('[name=uso]', 'procuracao');
  ok(`${nome} apostila: Emirados = legalização consular, checklist de procuração`, (await p.textContent('#via')) === 'Legalização consular' && (await p.$$('#itens input[data-item=legaliza]')).length === 1 && (await p.$$('#itens input[data-item=consulado]')).length === 1);
  await p.selectOption('[name=pais]', 'portugal'); await p.selectOption('[name=uso]', 'sucessao');
  await p.$eval('#itens input[data-item=traducao]', (i) => i.click());
  await p.reload();
  ok(`${nome} apostila: escolha e marcação salvas no navegador`, (await p.inputValue('[name=pais]')) === 'portugal' && (await p.$eval('#itens input[data-item=traducao]', (i) => i.checked)) && (await p.textContent('#documental [data-conta]')) === '1');
  ok(`${nome} apostila: cita HCCH e Decreto 8.660/2016`, (await p.$$('a[href*="hcch.net"]')).length > 0 && (await p.textContent('.calc-info')).includes('8.660/2016'));

  // FER-036: checklists trabalhistas do empregador.
  await p.goto(B + '/ferramentas/checklists-trabalhistas-do-empregador/');
  ok(`${nome} trabalhista: 6 listas, cita art. 74, § 2º, art. 22 e art. 58, § 4º`, (await p.$$('[data-lista]')).length === 6 && (await p.textContent('#jornada')).includes('art. 74, § 2º') && (await p.textContent('#sst')).includes('Lei 8.213/1991, art. 22') && (await p.textContent('#sst')).includes('art. 58, § 4º'));
  ok(`${nome} trabalhista: explica que não estima passivo`, (await p.textContent('.calc-info')).includes('não estima passivo'));
  await p.$eval('#ferias input[data-item=fer-aviso]', (i) => i.click());
  await p.reload();
  ok(`${nome} trabalhista: marcação salva em chave própria`, (await p.$eval('#ferias input[data-item=fer-aviso]', (i) => i.checked)) && (await p.evaluate(() => localStorage.getItem('clc-checklists-trabalhistas-v1') || '')).includes('fer-aviso'));
  await p.evaluate(() => { window.print = () => { window.__impresso = [...document.querySelectorAll('[data-lista]')].filter((s) => !s.classList.contains('ck-fora')).map((s) => s.id); }; });
  await p.$eval('[data-imprimir=sst]', (b) => b.click());
  ok(`${nome} trabalhista: imprime só a lista escolhida`, (await p.evaluate(() => (window.__impresso || []).join())) === 'sst');

  // FER-037: defesa de auto de infração ambiental.
  await p.goto(B + '/ferramentas/defesa-de-auto-de-infracao-ambiental/');
  await p.evaluate(() => localStorage.setItem('clc-defesa-ambiental-v1', '{}'));
  await p.reload();
  await p.fill('#fp [name=ciencia]', '2026-12-05'); await p.fill('#fp [name=hoje]', '2026-12-10');
  await p.$eval('form#fp', (f) => f.requestSubmit());
  ok(`${nome} ambiental: 20 dias caem no Natal e passam para 28/12/2026`, (await p.textContent('#final')) === 'Último dia: 28/12/2026' && (await p.textContent('#detalhe')).includes('25/12/2026') && (await p.textContent('#faltam')).includes('Faltam 18'), await p.textContent('#final'));
  await p.fill('#fp [name=hoje]', '2027-01-05'); await p.$eval('form#fp', (f) => f.requestSubmit());
  ok(`${nome} ambiental: prazo vencido avisa`, (await p.textContent('#faltam')).includes('terminou há 8'));
  await p.fill('#fp [name=ciencia]', ''); await p.$eval('form#fp', (f) => f.requestSubmit());
  ok(`${nome} ambiental: sem data gera erro`, await p.isVisible('#erros-p'));
  await p.$eval('#checklist input[data-item=def-prazo]', (i) => i.click());
  await p.selectOption('select[data-doc=doc-procuracao]', 'pedir'); await p.selectOption('select[data-doc=doc-auto]', 'tenho');
  ok(`${nome} ambiental: organizador resume o que falta`, (await p.textContent('#doc-resumo')).startsWith('1 já reunido(s), 1 a pedir') && (await p.textContent('#doc-faltam')).includes('Procuração para o advogado'));
  await p.reload();
  ok(`${nome} ambiental: checklist e documentos salvos no navegador`, (await p.$eval('#checklist input[data-item=def-prazo]', (i) => i.checked)) && (await p.inputValue('select[data-doc=doc-procuracao]')) === 'pedir');
  await p.fill('#fc [name=ano]', '2027'); await p.$eval('form#fc', (f) => f.requestSubmit());
  const calAmb = await p.$$eval('#cal tr td:first-child', (t) => t.map((x) => x.textContent).join());
  ok(`${nome} ambiental: calendário 2027 com TCFA e RAPP`, calAmb === '08/01/2027,01/02/2027,31/03/2027,07/04/2027,07/07/2027,07/10/2027', calAmb);
  const [dlAmb] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), p.$eval('#ics', (b) => b.click())]);
  const icsAmb = await readFile(await dlAmb.path(), 'utf8');
  ok(`${nome} ambiental: baixa .ics com 6 eventos`, dlAmb.suggestedFilename() === 'obrigacoes-ambientais-2027.ics' && (icsAmb.match(/BEGIN:VEVENT/g) || []).length === 6 && icsAmb.includes('DTSTART;VALUE=DATE:20270331'));
  ok(`${nome} ambiental: sem audiência de conciliação no checklist`, !(await p.textContent('#checklist')).includes('audiência de conciliação') && (await p.textContent('#checklist')).includes('art. 113'));

  for (const u of ['calculadora-de-demurrage', 'simulador-de-tributos-na-importacao', 'validador-de-conteiner', 'calculadora-de-cubagem', 'atualizacao-de-divida', 'calculadora-de-condominio-atrasado', 'simulador-de-multas-aduaneiras', 'calculadora-de-prazos-de-prescricao', 'simulador-de-partilha', 'calculadora-de-armazenagem-portuaria', 'comparador-de-incoterms', 'conversor-de-cambio-ptax', 'simulador-de-parcelamento', 'checklists-imprimiveis', 'calculadora-de-itcmd-sp', 'estimador-de-custos-de-inventario', 'calculadora-de-verbas-rescisorias-empregador', 'consulta-ncm', 'cronologia-da-importacao', 'comparador-de-modalidades-de-importacao', 'calculadora-de-estadia-de-caminhao', 'calculadora-de-multa-contratual', 'consulta-de-piso-minimo-de-frete', 'inventario-em-cartorio', 'checklist-documentos-inventario', 'comparador-de-regimes-aduaneiros-especiais', 'conversor-de-unidades-logisticas', 'organizador-de-bens-do-inventario', 'checklist-herdeiro-no-exterior', 'fluxogramas-de-procedimentos-internacionais', 'comparador-de-procedimentos-de-cobranca', 'checklists-empresariais', 'organizador-de-obrigacoes-contratuais', 'controle-de-inadimplencia-condominial', 'calculadora-de-custos-portuarios', 'apostila-ou-legalizacao-por-pais', 'checklists-trabalhistas-do-empregador', 'defesa-de-auto-de-infracao-ambiental', '']) {
    await p.goto(B + '/ferramentas/' + (u ? u + '/' : ''));
    const w = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(`${nome} sem rolagem horizontal ${u || 'índice'}`, w <= 1, String(w));
    const semRotulo = await p.evaluate(() => [...document.querySelectorAll('.calc-form input, .calc-form select, .calc-form textarea, .ck input')].filter((i) => !i.closest('label')).length);
    ok(`${nome} todos os campos com rótulo ${u || 'índice'}`, semRotulo === 0, String(semRotulo));
  }

  // Painéis de dados (DAD-001, DAD-002, DAD-004) e página de autor (SEO-022).
  for (const u of ['/dados/', '/dados/comercio-exterior/', '/dados/cambio-ptax/', '/autor/alexandre-correa-lima/']) {
    await p.goto(B + u);
    const w = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(`${nome} sem rolagem horizontal ${u}`, w <= 1, String(w));
    const semRotulo = await p.evaluate(() => [...document.querySelectorAll('main input, main select, main textarea')].filter((i) => !i.closest('label') && !i.getAttribute('aria-label')).length);
    ok(`${nome} todos os campos com rótulo ${u}`, semRotulo === 0, String(semRotulo));
    if (u.startsWith('/dados/') && u !== '/dados/') {
      const r = await p.evaluate(() => {
        const vazio = !!document.querySelector('.dados-vazio');
        const svgs = [...document.querySelectorAll('main figure svg[role=img]')];
        const acessiveis = svgs.every((s) => s.querySelector('title')?.textContent.trim() && s.querySelector('desc')?.textContent.trim() && s.closest('figure').querySelector('table caption'));
        const ficha = [...document.querySelectorAll('.ficha dt')].map((d) => d.textContent.trim());
        return { vazio, n: svgs.length, acessiveis, ficha };
      });
      ok(`${nome} ${u} mostra gráfico acessível com tabela ou aviso de dados não carregados`, r.vazio ? r.n === 0 : r.n > 0 && r.acessiveis, JSON.stringify(r));
      ok(`${nome} ${u} informa fonte, termos, frequência e última atualização`, ['Fonte', 'Licença e termos de uso', 'Frequência de atualização', 'Última atualização'].every((t) => r.ficha.includes(t)), r.ficha.join('|'));
    }
  }
  ok(`${nome} rodapé tem link Dados`, (await p.$$('footer a[href="/dados/"]')).length > 0);
  await p.goto(B + '/ferramentas/');
  ok(`${nome} índice de ferramentas tem seção de dados`, (await p.$$('#sec-dados')).length === 1 && (await p.$$('a[href="/dados/cambio-ptax/"]')).length > 0);
  // Bylines antigas (/o-escritorio/#alexandre-correa-lima) continuam com destino.
  await p.goto(B + '/o-escritorio/#alexandre-correa-lima');
  ok(`${nome} âncora antiga da byline existe e liga à página de autor`, (await p.$$('#alexandre-correa-lima')).length === 1 && (await p.$$('#alexandre-correa-lima a[href="/autor/alexandre-correa-lima/"]')).length === 1);

  // Busca interna (Pagefind, SEO-028). O cabeçalho fixo e o banner de cookies
  // interceptam cliques: navega pelo href do ícone e preenche o campo com fill.
  // (A home fica de fora: hoje ela pede /brand/alexandre-correa-lima-480.webp e
  // -760.webp, que não estão no repositório, e o 404 contaria como erro de JS.)
  await p.goto(B + '/ferramentas/');
  const hrefBusca = await p.$eval('.site-header a.header-search', (a) => a.getAttribute('href'));
  const rotuloBusca = await p.$eval('.site-header a.header-search', (a) => a.getAttribute('aria-label') || '');
  ok(`${nome} cabeçalho tem link de busca acessível`, hrefBusca === '/busca/' && rotuloBusca.length > 0, `${hrefBusca} ${rotuloBusca}`);
  ok(`${nome} ícone de busca visível no cabeçalho`, await p.isVisible('.site-header a.header-search'));
  const wHome = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(`${nome} sem rolagem horizontal com o ícone de busca no cabeçalho`, wHome <= 1, String(wHome));
  await p.goto(B + hrefBusca);
  ok(`${nome} busca é noindex`, /noindex/.test(await p.$eval('meta[name=robots]', (m) => m.content)));
  ok(`${nome} busca sem medição de terceiros`, (await p.$$('script[src*="googletagmanager"], script[src*="clarity"]')).length === 0 && !(await p.content()).includes('gtag('));
  for (const [termo, esperado] of [['drawback', /^\/(blog|guias|areas-de-atuacao)\//], ['homologação', /homologacao/]]) {
    await p.waitForSelector('.pagefind-ui__search-input');
    await p.fill('.pagefind-ui__search-input', termo);
    // Espera a mensagem do termo atual (os resultados do termo anterior ficam na tela até lá).
    await p.waitForFunction((t) => (document.querySelector('.pagefind-ui__message')?.textContent || '').includes(t) && document.querySelectorAll('.pagefind-ui__result-link').length > 0, termo, { timeout: 10000 }).catch(() => {});
    const links = await p.$$eval('.pagefind-ui__result-link', (as) => as.map((a) => a.getAttribute('href')));
    const bemFormados = links.every((h) => h.startsWith('/') && !h.includes('.html'));
    ok(`${nome} busca "${termo}" traz resultados com link correto`, links.length > 0 && bemFormados && links.some((h) => esperado.test(h)), links.slice(0, 5).join(' '));
    if (links[0]) {
      const r = await p.request.get(B + links[0].split('#')[0]);
      ok(`${nome} 1º resultado de "${termo}" abre (200)`, r.status() === 200, `${links[0]} ${r.status()}`);
    }
    await p.waitForTimeout(600);
    ok(`${nome} busca "${termo}" grava ?q= na URL`, new URL(p.url()).searchParams.get('q') === termo, p.url());
  }
  await p.goto(B + '/busca/?q=' + encodeURIComponent('homologação'));
  await p.waitForSelector('.pagefind-ui__result-link', { timeout: 10000 }).catch(() => {});
  ok(`${nome} busca lê ?q= ao abrir (SearchAction)`, (await p.$$('.pagefind-ui__result-link')).length > 0 && (await p.inputValue('.pagefind-ui__search-input')) === 'homologação');
  const wBusca = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(`${nome} sem rolagem horizontal na busca`, wBusca <= 1, String(wBusca));

  ok(`${nome} sem erros de JavaScript`, errs.length === 0, errs.join(' | '));
  await ctx.close();
}
await browser.close();
const falhas = out.filter((x) => !x.ok);
console.log(JSON.stringify({ total: out.length, aprovados: out.length - falhas.length, falhas }, null, 1));
process.exit(falhas.length ? 1 : 0);
