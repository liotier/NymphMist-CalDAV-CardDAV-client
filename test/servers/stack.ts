// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The server matrix of the integration and end-to-end tests (specification
// 9.3): Radicale and, where installed, Baïkal, each behind the reference
// nginx configuration (deploy/nginx/), seeded from test/fixtures/seed/.
// Where Caddy is installed, Radicale is also served through the reference
// Caddyfile (deploy/caddy/), so that both configurations pass the same
// tests.
// Everything runs natively, without containers; "npm run servers:install"
// puts the DAV servers in .cache/servers/. Passwords are drawn at random for
// each run and never written outside the run's temporary directory.

import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes, randomInt } from 'node:crypto';
import { once } from 'node:events';
import { constants } from 'node:fs';
import { access, mkdir, mkdtemp, open, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import type { Credentials } from './dav.js';
import { SEED, seedAccount } from './seed.js';

const REPOSITORY = fileURLToPath(new URL('../../', import.meta.url));
const SERVERS = join(REPOSITORY, '.cache', 'servers');
const WEB_ROOT = join(REPOSITORY, 'apps', 'web', 'dist');
const FEED_FETCHER = join(REPOSITORY, 'apps', 'feed-fetcher', 'dist', 'main.js');
const RADICALE_PYTHON = join(SERVERS, 'radicale', 'bin', 'python');
const BAIKAL_ROOT = join(SERVERS, 'baikal');
const DEPLOY = join(REPOSITORY, 'deploy', 'nginx');
const CADDYFILE = join(REPOSITORY, 'deploy', 'caddy', 'Caddyfile');
const BAIKAL_FILES = join(REPOSITORY, 'test', 'servers', 'baikal');
// "dave" begins with the mount point's name, which the reference proxy
// configurations must survive (specification 8.2); the tests of editing
// write to its account. The tests of the calendar give "erin" hers, those
// of the event editor "fiona", those of imports and exports "gina", those
// of accessibility "hedy", those of subscriptions "ines", those of busy
// times "jane" and "karl", those of attendees "lena": what one file leaves in
// an account must not reach another.
const USERS = ['alice', 'bob', 'carol', 'many', 'dave', 'erin', 'fiona', 'gina', 'hedy', 'ines', 'jane', 'karl', 'lena', 'mona', 'nora', 'olga', 'busy'] as const;
/**
 * The calendar that one account shares with another for its busy times, once
 * a test has made it: its name in the home of its owner, and in that of the
 * reader. Radicale refuses to delete a calendar that is shared (409).
 */
export const BUSY_TIMES = { owner: 'jane', own: 'plans', reader: 'karl', shared: 'jane-is-busy' } as const;
const REALM = 'NymphMist test';

export interface Account extends Credentials {
  /** Paths as the application sees them, through nginx. */
  readonly principal: string;
  readonly calendarHome: string;
  readonly addressbookHome: string;
}

export interface DavServer {
  readonly name: 'radicale' | 'baikal';
  /** nginx, serving the application and the DAV server under /dav/. */
  readonly origin: string;
  /** The same behind another nginx, which compresses every answer and then weakens the entity tag of its header (3.8). */
  readonly compressed: string;
  /** Where the well-known paths lead, through nginx (RFC 6764). */
  readonly contextPath: string;
  /** The same context on the DAV server itself, bypassing nginx (for controls). */
  readonly upstream: string;
  readonly accounts: readonly Account[];
  /** Radicale's storage folder, for test data too large to write through the proxy (generated.ts). */
  readonly storage?: string;
  /** Baïkal's outgoing mail: a folder with one file for each message. Nothing is sent. */
  readonly outbox?: string;
}

/** Radicale through the reference Caddyfile, with the same accounts and data. */
export interface CaddyFront extends DavServer {
  /** The host for native clients, where Radicale is at the root. */
  readonly nativeOrigin: string;
}

/** Radicale on an origin of its own, which answers CORS to the application served by nginx in front of Radicale (8.3). */
export interface CorsServer {
  readonly origin: string;
}

/** A host that publishes calendars, which the feed fetcher of the run may reach though it is on this machine (8.4). */
export interface FeedHost {
  readonly origin: string;
  /** What it serves: the tests write their calendars there. */
  readonly directory: string;
}

export interface StackInfo {
  readonly servers: readonly DavServer[];
  readonly cors: CorsServer;
  readonly feeds: FeedHost;
  /** Present when Caddy is installed. */
  readonly caddy: CaddyFront | undefined;
}

declare module 'vitest' {
  export interface ProvidedContext {
    stack: StackInfo;
  }
}

export interface Stack {
  readonly info: StackInfo;
  stop(): Promise<void>;
}

// Processes

interface Service {
  readonly name: string;
  readonly log: string;
  readonly child: ChildProcess;
  stop(): Promise<void>;
}

function hasExited(child: ChildProcess): boolean {
  return child.exitCode !== null || child.signalCode !== null;
}

async function logTail(path: string): Promise<string> {
  const text = await readFile(path, 'utf8').catch(() => '');
  return text.slice(-4000);
}

async function startService(
  name: string,
  command: string,
  args: readonly string[],
  options: { readonly directory: string; readonly cwd?: string; readonly env?: NodeJS.ProcessEnv },
): Promise<Service> {
  const log = join(options.directory, `${name}.log`);
  const handle = await open(log, 'a');
  const child = spawn(command, args, {
    cwd: options.cwd ?? options.directory,
    env: { ...process.env, ...options.env },
    stdio: ['ignore', handle.fd, handle.fd],
  });
  await handle.close();
  const failure = new Promise<never>((_, reject) => {
    child.once('error', reject);
  });
  failure.catch(() => undefined);
  // An immediate spawn error (missing executable) surfaces here.
  await Promise.race([failure, sleep(50)]);
  return {
    name,
    log,
    child,
    async stop() {
      if (hasExited(child)) return;
      const exit = once(child, 'exit');
      child.kill('SIGTERM');
      const stopped = await Promise.race([exit.then(() => true), sleep(5_000).then(() => false)]);
      if (!stopped) {
        child.kill('SIGKILL');
        await exit;
      }
    },
  };
}

/** Runs a command to completion, feeding it standard input; returns its output. */
async function run(command: string, args: readonly string[], env: NodeJS.ProcessEnv, input = ''): Promise<{ code: number | null; output: string }> {
  const child = spawn(command, args, { env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'pipe'] });
  let output = '';
  child.stdout.setEncoding('utf8').on('data', (chunk: string) => (output += chunk));
  child.stderr.setEncoding('utf8').on('data', (chunk: string) => (output += chunk));
  const closed = new Promise<number | null>((resolve, reject) => {
    child.once('error', reject);
    child.once('close', resolve);
  });
  child.stdin.end(input);
  return { code: await closed, output };
}

/** Waits until something answers HTTP at this URL. */
async function waitForHttp(url: string, service: Service, timeoutMs = 20_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (hasExited(service.child)) {
      throw new Error(`${service.name} exited (code ${String(service.child.exitCode)}):\n${await logTail(service.log)}`);
    }
    try {
      await fetch(url, { method: 'OPTIONS', signal: AbortSignal.timeout(2_000) });
      return;
    } catch {
      await sleep(100);
    }
  }
  throw new Error(`${service.name} did not answer at ${url} within ${String(timeoutMs)} ms:\n${await logTail(service.log)}`);
}

/**
 * A port that nothing uses, below those that systems give to outgoing
 * connections (from 32768 on Linux, from 49152 elsewhere): one of those could
 * be taken before the server it was meant for has started.
 */
export async function freePort(): Promise<number> {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const port = randomInt(20_000, 32_768);
    const server = createServer();
    const free = await new Promise<boolean>((resolve) => {
      server.once('error', () => { resolve(false); });
      server.listen(port, '127.0.0.1', () => { server.close(() => { resolve(true); }); });
    });
    if (free) return port;
  }
  throw new Error('No free port found.');
}

async function exists(path: string, mode = constants.F_OK): Promise<boolean> {
  return access(path, mode).then(
    () => true,
    () => false,
  );
}

// Servers

async function startRadicale(directory: string, credentials: readonly Credentials[]): Promise<{ service: Service; port: number; storage: string }> {
  if (!(await exists(RADICALE_PYTHON))) {
    throw new Error('Radicale is not installed: run "npm run servers:install".');
  }
  const home = join(directory, 'radicale');
  await mkdir(home);
  const users = join(home, 'users');
  await writeFile(users, credentials.map((c) => `${c.user}:${c.password}\n`).join(''), { mode: 0o600 });
  // dave tells ines when he is busy, and never with what (R-DATA-71). The calendar is made by the test.
  const shares = join(home, 'shares.csv');
  const share = {
    ShareType: 'map',
    PathOrToken: `/${BUSY_TIMES.reader}/${BUSY_TIMES.shared}/`,
    PathMapped: `/${BUSY_TIMES.owner}/${BUSY_TIMES.own}/`,
    Conversion: 'none',
    Owner: BUSY_TIMES.owner,
    User: BUSY_TIMES.reader,
    Permissions: 'f',
    EnabledByOwner: 'True',
    EnabledByUser: 'True',
    HiddenByOwner: 'False',
    HiddenByUser: 'False',
    TimestampCreated: '0',
    TimestampUpdated: '0',
    Properties: '{}',
    Actions: '{}',
  };
  await writeFile(shares, `${Object.keys(share).join(';')}\n${Object.values(share).join(';')}\n`);
  const port = await freePort();
  const config = join(home, 'config');
  await writeFile(
    config,
    `[server]
hosts = 127.0.0.1:${String(port)}

[auth]
type = htpasswd
htpasswd_filename = ${users}
htpasswd_encryption = plain
realm = ${REALM}
delay = 0
failed_auth_delay_min = 0
failed_auth_delay_max = 0

[rights]
type = owner_only

[storage]
filesystem_folder = ${join(home, 'collections')}

[sharing]
type = csv
database_path = ${shares}
collection_by_map = True

[web]
type = none

[logging]
level = warning
mask_passwords = True
`,
  );
  const service = await startService('radicale', RADICALE_PYTHON, ['-m', 'radicale', '--config', config], { directory });
  await waitForHttp(`http://127.0.0.1:${String(port)}/`, service);
  return { service, port, storage: join(home, 'collections') };
}

async function baikalAvailable(): Promise<string | undefined> {
  if (!(await exists(join(BAIKAL_ROOT, 'html', 'dav.php')))) return 'Baïkal is not installed ("npm run servers:install")';
  const php = await run(process.env['NM_PHP'] ?? 'php', ['-r', 'exit(extension_loaded("pdo_sqlite") && extension_loaded("dom") ? 0 : 3);'], {}).catch(
    (error: unknown) => ({ code: -1, output: String(error) }),
  );
  if (php.code !== 0) return `PHP with pdo_sqlite and dom is not available (${php.output.trim() || `exit ${String(php.code)}`})`;
  return undefined;
}

async function baikalVersion(): Promise<string> {
  const installed = await readFile(join(BAIKAL_ROOT, '.nymphmist-version'), 'utf8').catch(() => undefined);
  if (installed !== undefined) return installed.trim();
  const release = JSON.parse(await readFile(join(BAIKAL_FILES, 'release.json'), 'utf8')) as { version: string };
  return release.version;
}

async function startBaikal(directory: string, credentials: readonly Credentials[]): Promise<{ service: Service; port: number; outbox: string }> {
  const php = process.env['NM_PHP'] ?? 'php';
  const env = {
    NM_BAIKAL_ROOT: BAIKAL_ROOT,
    NM_BAIKAL_VERSION: await baikalVersion(),
    NM_BAIKAL_DB: join(directory, 'baikal.sqlite'),
    NM_BAIKAL_REALM: REALM,
  };
  const init = await run(php, [join(BAIKAL_FILES, 'init.php')], env, JSON.stringify(credentials));
  if (init.code !== 0) throw new Error(`Baïkal initialisation failed (exit ${String(init.code)}):\n${init.output}`);
  const port = await freePort();
  const outbox = join(directory, 'outbox');
  await mkdir(outbox);
  const mail = `sendmail_path=sh ${join(BAIKAL_FILES, 'deliver.sh')} ${outbox}`;
  const service = await startService('baikal', php, ['-d', mail, '-S', `127.0.0.1:${String(port)}`, join(BAIKAL_FILES, 'router.php')], {
    directory,
    cwd: join(BAIKAL_ROOT, 'html'),
    env: { ...env, PHP_CLI_SERVER_WORKERS: '4' },
  });
  await waitForHttp(`http://127.0.0.1:${String(port)}/dav/dav.php/`, service);
  return { service, port, outbox };
}

// The feed fetcher

async function startFeedFetcher(directory: string, port: number, trusted: string): Promise<Service> {
  if (!(await exists(FEED_FETCHER))) throw new Error('The feed fetcher is not built: run "npm run build".');
  const service = await startService('feeds', process.execPath, [FEED_FETCHER], { directory, env: { FEEDS_PORT: String(port), FEEDS_TRUSTED_ORIGINS: trusted } });
  await waitForHttp(`http://127.0.0.1:${String(port)}/health`, service);
  return service;
}

// nginx

const NGINX_CANDIDATES = ['/usr/sbin/nginx', '/usr/local/sbin/nginx', '/usr/local/nginx/sbin/nginx', '/usr/bin/nginx'];

export async function findNginx(): Promise<string> {
  const configured = process.env['NM_NGINX'];
  if (configured !== undefined && configured !== '') return configured;
  for (const candidate of NGINX_CANDIDATES) {
    if (await exists(candidate, constants.X_OK)) return candidate;
  }
  throw new Error('nginx was not found: install it (for example "apt install nginx-light") or set NM_NGINX.');
}

interface NginxSite {
  readonly port: number;
  readonly compressedPort: number;
  readonly upstreamName: string;
  readonly upstreamPort: number;
  /** Server-context file that maps /dav/ and the well-known paths. */
  readonly davSnippet: string;
}

/** The ports of what is not a site: the DAV host with CORS, the host of calendars, and the feed fetcher behind the sites. */
interface NginxPorts {
  readonly cors: number;
  readonly feeds: number;
  readonly fetcher: number;
}

const quote = (path: string): string => JSON.stringify(path);

/**
 * The test wrapper around the reference files: what differs from a
 * production site is only what a test run needs (ports, temporary paths,
 * plain HTTP on the loopback interface).
 */
function nginxConfig(directory: string, sites: readonly NginxSite[], { cors, feeds, fetcher }: NginxPorts, corsMaps: string): string {
  const temporary = (name: string): string => quote(join(directory, 'nginx', name));
  const servers = sites
    .map(
      (site) => `
    upstream ${site.upstreamName} {
        server 127.0.0.1:${String(site.upstreamPort)};
    }

    server {
        listen 127.0.0.1:${String(site.port)};
        server_name localhost;
        root ${quote(WEB_ROOT)};
        index index.html;
        include ${quote(join(DEPLOY, 'nymphmist-headers.conf'))};
        include ${quote(site.davSnippet)};${site.upstreamName === 'nymphmist_dav' ? `\n        include ${quote(join(DEPLOY, 'nymphmist-feeds.conf'))};` : ''}
    }

    # An outer proxy that compresses all that it serves. Radicale would
    # compress by itself, and leave its entity tag strong, if it were asked to.
    server {
        listen 127.0.0.1:${String(site.compressedPort)};
        server_name localhost;
        gzip on;
        gzip_types *;
        gzip_min_length 0;
        gzip_proxied any;
        location / {
            proxy_pass       http://127.0.0.1:${String(site.port)};
            proxy_set_header Accept-Encoding "";
        }
    }`,
    )
    .join('\n');
  return `# Generated for one test run by test/servers/stack.ts.
${process.getuid?.() === 0 ? 'user root;\n' : ''}daemon off;
worker_processes 1;
pid ${quote(join(directory, 'nginx.pid'))};
error_log ${quote(join(directory, 'nginx-error.log'))} warn;

events {
    worker_connections 256;
}

http {
    access_log ${quote(join(directory, 'nginx-access.log'))};
    client_body_temp_path ${temporary('client_body')};
    proxy_temp_path ${temporary('proxy')};
    fastcgi_temp_path ${temporary('fastcgi')};
    uwsgi_temp_path ${temporary('uwsgi')};
    scgi_temp_path ${temporary('scgi')};

    types {
        text/html html;
        text/css css;
        text/javascript js mjs;
        application/json json;
        application/manifest+json webmanifest;
        image/svg+xml svg;
        image/png png;
        font/woff2 woff2;
    }
    default_type application/octet-stream;
    charset utf-8;

    include ${quote(join(DEPLOY, 'nymphmist-http.conf'))};
    include ${quote(corsMaps)};
${servers}

    # The host of the DAV server in the example site, with CORS (8.3).
    server {
        listen 127.0.0.1:${String(cors)};
        server_name localhost;
        include ${quote(join(DEPLOY, 'nymphmist-cors.conf'))};
        location / {
            proxy_pass         http://nymphmist_dav;
            proxy_set_header   X-Script-Name "";
            proxy_set_header   Host $host;
        }
    }

    upstream nymphmist_feeds {
        server 127.0.0.1:${String(fetcher)};
    }

    # A host that publishes calendars, elsewhere on the web.
    server {
        listen 127.0.0.1:${String(feeds)};
        server_name localhost;
        root ${quote(join(directory, 'feeds'))};
        types { text/calendar ics; }
        # One that is not in UTF-8, and says so.
        location = /latin-2.ics { charset iso-8859-2; charset_types text/calendar; }
    }
}
`;
}

async function startNginx(directory: string, sites: readonly NginxSite[], ports: NginxPorts): Promise<Service> {
  const nginx = await findNginx();
  await mkdir(join(directory, 'nginx'));
  // The reference file, with the origin of this run's application.
  const reference = await readFile(join(DEPLOY, 'nymphmist-cors-http.conf'), 'utf8');
  if (!reference.includes('"https://nymphmist.example.org"')) throw new Error('deploy/nginx/nymphmist-cors-http.conf no longer names its example origin.');
  const corsMaps = join(directory, 'nginx', 'cors-http.conf');
  await writeFile(corsMaps, reference.replace('"https://nymphmist.example.org"', `"http://127.0.0.1:${String(sites[0]?.port)}"`));
  const config = join(directory, 'nginx.conf');
  await writeFile(config, nginxConfig(directory, sites, ports, corsMaps));
  const errorLog = join(directory, 'nginx-error.log');
  const service = await startService('nginx', nginx, ['-p', directory, '-c', config, '-e', errorLog], { directory });
  for (const site of sites) {
    await waitForHttp(`http://127.0.0.1:${String(site.port)}/`, { ...service, log: errorLog });
  }
  return service;
}

// Caddy

const CADDY_CANDIDATES = ['/usr/bin/caddy', '/usr/local/bin/caddy'];

/** The Caddy executable: NM_CADDY, or a usual place; undefined if absent. */
export async function findCaddy(): Promise<string | undefined> {
  const configured = process.env['NM_CADDY'];
  if (configured !== undefined && configured !== '') return configured;
  for (const candidate of CADDY_CANDIDATES) {
    if (await exists(candidate, constants.X_OK)) return candidate;
  }
  return undefined;
}

/**
 * The reference Caddyfile, adapted to a test run as the nginx files are:
 * plain HTTP on loopback ports instead of the two host names, the built
 * application, the run's Radicale, and no admin endpoint.
 */
export async function caddyConfig(ports: { readonly application: number; readonly native: number; readonly radicale: number; readonly fetcher: number }): Promise<string> {
  const reference = await readFile(CADDYFILE, 'utf8');
  const replacements: readonly (readonly [string, string])[] = [
    ['nymphmist.example.org {', `http://127.0.0.1:${String(ports.application)} {`],
    ['dav.example.org {', `http://127.0.0.1:${String(ports.native)} {`],
    ['root * /srv/nymphmist', `root * ${quote(WEB_ROOT)}`],
    ['reverse_proxy 127.0.0.1:5232 {', `reverse_proxy 127.0.0.1:${String(ports.radicale)} {`],
    ['reverse_proxy 127.0.0.1:8090 {', `reverse_proxy 127.0.0.1:${String(ports.fetcher)} {`],
  ];
  let config = reference;
  for (const [from, to] of replacements) {
    if (!config.includes(from)) throw new Error(`deploy/caddy/Caddyfile no longer contains "${from}".`);
    config = config.replaceAll(from, to);
  }
  return `# Generated for one test run by test/servers/stack.ts.\n{\n\tadmin off\n}\n\n${config}`;
}

async function startCaddy(directory: string, caddy: string, behind: { readonly radicale: number; readonly fetcher: number }): Promise<{ service: Service; application: number; native: number }> {
  const home = join(directory, 'caddy');
  await mkdir(home);
  const ports = { application: await freePort(), native: await freePort(), ...behind };
  const config = join(home, 'Caddyfile');
  await writeFile(config, await caddyConfig(ports));
  // Caddy keeps its state under the user's home: keep it in the run's directory.
  const service = await startService('caddy', caddy, ['run', '--config', config, '--adapter', 'caddyfile'], {
    directory,
    env: { HOME: home, XDG_DATA_HOME: join(home, 'data'), XDG_CONFIG_HOME: join(home, 'config') },
  });
  await waitForHttp(`http://127.0.0.1:${String(ports.application)}/`, service);
  return { service, application: ports.application, native: ports.native };
}

// The stack

function accounts(credentials: readonly Credentials[], paths: (user: string) => Omit<Account, keyof Credentials>): Account[] {
  return credentials.map((c) => ({ ...c, ...paths(c.user) }));
}

export async function startStack(): Promise<Stack> {
  if (!(await exists(join(WEB_ROOT, 'index.html')))) {
    throw new Error('apps/web/dist/index.html is missing: run "npm run build".');
  }
  const directory = await mkdtemp(join(tmpdir(), 'nymphmist-stack-'));
  const services: Service[] = [];
  const stop = async (): Promise<void> => {
    for (const service of services.toReversed()) await service.stop();
    if (process.env['NM_KEEP_STACK'] === '1') {
      console.info(`Stack files kept in ${directory}`);
    } else {
      await rm(directory, { recursive: true, force: true });
    }
  };

  try {
    const credentials: Credentials[] = USERS.map((user) => ({ user, password: randomBytes(18).toString('base64url') }));
    const sites: NginxSite[] = [];
    const pending: Omit<DavServer, 'origin' | 'compressed'>[] = [];

    const radicale = await startRadicale(directory, credentials);
    services.push(radicale.service);
    sites.push({ port: await freePort(), compressedPort: await freePort(), upstreamName: 'nymphmist_dav', upstreamPort: radicale.port, davSnippet: join(DEPLOY, 'nymphmist-dav.conf') });
    pending.push({
      name: 'radicale',
      contextPath: '/dav/',
      upstream: `http://127.0.0.1:${String(radicale.port)}/`,
      storage: radicale.storage,
      accounts: accounts(credentials, (user) => ({ principal: `/dav/${user}/`, calendarHome: `/dav/${user}/`, addressbookHome: `/dav/${user}/` })),
    });

    const missing = await baikalAvailable();
    if (missing === undefined) {
      const baikal = await startBaikal(directory, credentials);
      services.push(baikal.service);
      sites.push({ port: await freePort(), compressedPort: await freePort(), upstreamName: 'nymphmist_baikal', upstreamPort: baikal.port, davSnippet: join(BAIKAL_FILES, 'nginx-dav.conf') });
      pending.push({
        name: 'baikal',
        contextPath: '/dav/dav.php/',
        upstream: `http://127.0.0.1:${String(baikal.port)}/dav/dav.php/`,
        outbox: baikal.outbox,
        accounts: accounts(credentials, (user) => ({
          principal: `/dav/dav.php/principals/${user}/`,
          calendarHome: `/dav/dav.php/calendars/${user}/`,
          addressbookHome: `/dav/dav.php/addressbooks/${user}/`,
        })),
      });
    } else if (process.env['NM_REQUIRE_BAIKAL'] === '1') {
      throw new Error(`NM_REQUIRE_BAIKAL is set, but ${missing}.`);
    } else {
      console.warn(`Baïkal skipped: ${missing}.`);
    }

    const ports = { cors: await freePort(), feeds: await freePort(), fetcher: await freePort() };
    const feeds = { origin: `http://127.0.0.1:${String(ports.feeds)}`, directory: join(directory, 'feeds') };
    await mkdir(feeds.directory);
    services.push(await startFeedFetcher(directory, ports.fetcher, feeds.origin));
    services.push(await startNginx(directory, sites, ports));
    const servers: DavServer[] = pending.map((server, index) => ({
      ...server,
      origin: `http://127.0.0.1:${String(sites[index]?.port)}`,
      compressed: `http://127.0.0.1:${String(sites[index]?.compressedPort)}`,
    }));

    let caddy: CaddyFront | undefined;
    const caddyExecutable = await findCaddy();
    if (caddyExecutable !== undefined) {
      const front = await startCaddy(directory, caddyExecutable, { radicale: radicale.port, fetcher: ports.fetcher });
      services.push(front.service);
      const behindNginx = servers[0];
      if (behindNginx === undefined) throw new Error('No Radicale in the stack.');
      caddy = { ...behindNginx, origin: `http://127.0.0.1:${String(front.application)}`, nativeOrigin: `http://127.0.0.1:${String(front.native)}` };
    } else if (process.env['NM_REQUIRE_CADDY'] === '1') {
      throw new Error('NM_REQUIRE_CADDY is set, but Caddy was not found: install it or set NM_CADDY.');
    } else {
      console.warn('Caddy skipped: not installed (NM_CADDY names its executable).');
    }

    for (const server of servers) {
      for (const account of server.accounts) {
        await seedAccount(
          { origin: server.origin, calendarHome: account.calendarHome, addressbookHome: account.addressbookHome, credentials: account },
          SEED[account.user] ?? [],
        ).catch(async (error: unknown) => {
          const logs = await Promise.all(services.map(async (s) => `--- ${s.name}\n${await logTail(s.log)}`));
          throw new Error(`Seeding ${server.name} failed: ${String(error)}\n${logs.join('\n')}`);
        });
      }
    }
    return { info: { servers, caddy, feeds, cors: { origin: `http://127.0.0.1:${String(ports.cors)}` } }, stop };
  } catch (error) {
    await stop();
    throw error;
  }
}
