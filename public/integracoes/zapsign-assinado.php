<?php
/**
 * ZapSign -> Digisac: contrato assinado move o card para "Contrato Assinado".
 *
 * Sem IA e sem o Rodrigo. Regras fixas:
 *  1. O ZapSign chama este endereço (webhook, evento doc_signed) com ?k=CHAVE.
 *  2. Para cada pessoa que assinou, pega o telefone informado no ZapSign.
 *  3. Procura, só no quadro do Comercial Trabalhista, um card nas colunas
 *     anteriores a "Contrato Assinado" cujo contato tenha esse telefone.
 *     Sem telefone no ZapSign, aceita o nome completo, se só um card bater.
 *  4. Move o card para "Contrato Assinado" e deixa uma nota interna no chamado
 *     (o cliente não vê a nota).
 * Nada é enviado ao cliente. Card em outro quadro, em "Fechados" ou já em
 * "Contrato Assinado" não é tocado.
 *
 * Configuração (fora do repositório, gerada pelo workflow de publicação a partir
 * dos segredos do GitHub): zapsign.config.php nesta pasta, com
 *   ['digisac_token' => '...', 'chave' => '...']
 * O .htaccess do site nega acesso direto a *.config.php.
 *
 * Teste sem mexer em nada: acrescente &simular=1. A resposta diz o que seria
 * feito, sem mover card nem escrever nota.
 */
declare(strict_types=1);

const ZS_DIGISAC_API = 'https://correalimaadvocacia.digisac.io/api/v1';
const ZS_QUADRO_ID = '671b70b5-23e7-4152-847d-00421fd4a652'; // Comercial Trabalhista
const ZS_COLUNA_DESTINO = 'contrato assinado';

date_default_timezone_set('America/Sao_Paulo');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function zs_responder(int $codigo, array $corpo): void
{
    http_response_code($codigo);
    echo json_encode($corpo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function zs_pasta_dados(): string
{
    $raiz = rtrim((string) ($_SERVER['DOCUMENT_ROOT'] ?? ''), '/');
    $candidatas = [];
    if ($raiz !== '') $candidatas[] = dirname($raiz) . '/integracoes-dados';
    $candidatas[] = __DIR__ . '/dados';
    foreach ($candidatas as $c) {
        if (!is_dir($c)) @mkdir($c, 0700, true);
        if (is_dir($c) && is_writable($c)) {
            if (!file_exists("$c/.htaccess")) @file_put_contents("$c/.htaccess", "Require all denied\n");
            return $c;
        }
    }
    return '';
}

/** Registro curto, sem CPF nem dados do formulário: só o necessário para conferir. */
function zs_log(string $evento, array $dados = []): void
{
    $pasta = zs_pasta_dados();
    if ($pasta === '') return;
    $linha = json_encode(['quando' => date('c'), 'evento' => $evento] + $dados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    @file_put_contents("$pasta/zapsign-assinado.log", $linha . "\n", FILE_APPEND | LOCK_EX);
}

function zs_config(): array
{
    $arq = __DIR__ . '/zapsign.config.php';
    if (!is_file($arq)) return [];
    $c = require $arq;
    return is_array($c) ? $c : [];
}

function zs_http(string $token, string $metodo, string $caminho, ?array $corpo = null): array
{
    $ch = curl_init(ZS_DIGISAC_API . $caminho);
    $cab = ['Authorization: Bearer ' . $token, 'Accept: application/json'];
    $opts = [
        CURLOPT_CUSTOMREQUEST => $metodo,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_CONNECTTIMEOUT => 8,
    ];
    if ($corpo !== null) {
        $cab[] = 'Content-Type: application/json';
        $opts[CURLOPT_POSTFIELDS] = json_encode($corpo, JSON_UNESCAPED_UNICODE);
    }
    $opts[CURLOPT_HTTPHEADER] = $cab;
    curl_setopt_array($ch, $opts);
    $body = (string) curl_exec($ch);
    $http = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    $json = json_decode($body, true);
    return ['http' => $http, 'ok' => $http >= 200 && $http < 300, 'json' => is_array($json) ? $json : null, 'body' => mb_substr($body, 0, 300)];
}

/** Telefone comparável: DDD + 8 últimos dígitos (ignora 55 e o nono dígito). */
function zs_fone_chave(string $bruto): string
{
    $d = preg_replace('/\D+/', '', $bruto);
    if ($d === null || $d === '') return '';
    if (strlen($d) >= 12 && substr($d, 0, 2) === '55') $d = substr($d, 2);
    if (strlen($d) === 11 && $d[2] === '9') $d = substr($d, 0, 2) . substr($d, 3);
    return strlen($d) === 10 ? $d : '';
}

function zs_nome_chave(string $nome): string
{
    $n = mb_strtolower(trim($nome), 'UTF-8');
    $t = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $n);
    if (is_string($t) && $t !== '') $n = $t;
    $n = preg_replace('/[^a-z ]+/', '', $n) ?? '';
    return trim(preg_replace('/\s+/', ' ', $n) ?? '');
}

function zs_lista(?array $json): array
{
    if ($json === null) return [];
    if (isset($json['data']) && is_array($json['data'])) return $json['data'];
    return array_is_list_compat($json) ? $json : [];
}

function array_is_list_compat(array $a): bool
{
    $i = 0;
    foreach ($a as $k => $_) { if ($k !== $i++) return false; }
    return true;
}

/** Telefones e nome que o contato do Digisac tem. */
function zs_contato_dados(string $token, array $card, array &$cache): array
{
    $ticket = is_array($card['ticket'] ?? null) ? $card['ticket'] : [];
    $contato = is_array($ticket['contact'] ?? null) ? $ticket['contact'] : null;
    $contatoId = (string) ($ticket['contactId'] ?? ($contato['id'] ?? ''));
    if ($contato === null && $contatoId !== '') {
        if (!isset($cache[$contatoId])) {
            $r = zs_http($token, 'GET', '/contacts/' . rawurlencode($contatoId));
            $cache[$contatoId] = $r['ok'] && $r['json'] ? $r['json'] : [];
        }
        $contato = $cache[$contatoId];
    }
    $contato = is_array($contato) ? $contato : [];
    $fones = [];
    foreach ([$contato['data']['number'] ?? '', $contato['number'] ?? '', $contato['idFromService'] ?? ''] as $f) {
        $k = zs_fone_chave((string) $f);
        if ($k !== '') $fones[$k] = true;
    }
    $nomes = [];
    foreach ([$contato['name'] ?? '', $contato['internalName'] ?? '', $contato['alternativeName'] ?? ''] as $n) {
        $k = zs_nome_chave((string) $n);
        if ($k !== '' && strpos($k, ' ') !== false) $nomes[$k] = true;
    }
    return ['id' => $contatoId, 'fones' => array_keys($fones), 'nomes' => array_keys($nomes)];
}

/* ── Entrada ─────────────────────────────────────────────────────────────── */

$cfg = zs_config();
$token = (string) ($cfg['digisac_token'] ?? '');
$chave = (string) ($cfg['chave'] ?? '');
if ($token === '' || $chave === '') {
    zs_responder(503, ['ok' => false, 'erro' => 'integração não configurada']);
}
if (!hash_equals($chave, (string) ($_GET['k'] ?? ''))) {
    zs_responder(403, ['ok' => false, 'erro' => 'chave inválida']);
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    zs_responder(200, ['ok' => true, 'status' => 'ativo', 'aviso' => 'o ZapSign envia por POST']);
}
$simular = ($_GET['simular'] ?? '') === '1';

$ev = json_decode((string) file_get_contents('php://input'), true);
if (!is_array($ev)) {
    zs_responder(400, ['ok' => false, 'erro' => 'corpo não é JSON']);
}
$tipo = (string) ($ev['event_type'] ?? '');
$doc = (string) ($ev['token'] ?? '');
if ($tipo !== 'doc_signed') {
    zs_responder(200, ['ok' => true, 'ignorado' => 'evento ' . ($tipo ?: 'sem tipo')]);
}

// Quem assinou: quem disparou o evento e todo signatário já com status "signed".
$assinantes = [];
foreach ((array) ($ev['signers'] ?? []) as $s) {
    if (is_array($s) && ($s['status'] ?? '') === 'signed') $assinantes[] = $s;
}
foreach (['signer_who_signed', 'signer'] as $campo) {
    if (is_array($ev[$campo] ?? null)) $assinantes[] = $ev[$campo];
}
$fones = [];
$nomes = [];
foreach ($assinantes as $s) {
    $k = zs_fone_chave((string) ($s['phone_country'] ?? '') . (string) ($s['phone_number'] ?? ''));
    if ($k === '') $k = zs_fone_chave((string) ($s['phone_number'] ?? ''));
    if ($k !== '') $fones[$k] = true;
    $n = zs_nome_chave((string) ($s['name'] ?? ''));
    if ($n !== '' && strpos($n, ' ') !== false) $nomes[$n] = true;
}
if (!$fones && !$nomes) {
    zs_log('sem_assinante', ['doc' => $doc]);
    zs_responder(200, ['ok' => true, 'ignorado' => 'evento sem assinante identificável']);
}

/* ── Quadro do Comercial Trabalhista ─────────────────────────────────────── */

$q = rawurlencode(json_encode(['where' => ['kanbanBoardId' => ZS_QUADRO_ID], 'order' => [['position', 'ASC']], 'paginate' => false]));
$r = zs_http($token, 'GET', '/kanban-columns?query=' . $q);
$colunas = zs_lista($r['json']);
if (!$r['ok'] || !$colunas) {
    zs_log('falha_colunas', ['doc' => $doc, 'http' => $r['http']]);
    zs_responder(502, ['ok' => false, 'erro' => 'não li as colunas do quadro', 'http' => $r['http']]);
}
$destino = null;
$origens = [];
foreach ($colunas as $c) {
    $nome = zs_nome_chave((string) ($c['name'] ?? ''));
    if ($nome === ZS_COLUNA_DESTINO) { $destino = $c; break; }
    $origens[] = $c; // só as colunas ANTES de "Contrato Assinado"
}
if ($destino === null) {
    zs_log('sem_coluna_destino', ['doc' => $doc]);
    zs_responder(500, ['ok' => false, 'erro' => 'coluna "Contrato Assinado" não encontrada']);
}

$porFone = [];
$porNome = [];
$cache = [];
foreach ($origens as $c) {
    $cid = (string) ($c['id'] ?? '');
    $rc = zs_http($token, 'GET', '/kanban-columns/' . rawurlencode($cid) . '?include[]=cards&include[]=cards.ticket&include[]=cards.ticket.contact');
    if (!$rc['ok'] || !$rc['json']) {
        zs_log('falha_cards', ['doc' => $doc, 'coluna' => $c['name'] ?? $cid, 'http' => $rc['http']]);
        zs_responder(502, ['ok' => false, 'erro' => 'não li os cards', 'http' => $rc['http']]);
    }
    $cards = $rc['json']['cards'] ?? ($rc['json']['data']['cards'] ?? []);
    foreach ((array) $cards as $card) {
        if (!is_array($card) || !is_string($card['id'] ?? null)) continue;
        $dados = zs_contato_dados($token, $card, $cache);
        $item = ['card' => $card['id'], 'contato' => $dados['id'], 'coluna' => (string) ($c['name'] ?? '')];
        foreach ($dados['fones'] as $f) if (isset($fones[$f])) $porFone[$card['id']] = $item;
        foreach ($dados['nomes'] as $n) if (isset($nomes[$n])) $porNome[$card['id']] = $item;
    }
}

if ($porFone) {
    $alvos = array_values($porFone);
    $criterio = 'telefone';
} elseif (count($porNome) === 1) {
    $alvos = array_values($porNome);
    $criterio = 'nome completo';
} else {
    zs_log('sem_card', ['doc' => $doc, 'fones' => count($fones), 'nomes_iguais' => count($porNome)]);
    zs_responder(200, ['ok' => true, 'ignorado' => 'nenhum card do Comercial Trabalhista corresponde a quem assinou', 'cards_com_mesmo_nome' => count($porNome)]);
}

/* ── Mover e anotar ──────────────────────────────────────────────────────── */

$feitos = [];
foreach ($alvos as $a) {
    if ($simular) {
        $feitos[] = $a + ['simulado' => true];
        continue;
    }
    $m = zs_http($token, 'PUT', '/kanban-cards/' . rawurlencode($a['card']), ['columnId' => (string) $destino['id']]);
    $nota = ['ok' => false];
    if ($m['ok'] && $a['contato'] !== '') {
        $texto = 'Contrato assinado no ZapSign em ' . date('d/m/Y H:i') . '. Card movido automaticamente para "Contrato Assinado" (identificado pelo ' . $criterio . ').'
            . ($doc !== '' ? ' Documento ZapSign: ' . substr($doc, 0, 8) . '.' : '');
        $nota = zs_http($token, 'POST', '/messages', ['contactId' => $a['contato'], 'text' => $texto, 'isComment' => true]);
    }
    zs_log($m['ok'] ? 'card_movido' : 'falha_mover', ['doc' => $doc, 'card' => substr($a['card'], 0, 8), 'de' => $a['coluna'], 'criterio' => $criterio, 'http' => $m['http'], 'nota' => $nota['ok']]);
    $feitos[] = $a + ['movido' => $m['ok'], 'http' => $m['http'], 'nota' => $nota['ok']];
}

zs_responder(200, ['ok' => true, 'criterio' => $criterio, 'cards' => $feitos, 'simulado' => $simular]);
