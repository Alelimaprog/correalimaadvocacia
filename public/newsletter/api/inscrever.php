<?php
/**
 * POST /newsletter/api/inscrever.php — primeira etapa do opt-in duplo.
 * Campos: email, consentimento=sim, website (isca para robôs, deve vir vazia), origem (opcional).
 * A resposta é sempre a mesma para quem já é assinante, quem está pendente e quem é novo:
 * não revela se um e-mail está na lista.
 */
declare(strict_types=1);
require __DIR__ . '/lib.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    nl_json(405, ['ok' => false, 'erro' => 'metodo']);
}

$json = nl_quer_json();
$responder = function (bool $ok, string $erro = '') use ($json): void {
    if ($json) nl_json($ok ? 200 : 400, $ok ? ['ok' => true] : ['ok' => false, 'erro' => $erro]);
    nl_redirecionar($ok ? '/newsletter/verifique-seu-email/' : '/newsletter/?erro=' . rawurlencode($erro) . '#inscricao');
};

// Robô preencheu a isca: finge sucesso e não faz nada.
if (trim((string)($_POST['website'] ?? '')) !== '') $responder(true);

$email = nl_email_valido($_POST['email'] ?? null);
if ($email === null) $responder(false, 'email');
if (($_POST['consentimento'] ?? '') !== 'sim') $responder(false, 'consentimento');
$origem = substr(preg_replace('#[^a-z0-9/_\-]#i', '', (string)($_POST['origem'] ?? '')), 0, 200);

$ip = nl_ip();
try {
    $acao = nl_transacao(function (array &$db) use ($email, $ip, $origem) {
        if (nl_contar($db, 'ip', nl_hash($ip), 3600) >= NL_LIMITE_IP_HORA) return ['limite'];
        nl_evento($db, 'ip', nl_hash($ip));
        $id = nl_hash($email);
        $a = $db['assinantes'][$id] ?? null;
        if ($a && $a['estado'] === 'ativo') return ['nada'];
        if (nl_contar($db, 'email', $id, 86400) >= NL_LIMITE_EMAIL_DIA) return ['nada'];
        if (nl_contar($db, 'confirmacao', '*', 3600) >= NL_LIMITE_GLOBAL_HORA) return ['limite'];
        nl_evento($db, 'email', $id);
        nl_evento($db, 'confirmacao', '*');
        $tConf = nl_token();
        $tDesc = nl_token();
        $db['assinantes'][$id] = [
            'email' => $email,
            'estado' => 'pendente',
            'criado' => nl_agora_iso(),
            'criado_ts' => time(),
            'ip_inscricao' => $ip,
            'origem' => $origem,
            'consentimento_versao' => NL_VERSAO_CONSENTIMENTO,
            'token_confirmacao' => nl_hash($tConf),
            'token_descadastro' => $tDesc,
        ];
        return ['enviar', $tConf, $tDesc];
    });
} catch (Throwable $e) {
    error_log('newsletter inscrever: ' . $e->getMessage());
    if ($json) nl_json(503, ['ok' => false, 'erro' => 'indisponivel']);
    nl_redirecionar('/newsletter/?erro=indisponivel#inscricao');
}

if ($acao[0] === 'limite') $responder(false, 'limite');
if ($acao[0] === 'enviar') {
    [, $tConf] = $acao;
    $link = NL_SITE . '/newsletter/api/confirmar.php?t=' . $tConf;
    $texto = "Olá,\n\nRecebemos um pedido para inscrever este e-mail na newsletter da Corrêa Lima Advocacia, com os artigos novos do site.\n\n"
        . "Para confirmar, abra o link abaixo e clique em \"Confirmar inscrição\":\n$link\n\n"
        . "O link vale por 7 dias. Se não foi você, ignore esta mensagem: sem a confirmação, nada será enviado e o pedido é apagado.\n";
    $html = '<h1 style="font-size:22px;line-height:1.3;margin:0 0 16px">Confirme sua inscrição</h1>'
        . '<p style="font-size:16px;line-height:1.6;margin:0 0 16px">Recebemos um pedido para inscrever este e-mail na newsletter da Corrêa Lima Advocacia, com os artigos novos do site.</p>'
        . '<p style="margin:0 0 20px"><a href="' . nl_e($link) . '" style="display:inline-block;background:#10233b;color:#ffffff;text-decoration:none;font:600 16px Arial,Helvetica,sans-serif;padding:14px 22px">Confirmar inscrição</a></p>'
        . '<p style="font-size:14px;line-height:1.6;color:#4a443b;margin:0">O link vale por 7 dias. Se não foi você, ignore esta mensagem: sem a confirmação, nada será enviado e o pedido é apagado.</p>';
    $rt = "\n--\nCorrêa Lima Advocacia · Alexandre Corrêa Lima, OAB/SP 234.511\nPolítica de Privacidade: " . NL_SITE . "/politica-de-privacidade/\n";
    $rh = '<hr style="border:0;border-top:1px solid #d9d4cc;margin:28px 0 16px"><p style="font-size:12px;line-height:1.5;color:#6b6459;margin:0">Corrêa Lima Advocacia · Alexandre Corrêa Lima, OAB/SP 234.511 · <a href="' . NL_SITE . '/politica-de-privacidade/" style="color:#6b6459">Política de Privacidade</a></p>';
    $ok = nl_enviar_email($email, 'Confirme sua inscrição na newsletter', $texto . $rt, nl_casca_html($html . $rh), ['Auto-Submitted: auto-generated']);
    if (!$ok) {
        error_log('newsletter inscrever: mail() recusou a confirmação');
        $responder(false, 'indisponivel');
    }
}
$responder(true);
