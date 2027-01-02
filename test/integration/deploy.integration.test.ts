// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The stack (8.6) runs the Radicale that the tests passed with, and the
// example sites of the reference deployment (8.2) are accepted as published,
// TLS included. For nginx (deploy/nginx/nymphmist.conf), only
// what a test run cannot have is adapted: the paths of the snippets, a
// throwaway certificate, and the listening addresses (nginx -t opens the
// sockets: an unprivileged run cannot bind ports 80 and 443, and IPv6 may be
// absent). The Caddyfile (deploy/caddy/) is validated unchanged; Caddy
// obtains its certificates itself, and validation does not ask for them.

import { execFile } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findCaddy, findNginx, freePort } from '../servers/stack.js';

const run = promisify(execFile);
const DEPLOY = new URL('../../deploy/nginx/', import.meta.url);
const SNIPPETS = ['nymphmist-http.conf', 'nymphmist-headers.conf', 'nymphmist-dav.conf'];

describe('the stack with Radicale (8.6)', () => {
  it('runs the version that the test matrix runs (9.3)', async () => {
    const read = async (path: string): Promise<string> => readFile(new URL(`../../${path}`, import.meta.url), 'utf8');
    const stack = /image: ghcr\.io\/kozea\/radicale:([\d.]+)@sha256:/.exec(await read('deploy/compose/compose.yaml'))?.[1];
    expect(stack).toBeDefined();
    expect(stack).toBe(/^radicale==([\d.]+) /m.exec(await read('test/servers/radicale/requirements.txt'))?.[1]);
  });
});

describe('the example site of the reference deployment', () => {
  let directory: string;

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'nymphmist-deploy-'));
  });
  afterAll(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('passes nginx -t with its TLS servers', async () => {
    const snippets = join(directory, 'snippets');
    await mkdir(snippets);
    await mkdir(join(directory, 'temp'));
    for (const name of SNIPPETS) await copyFile(new URL(name, DEPLOY), join(snippets, name));
    const certificate = join(directory, 'certificate.pem');
    const key = join(directory, 'key.pem');
    await run('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-days', '1', '-subj', '/CN=nymphmist.test', '-keyout', key, '-out', certificate]);

    const site = (await readFile(new URL('nymphmist.conf', DEPLOY), 'utf8'))
      .split('\n')
      .filter((line) => !line.trimStart().startsWith('listen [::]:'))
      .join('\n')
      .replaceAll('/etc/nginx/snippets/nymphmist/', `${snippets}/`)
      .replace(/\/etc\/letsencrypt\/live\/[^/]+\/fullchain\.pem/g, certificate)
      .replace(/\/etc\/letsencrypt\/live\/[^/]+\/privkey\.pem/g, key)
      .replaceAll('listen 443 ', `listen 127.0.0.1:${String(await freePort())} `)
      .replaceAll('listen 80;', `listen 127.0.0.1:${String(await freePort())};`);
    expect(site).not.toMatch(/listen (?:443|80)\b/);
    await writeFile(join(directory, 'site.conf'), site);
    const temporary = (name: string): string => JSON.stringify(join(directory, 'temp', name));
    await writeFile(
      join(directory, 'nginx.conf'),
      `pid ${JSON.stringify(join(directory, 'nginx.pid'))};
events {}
http {
    client_body_temp_path ${temporary('client_body')};
    proxy_temp_path ${temporary('proxy')};
    fastcgi_temp_path ${temporary('fastcgi')};
    uwsgi_temp_path ${temporary('uwsgi')};
    scgi_temp_path ${temporary('scgi')};
    access_log off;
    include ${JSON.stringify(join(directory, 'site.conf'))};
}
`,
    );
    const errorLog = join(directory, 'error.log');
    const result = await run(await findNginx(), ['-t', '-p', directory, '-c', join(directory, 'nginx.conf'), '-e', errorLog]).then(
      ({ stderr }) => ({ ok: true, output: stderr }),
      (error: unknown) => ({ ok: false, output: String((error as { stderr?: unknown }).stderr ?? error) }),
    );
    expect(result.output).toContain('test is successful');
    expect(result.ok).toBe(true);
  });
});

describe('the reference Caddyfile', async () => {
  const caddy = await findCaddy();

  it.runIf(caddy !== undefined)('passes caddy validate as published, TLS automation included', async () => {
    if (caddy === undefined) return;
    const home = await mkdtemp(join(tmpdir(), 'nymphmist-caddy-'));
    try {
      const result = await run(caddy, ['validate', '--config', fileURLToPath(new URL('../../deploy/caddy/Caddyfile', import.meta.url)), '--adapter', 'caddyfile'], {
        env: { ...process.env, HOME: home, XDG_DATA_HOME: join(home, 'data'), XDG_CONFIG_HOME: join(home, 'config') },
      }).then(
        ({ stdout, stderr }) => ({ ok: true, output: `${stdout}${stderr}` }),
        (error: unknown) => ({ ok: false, output: String((error as { stderr?: unknown }).stderr ?? error) }),
      );
      expect(result.output).toContain('Valid configuration');
      expect(result.ok).toBe(true);
    } finally {
      await rm(home, { recursive: true, force: true });
    }
  });
});
