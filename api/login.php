<?php
require __DIR__ . '/lib.php';
need_post(); ensure_data();
if (!is_setup()) fail('Not set up yet', 409);
rate_limit('login', 6, 900);
$b = body_json();
$user = isset($b['username']) ? (string) $b['username'] : '';
$pass = isset($b['password']) ? (string) $b['password'] : '';
$a = json_decode((string) file_get_contents(admin_file()), true);
$okUser = is_array($a) && isset($a['username']) && hash_equals(strtolower($a['username']), strtolower(trim($user)));
$okPass = is_array($a) && isset($a['hash']) && password_verify($pass, $a['hash']);
if (!($okUser && $okPass)) { usleep(400000); fail('Incorrect username or password.', 401); }
begin_login($a['username']);
out(array('ok' => true, 'csrf' => $_SESSION['csrf'], 'user' => $a['username']));
