<?php
require __DIR__ . '/lib.php';
start_session();
$_SESSION = array();
if (session_status() === PHP_SESSION_ACTIVE) session_destroy();
out(array('ok' => true));
