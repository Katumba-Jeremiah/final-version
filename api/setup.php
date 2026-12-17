<?php
require __DIR__ . '/lib.php';
need_post(); ensure_data();
if (is_setup()) fail('Already set up', 403);
rate_limit('setup', 8, 900);
$b = body_json();
$token = isset($b['token']) ? (string) $b['token'] : '';
$user = isset($b['username']) ? trim((string) $b['username']) : '';
$pass = isset($b['password']) ? (string) $b['password'] : '';
if (!hash_equals(SETUP_TOKEN, $token)) fail('The setup code is not correct.', 403);
if (!preg_match('/^[A-Za-z0-9_.-]{3,30}$/', $user)) fail('Username: 3 to 30 letters, numbers, dot, dash or underscore.');
if (strlen($pass) < 12) fail('Password must be at least 12 characters.');
write_atomic(admin_file(), json_encode(array('username' => $user, 'hash' => password_hash($pass, PASSWORD_DEFAULT))));
begin_login($user);
out(array('ok' => true, 'csrf' => $_SESSION['csrf'], 'user' => $user));
