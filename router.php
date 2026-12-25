<?php
/* Local router for PHP's built-in server to mirror vercel.json rewrites.
   Run: php -S 127.0.0.1:8002 router.php */
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

if ($path === '/register') {
    require __DIR__ . '/api/register.php';
    return true;
}

$file = __DIR__ . $path;
if ($path !== '/' && is_file($file)) {
    return false; // serve static asset as-is
}

if ($path === '/' || $path === '/index.html') {
    readfile(__DIR__ . '/index.html');
    return true;
}

http_response_code(404);
echo 'Not found';
return true;
