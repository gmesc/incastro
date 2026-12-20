<?php
// Eseguito solo via CLI fuori dalla cartella pubblica. Il segreto viene
// generato qui e consegnato una volta al portachiavi attraverso la pipe SSH.
declare(strict_types=1);
if (PHP_SAPI !== 'cli' || $argc !== 3 || stream_isatty(STDOUT)) exit(2);
umask(0077);
$folder = $argv[1];
$authority = $argv[2];
if (!is_dir($folder) || !preg_match('/^(?:incastro\.insegnai\.ch|127\.0\.0\.1:\d{4,5})$/D', $authority)) exit(3);
$pass = strtr(base64_encode(random_bytes(18)), '+/', '-_');
$hash = defined('PASSWORD_ARGON2ID')
    ? password_hash($pass, PASSWORD_ARGON2ID, ['memory_cost'=>32768,'time_cost'=>3,'threads'=>1])
    : password_hash($pass, PASSWORD_BCRYPT, ['cost'=>12]);
if (!password_verify($pass, $hash)) exit(4);
$content = json_encode(['authority'=>$authority, 'hash'=>$hash], JSON_THROW_ON_ERROR);
$out = fopen($folder . '/pending.json', 'xb');
if (!$out || fwrite($out, $content) !== strlen($content) || !fclose($out)) exit(5);
fwrite(STDOUT, $pass);

