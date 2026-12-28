// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { readOptions } from './options.js';
import { createFeedService } from './service.js';

const options = readOptions(process.env);
const service = createFeedService(options, ({ host, outcome, bytes, ms, detail }) => {
  const more = detail === undefined ? '' : ` (${detail.replaceAll(/[\p{Cc}\s]+/gu, ' ')})`;
  console.log(`${new Date().toISOString()} ${host} ${outcome} ${String(bytes)} bytes ${String(ms)} ms${more}`);
});
service.listen(options.port, options.host, () => {
  console.log(`The feed fetcher listens on ${options.host}, port ${String(options.port)}.`);
});
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    service.close();
    service.closeAllConnections();
  });
}
