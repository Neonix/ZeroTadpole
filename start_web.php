<?php
/**
 * This file is part of workerman.
 *
 * Licensed under The MIT License
 * For full copyright and license information, please see the MIT-LICENSE.txt
 * Redistributions of files must retain the above copyright notice.
 *
 * @author walkor<walkor@workerman.net>
 * @copyright walkor<walkor@workerman.net>
 * @link http://www.workerman.net/
 * @license http://www.opensource.org/licenses/mit-license.php MIT License
 */
use Workerman\Protocols\Http\Response;
use Workerman\Worker;

require_once __DIR__ . '/vendor/autoload.php';

$webRoot = realpath(__DIR__ . '/Web');
$webRoot = $webRoot === false ? __DIR__ . '/Web' : rtrim($webRoot, DIRECTORY_SEPARATOR);

$configPath = __DIR__ . '/config.json';
$config = file_exists($configPath) ? json_decode(file_get_contents($configPath), true) : array();
$webPort = isset($config['web_port']) ? (int) $config['web_port'] : 8080;

$web = new Worker('http://0.0.0.0:' . $webPort);

$web->count = 1;

$web->name = 'ZeroWeb';

$web->onMessage = static function ($connection, $request) use ($webRoot) {
    $path = rawurldecode($request->path());

    if ($path === '/') {
        $path = '/index.html';
    }

    $relativePath = ltrim($path, '/');
    $fullPath = realpath($webRoot . DIRECTORY_SEPARATOR . $relativePath);

    if ($fullPath !== false && is_dir($fullPath)) {
        $fullPath = realpath($fullPath . DIRECTORY_SEPARATOR . 'index.html');
    }

    $rootPrefix = $webRoot . DIRECTORY_SEPARATOR;
    if (
        $fullPath === false
        || strncmp($fullPath, $rootPrefix, strlen($rootPrefix)) !== 0
        || !is_file($fullPath)
    ) {
        $connection->send(new Response(404, ['Content-Type' => 'text/html; charset=utf-8'], '<h3>404 Not Found</h3>'));
        return;
    }

    // Same-origin static assets. Gzip reduces cold-start downloads; keep HTML revalidatable.
    clearstatcache(true, $fullPath);
    $ext = strtolower(pathinfo($fullPath, PATHINFO_EXTENSION));
    $types = [
        'js' => 'application/javascript; charset=utf-8',
        'mjs' => 'application/javascript; charset=utf-8',
        'css' => 'text/css; charset=utf-8',
        'html' => 'text/html; charset=utf-8',
        'json' => 'application/json; charset=utf-8',
        'svg' => 'image/svg+xml; charset=utf-8',
    ];
    $size = filesize($fullPath);
    if (isset($types[$ext]) && $size !== false && $size <= 2 * 1024 * 1024) {
        $body = file_get_contents($fullPath);
        if ($body === false) {
            $connection->send(new Response(503, ['Cache-Control' => 'no-store'], 'Asset unavailable'));
            return;
        }
        $etag = 'W/"' . hash('sha256', $body) . '"';
        $headers = [
            'Content-Type' => $types[$ext],
            'Cache-Control' => $ext === 'html' || $ext === 'json' ? 'no-cache' : 'public, max-age=3600, must-revalidate',
            'ETag' => $etag,
            'Vary' => 'Accept-Encoding',
            'X-Content-Type-Options' => 'nosniff',
        ];
        $validators = array_map('trim', explode(',', (string)$request->header('if-none-match')));
        if (in_array($etag, $validators, true) || in_array('*', $validators, true)) {
            $connection->send(new Response(304, $headers, ''));
            return;
        }
        $gzip = false;
        foreach (explode(',', strtolower((string)$request->header('accept-encoding'))) as $coding) {
            $parts = array_map('trim', explode(';', $coding));
            if ($parts[0] !== 'gzip') continue;
            $gzip = true;
            foreach (array_slice($parts, 1) as $param) {
                if (preg_match('/^q\s*=\s*([0-9.]+)$/', $param, $match) && (float)$match[1] <= 0) $gzip = false;
            }
            break;
        }
        if ($gzip && $size >= 1024 && function_exists('gzencode')) {
            $compressed = gzencode($body, 5);
            if ($compressed !== false && strlen($compressed) < strlen($body)) {
                $body = $compressed;
                $headers['Content-Encoding'] = 'gzip';
            }
        }
        $connection->send(new Response(200, $headers, $body));
        return;
    }

    $connection->send((new Response(200, ['Cache-Control' => 'public, max-age=3600, must-revalidate', 'X-Content-Type-Options' => 'nosniff']))->withFile($fullPath));
};

// 如果不是在根目录启动，则运行runAll方法
if (!defined('GLOBAL_START')) {
    Worker::runAll();
}

