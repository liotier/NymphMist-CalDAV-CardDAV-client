// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * What every account cache must do, whatever keeps it (2.5): the memory
 * cache and the IndexedDB cache run the same tests.
 */

import { describe, expect, it } from 'vitest';
import { hrefKey, type AccountCache, type StoredObject } from '../../src/index.js';

const BOOK = 'https://dav.example.org/dav/alice/book/';
const OTHER = 'https://dav.example.org/dav/alice/other/';

export function card(collection: string, name: string, etag = `"${name}-1"`): StoredObject {
  return { url: `${collection}${name}.vcf`, etag, text: `BEGIN:VCARD\r\nVERSION:4.0\r\nFN:${name}\r\nEND:VCARD\r\n` };
}

export function describeAccountCache(label: string, make: () => Promise<AccountCache>): void {
  describe(`${label} (2.5, R-ARCH-7)`, () => {
    const book = hrefKey(BOOK);
    const other = hrefKey(OTHER);

    it('knows nothing of a collection it never received', async () => {
      const cache = await make();
      expect(await cache.collections()).toEqual([]);
      expect(await cache.state(book)).toBeUndefined();
      expect(await cache.etags(book)).toEqual(new Map());
      expect(await cache.objects(book)).toEqual(new Map());
    });

    it('keeps members by key, with the state written alongside', async () => {
      const cache = await make();
      const ann = card(BOOK, 'ann');
      await cache.apply(book, { upserts: [ann, card(BOOK, 'bob')], state: { syncToken: 'token-1', ctag: undefined } });
      expect(await cache.collections()).toEqual([book]);
      expect(await cache.state(book)).toEqual({ syncToken: 'token-1', ctag: undefined });
      expect(await cache.etags(book)).toEqual(
        new Map([
          [hrefKey(ann.url), '"ann-1"'],
          [hrefKey(`${BOOK}bob.vcf`), '"bob-1"'],
        ]),
      );
      expect((await cache.objects(book)).get(hrefKey(ann.url))).toEqual(ann);
    });

    it('gives the tags of the members asked for alone, where it holds them', async () => {
      const cache = await make();
      await cache.apply(book, { upserts: [card(BOOK, 'ann'), card(BOOK, 'bob'), card(BOOK, 'eve')] });
      await cache.apply(other, { upserts: [card(OTHER, 'dan')] });
      const [ann, eve, dan, nobody] = [hrefKey(`${BOOK}ann.vcf`), hrefKey(`${BOOK}eve.vcf`), hrefKey(`${OTHER}dan.vcf`), hrefKey(`${BOOK}nobody.vcf`)];
      expect(await cache.etags(book, [eve, nobody, ann, dan])).toEqual(new Map([[eve, '"eve-1"'], [ann, '"ann-1"']]));
      expect(await cache.etags(book, [])).toEqual(new Map());
    });

    it('reads one member by key, in its own collection only', async () => {
      const cache = await make();
      const ann = card(BOOK, 'ann');
      await cache.apply(book, { upserts: [ann] });
      expect(await cache.object(book, hrefKey(ann.url))).toEqual(ann);
      expect(await cache.object(book, hrefKey(`${BOOK}nobody.vcf`))).toBeUndefined();
      expect(await cache.object(other, hrefKey(ann.url))).toBeUndefined();
    });

    it('registers a collection with its first change, even without a state', async () => {
      const cache = await make();
      await cache.apply(book, { upserts: [card(BOOK, 'ann')] });
      expect(await cache.collections()).toEqual([book]);
      expect(await cache.state(book)).toBeUndefined();
      await cache.apply(book, { state: { syncToken: undefined, ctag: 'ctag-1' } });
      await cache.apply(book, {});
      expect(await cache.state(book)).toEqual({ syncToken: undefined, ctag: 'ctag-1' });
    });

    it('replaces a member named in another spelling of the same href (R-PROTO-5)', async () => {
      const cache = await make();
      await cache.apply(book, { upserts: [{ url: `${BOOK}a%20b.vcf`, etag: '"1"', text: 'one' }] });
      await cache.apply(book, { upserts: [{ url: `${BOOK}a b.vcf`, etag: '"2"', text: 'two' }] });
      await cache.apply(book, { upserts: [{ url: `${BOOK.replace('alice', '%61lice')}a%20b.vcf`, etag: '"3"', text: 'three' }] });
      const objects = await cache.objects(book);
      expect(objects.size).toBe(1);
      expect([...objects.values()][0]?.text).toBe('three');
    });

    it('removes members by key and leaves the others', async () => {
      const cache = await make();
      await cache.apply(book, { upserts: [card(BOOK, 'ann'), card(BOOK, 'bob')] });
      await cache.apply(book, { removals: [hrefKey(`${BOOK}ann.vcf`), hrefKey(`${BOOK}nobody.vcf`)] });
      expect([...(await cache.etags(book)).keys()]).toEqual([hrefKey(`${BOOK}bob.vcf`)]);
    });

    it('keeps collections apart, and forgets one without touching another', async () => {
      const cache = await make();
      await cache.apply(book, { upserts: [card(BOOK, 'ann')], state: { syncToken: 'b', ctag: undefined } });
      await cache.apply(other, { upserts: [card(OTHER, 'ann')], state: { syncToken: 'o', ctag: undefined } });
      expect((await cache.objects(book)).size).toBe(1);
      await cache.forget(book);
      expect(await cache.collections()).toEqual([other]);
      expect(await cache.objects(book)).toEqual(new Map());
      expect(await cache.state(book)).toBeUndefined();
      expect((await cache.objects(other)).size).toBe(1);
      expect(await cache.state(other)).toEqual({ syncToken: 'o', ctag: undefined });
    });

    it('keeps local preferences as values, not as references', async () => {
      const cache = await make();
      expect(await cache.preference('shown-collections')).toBeUndefined();
      const shown = [book];
      await cache.setPreference('shown-collections', shown);
      shown.push(other);
      expect(await cache.preference('shown-collections')).toEqual([book]);
      await cache.setPreference('shown-collections', []);
      expect(await cache.preference('shown-collections')).toEqual([]);
      await cache.setPreference('shown-collections', undefined);
      expect(await cache.preference('shown-collections')).toBeUndefined();
    });
  });
}
