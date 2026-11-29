/**
 * NEW-002 — newsletter própria (public/newsletter/api/*.php), de ponta a ponta:
 * inscrição, opt-in duplo, limites, envio por lote, descadastro em um clique.
 * Sobe o servidor embutido do PHP com um "sendmail" falso que grava as mensagens.
 * Sem PHP na máquina, o teste é pulado.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, existsSync, readdirSync, chmodSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const temPhp = spawnSync('php', ['-v']).status === 0;
const RAIZ = resolve('public');
const API = join(RAIZ, 'newsletter/api');
const PORTA = 18000 + Math.floor(Math.random() * 1000);
const BASE = `http://127.0.0.1:${PORTA}`;
const CHAVE = 'k'.repeat(64);
let srv, dir, caixa;

before(async () => {
  if (!temPhp) return;
  dir = mkdtempSync(join(tmpdir(), 'nl-'));
  caixa = join(dir, 'caixa');
  const sm = join(dir, 'sendmail.sh');
  writeFileSync(sm, `#!/bin/sh\ncat > "${caixa}/$(date +%s%N).eml"\n`);
  chmodSync(sm, 0o755);
  spawnSync('mkdir', ['-p', caixa, join(dir, 'dados')]);
  writeFileSync(join(API, 'config.php'), `<?php return ['chave_envio' => '${CHAVE}'];`);
  srv = spawn('php', ['-d', `sendmail_path=${sm}`, '-S', `127.0.0.1:${PORTA}`, '-t', RAIZ], {
    env: { ...process.env, NL_DADOS: join(dir, 'dados') }, stdio: 'ignore',
  });
  for (let i = 0; i < 50; i++) {
    try { await fetch(BASE + '/newsletter/api/inscrever.php'); break; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
});
after(() => {
  srv?.kill();
  if (existsSync(join(API, 'config.php'))) spawnSync('rm', [join(API, 'config.php')]);
});

const form = (o) => new URLSearchParams(o).toString();
const post = (path, body, headers = {}) => fetch(BASE + path, {
  method: 'POST', redirect: 'manual', body,
  headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers },
});
function mensagens() {
  return readdirSync(caixa).sort().map((f) => {
    const bruto = readFileSync(join(caixa, f), 'utf8');
    const partes = [...bruto.matchAll(/Content-Transfer-Encoding: base64\r?\n\r?\n([A-Za-z0-9+/=\r\n]+)/g)]
      .map((m) => Buffer.from(m[1].replace(/\s/g, ''), 'base64').toString('utf8'));
    return { bruto, texto: partes[0] ?? '', html: partes[1] ?? '' };
  });
}
async function enviar(obj) {
  const corpo = JSON.stringify({ ts: Math.floor(Date.now() / 1000), ...obj });
  const r = await fetch(BASE + '/newsletter/api/enviar.php', {
    method: 'POST', body: corpo,
    headers: { 'content-type': 'application/json', 'x-assinatura': createHmac('sha256', CHAVE).update(corpo).digest('hex') },
  });
  return { status: r.status, json: await r.json() };
}
const dados = () => JSON.parse(readFileSync(join(dir, 'dados/assinantes.json'), 'utf8'));
const t = temPhp ? test : test.skip;

t('GET na inscrição é recusado', async () => {
  assert.equal((await fetch(BASE + '/newsletter/api/inscrever.php')).status, 405);
});

t('e-mail inválido, injeção de cabeçalho e falta de consentimento são recusados', async () => {
  for (const email of ['nada', 'a@b.com\r\nBcc: x@y.com', 'a@b.com, c@d.com']) {
    const r = await post('/newsletter/api/inscrever.php', form({ email, consentimento: 'sim' }), { accept: 'application/json' });
    assert.equal(r.status, 400, email);
  }
  const r = await post('/newsletter/api/inscrever.php', form({ email: 'a@exemplo.com.br' }), { accept: 'application/json' });
  assert.equal((await r.json()).erro, 'consentimento');
  assert.equal(mensagens().length, 0);
});

t('robô que preenche a isca recebe "ok" e nada é gravado nem enviado', async () => {
  const r = await post('/newsletter/api/inscrever.php', form({ email: 'robo@exemplo.com.br', consentimento: 'sim', website: 'x' }));
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), '/newsletter/verifique-seu-email/');
  assert.equal(mensagens().length, 0);
});

let linkDescadastro;
t('opt-in duplo: inscrição gera e-mail; GET do link não confirma; POST confirma', async () => {
  const r = await post('/newsletter/api/inscrever.php', form({ email: 'Pessoa@Exemplo.com.br ', consentimento: 'sim', origem: '/blog/x/' }));
  assert.equal(r.status, 303);
  const [m] = mensagens();
  assert.match(m.bruto, /^To: pessoa@exemplo\.com\.br/m);
  const link = m.texto.match(/https:\/\/\S+confirmar\.php\?t=([a-f0-9]{48})/);
  assert.ok(link, 'link de confirmação no e-mail');
  const tok = link[1];
  let a = Object.values(dados().assinantes)[0];
  assert.equal(a.estado, 'pendente');
  assert.equal(a.origem, '/blog/x/');
  assert.notEqual(a.token_confirmacao, tok, 'token de confirmação guardado só como hash');

  const g = await fetch(`${BASE}/newsletter/api/confirmar.php?t=${tok}`);
  assert.equal(g.status, 200);
  assert.match(await g.text(), /Confirmar inscrição/);
  assert.equal(Object.values(dados().assinantes)[0].estado, 'pendente', 'GET não confirma');

  const c = await post('/newsletter/api/confirmar.php', form({ t: tok }));
  assert.equal(c.headers.get('location'), '/newsletter/inscricao-confirmada/');
  a = Object.values(dados().assinantes)[0];
  assert.equal(a.estado, 'ativo');
  assert.ok(a.confirmado && a.ip_confirmacao && a.consentimento_versao);
});

t('token reaproveitado ou inventado não confirma', async () => {
  const r = await post('/newsletter/api/confirmar.php', form({ t: 'a'.repeat(48) }));
  assert.equal(r.status, 404);
});

t('reinscrição de quem já é ativo não manda e-mail nem revela nada', async () => {
  const antes = mensagens().length;
  const r = await post('/newsletter/api/inscrever.php', form({ email: 'pessoa@exemplo.com.br', consentimento: 'sim' }), { accept: 'application/json' });
  assert.deepEqual(await r.json(), { ok: true });
  assert.equal(mensagens().length, antes);
});

t('envio: assinatura inválida é recusada; saúde não expõe dados pessoais', async () => {
  const r = await fetch(BASE + '/newsletter/api/enviar.php', { method: 'POST', body: '{"acao":"saude"}', headers: { 'x-assinatura': 'x' } });
  assert.equal(r.status, 403);
  const s = await enviar({ acao: 'saude' });
  assert.equal(s.json.ativos, 1);
  assert.doesNotMatch(JSON.stringify(s.json), /@/);
});

t('envio "todos" só vai a ativos, uma vez por edição, com descadastro em um clique', async () => {
  // um pendente que não pode receber
  await post('/newsletter/api/inscrever.php', form({ email: 'pendente@exemplo.com.br', consentimento: 'sim' }));
  const antes = mensagens().length;
  const ed = { acao: 'enviar', modo: 'todos', edicao: '2026-12', assunto: 'Artigos novos', texto: 'Oi. Sair: {{DESCADASTRO}}', html: '<p>Oi</p><a href="{{DESCADASTRO}}">sair</a>', lote: 10 };
  const r1 = await enviar(ed);
  assert.deepEqual([r1.json.enviados, r1.json.restantes], [1, 0]);
  const r2 = await enviar(ed);
  assert.equal(r2.json.enviados, 0, 'não repete a edição');
  const novas = mensagens().slice(antes);
  assert.equal(novas.length, 1);
  assert.match(novas[0].bruto, /^To: pessoa@exemplo\.com\.br/m);
  assert.match(novas[0].bruto, /^List-Unsubscribe-Post: List-Unsubscribe=One-Click/m);
  assert.match(novas[0].texto, /OAB\/SP 234\.511/);
  linkDescadastro = novas[0].texto.match(/https:\/\/\S+descadastrar\.php\?t=([a-f0-9]{48})/)[1];
});

t('teste vai só para o e-mail do escritório', async () => {
  const antes = mensagens().length;
  const r = await enviar({ acao: 'enviar', modo: 'teste', edicao: '2026-12', assunto: 'Artigos novos', texto: '{{DESCADASTRO}}', html: '{{DESCADASTRO}}' });
  assert.equal(r.json.enviados, 1);
  const [m] = mensagens().slice(antes);
  assert.match(m.bruto, /^To: contato@correalimaadvocacia\.com\.br/m);
});

t('descadastro em um clique apaga e-mail e IP e guarda só o registro', async () => {
  const r = await post(`/newsletter/api/descadastrar.php?t=${linkDescadastro}`, 'List-Unsubscribe=One-Click');
  assert.equal(r.status, 200);
  const d = dados();
  assert.doesNotMatch(JSON.stringify(d.assinantes), /pessoa@/);
  assert.equal(d.descadastros.length, 1);
  assert.doesNotMatch(JSON.stringify(d.descadastros), /@|\d+\.\d+\.\d+\.\d+/);
  const g = await fetch(`${BASE}/newsletter/api/descadastrar.php?t=${linkDescadastro}`);
  assert.match(await g.text(), /já cancelada/);
});

t('limite por IP barra rajadas', async () => {
  let ultimo;
  for (let i = 0; i < 8; i++) {
    ultimo = await post('/newsletter/api/inscrever.php', form({ email: `x${i}@exemplo.com.br`, consentimento: 'sim' }), { accept: 'application/json' });
  }
  assert.equal((await ultimo.json()).erro, 'limite');
});
