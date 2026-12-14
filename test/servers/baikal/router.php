<?php
// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
//
// Router for PHP's built-in server: every request under /dav/dav.php goes to
// Baïkal's own DAV entry point; anything else (the administration
// interface, static files) is not served. Baïkal's root comes from
// NM_BAIKAL_ROOT.

$root = getenv('NM_BAIKAL_ROOT');
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
if ($root === false || !is_string($path) || !str_starts_with($path, '/dav/dav.php')) {
    http_response_code(404);
    return true;
}
chdir($root . '/html');
require $root . '/html/dav.php';
