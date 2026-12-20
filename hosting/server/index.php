<?php
declare(strict_types=1);
ini_set('display_errors', '0');
header_remove('X-Powered-By');
header('Cache-Control: private, no-store, max-age=0');
header('X-Robots-Tag: noindex, nofollow, noarchive');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header("Content-Security-Policy: frame-ancestors 'none'; object-src 'none'; base-uri 'none'");
header('Referrer-Policy: same-origin');
header('Cross-Origin-Resource-Policy: same-origin');
header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
if (strtolower($_SERVER['HTTPS'] ?? '') !== 'on' && ($_SERVER['HTTPS'] ?? '') !== '1') {
    if (in_array($_SERVER['REQUEST_METHOD'] ?? '', ['GET','HEAD'], true)) {
        header('Location: https://incastro.insegnai.ch/', true, 308);
    } else {
        http_response_code(403);
    }
    exit;
}

try {
    $home = dirname(__DIR__, 2) . '/.incastro-private';
    $state = $home . '/data';
    $release = realpath($home . '/current');
    if (!$release || !is_file($state . '/access.json')) {
        throw new RuntimeException();
    }
    require $release . '/server/access.php';
} catch (Throwable $e) {
    if (!headers_sent()) {
        http_response_code(503);
        header('Content-Type: text/plain; charset=UTF-8');
        header('Retry-After: 120');
        echo 'Incastro non è disponibile in questo momento. Riprova tra poco.';
    }
}

