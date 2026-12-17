<?php
require __DIR__ . '/lib.php';
need_post(); require_auth();
$b = body_json();
$cur = isset($b['current']) ? (string) $b['current'] : '';
$new = isset($b['new']) ? (string) $b['new'] : '';
$user = isset($b['username']) ? trim((string) $b['username']) : '';
$a = json_decode((string) file_get_contents(admin_file()), true);
if (!is_array($a) || !password_verify($cur, $a['hash'])) fail('Current password is incorrect.', 403);
if (strlen($new) < 12) fail('New password must be at least 12 characters.');
if ($user === '') $user = $a['username'];
if (!preg_match('/^[A-Za-z0-9_.-]{3,30}$/', $user)) fail('Invalid username.');
write_atomic(admin_file(), json_encode(array('username' => $user, 'hash' => password_hash($new, PASSWORD_DEFAULT))));
out(array('ok' => true));
