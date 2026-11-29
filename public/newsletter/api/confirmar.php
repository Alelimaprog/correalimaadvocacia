<?php
/**
 * /newsletter/api/confirmar.php?t=TOKEN — segunda etapa do opt-in duplo.
 * GET mostra o botão; só o POST confirma. Assim, filtros de e-mail que abrem
 * os links da mensagem para checar segurança não confirmam ninguém sozinhos.
 */
declare(strict_types=1);
require __DIR__ . '/lib.php';

$token = (string)($_POST['t'] ?? $_GET['t'] ?? '');
$metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$invalido = fn() => nl_pagina('Link inválido ou vencido',
    '<p>Este link de confirmação não vale mais. Ele expira em 7 dias e só pode ser usado uma vez.</p>'
    . '<p><a href="/newsletter/">Fazer a inscrição de novo</a></p>', 404);

if ($metodo === 'GET') {
    $existe = nl_transacao(fn(array &$db) => nl_buscar_por_token($db, 'token_confirmacao', $token) !== null);
    if (!$existe) $invalido();
    nl_pagina('Confirmar inscrição',
        '<p>Falta um passo para receber os artigos novos do site por e-mail.</p>'
        . '<form method="post" action="/newsletter/api/confirmar.php"><input type="hidden" name="t" value="' . nl_e($token) . '">'
        . '<p><button type="submit">Confirmar inscrição</button></p></form>'
        . '<p style="font-size:15px;color:#4a443b">Você pode cancelar quando quiser pelo link que vai em cada mensagem.</p>');
}
if ($metodo !== 'POST') { header('Allow: GET, POST'); http_response_code(405); exit; }

$ip = nl_ip();
$ok = nl_transacao(function (array &$db) use ($token, $ip) {
    $id = nl_buscar_por_token($db, 'token_confirmacao', $token);
    if ($id === null) return false;
    $a = &$db['assinantes'][$id];
    $a['estado'] = 'ativo';
    $a['confirmado'] = nl_agora_iso();
    $a['ip_confirmacao'] = $ip;
    unset($a['token_confirmacao']);
    return true;
});
if (!$ok) $invalido();
nl_redirecionar('/newsletter/inscricao-confirmada/');
