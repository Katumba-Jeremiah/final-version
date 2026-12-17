<?php
/* Shared helpers for the Pinnacle server tools. Requires PHP 7.3+. */
require __DIR__ . '/config.php';
define('DATA_DIR', __DIR__ . '/data');

function site_root() { return dirname(__DIR__); }

function out($arr, $code = 200) {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($arr, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function fail($msg, $code = 400) { out(array('ok' => false, 'error' => $msg), $code); }

function body_json() {
    $raw = file_get_contents('php://input');
    if ($raw === false || strlen($raw) > 3000000) fail('Request too large', 413);
    $j = json_decode($raw, true);
    return is_array($j) ? $j : array();
}
function need_post() { if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('POST required', 405); }

function ensure_data() {
    if (!is_dir(DATA_DIR)) @mkdir(DATA_DIR, 0750, true);
    $ht = DATA_DIR . '/.htaccess';
    if (!is_file($ht)) {
        @file_put_contents($ht, "Options -Indexes\n<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
    }
    $idx = DATA_DIR . '/index.html';
    if (!is_file($idx)) @file_put_contents($idx, '');
}

function start_session() {
    if (session_status() === PHP_SESSION_ACTIVE) return;
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
    session_name('pinnacle_admin');
    session_set_cookie_params(array('lifetime' => 0, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Strict'));
    session_start();
}
/* unguessable file names, as extra protection on servers that ignore .htaccess */
function data_tag() { return substr(hash('sha256', 'pinnacle|' . SETUP_TOKEN), 0, 16); }
function admin_file() { return DATA_DIR . '/admin_' . data_tag() . '.json'; }
function messages_file() { return DATA_DIR . '/messages_' . data_tag() . '.jsonl'; }
function is_setup() { return is_file(admin_file()); }
function authed() {
    start_session();
    return !empty($_SESSION['u']) && isset($_SESSION['exp']) && $_SESSION['exp'] > time();
}
function csrf_token() {
    start_session();
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));
    return $_SESSION['csrf'];
}
function require_auth() {
    if (!authed()) fail('Not signed in', 401);
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $h = isset($_SERVER['HTTP_X_CSRF']) ? $_SERVER['HTTP_X_CSRF'] : '';
        if (!hash_equals(isset($_SESSION['csrf']) ? $_SESSION['csrf'] : '', $h)) fail('Bad request token. Reload the admin page.', 403);
    }
    $_SESSION['exp'] = time() + 1800;
}
function begin_login($user) {
    start_session();
    session_regenerate_id(true);
    $_SESSION['u'] = $user;
    $_SESSION['exp'] = time() + 1800;
    $_SESSION['csrf'] = bin2hex(random_bytes(16));
}

function client_key() {
    $ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '0';
    return hash('sha256', $ip . '|' . (defined('SETUP_TOKEN') ? SETUP_TOKEN : ''));
}
/* simple file-based limiter: at most $max hits per $window seconds for $name */
function rate_limit($name, $max, $window) {
    ensure_data();
    $f = DATA_DIR . '/rl_' . md5($name . client_key()) . '.json';
    $now = time(); $hits = array();
    if (is_file($f)) { $d = json_decode((string) @file_get_contents($f), true); if (is_array($d)) $hits = $d; }
    $hits = array_values(array_filter($hits, function ($t) use ($now, $window) { return $t > $now - $window; }));
    if (count($hits) >= $max) fail('Too many attempts. Please wait a while and try again.', 429);
    $hits[] = $now;
    @file_put_contents($f, json_encode($hits), LOCK_EX);
}

function safe_rel($p) {
    if (!is_string($p) || $p === '' || strlen($p) > 200) fail('Invalid path');
    if (strpos($p, '..') !== false || strpos($p, '\\') !== false || strpos($p, "\0") !== false || $p[0] === '/') fail('Invalid path');
    if (!preg_match('/^[A-Za-z0-9_\-.\/]+$/', $p)) fail('Invalid path');
    return $p;
}
function write_atomic($file, $content) {
    $tmp = $file . '.tmp' . bin2hex(random_bytes(4));
    if (file_put_contents($tmp, $content, LOCK_EX) === false) fail('Could not write file. Check folder permissions.', 500);
    if (!@rename($tmp, $file)) { @unlink($tmp); fail('Could not save file. Check folder permissions.', 500); }
}
