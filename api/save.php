<?php
require __DIR__ . '/lib.php';
need_post(); require_auth();
$b = body_json();
$path = safe_rel(isset($b['path']) ? $b['path'] : '');
$allowed = array('data/site.json', 'data/content.json', 'data/gallery.json');
if (!in_array($path, $allowed, true)) fail('This file cannot be changed from the admin panel.', 403);
$content = isset($b['content']) && is_string($b['content']) ? $b['content'] : '';
$decoded = json_decode($content, true);
if ($decoded === null && trim($content) !== 'null') fail('Content is not valid JSON.');
$dir = site_root() . '/data';
if (!is_dir($dir)) @mkdir($dir, 0755, true);
ensure_data();
$bk = DATA_DIR . '/backups'; if (!is_dir($bk)) @mkdir($bk, 0750, true);
$target = site_root() . '/' . $path;
if (is_file($target)) @copy($target, $bk . '/' . date('Ymd-His') . '-' . basename($path));
write_atomic($target, $content);
out(array('ok' => true, 'path' => $path));
