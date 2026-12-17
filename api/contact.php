<?php
require __DIR__ . '/lib.php';
need_post(); ensure_data();
rate_limit('contact', 5, 3600);
$b = body_json();
if (!empty($b['_honey'])) out(array('ok' => true, 'success' => true));  /* bots get a fake success */
function clean($v, $max) { $v = is_string($v) ? trim($v) : ''; $v = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', '', $v); return function_exists('mb_substr') ? mb_substr($v, 0, $max) : substr($v, 0, $max); }
$name = clean(isset($b['name']) ? $b['name'] : '', 100);
$email = clean(isset($b['email']) ? $b['email'] : '', 150);
$phone = clean(isset($b['phone']) ? $b['phone'] : '', 40);
$topic = clean(isset($b['interested_in']) ? $b['interested_in'] : '', 80);
$subject = clean(isset($b['subject']) ? $b['subject'] : '', 150);
$message = clean(isset($b['message']) ? $b['message'] : '', 4000);
if ($name === '' || $subject === '' || $message === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Please complete all required fields with a valid email.');
$rec = array('id' => bin2hex(random_bytes(6)), 'time' => gmdate('c'), 'read' => false,
    'name' => $name, 'email' => $email, 'phone' => $phone, 'topic' => $topic, 'subject' => $subject, 'message' => $message);
file_put_contents(messages_file(), json_encode($rec, JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);
if (defined('NOTIFY_EMAIL') && NOTIFY_EMAIL && function_exists('mail')) {
    $host = isset($_SERVER['SERVER_NAME']) ? preg_replace('/[^A-Za-z0-9.-]/', '', $_SERVER['SERVER_NAME']) : 'localhost';
    $hdr = "From: Pinnacle Website <no-reply@" . $host . ">\r\nReply-To: " . str_replace(array("\r", "\n"), '', $email) . "\r\nContent-Type: text/plain; charset=UTF-8";
    $body = "New website enquiry\n\nName: $name\nEmail: $email\nPhone: $phone\nInterested in: $topic\nSubject: $subject\n\n$message\n";
    @mail(NOTIFY_EMAIL, '=?UTF-8?B?' . base64_encode('Website enquiry: ' . $subject) . '?=', $body, $hdr);
}
out(array('ok' => true, 'success' => true));
