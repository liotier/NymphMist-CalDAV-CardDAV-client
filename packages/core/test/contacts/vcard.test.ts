// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The read model of vCards over the fixture corpus (R-DATA-10, R-DATA-12 to
// R-DATA-15): every property of the Apple, Evolution, Android (DAVx5),
// Google and RFC 6350 fixtures is displayed, labels follow Apple's groups,
// and hostile values stay data.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  decodeText,
  memberKey,
  parseComponent,
  readContact,
  sameName,
  splitValue,
  TECHNICAL_PROPERTIES,
  type Contact,
  type ContactField,
  type Property,
} from '../../src/index.js';

const FIXTURES = new URL('../../../../test/fixtures/', import.meta.url);

function load(path: string): { contact: Contact; properties: Property[] } {
  const card = parseComponent(readFileSync(new URL(path, FIXTURES), 'utf8'));
  const properties = card.children.filter((child): child is Property => child.kind === 'property');
  return { contact: readContact(card), properties };
}

function fieldsOf(contact: Contact, property: string): ContactField[] {
  return contact.fields.filter((field) => field.property === property);
}

/** Interpreted outside `fields`: names, organisation, images, categories, members. */
const INTERPRETED = new Set([
  'FN',
  'N',
  'NICKNAME',
  'ORG',
  'TITLE',
  'ROLE',
  'GENDER',
  'PHOTO',
  'LOGO',
  'CATEGORIES',
  'X-PHONETIC-FIRST-NAME',
  'X-PHONETIC-MIDDLE-NAME',
  'X-PHONETIC-LAST-NAME',
  'X-PHONETIC-ORG',
]);

describe('every field of a contact is displayed (R-DATA-15, M3 acceptance)', () => {
  for (const fixture of ['apple-contact.vcf', 'evolution-contact.vcf', 'davx5-contact.vcf', 'google-contact.vcf', 'vcard4-contact.vcf']) {
    it(`${fixture}: each property is a field, interpreted, or technical`, () => {
      const { contact, properties } = load(`corpus/${fixture}`);
      const shown = JSON.stringify(contact);
      for (const property of properties) {
        const name = property.name.toUpperCase();
        if (TECHNICAL_PROPERTIES.has(name)) continue;
        if (INTERPRETED.has(name)) {
          if (name === 'PHOTO') expect(contact.photos.length).toBeGreaterThan(0);
          else {
            // Each part of the value, unescaped, is somewhere in the model.
            for (const part of splitValue(property.value, ';').flatMap((p) => splitValue(p, ','))) {
              const text = decodeText(part).trim();
              if (text !== '') expect(shown, `${name}: ${text}`).toContain(JSON.stringify(text).slice(1, -1));
            }
          }
        } else {
          expect(fieldsOf(contact, name).length, name).toBeGreaterThan(0);
        }
      }
      const fields = properties.filter((p) => {
        const name = p.name.toUpperCase();
        return !TECHNICAL_PROPERTIES.has(name) && !INTERPRETED.has(name);
      });
      expect(contact.fields).toHaveLength(fields.length);
    });
  }
});

describe('readContact (R-DATA-10, R-DATA-13)', () => {
  it('reads an Apple contact: labels from item groups, relations, dates, photo', () => {
    const { contact } = load('corpus/apple-contact.vcf');
    expect(contact.version).toBe('3.0');
    expect(contact.kind).toBe('individual');
    expect(contact.formattedName).toBe('Marie Curie');
    expect(contact.name).toEqual({ family: ['Curie'], given: ['Marie'], additional: ['Salomea'], prefixes: [], suffixes: [] });
    expect(contact.organization).toEqual({ name: 'Institut du Radium', units: [] });
    const [email] = fieldsOf(contact, 'EMAIL');
    expect(email).toMatchObject({ kind: 'email', text: 'marie@example.org', preferred: true, label: { types: ['other'], custom: undefined } });
    const [phone] = fieldsOf(contact, 'TEL');
    expect(phone).toMatchObject({ kind: 'phone', text: '+33 6 00 00 00 03', label: { types: ['mobile'] } });
    const [address] = fieldsOf(contact, 'ADR');
    expect(address?.address).toMatchObject({ street: ['11 rue Pierre et Marie Curie'], locality: ['Paris'], postalCode: ['75005'], country: ['France'] });
    expect(fieldsOf(contact, 'X-ABRELATEDNAMES')[0]).toMatchObject({ kind: 'related', text: 'Pierre Curie', label: { types: ['spouse'] } });
    expect(fieldsOf(contact, 'X-ABDATE')[0]).toMatchObject({ kind: 'date', date: { year: 1895, month: 7, day: 26 }, label: { types: ['anniversary'] } });
    expect(fieldsOf(contact, 'BDAY')[0]).toMatchObject({ kind: 'date', date: { year: 1867, month: 11, day: 7 }, label: { types: ['birthday'] } });
    expect(fieldsOf(contact, 'X-SOCIALPROFILE')[0]).toMatchObject({
      kind: 'url',
      text: 'https://social.example.org/@marie',
      label: { types: ['social', 'mastodon'] },
    });
    expect(contact.photos).toHaveLength(1);
    expect(contact.photos[0]).toMatchObject({ kind: 'inline', mediaType: 'image/jpeg' });
    expect(fieldsOf(contact, 'NOTE')[0]?.kind).toBe('note');
  });

  it('keeps a custom Apple label as written', () => {
    const contact = readContact(
      parseComponent('BEGIN:VCARD\r\nVERSION:3.0\r\nFN:A\r\nitem1.TEL;type=WORK:+33 1 00\r\nITEM1.x-ablabel:Standard\\, accueil\r\nEND:VCARD\r\n'),
    );
    expect(contact.fields[0]?.label).toEqual({ types: [], custom: 'Standard, accueil' });
  });

  it('reads an Evolution contact: its relations, blog and address label', () => {
    const { contact } = load('corpus/evolution-contact.vcf');
    expect(contact.formattedName).toBe('Émilie du Châtelet');
    expect(fieldsOf(contact, 'X-EVOLUTION-SPOUSE')[0]).toMatchObject({ kind: 'related', label: { types: ['spouse'] } });
    expect(fieldsOf(contact, 'X-EVOLUTION-MANAGER')[0]).toMatchObject({ kind: 'related', text: 'Voltaire', label: { types: ['manager'] } });
    expect(fieldsOf(contact, 'X-EVOLUTION-BLOG-URL')[0]).toMatchObject({ kind: 'url', text: 'https://example.org/blog', label: { types: ['blog'] } });
    expect(fieldsOf(contact, 'TEL')[0]?.label.types).toEqual(['work']);
    expect(fieldsOf(contact, 'LABEL')[0]?.text).toBe('Château de Cirey\n52110 Cirey-sur-Blaise\nFrance');
  });

  it('reads an Android (DAVx5) contact: phonetic names, nickname, messaging, categories', () => {
    const { contact } = load('corpus/davx5-contact.vcf');
    expect(contact.phonetic).toMatchObject({ given: 'sɔfi', family: 'ʒɛʁmɛ̃' });
    expect(contact.nicknames).toEqual(['M. Le Blanc']);
    expect(fieldsOf(contact, 'IMPP')[0]).toMatchObject({ kind: 'messaging', text: 'xmpp:sophie@example.org' });
    expect(fieldsOf(contact, 'X-SIP')[0]).toMatchObject({ kind: 'messaging', label: { types: ['sip'] } });
    expect(contact.categories).toEqual(['Mathématiques', 'Famille']);
  });

  it("undoes Google's escaped colons in URLs", () => {
    const { contact } = load('corpus/google-contact.vcf');
    expect(fieldsOf(contact, 'URL')[0]).toMatchObject({ text: 'https://example.com/blog', label: { custom: 'BLOG' } });
    expect(fieldsOf(contact, 'BDAY')[0]?.date).toEqual({ year: 1980, month: 2, day: 29 });
  });

  it('reads vCard 4.0: URI telephone numbers, PREF, partial dates, gender, coordinates', () => {
    const { contact } = load('corpus/vcard4-contact.vcf');
    expect(contact.version).toBe('4.0');
    const phones = fieldsOf(contact, 'TEL');
    expect(phones.map((p) => [p.text, p.preferred, p.label.types])).toEqual([
      ['tel:+1-418-555-0102;ext=102', true, ['work']],
      ['tel:+1-418-555-0101', false, ['work', 'cell', 'video', 'text']],
      ['tel:+33612345678', false, []],
    ]);
    expect(contact.name?.suffixes).toEqual(['ing. jr', 'M.Sc.']);
    expect(fieldsOf(contact, 'BDAY')[0]?.date).toEqual({ year: undefined, month: 2, day: 3 });
    expect(fieldsOf(contact, 'ANNIVERSARY')[0]?.date).toEqual({ year: 2009, month: 8, day: 8 });
    expect(contact.gender).toEqual({ sex: 'F', identity: undefined });
    expect(fieldsOf(contact, 'GEO')[0]).toMatchObject({ kind: 'geo', coordinates: { latitude: 46.772673, longitude: -71.282945 } });
    expect(fieldsOf(contact, 'KEY')[0]).toMatchObject({ kind: 'url', text: 'https://example.org/simone.asc', label: { types: ['key', 'work'] } });
    expect(fieldsOf(contact, 'LANG').map((f) => f.text)).toEqual(['fr', 'en']);
    expect(fieldsOf(contact, 'BIRTHPLACE')[0]).toMatchObject({ kind: 'text', text: 'Québec' });
  });

  it('omits the year Apple marks as omitted', () => {
    const contact = readContact(parseComponent('BEGIN:VCARD\r\nVERSION:3.0\r\nFN:A\r\nBDAY;X-APPLE-OMIT-YEAR=1604:1604-03-15\r\nEND:VCARD\r\n'));
    expect(contact.fields[0]?.date).toEqual({ year: undefined, month: 3, day: 15 });
  });

  it('reads Apple\'s year as none where the parameter was lost, as CardBook leaves it (R-DATA-17)', () => {
    for (const line of ['BDAY:16040619', 'BDAY:1604-06-19', 'BDAY;VALUE=DATE:16040619']) {
      const contact = readContact(parseComponent(`BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Emmy Noether\r\n${line}\r\nEND:VCARD\r\n`));
      expect(contact.fields[0]?.date).toEqual({ year: undefined, month: 6, day: 19 });
    }
  });

  it("reads what Android keeps under a name of its own, as it writes it and as a server escapes it (R-DATA-15)", () => {
    const read = (value: string) => readContact(parseComponent(`BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Lise Meitner\r\nX-ANDROID-CUSTOM:${value}\r\nEND:VCARD\r\n`));
    const rest = ';;;;;;;;;;;;';
    for (const escaped of [false, true]) {
      const shown = (value: string) => {
        const { fields, nicknames } = read(escaped ? value.replaceAll(';', '\\;') : value);
        return { nicknames, fields: fields.map(({ kind, label, text, date }) => ({ kind, label: label.custom ?? label.types.join(), text, date })) };
      };
      const relation = (kind: string, label: string) => ({ nicknames: [], fields: [{ kind: 'related', label, text: kind, date: undefined }] });
      expect(shown(`vnd.android.cursor.item/relation;Gisela Lion;13;${rest}`)).toEqual(relation('Gisela Lion', 'sister'));
      expect(shown(`vnd.android.cursor.item/relation;Auguste Meitner;2;${rest}`)).toEqual(relation('Auguste Meitner', 'brother'));
      expect(shown(`vnd.android.cursor.item/relation;Otto Robert Frisch;0;nephew${rest}`)).toEqual(relation('Otto Robert Frisch', 'nephew'));
      expect(shown(`vnd.android.cursor.item/relation;Otto Hahn;99;${rest}`)).toEqual(relation('Otto Hahn', ''));
      expect(shown(`vnd.android.cursor.item/nickname;Lise;1;${rest}`)).toEqual({ nicknames: ['Lise'], fields: [] });
      expect(shown(`vnd.android.cursor.item/contact_event;1926-07-01;0;Professor${rest}`)).toEqual({ nicknames: [], fields: [{ kind: 'date', label: 'Professor', text: '1926-07-01', date: { year: 1926, month: 7, day: 1 } }] });
      expect(shown(`vnd.android.cursor.item/contact_event;--07-01;1;${rest}`).fields).toEqual([{ kind: 'date', label: 'anniversary', text: '--07-01', date: { month: 7, day: 1 } }]);
      expect(shown('vnd.android.cursor.item/something;else;1').fields).toEqual([{ kind: 'text', label: '', text: 'vnd.android.cursor.item/something;else;1', date: undefined }]);
    }
  });

  it('shows an address once that Samsung writes twice, and what differs from it (R-DATA-13)', () => {
    const shown = (address: string, samsung: string) =>
      readContact(parseComponent(`BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Lise Meitner\r\nADR;TYPE=HOME:${address}\r\nX-SAMSUNGADR;TYPE=HOME:${samsung}\r\nEND:VCARD\r\n`)).fields.map(({ property }) => property);
    expect(shown(';;12 Example Street;Exampleton;;00000;France', ';;12 Example Street;Exampleton;;00000;France;12 Example Street, 00000 Exampleton, France')).toEqual(['ADR']);
    // A comma that one escapes and the other does not.
    expect(shown(';;12\\, Example Street;Exampleton;;00000;France', ';;12, Example Street;Exampleton;;00000;France;12, Example Street 00000 Exampleton France')).toEqual(['ADR']);
    // Radicale escapes the semicolons of a property that it does not know.
    const escaped = ';;12 Example Street;Exampleton;;00000;France;12 Example Street 00000 Exampleton France'.replaceAll(';', '\\;');
    expect(shown(';;12 Example Street;Exampleton;;00000;France', escaped)).toEqual(['ADR']);
    expect(shown(';;14 Example Street;Exampleton;;00000;France', escaped)).toEqual(['ADR', 'X-SAMSUNGADR']);
    // The whole address typed in the field of the street, on two lines.
    const lines = '12 Example Street\\n00000 Exampleton';
    expect(shown(`;;${lines};;;;`, `\\;\\;${lines}\\;\\;\\;\\;\\;${lines}`)).toEqual(['ADR']);
    expect(shown(`;;${lines};;;;`, `;;${lines};;;;;${lines}`)).toEqual(['ADR']);
    expect(shown(';;12 Example Street;Exampleton;;00000;France', ';;14 Example Street;Exampleton;;00000;France;14 Example Street, 00000 Exampleton, France')).toEqual(['ADR', 'X-SAMSUNGADR']);
  });

  it('lists inline binary data of unknown properties without its content', () => {
    const contact = readContact(parseComponent('BEGIN:VCARD\r\nVERSION:3.0\r\nFN:A\r\nSOUND;ENCODING=b;TYPE=WAVE:UklGRiQ=\r\nEND:VCARD\r\n'));
    expect(contact.fields[0]).toMatchObject({ property: 'SOUND', kind: 'binary', text: '' });
  });

  it('refuses a component that is not a VCARD', () => {
    expect(() => readContact(parseComponent('BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n'))).toThrow(TypeError);
  });
});

describe('groups, in the three models (R-DATA-12)', () => {
  it("reads Apple's group dialect", () => {
    const { contact } = load('corpus/apple-group.vcf');
    expect(contact.kind).toBe('group');
    expect(contact.members.map(memberKey)).toEqual(['6b29fc40-ca47-1067-b31d-00dd010662da', '8a2d4f6b-1c3e-4b5a-9e7d-0f2a4c6e8b06']);
    expect(contact.fields).toEqual([]);
  });

  it('reads KIND:group with MEMBER', () => {
    const { contact } = load('corpus/vcard4-group.vcf');
    expect(contact.kind).toBe('group');
    expect(contact.formattedName).toBe('Comité de rédaction');
    expect(contact.members).toHaveLength(2);
  });

  it('matches members and UIDs whatever their case and URN prefix', () => {
    expect(memberKey('urn:uuid:6B29FC40-CA47')).toBe(memberKey('6b29fc40-ca47'));
    expect(memberKey(' URN:UUID:abc ')).toBe('abc');
    expect(memberKey('mailto:a@example.org')).toBe('mailto:a@example.org');
  });

  it('treats an Apple company card as an organisation', () => {
    const contact = readContact(parseComponent('BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Exemple SA\r\nORG:Exemple SA;\r\nX-ABShowAs:COMPANY\r\nEND:VCARD\r\n'));
    expect(contact.kind).toBe('org');
    expect(contact.organization).toEqual({ name: 'Exemple SA', units: [] });
  });
});

describe('hostile values stay data (R-SEC-1, R-SEC-3, R-SEC-21)', () => {
  it('keeps markup and dangerous URLs as text, and an external photo as a reference', () => {
    const { contact } = load('hostile/javascript-urls.vcf');
    expect(contact.formattedName).toBe('<script>alert(1)</script>');
    expect(fieldsOf(contact, 'URL').map((f) => f.text)).toEqual(['javascript:alert(1)', 'JaVaScRiPt:alert(2)', 'javanscript:alert(3)']);
    expect(contact.photos).toEqual([{ kind: 'external', uri: 'https://tracker.example/pixel.gif' }]);
    expect(fieldsOf(contact, 'IMPP')[0]?.text).toBe('vbscript:msgbox(1)');
  });

  it('offers no displayable source for inline data that is not a raster image', () => {
    const svg = readContact(parseComponent('BEGIN:VCARD\r\nVERSION:4.0\r\nFN:A\r\nPHOTO:data:image/svg+xml;base64,PHN2Zy8+\r\nEND:VCARD\r\n'));
    expect(svg.photos).toEqual([{ kind: 'unsupported' }]);
    const html = readContact(parseComponent('BEGIN:VCARD\r\nVERSION:3.0\r\nFN:A\r\nPHOTO;ENCODING=b:"><script>\r\nEND:VCARD\r\n'));
    expect(html.photos).toEqual([{ kind: 'unsupported' }]);
  });

  it('keeps the escaped comma of a data URI in vCard 4.0', () => {
    const contact = readContact(parseComponent('BEGIN:VCARD\r\nVERSION:4.0\r\nFN:A\r\nPHOTO:data:image/png;base64\\,iVBORw0KGgoAAAA=\r\nEND:VCARD\r\n'));
    expect(contact.photos[0]).toEqual({ kind: 'inline', mediaType: 'image/png', source: 'data:image/png;base64,iVBORw0KGgoAAAA=' });
  });

  it('lower-cases nothing it does not compare', () => {
    const contact = readContact(parseComponent('BEGIN:vcard\r\nversion:3.0\r\nfn:Lower Case\r\nend:vcard\r\n'));
    expect(contact.formattedName).toBe('Lower Case');
    expect(sameName('vcard', 'VCARD')).toBe(true);
  });
});
