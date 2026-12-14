<?php
// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
//
// Configures a Baïkal installation for one test run, without its web
// installer: writes config/baikal.yaml and creates a fresh SQLite database
// from Baïkal's own schema, with one user and principal per account.
//
// Environment: NM_BAIKAL_ROOT, NM_BAIKAL_VERSION, NM_BAIKAL_DB, NM_BAIKAL_REALM.
// Standard input: JSON [{"user": "...", "password": "..."}], so that
// passwords never appear on a command line.

declare(strict_types=1);

function setting(string $name): string {
    $value = getenv($name);
    if ($value === false || $value === '') {
        fwrite(STDERR, "missing $name\n");
        exit(2);
    }
    return $value;
}

$root = setting('NM_BAIKAL_ROOT');
$version = setting('NM_BAIKAL_VERSION');
$database = setting('NM_BAIKAL_DB');
$realm = setting('NM_BAIKAL_REALM');
$accounts = json_decode(stream_get_contents(STDIN), true, 4, JSON_THROW_ON_ERROR);

require $root . '/vendor/autoload.php';

$config = [
    'system' => [
        'configured_version' => $version,
        'timezone' => 'UTC',
        'card_enabled' => true,
        'cal_enabled' => true,
        'dav_auth_type' => 'Basic',
        'admin_passwordhash' => hash('sha256', bin2hex(random_bytes(32))),
        'failed_access_message' => 'user %u authentication failure for Baikal',
        'auth_realm' => $realm,
        'base_uri' => '/dav/',
        'invite_from' => 'noreply@example.org',
    ],
    'database' => [
        'encryption_key' => bin2hex(random_bytes(16)),
        'backend' => 'sqlite',
        'sqlite_file' => $database,
        'mysql' => false,
        'mysql_host' => 'localhost',
        'mysql_dbname' => 'baikal',
        'mysql_username' => 'baikal',
        'mysql_password' => '',
        'pgsql' => false,
    ],
];
file_put_contents($root . '/config/baikal.yaml', \Symfony\Component\Yaml\Yaml::dump($config, 4));

$schema = file_get_contents($root . '/Core/Resources/Db/SQLite/db.sql');
if ($schema === false) {
    fwrite(STDERR, "Baïkal's SQLite schema was not found\n");
    exit(1);
}
if (file_exists($database)) {
    unlink($database);
}
$pdo = new PDO('sqlite:' . $database, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$pdo->exec($schema);

// Basic authentication in Baïkal compares md5(user:realm:password).
$user = $pdo->prepare('INSERT INTO users (username, digesta1) VALUES (?, ?)');
$principal = $pdo->prepare('INSERT INTO principals (uri, email, displayname) VALUES (?, ?, ?)');
foreach ($accounts as $account) {
    $name = $account['user'];
    $user->execute([$name, md5($name . ':' . $realm . ':' . $account['password'])]);
    $principal->execute(['principals/' . $name, $name . '@example.org', ucfirst($name)]);
}
echo "Baïkal $version configured with " . count($accounts) . " accounts\n";
