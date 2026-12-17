<?php
require __DIR__ . '/lib.php';
require_auth(); ensure_data();
$file = messages_file();
function load_all($file) {
    $rows = array();
    if (is_file($file)) foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $l) { $r = json_decode($l, true); if (is_array($r)) $rows[] = $r; }
    return $rows;
}
$rows = load_all($file);
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $b = body_json(); $id = isset($b['id']) ? (string) $b['id'] : ''; $act = isset($b['action']) ? $b['action'] : '';
    $new = array();
    foreach ($rows as $r) {
        if ($r['id'] === $id) { if ($act === 'delete') continue; if ($act === 'read') $r['read'] = true; }
        $new[] = $r;
    }
    $txt = ''; foreach ($new as $r) $txt .= json_encode($r, JSON_UNESCAPED_UNICODE) . "\n";
    write_atomic($file, $txt); $rows = $new;
}
out(array('ok' => true, 'messages' => array_reverse($rows)));
