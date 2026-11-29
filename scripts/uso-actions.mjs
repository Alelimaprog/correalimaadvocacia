#!/usr/bin/env node
/**
 * Uso do GitHub Actions nos últimos 30 dias (OBR-009, controle de custos).
 *
 * Lê GET /repos/{owner}/{repo}/actions/runs?created=>=AAAA-MM-DD com o GITHUB_TOKEN automático
 * (permissão actions: read) e soma a duração de relógio (updated_at - run_started_at) das
 * execuções, por workflow. É uma estimativa: o GitHub cobra por minuto de job arredondado,
 * mas o repositório é PÚBLICO e, em repositório público, os minutos de runners padrão são
 * gratuitos e sem limite. O número serve para notar mudança de padrão (ex.: workflow em laço),
 * não para orçamento.
 *
 * Na primeira semana do mês, o relatório também traz o checklist mensal de custos
 * (planos gratuitos que não têm API: Formspree, Cloudflare, cobrança da hospedagem).
 *
 * Variáveis: GITHUB_REPOSITORY, GITHUB_TOKEN (ou GH_TOKEN), USO_RELATORIO (padrão
 * uso-actions.md), USO_FIXTURE (JSON de exemplo com { workflow_runs }, para testes),
 * USO_HOJE (AAAA-MM-DD).
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export function somar(runs) {
  const por = {};
  let total = 0;
  for (const r of runs) {
    const ini = Date.parse(r.run_started_at || r.created_at);
    const fim = Date.parse(r.updated_at);
    if (!(fim > ini)) continue;
    const min = (fim - ini) / 60000;
    const k = r.name || r.path || '?';
    por[k] ??= { execucoes: 0, minutos: 0 };
    por[k].execucoes++;
    por[k].minutos += min;
    total += min;
  }
  return { por, total, execucoes: runs.length };
}

export const CHECKLIST = [
  'GitHub: repositório continua público (minutos de Actions grátis); Settings > Billing sem método de pagamento novo nem cobrança.',
  'Formspree: painel > Usage, envios do mês abaixo do limite do plano gratuito; nenhum upgrade.',
  'Cloudflare: plano Free na zona; nenhum add-on pago (Argo, Workers pagos, imagens).',
  'HostGator: fatura do mês igual à contratação já existente; nenhum serviço adicional.',
  'Google (GA4, Search Console), Bing Webmaster, Clarity: sem conta de faturamento vinculada.',
];

export function markdown({ por, total, execucoes }, { hoje, desde }) {
  const fmt = (n) => Math.round(n).toLocaleString('pt-BR');
  const l = ['## Custos: uso do GitHub Actions nos últimos 30 dias', ''];
  l.push(`Desde ${desde}: ${execucoes} execuções, cerca de ${fmt(total)} minutos de relógio. O repositório é público, então os minutos de Actions em runners padrão não são cobrados (custo R$ 0).`, '');
  const linhas = Object.entries(por).sort((a, b) => b[1].minutos - a[1].minutos);
  if (linhas.length) {
    l.push('| Workflow | Execuções | Minutos (aprox.) |', '|---|---|---|');
    for (const [k, v] of linhas) l.push(`| ${k} | ${v.execucoes} | ${fmt(v.minutos)} |`);
    l.push('');
  }
  if (Number(hoje.slice(8, 10)) <= 7) {
    l.push('### Checklist mensal de custos (primeira semana do mês)', '');
    for (const c of CHECKLIST) l.push(`- [ ] ${c}`);
    l.push('');
  }
  return l.join('\n');
}

async function buscarRuns(repo, token, desde) {
  const runs = [];
  for (let pagina = 1; pagina <= 20; pagina++) {
    const r = await fetch(`https://api.github.com/repos/${repo}/actions/runs?created=%3E%3D${desde}&per_page=100&page=${pagina}`, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' },
    });
    if (!r.ok) throw new Error(`HTTP ${r.status} em actions/runs`);
    const j = await r.json();
    runs.push(...j.workflow_runs);
    if (j.workflow_runs.length < 100) break;
  }
  return runs;
}

async function main() {
  const hoje = process.env.USO_HOJE || new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const desde = new Date(Date.parse(hoje) - 30 * 86400e3).toISOString().slice(0, 10);
  const saida = process.env.USO_RELATORIO || 'uso-actions.md';
  let md;
  try {
    const runs = process.env.USO_FIXTURE
      ? JSON.parse(await readFile(process.env.USO_FIXTURE, 'utf8')).workflow_runs
      : await buscarRuns(process.env.GITHUB_REPOSITORY, process.env.GITHUB_TOKEN || process.env.GH_TOKEN, desde);
    md = markdown(somar(runs), { hoje, desde });
  } catch (e) {
    md = `## Custos: uso do GitHub Actions\n\nNão foi possível ler as execuções (${e.message}). O repositório é público: minutos de Actions não são cobrados.\n`;
    process.exitCode = 1;
  }
  await writeFile(saida, md + '\n');
  console.log(md);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
