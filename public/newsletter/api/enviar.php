<?php
/**
 * POST /newsletter/api/enviar.php — usado só pelo workflow "Enviar newsletter" do GitHub.
 *
 * Autenticação: cabeçalho X-Assinatura = HMAC-SHA256 do corpo com a chave de
 * config.php (gerada no build a partir de um segredo do repositório, nunca
 * versionada). Pedido com mais de 5 minutos é recusado (sem repetição).
 *
 * Ações (corpo JSON):
 *  - {"acao":"saude"}: contagens e diagnóstico, sem nenhum dado pessoal.
 *  - {"acao":"enviar","modo":"teste"|"todos","edicao":slug,"assunto":..,"texto":..,"html":..,"lote":N}
 *    "teste" manda uma cópia só para o e-mail do escritório. "todos" manda o
 *    próximo lote para os assinantes ATIVOS que ainda não receberam esta edição
 *    (registro por edição: nunca envia duas vezes a mesma edição à mesma pessoa).
 *    No texto e no HTML, {{DESCADASTRO}} vira o link pessoal de descadastro.
 */
declare(strict_types=1);
require __DIR__ . '/lib.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') nl_json(405, ['ok' => false]);
$chave = nl_chave_envio();
if ($chave === null) nl_json(503, ['ok' => false, 'erro' => 'envio desligado (sem config.php)']);

$corpo = file_get_contents('php://input') ?: '';
$assinatura = (string)($_SERVER['HTTP_X_ASSINATURA'] ?? '');
if (!hash_equals(hash_hmac('sha256', $corpo, $chave), $assinatura)) nl_json(403, ['ok' => false]);
$p = json_decode($corpo, true);
if (!is_array($p) || abs(time() - (int)($p['ts'] ?? 0)) > 300) nl_json(403, ['ok' => false, 'erro' => 'pedido vencido']);

$acao = $p['acao'] ?? '';
if ($acao === 'saude') {
    $r = nl_transacao(function (array &$db) {
        $c = ['ativos' => 0, 'pendentes' => 0];
        foreach ($db['assinantes'] as $a) $c[$a['estado'] === 'ativo' ? 'ativos' : 'pendentes']++;
        $c['descadastros'] = count($db['descadastros'] ?? []);
        $c['edicoes'] = array_map('count', $db['envios']);
        return $c;
    });
    $raiz = rtrim((string)($_SERVER['DOCUMENT_ROOT'] ?? ''), '/');
    $r['dados_fora_da_pasta_publica'] = $raiz !== '' && !str_starts_with(nl_pasta(), $raiz . '/');
    $r['mail_disponivel'] = function_exists('mail');
    $r['php'] = PHP_VERSION;
    nl_json(200, ['ok' => true] + $r);
}

if ($acao !== 'enviar') nl_json(400, ['ok' => false, 'erro' => 'acao']);
$modo = $p['modo'] ?? '';
$edicao = (string)($p['edicao'] ?? '');
$assunto = trim((string)($p['assunto'] ?? ''));
$texto = (string)($p['texto'] ?? '');
$html = (string)($p['html'] ?? '');
$lote = max(1, min(30, (int)($p['lote'] ?? 20)));
if (!preg_match('/^[a-z0-9-]{3,80}$/', $edicao) || $assunto === '' || preg_match('/[\r\n]/', $assunto)
    || !str_contains($texto, '{{DESCADASTRO}}') || !str_contains($html, '{{DESCADASTRO}}')) {
    nl_json(400, ['ok' => false, 'erro' => 'edicao, assunto, texto e html (com {{DESCADASTRO}}) são obrigatórios']);
}

$montar = function (string $token) use ($texto, $html): array {
    $link = nl_link_descadastro($token);
    [$rt, $rh] = nl_rodape($link);
    return [str_replace('{{DESCADASTRO}}', $link, $texto) . $rt,
            nl_casca_html(str_replace('{{DESCADASTRO}}', nl_e($link), $html) . $rh)];
};

if ($modo === 'teste') {
    [$t, $h] = $montar(str_repeat('0', 48));
    $ok = nl_enviar_email(NL_REMETENTE, '[TESTE] ' . $assunto, $t, $h);
    nl_json($ok ? 200 : 502, ['ok' => $ok, 'enviados' => $ok ? 1 : 0, 'destino' => 'e-mail do escritório']);
}
if ($modo !== 'todos') nl_json(400, ['ok' => false, 'erro' => 'modo']);

// Escolhe o lote e marca como "em envio" dentro da trava, para dois pedidos simultâneos não repetirem ninguém.
$escolhidos = nl_transacao(function (array &$db) use ($edicao, $lote) {
    $feitos = array_flip($db['envios'][$edicao] ?? []);
    $sel = [];
    foreach ($db['assinantes'] as $id => $a) {
        if ($a['estado'] !== 'ativo' || isset($feitos[$id])) continue;
        $sel[$id] = [$a['email'], $a['token_descadastro']];
        if (count($sel) >= $lote) break;
    }
    $db['envios'][$edicao] = array_values(array_merge($db['envios'][$edicao] ?? [], array_keys($sel)));
    return $sel;
});

$enviados = 0;
$falhas = 0;
foreach ($escolhidos as [$email, $token]) {
    [$t, $h] = $montar($token);
    if (nl_enviar_email($email, $assunto, $t, $h, nl_cabecalhos_descadastro($token))) $enviados++; else $falhas++;
    usleep(300000);
}
$restantes = nl_transacao(function (array &$db) use ($edicao) {
    $feitos = array_flip($db['envios'][$edicao] ?? []);
    $n = 0;
    foreach ($db['assinantes'] as $id => $a) if ($a['estado'] === 'ativo' && !isset($feitos[$id])) $n++;
    return $n;
});
nl_json(200, ['ok' => true, 'enviados' => $enviados, 'falhas' => $falhas, 'restantes' => $restantes]);
