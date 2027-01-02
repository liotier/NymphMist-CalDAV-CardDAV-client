// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The page's side of the worker that reads files to import, and the
// worker's own work (R-DATA-46). That the browsers start the worker under
// the policy of the deployment is tested end to end.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { answerImport, type ImportAnswer, type ImportRequest } from '../src/import-protocol.js';
import { workerReader, workerStarter } from '../src/import-reader.js';

const options = { now: new Date('2026-12-24T12:00:00Z'), product: '-//NymphMist//test//EN', me: [] };
const card = new Blob(['BEGIN:VCARD\r\nVERSION:3.0\r\nUID:1\r\nFN:Lise Meitner\r\nN:Meitner;Lise;;;\r\nEND:VCARD\r\n']);
const signal = (): AbortSignal => new AbortController().signal;

/** A worker that answers as told, across a structured clone as the real one. */
class FakeWorker extends EventTarget {
  terminated = 0;
  readonly #answer: (request: ImportRequest) => Promise<ImportAnswer> | undefined;

  constructor(answer: (request: ImportRequest) => Promise<ImportAnswer> | undefined) {
    super();
    this.#answer = answer;
  }

  postMessage(request: ImportRequest): void {
    void this.#answer(request)?.then((answer) => this.dispatchEvent(new MessageEvent('message', { data: structuredClone(answer) })));
  }

  terminate(): void {
    this.terminated++;
  }
}

const started = (worker: FakeWorker) => workerReader(() => worker as unknown as Worker);

describe('workerReader (R-DATA-46)', () => {
  it('hands the file to a worker, gives back what it read, and ends it', async () => {
    const worker = new FakeWorker(answerImport);
    const file = await started(worker)(card, options, signal());
    expect(file).toMatchObject({ kind: 'addressbook', encoding: 'utf-8', items: [{ uid: '1', title: 'Lise Meitner' }] });
    expect(worker.terminated).toBe(1);
  });

  it('says why a file was refused, or that its reading failed', async () => {
    await expect(started(new FakeWorker(answerImport))(new Blob(['Dear Lise']), options, signal())).rejects.toMatchObject({ name: 'ImportError', kind: 'nothing' });
    const worker = new FakeWorker(() => Promise.resolve({ status: 'failed', message: 'RangeError: too long' }));
    await expect(started(worker)(card, options, signal())).rejects.toThrow('RangeError: too long');
    expect(worker.terminated).toBe(1);
  });

  it('refuses a file over the limit without starting a worker', async () => {
    const start = vi.fn<() => Worker>();
    await expect(workerReader(start)(card, { ...options, limits: { bytes: 10, items: 10 } }, signal())).rejects.toMatchObject({ kind: 'too-large' });
    expect(start).not.toHaveBeenCalled();
  });

  it('ends the worker when the reading is aborted', async () => {
    const worker = new FakeWorker(() => undefined);
    const task = new AbortController();
    const reading = started(worker)(card, options, task.signal);
    task.abort();
    await expect(reading).rejects.toMatchObject({ name: 'AbortError' });
    expect(worker.terminated).toBe(1);
    await expect(started(worker)(card, options, task.signal)).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('fails with the worker', async () => {
    const worker = new FakeWorker(() => undefined);
    const reading = started(worker)(card, options, signal());
    worker.dispatchEvent(Object.assign(new Event('error', { cancelable: true }), { message: '' }));
    await expect(reading).rejects.toThrow('The worker failed');
    expect(worker.terminated).toBe(1);
  });

  it('reads the file on the page when the script of the worker cannot be had', async () => {
    const worker = new FakeWorker(() => undefined);
    const reading = started(worker)(card, options, signal());
    worker.dispatchEvent(new Event('error', { cancelable: true }));
    await expect(reading).resolves.toMatchObject({ items: [{ uid: '1' }] });
    expect(worker.terminated).toBe(1);
  });

  it('reads the file on the page where no worker can be started', async () => {
    const reader = workerReader(() => {
      throw new TypeError('Policy "nymphmist-worker" disallowed');
    });
    await expect(reader(card, options, signal())).resolves.toMatchObject({ items: [{ uid: '1' }] });
  });
});

describe('workerStarter (R-SEC-4)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('makes one policy, when a worker is first needed, that lets the script of the application through and nothing else', () => {
    const made: string[] = [];
    let createScriptURL: ((input: string) => string) | undefined;
    vi.stubGlobal('trustedTypes', {
      createPolicy: (name: string, rules: { readonly createScriptURL: (input: string) => string }) => {
        made.push(name);
        createScriptURL = rules.createScriptURL;
        return rules;
      },
    });
    const urls: unknown[] = [];
    vi.stubGlobal('Worker', function Worker(url: unknown) {
      urls.push(url);
    });
    const start = workerStarter('/assets/import-worker.js');
    expect(made).toEqual([]);
    start();
    start();
    expect(made).toEqual(['nymphmist-worker']);
    expect(urls).toEqual(['/assets/import-worker.js', '/assets/import-worker.js']);
    expect(() => createScriptURL?.('https://evil.example/worker.js')).toThrow(TypeError);
  });
});
