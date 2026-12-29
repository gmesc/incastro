<?php
declare(strict_types=1);
require_once __DIR__ . '/limits.php';

const MAX_AGE = 43200;
const CONTENT = [
    'html'=>'text/html; charset=utf-8', 'css'=>'text/css; charset=utf-8',
    'js'=>'text/javascript; charset=utf-8', 'json'=>'application/json; charset=utf-8',
    'svg'=>'image/svg+xml', 'webp'=>'image/webp', 'woff2'=>'font/woff2',
    'png'=>'image/png', 'ico'=>'image/x-icon',
    'wasm'=>'application/wasm', 'bin'=>'application/octet-stream', 'txt'=>'text/plain; charset=utf-8'
];

function finish(int $status): void {
    http_response_code($status);
    exit;
}

function sendFile(string $file, ?array $expected = null): void {
    $type = CONTENT[pathinfo($file, PATHINFO_EXTENSION)] ?? null;
    if (!$type || !is_file($file) || is_link($file)) finish(404);
    if ($expected !== null && (filesize($file) !== $expected['bytes']
        || !hash_equals($expected['sha256'], hash_file('sha256', $file)))) {
        throw new RuntimeException();
    }
    header('Content-Type: ' . $type);
    if ($_SERVER['REQUEST_METHOD'] !== 'HEAD') readfile($file);
    exit;
}

function openSession(string $state): void {
    session_name('__Host-Incastro');
    session_cache_limiter('');
    session_save_path($state . '/sessions');
    session_set_cookie_params(['lifetime'=>0,'path'=>'/','domain'=>'','secure'=>true,'httponly'=>true,'samesite'=>'Strict']);
    if (!session_start([
        'use_strict_mode'=>1, 'use_only_cookies'=>1, 'use_trans_sid'=>0,
        'gc_maxlifetime'=>MAX_AGE, 'gc_probability'=>1, 'gc_divisor'=>100
    ])) throw new RuntimeException();
}

function endSession(): void {
    // Invalida subito l'identificatore autorizzato. Le schede che si riaprono
    // insieme condividono una sola nuova sessione anonima e lo stesso modulo.
    $_SESSION = [];
    if (!session_regenerate_id(true)) throw new RuntimeException();
    $_SESSION['form'] = bin2hex(random_bytes(32));
    session_write_close();
}

function formPage(string $dir, string $message = '', int $code = 200): void {
    $_SESSION['form'] ??= bin2hex(random_bytes(32));
    $nonce = $_SESSION['form'];
    session_write_close();
    header("Content-Security-Policy: default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; style-src 'self'; img-src 'self'; font-src 'self'; script-src 'self'");
    header('Content-Type: text/html; charset=utf-8');
    http_response_code($code);
    if ($_SERVER['REQUEST_METHOD'] !== 'HEAD') {
        $template = file_get_contents($dir . '/login/index.html');
        if ($template === false) throw new RuntimeException();
        echo strtr($template, [
            '__CSRF__'=>$nonce,
            '__MESSAGE__'=>htmlspecialchars($message, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8')
        ]);
    }
    exit;
}

function config(string $file): array {
    return json_decode(file_get_contents($file), true, 24, JSON_THROW_ON_ERROR);
}

$auth = config($state . '/access.json');
$authority = $auth['authority'] ?? '';
if (!is_string($auth['hash'] ?? null) || $auth['hash'] === '' || $authority === '') throw new RuntimeException();
if (strtolower($_SERVER['HTTP_HOST'] ?? '') !== $authority) finish(421);
$method = $_SERVER['REQUEST_METHOD'] ?? '';
$path = explode('?', $_SERVER['REQUEST_URI'] ?? '', 2)[0];
if ($path === '/mcp') {
    require $release . '/server/mcp.php';
    mcpRequest($state,$authority,$method);
    exit;
}
if (!in_array($method, ['GET','HEAD','POST'], true)) finish(405);
$submission = $method === 'POST';
if ($submission !== in_array($path, ['/accedi','/esci','/bozza'], true)) finish(405);
if ($submission) {
    if (($_SERVER['HTTP_ORIGIN'] ?? 'https://' . $authority) !== 'https://' . $authority
        || ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') !== 'same-origin') finish(403);
    if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > ($path === '/bozza' ? 8192 : 4096)) finish(413);
}

$public = ['/marchio.svg','/carattere.woff2','/OFL.txt','/madia.webp','/accesso.css','/accesso.js'];
if (in_array($path, $public, true)) sendFile($release . '/login' . $path);
// La presentazione e la guida sono una raccolta separata. Nessun cookie
// di sessione e nessun percorso libero verso le risorse dell'area riservata.
if ($path === '/app/' || $path === '/guida') {
    header('Location: ' . ($path === '/app/' ? '/app' : '/guida/'), true, 308);
    exit;
}
$site = match ($path) {
    '/', '/index.html', '/index.php' => '/index.html',
    '/guida/', '/guida/index.html' => '/guida/index.html',
    '/favicon.ico', '/favicon.svg', '/favicon-16.png', '/favicon-32.png', '/favicon-48.png',
    '/apple-touch-icon.png', '/LICENSE-three.txt', '/OFL-Atkinson.txt' => $path,
    default => preg_match('~^/(?:viste/[a-z0-9-]+\.webp|guida/viste/[a-z0-9-]+\.png)$~D', $path) ? $path : null,
};
if ($site !== null) {
    header('Cache-Control: public, max-age=0, must-revalidate');
    sendFile($release . '/site' . $site);
}
if ($path === '/robots.txt') {
    header('Content-Type: text/plain; charset=utf-8');
    echo "User-agent: *\nDisallow: /\n";
    exit;
}

$entry = $path === '/app';
$asset = preg_match('~^/assets/[a-z0-9-]+\.[a-f0-9]{16}\.(?:js|wasm|webp|bin|json|css)$~D', $path) === 1;
if (!$entry && !$asset && !in_array($path, ['/sessione','/manifest.json','/esci','/accedi','/bozza'], true)) finish(404);
if (!$entry && !isset($_COOKIE['__Host-Incastro'])) finish($path === '/accedi' ? 403 : 401);

openSession($state);
$now = time();
$version = hash('sha256', $auth['hash']);
$signedIn = ($_SESSION['until'] ?? 0) > $now && hash_equals($version, $_SESSION['version'] ?? '');

if ($path === '/esci') {
    if (($_SERVER['HTTP_X_INCASTRO_AZIONE'] ?? '') !== 'esci') finish(403);
    endSession();
    finish(204);
}
if ($path === '/accedi') {
    $csrf = $_POST['csrf'] ?? null;
    if (!is_string($csrf) || !isset($_SESSION['form']) || !hash_equals($_SESSION['form'], $csrf)) {
        formPage($release, 'La pagina è scaduta. Inserisci di nuovo la password.', 403);
    }
    $password = $_POST['password'] ?? '';
    if (!is_string($password) || $password === '' || strlen($password) > 128 || str_contains($password, "\0")) {
        formPage($release, 'Inserisci una password valida.', 400);
    }
    $limit = new LoginLimit($state, $_SERVER['REMOTE_ADDR'] ?? '', $version);
    $retry = $limit->reserve($now);
    if ($retry > 0) {
        header('Retry-After: ' . $retry);
        formPage($release, 'Troppi tentativi. Riprova tra qualche minuto.', 429);
    }
    if (!password_verify($password, $auth['hash'])) {
        formPage($release, 'Password errata. Riprova.', 401);
    }
    $limit->reset($now);
    if (!session_regenerate_id(true)) throw new RuntimeException();
    $_SESSION = ['version'=>$version, 'until'=>$now + MAX_AGE];
    session_write_close();
    header('Location: /app', true, 303);
    exit;
}
if (!$signedIn) {
    if (isset($_SESSION['until'])) {
        $_SESSION = [];
    }
    if ($entry) formPage($release);
    session_write_close();
    finish(401);
}
session_write_close();
if ($path === '/bozza') {
    require $release . '/server/mcp.php';
    readDraft($state);
    exit;
}
if ($path === '/sessione') finish(204);
if ($path === '/manifest.json') sendFile($release . '/app/manifest.json');
$key = $entry ? 'index.html' : substr($path, 1);
$manifest = config($release . '/app/manifest.json');
if (!isset($manifest['assets'][$key])) finish(404);
sendFile($release . '/app/' . $key, $manifest['assets'][$key]);

