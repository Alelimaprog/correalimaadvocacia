<?php
/**
 * Newsletter da Corrêa Lima Advocacia (NEW-002) — biblioteca comum.
 *
 * Sistema próprio, sem serviço de terceiros: as inscrições ficam num arquivo
 * JSON no servidor do escritório (fora da pasta pública quando possível) e os
 * e-mails saem pelo próprio servidor, com o domínio do escritório.
 *
 * Regras que este código garante:
 *  - opt-in duplo: ninguém recebe edição sem clicar no link de confirmação;
 *    a confirmação é um POST (um robô que abre links no e-mail não confirma);
 *  - descadastro em um clique em toda mensagem (List-Unsubscribe e
 *    List-Unsubscribe-Post, RFC 8058) e pela página de descadastro;
 *  - prova do consentimento: data, IP, texto aceito e versão da política;
 *  - descadastro apaga o e-mail e o IP; fica só um hash do e-mail e as datas;
 *  - inscrições não confirmadas em 7 dias são apagadas;
 *  - limites contra abuso: por IP, por e-mail e um teto global por hora.
 *
 * Nenhum endereço digitado entra em cabeçalho de e-mail sem validação estrita
 * (FILTER_VALIDATE_EMAIL e recusa de CR/LF), o que impede injeção de cabeçalho.
 */
declare(strict_types=1);

const NL_SITE = 'https://correalimaadvocacia.com.br';
const NL_REMETENTE = 'contato@correalimaadvocacia.com.br';
const NL_NOME = 'Corrêa Lima Advocacia';
/** Versão do texto de consentimento exibido no formulário (src/components/NewsletterForm.astro). */
const NL_VERSAO_CONSENTIMENTO = '2026-11-29';
const NL_TEXTO_CONSENTIMENTO = 'Quero receber, por e-mail, os artigos novos do site da Corrêa Lima Advocacia. Posso cancelar quando quiser pelo link em cada mensagem. Meus dados serão usados só para esse envio, conforme a Política de Privacidade.';
const NL_PENDENTE_VALIDADE = 7 * 86400;
const NL_LIMITE_IP_HORA = 5;
const NL_LIMITE_EMAIL_DIA = 2;
const NL_LIMITE_GLOBAL_HORA = 40;

/** Pasta de dados: fora da raiz pública, se der; senão, uma pasta negada pelo .htaccess. */
function nl_pasta(): string {
    static $pasta = null;
    if ($pasta !== null) return $pasta;
    $override = getenv('NL_DADOS');
    $candidatas = [];
    if ($override) $candidatas[] = $override;
    $raiz = $_SERVER['DOCUMENT_ROOT'] ?? '';
    if ($raiz !== '') $candidatas[] = dirname(rtrim($raiz, '/')) . '/newsletter-dados';
    $candidatas[] = __DIR__ . '/dados';
    foreach ($candidatas as $c) {
        if (!is_dir($c)) @mkdir($c, 0700, true);
        if (is_dir($c) && is_writable($c)) {
            if (!file_exists("$c/.htaccess")) @file_put_contents("$c/.htaccess", "Require all denied\n");
            if (!file_exists("$c/index.html")) @file_put_contents("$c/index.html", '');
            return $pasta = $c;
        }
    }
    throw new RuntimeException('sem pasta gravável para os dados da newsletter');
}

/** Abre o "banco" com trava exclusiva e entrega ao callback; grava o que ele devolver. */
function nl_transacao(callable $fn) {
    $arq = nl_pasta() . '/assinantes.json';
    $h = fopen($arq, 'c+');
    if (!$h) throw new RuntimeException('não abriu o arquivo de assinantes');
    try {
        flock($h, LOCK_EX);
        $bruto = stream_get_contents($h);
        $db = $bruto ? json_decode($bruto, true) : null;
        if (!is_array($db)) $db = ['assinantes' => [], 'eventos' => [], 'envios' => []];
        foreach (['assinantes', 'eventos', 'envios'] as $k) if (!isset($db[$k]) || !is_array($db[$k])) $db[$k] = [];
        nl_limpar($db);
        $resultado = $fn($db);
        $json = json_encode($db, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
        ftruncate($h, 0);
        rewind($h);
        fwrite($h, $json);
        fflush($h);
        return $resultado;
    } finally {
        flock($h, LOCK_UN);
        fclose($h);
        @chmod($arq, 0600);
    }
}

/** Apaga pendentes vencidos e eventos de limite com mais de 2 dias. */
function nl_limpar(array &$db): void {
    $agora = time();
    foreach ($db['assinantes'] as $id => $a) {
        if (($a['estado'] ?? '') === 'pendente' && $agora - (int)$a['criado_ts'] > NL_PENDENTE_VALIDADE) {
            unset($db['assinantes'][$id]);
        }
    }
    $db['eventos'] = array_values(array_filter($db['eventos'], fn($e) => $agora - (int)$e['ts'] < 2 * 86400));
}

function nl_agora_iso(): string { return gmdate('Y-m-d\TH:i:s\Z'); }

function nl_ip(): string {
    // Sem proxy reverso na frente (o DNS aponta direto para a HostGator): REMOTE_ADDR é o IP real.
    return substr((string)($_SERVER['REMOTE_ADDR'] ?? ''), 0, 45);
}

function nl_hash(string $s): string { return hash('sha256', $s); }

function nl_token(): string { return bin2hex(random_bytes(24)); }

/** E-mail normalizado e validado, ou null. */
function nl_email_valido($bruto): ?string {
    if (!is_string($bruto)) return null;
    $e = strtolower(trim($bruto));
    if ($e === '' || strlen($e) > 254 || preg_match('/[\r\n\t\0,;<>"]/', $e)) return null;
    if (!filter_var($e, FILTER_VALIDATE_EMAIL)) return null;
    return $e;
}

function nl_contar(array $db, string $tipo, string $chave, int $janela): int {
    $agora = time();
    $n = 0;
    foreach ($db['eventos'] as $e) {
        if ($e['tipo'] === $tipo && ($chave === '*' || $e['chave'] === $chave) && $agora - (int)$e['ts'] < $janela) $n++;
    }
    return $n;
}

function nl_evento(array &$db, string $tipo, string $chave): void {
    $db['eventos'][] = ['tipo' => $tipo, 'chave' => $chave, 'ts' => time()];
}

function nl_buscar_por_token(array $db, string $campo, string $token): ?string {
    if (!preg_match('/^[a-f0-9]{48}$/', $token)) return null;
    // O token de confirmação é guardado só como hash. O de descadastro fica em claro,
    // porque cada edição precisa montar o link pessoal; ele só serve para cancelar.
    $alvo = $campo === 'token_descadastro' ? $token : nl_hash($token);
    foreach ($db['assinantes'] as $id => $a) {
        if (isset($a[$campo]) && hash_equals((string)$a[$campo], $alvo)) return (string)$id;
    }
    return null;
}

/** Envia um e-mail de texto + HTML pelo servidor. Devolve true se o MTA aceitou. */
function nl_enviar_email(string $para, string $assunto, string $texto, string $html, array $extras = []): bool {
    if (nl_email_valido($para) !== $para) return false;
    $fronteira = 'nl-' . bin2hex(random_bytes(8));
    $cab = [
        'From: =?UTF-8?B?' . base64_encode(NL_NOME) . '?= <' . NL_REMETENTE . '>',
        'Reply-To: ' . NL_REMETENTE,
        'MIME-Version: 1.0',
        'Content-Type: multipart/alternative; boundary="' . $fronteira . '"',
        'X-Auto-Response-Suppress: OOF, AutoReply',
    ];
    foreach ($extras as $l) {
        if (!preg_match('/[\r\n]/', $l)) $cab[] = $l;
    }
    $corpo = "--$fronteira\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
        . chunk_split(base64_encode($texto))
        . "--$fronteira\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
        . chunk_split(base64_encode($html))
        . "--$fronteira--\r\n";
    $assuntoCod = '=?UTF-8?B?' . base64_encode($assunto) . '?=';
    return @mail($para, $assuntoCod, $corpo, implode("\r\n", $cab), '-f' . NL_REMETENTE);
}

function nl_e(string $s): string { return htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8'); }

/** Rodapé obrigatório de toda mensagem: identificação (Prov. 205/2021) e descadastro. */
function nl_rodape(string $linkDescadastro): array {
    $texto = "\n--\nCorrêa Lima Advocacia · Alexandre Corrêa Lima, OAB/SP 234.511\n"
        . "Conteúdo informativo. Não é consulta nem parecer jurídico sobre caso concreto.\n"
        . "Você recebe esta mensagem porque se inscreveu em " . NL_SITE . "/newsletter/ e confirmou a inscrição.\n"
        . "Cancelar a inscrição: $linkDescadastro\n"
        . "Política de Privacidade: " . NL_SITE . "/politica-de-privacidade/\n";
    $html = '<hr style="border:0;border-top:1px solid #d9d4cc;margin:28px 0 16px">'
        . '<p style="font-size:12px;line-height:1.5;color:#6b6459;margin:0 0 8px">Corrêa Lima Advocacia · Alexandre Corrêa Lima, OAB/SP 234.511<br>'
        . 'Conteúdo informativo. Não é consulta nem parecer jurídico sobre caso concreto.</p>'
        . '<p style="font-size:12px;line-height:1.5;color:#6b6459;margin:0">Você recebe esta mensagem porque se inscreveu em <a href="' . NL_SITE . '/newsletter/" style="color:#6b6459">correalimaadvocacia.com.br/newsletter</a> e confirmou a inscrição. '
        . '<a href="' . nl_e($linkDescadastro) . '" style="color:#6b6459">Cancelar a inscrição</a> · <a href="' . NL_SITE . '/politica-de-privacidade/" style="color:#6b6459">Política de Privacidade</a></p>';
    return [$texto, $html];
}

function nl_casca_html(string $conteudo): string {
    return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>'
        . '<body style="margin:0;padding:0;background:#f6f3ee"><div style="max-width:600px;margin:0 auto;padding:28px 20px;font-family:Georgia,\'Times New Roman\',serif;color:#1f1b16;background:#ffffff">'
        . '<p style="font-size:13px;letter-spacing:.04em;text-transform:uppercase;color:#6b6459;margin:0 0 20px;font-family:Arial,Helvetica,sans-serif">Corrêa Lima Advocacia</p>'
        . $conteudo . '</div></body></html>';
}

function nl_link_descadastro(string $token): string { return NL_SITE . '/newsletter/api/descadastrar.php?t=' . $token; }

function nl_cabecalhos_descadastro(string $token): array {
    return [
        'List-Unsubscribe: <' . nl_link_descadastro($token) . '>, <mailto:' . NL_REMETENTE . '?subject=descadastrar>',
        'List-Unsubscribe-Post: List-Unsubscribe=One-Click',
    ];
}

function nl_redirecionar(string $caminho): void {
    header('Location: ' . $caminho, true, 303);
    exit;
}

function nl_json(int $status, array $dados): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function nl_quer_json(): bool {
    return str_contains((string)($_SERVER['HTTP_ACCEPT'] ?? ''), 'application/json');
}

/** Página mínima servida pelo PHP (confirmar/descadastrar), com o botão que faz o POST. */
function nl_pagina(string $titulo, string $corpo, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: text/html; charset=utf-8');
    header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
    echo '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        . '<meta name="robots" content="noindex,nofollow"><title>' . nl_e($titulo) . ' · Corrêa Lima Advocacia</title>'
        . '<style>body{margin:0;background:#f6f3ee;color:#1f1b16;font:17px/1.6 Georgia,"Times New Roman",serif}'
        . 'main{max-width:560px;margin:8vh auto;padding:32px 24px;background:#fff;border:1px solid #e4dfd6}'
        . 'h1{font-size:1.5rem;line-height:1.3;margin:0 0 12px}p{margin:0 0 16px}'
        . 'button{font:600 16px/1 Arial,Helvetica,sans-serif;background:#10233b;color:#fff;border:0;padding:14px 22px;cursor:pointer}'
        . 'a{color:#10233b}.marca{font:13px Arial,Helvetica,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#6b6459}</style></head>'
        . '<body><main><p class="marca">Corrêa Lima Advocacia</p><h1>' . nl_e($titulo) . '</h1>' . $corpo . '</main></body></html>';
    exit;
}

/** Chave do envio, gravada no build pelo workflow (config.php). Sem ela, o envio fica desligado. */
function nl_chave_envio(): ?string {
    $arq = __DIR__ . '/config.php';
    if (!is_file($arq)) return null;
    $cfg = include $arq;
    $k = is_array($cfg) ? ($cfg['chave_envio'] ?? '') : '';
    return (is_string($k) && strlen($k) >= 32) ? $k : null;
}
