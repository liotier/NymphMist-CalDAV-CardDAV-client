// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Vitest global setup of the integration and end-to-end projects: one
// server stack per run, described to the tests through inject('stack').

import type { TestProject } from 'vitest/node';
import { startStack } from './stack.js';

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const stack = await startStack();
  project.provide('stack', stack.info);
  return () => stack.stop();
}
