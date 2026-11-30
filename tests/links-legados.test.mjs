import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { normalizar, caminhosDoCdx } from '../scripts/links-legados.mjs';

test('links legados: normaliza domínio, www, utm e ignora arquivos estáticos', () => {
  assert.equal(normalizar('http://www.correalimaadvocacia.com.br/a/?utm_source=x'), '/a/');
  assert.equal(normalizar('correalimaadvocacia.com.br/?p=12'), '/?p=12');
  assert.equal(normalizar('http://correalimaadvocacia.com.br/x.css'), null);
  assert.equal(normalizar('http://outro.com.br/a/'), null);
  const m = caminhosDoCdx(JSON.parse(readFileSync('tests/fixtures/legados/cdx.json', 'utf8')));
  assert.deepEqual([...m.keys()].sort(), ['/', '/contato/', '/pagina-antiga/', '/redireciona/']);
});

test('links legados: relata 404 e sai com 1; redirecionamento único não é aviso', async () => {
  const srv = http.createServer((req, res) => {
    if (req.url === '/' || req.url === '/contato/' || req.url === '/novo/') { res.writeHead(200); return res.end('ok'); }
    if (req.url === '/redireciona/') { res.writeHead(301, { location: '/novo/' }); return res.end(); }
    res.writeHead(404); res.end();
  });
  await new Promise((r) => srv.listen(0, r));
  const dir = mkdtempSync(join(tmpdir(), 'leg-'));
  const saida = join(dir, 'rel.md');
  const r = await new Promise((resolve) => {
    import('node:child_process').then(({ execFile }) => execFile(process.execPath, ['scripts/links-legados.mjs'], {
      env: { ...process.env, LEGADOS_BASE: `http://127.0.0.1:${srv.address().port}`, LEGADOS_CDX_ARQUIVO: 'tests/fixtures/legados/cdx.json', LEGADOS_RELATORIO: saida },
    }, (err, stdout) => resolve({ code: err ? err.code : 0, stdout })));
  });
  srv.close();
  assert.equal(r.code, 1);
  const md = readFileSync(saida, 'utf8');
  assert.match(md, /Quebrados: 1\./);
  assert.match(md, /`\/pagina-antiga\/` \| 2020 \| 404/);
  assert.doesNotMatch(md, /`\/redireciona\/` \|/);
});

test('links legados: 410 é remoção de propósito e não conta como quebrado', async () => {
  const srv = http.createServer((req, res) => {
    if (req.url === '/' || req.url === '/contato/' || req.url === '/novo/') { res.writeHead(200); return res.end('ok'); }
    if (req.url === '/redireciona/') { res.writeHead(301, { location: '/novo/' }); return res.end(); }
    res.writeHead(410); res.end();
  });
  await new Promise((r) => srv.listen(0, r));
  const dir = mkdtempSync(join(tmpdir(), 'leg-'));
  const saida = join(dir, 'rel.md');
  const r = await new Promise((resolve) => {
    import('node:child_process').then(({ execFile }) => execFile(process.execPath, ['scripts/links-legados.mjs'], {
      env: { ...process.env, LEGADOS_BASE: `http://127.0.0.1:${srv.address().port}`, LEGADOS_CDX_ARQUIVO: 'tests/fixtures/legados/cdx.json', LEGADOS_RELATORIO: saida },
    }, (err, stdout) => resolve({ code: err ? err.code : 0, stdout })));
  });
  srv.close();
  assert.equal(r.code, 0);
  const md = readFileSync(saida, 'utf8');
  assert.match(md, /Quebrados: 0\. Removidos de propósito \(410\): 1\./);
  assert.match(md, /`\/pagina-antiga\/` \(última captura 2020\)/);
});
