<?php
require __DIR__ . '/lib.php';
need_post(); require_auth();
$path = safe_rel(isset($_POST['path']) ? $_POST['path'] : '');
if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
    $e = isset($_FILES['file']) ? $_FILES['file']['error'] : -1;
    fail(($e === UPLOAD_ERR_INI_SIZE || $e === UPLOAD_ERR_FORM_SIZE) ? 'File is larger than the server allows (' . ini_get('upload_max_filesize') . ').' : 'Upload failed.');
}
$ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
$types = array('webp' => array('image/webp'), 'jpg' => array('image/jpeg'), 'jpeg' => array('image/jpeg'), 'png' => array('image/png'), 'mp4' => array('video/mp4'));
if (!isset($types[$ext])) fail('This file type is not allowed.');
if (strpos($path, 'assets/images/') !== 0 && strpos($path, 'assets/video/') !== 0) fail('Files can only go in the assets folders.', 403);
$f = $_FILES['file'];
if ($f['size'] > 26 * 1024 * 1024) fail('File is too large (limit 25 MB).');
if (!function_exists('finfo_open')) fail('Server is missing the fileinfo extension, so uploads are disabled for safety.', 500);
$fi = finfo_open(FILEINFO_MIME_TYPE); $mime = finfo_file($fi, $f['tmp_name']); finfo_close($fi);
if (!in_array($mime, $types[$ext], true)) fail('The file content does not match its type (' . $mime . ').');
$target = site_root() . '/' . $path;
$dir = dirname($target);
$inUploads = (strpos($path, 'assets/images/uploads/') === 0 || strpos($path, 'assets/video/uploads/') === 0);
if (!is_dir($dir)) { if (!$inUploads) fail('Folder does not exist.', 403); if (!@mkdir($dir, 0755, true)) fail('Could not create folder.', 500); }
if (!is_file($target) && !$inUploads) fail('New files can only be added to the uploads folders.', 403);
$real = realpath($dir);
$base = realpath(site_root() . '/assets');
if ($real === false || $base === false || strpos($real, $base) !== 0) fail('Invalid location.', 403);
if (!@move_uploaded_file($f['tmp_name'], $target)) fail('Could not save the file. Check folder permissions.', 500);
@chmod($target, 0644);
out(array('ok' => true, 'path' => $path));
