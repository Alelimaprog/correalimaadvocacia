<?php
/**
 * /newsletter/api/descadastrar.php?t=TOKEN — cancela a inscrição.
 * - GET: página com o botão "Cancelar inscrição" (POST).
 * - POST com List-Unsubscribe=One-Click (RFC 8058, botão do Gmail/Outlook): cancela na hora.
 * - POST do botão: cancela e leva à página de confirmação.
 * Ao cancelar, o e-mail e os IPs são apagados. Fica só o hash do e-mail e as
 * datas de consentimento e de cancelamento, como registro (LGPD, art. 8º, § 2º, e art. 16, I).
 */
declare(strict_types=1);
require __DIR__ . '/lib.php';

$token = (string)($_POST['t'] ?? $_GET['t'] ?? '');
$metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($metodo === 'GET') {
    $existe = nl_transacao(fn(array &$db) => nl_buscar_por_token($db, 'token_descadastro', $token) !== null);
    if (!$existe) {
        nl_pagina('Inscrição já cancelada',
            '<p>Este e-mail não está mais na lista, ou o link está incompleto. Nenhuma mensagem nova será enviada para ele.</p>'
            . '<p>Se continuar recebendo, escreva para <a href="mailto:' . NL_REMETENTE . '">' . NL_REMETENTE . '</a>.</p>');
    }
    nl_pagina('Cancelar inscrição',
        '<p>Confirme para deixar de receber a newsletter da Corrêa Lima Advocacia.</p>'
        . '<form method="post" action="/newsletter/api/descadastrar.php"><input type="hidden" name="t" value="' . nl_e($token) . '">'
        . '<p><button type="submit">Cancelar inscrição</button></p></form>');
}
if ($metodo !== 'POST') { header('Allow: GET, POST'); http_response_code(405); exit; }

$umClique = ($_POST['List-Unsubscribe'] ?? '') === 'One-Click';
nl_transacao(function (array &$db) use ($token) {
    $id = nl_buscar_por_token($db, 'token_descadastro', $token);
    if ($id === null) return;
    $a = $db['assinantes'][$id];
    $db['descadastros'][] = [
        'email_hash' => $id,
        'consentimento' => $a['confirmado'] ?? null,
        'consentimento_versao' => $a['consentimento_versao'] ?? null,
        'cancelado' => nl_agora_iso(),
    ];
    unset($db['assinantes'][$id]);
});
if ($umClique) { http_response_code(200); header('Content-Type: text/plain; charset=utf-8'); echo "ok\n"; exit; }
nl_redirecionar('/newsletter/descadastro-concluido/');
