// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Every source file starts with an SPDX licence identifier and a copyright
// line (ADR 0012, quality 9.2). Files are those Git tracks or would track.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const CHECKED = /(?:\.(?:[cm]?[jt]s|css|html|svg|ya?ml|conf|php|py|sh)|(?:^|\/)(?:Caddyfile|Dockerfile|\.dockerignore)|(?:^|\/)radicale\/config)$/;
const HEAD_LINES = 6;
const LICENCE = 'SPDX-License-Identifier: AGPL-3.0-or-later';
const COPYRIGHT = 'SPDX-FileCopyrightText: ';

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter((file) => CHECKED.test(file));

const failures = files.filter((file) => {
  const head = readFileSync(file, 'utf8').split('\n', HEAD_LINES).join('\n');
  return !head.includes(LICENCE) || !head.includes(COPYRIGHT);
});

if (failures.length > 0) {
  console.error(`Missing "${LICENCE}" or "${COPYRIGHT}..." in the first ${String(HEAD_LINES)} lines of:`);
  for (const file of failures) console.error(`  ${file}`);
  process.exit(1);
}
console.log(`SPDX headers present in ${String(files.length)} files.`);
