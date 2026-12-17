<?php
require __DIR__ . '/lib.php';
ensure_data();
$ok = authed();
out(array(
    'ok' => true,
    'setup' => is_setup(),
    'authed' => $ok,
    'user' => $ok ? $_SESSION['u'] : null,
    'csrf' => $ok ? csrf_token() : null,
    'php' => PHP_VERSION,
    'checks' => array(
        'dataFolderWritable' => is_writable(DATA_DIR),
        'siteDataWritable' => is_writable(site_root() . '/data'),
        'assetsWritable' => is_writable(site_root() . '/assets'),
        'fileinfo' => function_exists('finfo_open'),
        'mail' => function_exists('mail'),
        'uploadLimit' => ini_get('upload_max_filesize'),
        'postLimit' => ini_get('post_max_size')
    )
));
