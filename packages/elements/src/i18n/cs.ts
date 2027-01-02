// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Translation } from './languages.js';

/**
 * The Czech catalogue. It addresses the reader as "vy", and gives commands
 * in the infinitive or the imperative, as Czech programs do; what was done is
 * said in the passive, so that no sentence supposes the gender of the reader
 * or of a guest. A name that comes from elsewhere is never declined, and
 * weekdays stand in the nominative, as `Intl` gives them. No space before a
 * mark (R-UX-24).
 *
 * It is complete: a message that the English catalogue gains and that this
 * one lacks does not compile. Loaded on demand (ADR 0015).
 */
export const cs: Translation = {
  'common.details': 'Podrobnosti',
  'common.working': 'Probíhá zpracování…',
  'common.undo': 'Vrátit zpět',
  'common.undone': 'Změna byla vrácena zpět.',
  'common.undo.changed': 'Mezitím byla jinde provedena jiná změna, takže nebylo vráceno zpět nic.',
  'common.undo.partly': 'Nebylo vráceno zpět vše: část byla mezitím změněna jinde a zůstala, jak je.',

  'source-link.label': 'Zdrojový kód',
  'accessibility-link.label': 'Přístupnost',

  'shell.signed-in-as': 'Přihlášený účet: {$user}',
  'shell.signed-in-as-on': 'Přihlášený účet: {$user} na serveru {$server}',
  'shell.sign-out': 'Odhlásit se',
  'shell.sections': 'Oddíly',
  'shell.section.calendar': 'Kalendář',
  'shell.section.contacts': 'Kontakty',
  'shell.preferences': 'Předvolby…',
  'shell.shortcuts': 'Klávesové zkratky…',
  'shell.forget': 'Zapomenout data v tomto prohlížeči',
  'shell.forget.hint': 'Smaže kalendáře a kontakty uložené v tomto prohlížeči a odhlásí všechny karty této aplikace. Doporučeno na sdíleném počítači.',
  'shell.forget.done': 'Data uložená v tomto prohlížeči byla smazána.',
  'shell.forget.failed': 'Data uložená v tomto prohlížeči se nepodařilo smazat.',
  'shell.failed': 'Aplikaci se nepodařilo spustit.',
  'shell.failed.advice': 'Načtěte stránku znovu; pokud potíže přetrvají, oznamte to správci tohoto webu.',

  'sign-in.heading': 'Přihlášení',
  'sign-in.username': 'Uživatelské jméno',
  'sign-in.password': 'Heslo',
  'sign-in.advanced': 'Pokročilé',
  'sign-in.start-url': 'Adresa vašeho účtu nebo kolekce',
  'sign-in.start-url.hint': 'Potřebná jen tehdy, když není nalezena žádná služba: adresa od vašeho správce, například /dav/alice/.',
  'sign-in.submit': 'Přihlásit se',
  'sign-in.progress': 'Přihlašování…',
  'sign-in.colon': 'Uživatelské jméno nesmí obsahovat dvojtečku (:).',
  'sign-in.start-url.invalid': 'Tato adresa není na serveru této aplikace, {$origin}.',
  'sign-in.server': 'Server nebo e-mailová adresa',
  'sign-in.server.hint': 'Například dav.example.org. Uživatelské jméno a heslo se posílají jen tomuto serveru.',
  'sign-in.server.hint.listed': 'Jeden z: {$servers}. Uživatelské jméno a heslo se posílají jen tomuto serveru.',
  'sign-in.server.invalid': 'Toto není adresa serveru ani e-mailová adresa.',
  'sign-in.server.insecure': 'Adresa musí začínat na https: heslo se nikdy neposílá nešifrovaně.',
  'sign-in.server.not-allowed': 'Tuto aplikaci není dovoleno používat s tímto serverem.',
  'sign-in.server.moved': 'Tento server uvádí, že jeho kalendáře a kontakty jsou na jiném, {$server}. Uživatelské jméno a heslo tam nebyly odeslány.',
  'sign-in.server.moved.advice': 'Pokračujte, jen pokud ten server znáte.',
  'sign-in.server.moved.continue': 'Pokračovat s {$server}',

  'reauth.heading': 'Přihlásit se znovu',
  'reauth.explanation': 'Server už vaše heslo nepřijímá. Chcete-li pokračovat, zadejte je znovu; nic na této obrazovce se neztratí.',
  'reauth.submit': 'Pokračovat',
  'reauth.progress': 'Ověřování…',

  'diagnosis.unauthorized': 'Nesprávné uživatelské jméno nebo heslo.',
  'diagnosis.unauthorized.advice': 'Zkontrolujte je a zkuste to znovu.',
  'diagnosis.forbidden': 'Tento účet nemá povoleno používat tento server.',
  'diagnosis.forbidden.advice': 'Požádejte o přístup správce serveru.',
  'diagnosis.forbidden.explanation': 'Server odpověděl 403 Forbidden: zkontrolujte oprávnění účtu na serveru.',
  'diagnosis.cors': 'Server je dostupný, ale odmítá požadavky této aplikace.',
  'diagnosis.cors.advice': 'Oznamte to správci tohoto webu.',
  'diagnosis.cors.advice.open': 'Musí to povolit správce onoho serveru.',
  'diagnosis.cors.explanation':
    'Prohlížeč odpověď zablokoval: server DAV musí posílat hlavičky CORS, které povolují původ této aplikace (specifikace, oddíl 8.3).',
  'diagnosis.network': 'Server není dostupný.',
  'diagnosis.network.advice': 'Zkontrolujte připojení k síti a zkuste to znovu.',
  'diagnosis.network.advice.open': 'Zkontrolujte adresu a připojení k síti a zkuste to znovu.',
  'diagnosis.network.explanation': 'Potíž se sítí, DNS nebo certifikátem: prohlížeče je nerozlišují.',
  'diagnosis.timeout': 'Server neodpověděl včas.',
  'diagnosis.timeout.advice': 'Zkuste to za chvíli znovu.',
  'diagnosis.timeout.explanation': 'Požadavek byl po uplynutí časového limitu ukončen.',
  'diagnosis.no-service': 'Na této adrese nebyla nalezena žádná služba kalendářů ani kontaktů.',
  'diagnosis.no-service.advice': 'Oznamte to správci tohoto webu, nebo zadejte adresu svého účtu v části „Pokročilé“.',
  'diagnosis.no-service.advice.open': 'Zkontrolujte adresu, nebo zadejte celou adresu svého účtu, jak ji uvádí správce onoho serveru.',
  'diagnosis.no-service.explanation': 'Nebyl nalezen žádný principal: server odpověděl 404 nebo 405, nebo multistatus bez current-user-principal.',
  'diagnosis.unexpected': 'Server odpověděl neočekávaně.',
  'diagnosis.unexpected.advice': 'Oznamte to správci tohoto webu.',
  'diagnosis.unexpected.explanation': 'Odpověď není XML, nebo to není multistatus, který WebDAV vyžaduje.',
  'diagnosis.server-error': 'Na serveru došlo při odpovídání k chybě.',
  'diagnosis.server-error.advice': 'Zkuste to později; pokud potíže přetrvají, oznamte to správci tohoto webu.',
  'diagnosis.server-error.explanation': 'Server odpověděl stavem 5xx.',
  'diagnosis.refused': 'Tato adresa není povolena.',
  'diagnosis.refused.advice': 'Požadavky smějí jít jen na server této aplikace, přes HTTPS.',
  'diagnosis.refused.explanation': 'Požadavek byl odmítnut ještě před odesláním.',
  'diagnosis.moved': 'Server posílá tuto aplikaci na jinou adresu.',
  'diagnosis.moved.advice': 'Oznamte to správci tohoto webu.',
  'diagnosis.moved.explanation': 'Požadavek byl přesměrován na jiný původ, kam se přihlašovací údaje nepředávají: základ DAV musí být adresa, která odpovídá.',
  'diagnosis.policy': 'Tato aplikace není nastavena pro přístup k tomuto serveru.',
  'diagnosis.policy.advice': 'Oznamte to správci tohoto webu.',
  'diagnosis.policy.explanation':
    'Prohlížeč požadavek zablokoval: direktiva connect-src v hlavičce Content-Security-Policy tohoto webu musí uvádět původ serveru DAV (specifikace, oddíl 8.3).',
  'diagnosis.storage': 'Tento prohlížeč nemohl použít data, která pro tuto aplikaci uchovává.',
  'diagnosis.storage.advice': 'Načtěte stránku znovu; pokud potíže přetrvají, uvolněte na tomto zařízení místo.',
  'diagnosis.storage.explanation': 'Místní databázi (IndexedDB) nelze použít: je plná, byla smazána nebo zde není povolena.',
  'diagnosis.not-loaded': 'Tuto část aplikace se nepodařilo stáhnout.',
  'diagnosis.not-loaded.advice': 'Načtěte stránku znovu a zkuste to ještě jednou.',
  'diagnosis.not-loaded.explanation': 'Jeden ze souborů nedorazil: selhala síť, nebo byl web po otevření této stránky aktualizován.',
  'diagnosis.signed-out': 'Vaše přihlášení skončilo.',
  'diagnosis.signed-out.advice': 'Přihlaste se a zkuste to znovu.',
  'diagnosis.other': 'Došlo k neočekávané chybě.',
  'diagnosis.other.advice': 'Zkuste to znovu; pokud potíže přetrvají, oznamte to správci tohoto webu.',
  'diagnosis.other.explanation': 'Chyba, kterou aplikace neumí zařadit; řádky níže pomohou při hlášení.',

  'detail.request': 'Požadavek: {$method} {$url}',
  'detail.status': 'Stav HTTP: {$status}',
  'detail.content-type': 'Typ obsahu: {$type}',
  'detail.error': 'Chyba: {$kind}, {$message}',
  'detail.address': 'Adresa výše může obsahovat vaše uživatelské jméno: než tyto řádky předáte dál, jméno odstraňte.',

  'collections.heading': 'Vaše kalendáře a adresáře',
  'collections.address-books': 'Adresáře',
  'collections.calendars': 'Kalendáře',
  'collections.other-calendars': 'Kalendáře bez událostí',
  'collections.other-calendars.hint': 'Tyto kalendáře obsahují jen úkoly nebo zápisy deníku, které tato aplikace nezobrazuje.',
  'collections.read-only': '(jen pro čtení)',
  'collections.busy-only': '(jen obsazený čas)',
  'collections.busy-times.refused': 'Server už neuvádí, kdy tato osoba nemá čas. Možná už to není sdíleno.',
  'collections.busy-times.failed': 'Server nedokázal uvést, kdy tato osoba nemá čas.',
  'collections.choose': 'Vyberte kalendáře a adresáře, které se mají zobrazovat. Kdykoli to můžete změnit.',
  'collections.none': 'Na tomto účtu zatím nejsou žádné kalendáře ani adresáře.',
  'collections.none.advice': 'Vytvořte je v jiné aplikaci, nebo se zeptejte správce serveru.',
  'collections.none.create': 'Vytvořte je níže.',
  'collections.empty.addressbook': 'Zatím žádný adresář.',
  'collections.empty.calendar': 'Zatím žádný kalendář.',
  'collections.new.addressbook': 'Nový adresář…',
  'collections.new.calendar': 'Nový kalendář…',
  'collections.edit.label.addressbook': 'Upravit adresář {$name}',
  'collections.edit.label.calendar': 'Upravit kalendář {$name}',
  'collections.dialog.new.addressbook': 'Nový adresář',
  'collections.dialog.new.calendar': 'Nový kalendář',
  'collections.dialog.edit.addressbook': 'Upravit adresář {$name}',
  'collections.dialog.edit.calendar': 'Upravit kalendář {$name}',
  'collections.name': 'Název',
  'collections.name.taken.addressbook': 'Tento název už má jiný adresář.',
  'collections.name.taken.calendar': 'Tento název už má jiný kalendář.',
  'collections.color': 'Barva',
  'collections.no-color': 'Bez barvy',
  'collections.create': 'Vytvořit',
  'collections.save': 'Uložit',
  'collections.cancel': 'Zrušit',
  'collections.delete.addressbook': 'Smazat tento adresář…',
  'collections.delete.calendar': 'Smazat tento kalendář…',
  'collections.delete.question.addressbook': `.input {$count :number}
.match $count
0 {{Smazat adresář {$name}? Neobsahuje žádné kontakty.}}
one {{Smazat adresář {$name} a jeho kontakt?}}
few {{Smazat adresář {$name} a jeho {$count} kontakty?}}
* {{Smazat adresář {$name} a jeho {$count} kontaktů?}}`,
  'collections.delete.question.calendar': `.input {$count :number}
.match $count
0 {{Smazat kalendář {$name}? Neobsahuje žádné události.}}
one {{Smazat kalendář {$name} a jeho událost?}}
few {{Smazat kalendář {$name} a jeho {$count} události?}}
* {{Smazat kalendář {$name} a jeho {$count} událostí?}}`,
  'collections.delete.unseen': 'Obsahuje také to, co tato aplikace nezobrazuje:',
  'collections.delete.unseen.none': 'Neobsahuje žádné úkoly ani zápisy deníku.',
  'collections.delete.unseen.tasks': `.input {$count :number}
.match $count
one {{{$count} úkol}}
few {{{$count} úkoly}}
* {{{$count} úkolů}}`,
  'collections.delete.unseen.journals': `.input {$count :number}
.match $count
one {{{$count} zápis deníku}}
few {{{$count} zápisy deníku}}
* {{{$count} zápisů deníku}}`,
  'collections.delete.unseen.confirm': 'Smazat i toto',
  'collections.delete.scheduling.yes':
    'Mají-li události další účastníky, server je sám uvědomí: pozvané, že je událost zrušena; toho, kdo zval, že je pozvánka odmítnuta.',
  'collections.delete.scheduling.maybe':
    'Mají-li události další účastníky, server je možná sám uvědomí: pozvané, že je událost zrušena; toho, kdo zval, že je pozvánka odmítnuta.',
  'collections.delete.warning': 'Maže se na serveru, pro všechna zařízení a programy, které jej používají. Nelze to vrátit zpět.',
  'collections.delete.changed.addressbook': 'Adresář se mezitím změnil, takže nebylo smazáno nic.',
  'collections.delete.changed.calendar': 'Kalendář se mezitím změnil, takže nebylo smazáno nic.',
  'collections.delete.confirm.addressbook': 'Smazat adresář',
  'collections.delete.confirm.calendar': 'Smazat kalendář',
  'collections.delete.keep': 'Ponechat',
  'collections.working': 'Probíhá zpracování…',
  'collections.error': 'Nic nebylo změněno.',
  'collections.created.addressbook': 'Adresář {$name} byl vytvořen.',
  'collections.created.calendar': 'Kalendář {$name} byl vytvořen.',
  'collections.updated.addressbook': 'Adresář {$name} byl uložen.',
  'collections.updated.calendar': 'Kalendář {$name} byl uložen.',
  'collections.color-refused.addressbook': 'Server neukládá barvy adresářů, takže tento žádnou nemá.',
  'collections.color-refused.calendar': 'Server neukládá barvy kalendářů, takže tento žádnou nemá.',
  'collections.deleted.addressbook': 'Adresář {$name} byl smazán.',
  'collections.deleted.calendar': 'Kalendář {$name} byl smazán.',
  'collections.delete.conflict': 'Server odmítá smazat {$name}, možná proto, že k němu mají přístup jiní. Nejprve ukončete sdílení.',
  'collections.import': 'Importovat…',
  'collections.import.hint': 'Přidat události nebo kontakty ze souboru do kalendáře nebo adresáře',
  'collections.export': 'Exportovat…',
  'collections.export.hint': 'Uložit celý kalendář nebo adresář do souboru',

  'import.heading': 'Import ze souboru',
  'import.heading.named': 'Import z {$name}',
  'import.drop': 'Pusťte soubor a bude importován',
  'import.drop.several': 'Vždy jen jeden soubor',
  'import.intro': 'Události ze souboru .ics nebo kontakty ze souboru .vcf. Uvidíte, co obsahuje, dříve než se cokoli zapíše.',
  'import.file': 'Soubor',
  'import.cancel': 'Zrušit',
  'import.close': 'Zavřít',
  'import.other-file': 'Vybrat jiný soubor',
  'import.reading': 'Čtení {$name}…',
  'import.error.nothing': 'Tento soubor neobsahuje události ani kontakty: {$name}.',
  'import.error.too-large': 'Největší soubor, který zde lze importovat, má {$megabytes :number} MB, a {$name} je větší.',
  'import.error.too-many': 'Najednou lze importovat nejvýše {$items :number} událostí nebo kontaktů, a {$name} jich obsahuje víc.',
  'import.error.failed': 'Tento soubor se nepodařilo přečíst: {$name}.',
  'import.error.encoding': 'Uložte {$name} znovu v UTF-8, v programu, ze kterého pochází, nebo v textovém editoru, a pak jej importujte.',
  'import.encoding':
    'Soubor neuvádí, jak jsou jeho písmena kódována, a není v UTF-8, jak by měl být. Čteno jako většina západoevropských souborů (Windows-1252) v něm stojí:',
  'import.encoding.question': 'Je to čitelné správně?',
  'import.encoding.yes': 'Ano, pokračovat',
  'import.encoding.no': 'Ne',
  'import.count.calendar': `.input {$count :number}
.match $count
one {{Soubor obsahuje {$count} událost.}}
few {{Soubor obsahuje {$count} události.}}
* {{Soubor obsahuje {$count} událostí.}}`,
  'import.count.addressbook': `.input {$count :number}
.match $count
one {{Soubor obsahuje {$count} kontakt.}}
few {{Soubor obsahuje {$count} kontakty.}}
* {{Soubor obsahuje {$count} kontaktů.}}`,
  'import.target': 'Importovat do',
  'import.no-target.calendar': 'Do žádného ze zobrazených kalendářů nelze zapisovat. Zobrazte nebo vytvořte takový kalendář a pak soubor importujte.',
  'import.no-target.addressbook': 'Do žádného ze zobrazených adresářů nelze zapisovat. Zobrazte nebo vytvořte takový adresář a pak soubor importujte.',
  'import.comparing': 'Porovnávání s {$name}…',
  'import.compare.failed': 'Soubor se nepodařilo porovnat s {$name}, takže tam nelze nic importovat.',
  'import.new': `.input {$count :number}
.match $count
one {{Nové: {$count}.}}
few {{Nové: {$count}.}}
* {{Nové: {$count}.}}`,
  'import.same': `.input {$count :number}
.match $count
one {{Již existující, se stejným obsahem: {$count}.}}
few {{Již existující, se stejným obsahem: {$count}.}}
* {{Již existující, se stejným obsahem: {$count}.}}`,
  'import.differing': `.input {$count :number}
.match $count
one {{Již existující, s jiným obsahem: {$count}.}}
few {{Již existující, s jiným obsahem: {$count}.}}
* {{Již existující, s jiným obsahem: {$count}.}}`,
  'import.policy': 'Ty, které se liší',
  'import.policy.skip': 'Ponechat tak, jak jsou na serveru',
  'import.policy.update': 'Nahradit těmi ze souboru',
  'import.policy.copy': 'Importovat ty ze souboru vedle nich jako kopie',
  'import.older': `.input {$count :number}
.match $count
one {{Z toho v souboru starší než na serveru: {$count}.}}
few {{Z toho v souboru starší než na serveru: {$count}.}}
* {{Z toho v souboru starší než na serveru: {$count}.}}`,
  'import.kept': `.input {$count :number}
.match $count
one {{Z toho obsahující i úkol nebo zápis deníku, nebo nečitelné, a proto nikdy nenahrazované: {$count}.}}
few {{Z toho obsahující i úkol nebo zápis deníku, nebo nečitelné, a proto nikdy nenahrazované: {$count}.}}
* {{Z toho obsahující i úkol nebo zápis deníku, nebo nečitelné, a proto nikdy nenahrazované: {$count}.}}`,
  'import.notify': 'Ostatní lidé',
  'import.notify.attendees': `.input {$count :number}
.match $count
one {{Vaše schůzky mezi událostmi: {$count}.}}
few {{Vaše schůzky mezi událostmi: {$count}.}}
* {{Vaše schůzky mezi událostmi: {$count}.}}`,
  'import.notify.organizer': `.input {$count :number}
.match $count
one {{Pozvánky, na které už byla odeslána vaše odpověď: {$count}.}}
few {{Pozvánky, na které už byla odeslána vaše odpověď: {$count}.}}
* {{Pozvánky, na které už byla odeslána vaše odpověď: {$count}.}}`,
  'import.notify.yes': 'Server píše lidem sám: znovu by pozval vaše hosty a znovu odeslal vaše odpovědi.',
  'import.notify.maybe': 'Server možná píše lidem sám: znovu by pozval vaše hosty a znovu odeslal vaše odpovědi.',
  'import.notify.option': 'Nechat server, ať jim napíše',
  'import.notify.hint': 'Jinak se nikdo nic nedozví, ani teď, ani při pozdější změně těchto událostí.',
  'import.list': 'Co soubor obsahuje',
  'import.list.title.calendar': 'Událost',
  'import.list.title.addressbook': 'Kontakt',
  'import.list.when': 'Kdy',
  'import.list.outcome': 'Import',
  'import.outcome.new': 'Nové',
  'import.outcome.same': 'Již existuje',
  'import.outcome.skip': 'Ponecháno jako na serveru',
  'import.outcome.update': 'Nahrazeno',
  'import.outcome.older': 'Nahrazeno starší verzí',
  'import.outcome.copy': 'Zkopírováno',
  'import.outcome.kept': 'Nikdy se nenahrazuje',
  'import.more': 'Zobrazit další (zbývá {$count :number})',
  'import.skipped': `.input {$count :number}
.match $count
one {{Vynechána {$count} položka souboru}}
few {{Vynechány {$count} položky souboru}}
* {{Vynecháno {$count} položek souboru}}`,
  'import.skipped.line': 'Řádek',
  'import.skipped.title': 'Položka',
  'import.skipped.reason': 'Důvod',
  'import.skip.task': 'Úkol: importují se jen události',
  'import.skip.journal': 'Zápis deníku: importují se jen události',
  'import.skip.other': 'Ani událost, ani kontakt',
  'import.skip.unreadable': 'Nelze přečíst',
  'import.skip.incomplete.calendar': 'Neuvádí, kdy začíná',
  'import.skip.incomplete.addressbook': 'Neuvádí ničí jméno',
  'import.skip.message': 'Odpověď nebo zrušení, nikoli událost',
  'import.skip.old-format': 'Je ve formátu vCalendar 1.0, který je zastaralý',
  'import.skip.repeated': 'Soubor obsahuje novější verzi této položky',
  'import.submit.calendar': `.input {$count :number}
.match $count
0 {{Není co importovat}}
one {{Importovat {$count} událost}}
few {{Importovat {$count} události}}
* {{Importovat {$count} událostí}}`,
  'import.submit.addressbook': `.input {$count :number}
.match $count
0 {{Není co importovat}}
one {{Importovat {$count} kontakt}}
few {{Importovat {$count} kontakty}}
* {{Importovat {$count} kontaktů}}`,
  'import.writing': 'Importování do {$name}…',
  'common.progress': '{$done :number} z {$total :number}',
  'common.stop': 'Zastavit',
  'common.stopping': 'Zastavování…',
  'import.report.created.calendar': `.input {$count :number}
.match $count
0 {{Do {$name} nebyla importována žádná nová událost.}}
one {{Do {$name} byla importována {$count} nová událost.}}
few {{Do {$name} byly importovány {$count} nové události.}}
* {{Do {$name} bylo importováno {$count} nových událostí.}}`,
  'import.report.created.addressbook': `.input {$count :number}
.match $count
0 {{Do {$name} nebyl importován žádný nový kontakt.}}
one {{Do {$name} byl importován {$count} nový kontakt.}}
few {{Do {$name} byly importovány {$count} nové kontakty.}}
* {{Do {$name} bylo importováno {$count} nových kontaktů.}}`,
  'import.report.updated': `.input {$count :number}
.match $count
one {{Nahrazeno: {$count}.}}
few {{Nahrazeno: {$count}.}}
* {{Nahrazeno: {$count}.}}`,
  'import.report.failed': `.input {$count :number}
.match $count
one {{Nepodařilo se importovat: {$count}.}}
few {{Nepodařilo se importovat: {$count}.}}
* {{Nepodařilo se importovat: {$count}.}}`,
  'import.report.left': `.input {$count :number}
.match $count
one {{Nevyzkoušeno: {$count}. Chcete-li pokračovat, importujte stejný soubor znovu: co už existuje, bude rozpoznáno.}}
few {{Nevyzkoušeno: {$count}. Chcete-li pokračovat, importujte stejný soubor znovu: co už existuje, bude rozpoznáno.}}
* {{Nevyzkoušeno: {$count}. Chcete-li pokračovat, importujte stejný soubor znovu: co už existuje, bude rozpoznáno.}}`,
  'import.ended.aborted': 'Import byl na vaši žádost zastaven.',
  'import.ended.busy': 'Server teď nic dalšího nepřijímá.',
  'import.ended.full': 'Server už nemá pro tento účet místo.',
  'import.failure.answer': 'Odpověď',
  'import.failure.changed': 'Mezitím se na serveru změnila a zůstává tak, jak tam je',
  'import.failure.too-large': 'Je větší, než server přijímá',
  'import.failure.refused': 'Server ji odmítl',
  'import.failure.failed': 'Na serveru došlo k chybě',

  'export.heading': 'Export do souboru',
  'export.intro': 'Z kalendáře se stane jeden soubor .ics a z adresáře jeden soubor .vcf, s veškerým obsahem.',
  'export.which': 'Kalendář nebo adresář',
  'export.save': 'Uložit soubor',
  'export.cancel': 'Zrušit',
  'export.empty': 'V {$name} není co exportovat.',
  'export.unreadable': 'Nic nebylo exportováno: obsah serveru nelze přečíst.',
  'export.done': 'Exportováno do {$file}.',
  'export.left': `.input {$count :number}
.match $count
one {{Exportováno do {$file}, bez {$count} položky, kterou nelze přečíst.}}
few {{Exportováno do {$file}, bez {$count} položek, které nelze přečíst.}}
* {{Exportováno do {$file}, bez {$count} položek, které nelze přečíst.}}`,

  'preferences.heading': 'Předvolby',
  'preferences.language': 'Jazyk',
  'preferences.language.default': 'Výchozí ({$language})',
  'preferences.refresh': 'Obnovovat kalendáře a kontakty',
  'preferences.refresh.every': `.input {$minutes :number}
.match $minutes
1 {{Každou minutu}}
60 {{Každou hodinu}}
one {{Každou {$minutes} minutu}}
few {{Každé {$minutes} minuty}}
* {{Každých {$minutes} minut}}`,
  'preferences.refresh.never': 'Jen na požádání',
  'preferences.shortcuts': 'Jednotlivé klávesy jako zkratky',
  'preferences.shortcuts.hint': 'Vypněte je, pokud počítači diktujete nebo často omylem stisknete klávesu. Jejich seznam je v nabídce vašeho účtu.',
  'preferences.reminders': 'Připomenutí událostí',
  'preferences.reminders.page': 'Na této stránce',
  'preferences.reminders.system': 'Na této stránce a jako oznámení systému',
  'preferences.reminders.none': 'Žádná',
  'preferences.reminders.hint': 'Připomenutí se zobrazují, dokud je tato aplikace otevřená.',
  'preferences.reminders.ask': 'Tento prohlížeč vás před zobrazením oznámení požádá o svolení.',
  'preferences.reminders.allow': 'Povolit oznámení…',
  'preferences.reminders.denied':
    'Tento prohlížeč nedovoluje tomuto webu zobrazovat oznámení: připomenutí se zobrazují jen na této stránce. Možná to lze změnit v jeho nastavení.',
  'preferences.reminders.unsupported': 'Tento prohlížeč neumí zobrazovat oznámení tohoto webu: připomenutí se zobrazují jen na této stránce.',
  'preferences.address': 'Vaše e-mailová adresa',
  'preferences.address.hint': 'Touto adresou vás označují pozvánky na vaše události. Váš server ji neuvádí; uchovává se s vašimi předvolbami.',
  'preferences.address.invalid': 'Toto není e-mailová adresa: nebude uchována.',
  'preferences.kept.server':
    'Váš server uchovává tyto předvolby, možnosti zobrazení kalendáře a kontaktů i výběr toho, co se zobrazuje: provázejí vás do každého prohlížeče, kde se přihlásíte.',
  'preferences.kept.pending': 'Poslední změny se zatím nepodařilo zapsat na váš server. Tento prohlížeč je uchovává a zapíše je tam později.',
  'preferences.kept.browser': 'Váš server předvolby neuchovává. Zůstávají v tomto prohlížeči a ztratí se s jeho daty.',
  'preferences.close': 'Zavřít',
  'shortcuts.heading': 'Klávesové zkratky',
  'shortcuts.key': 'Klávesa',
  'shortcuts.key.delete': 'Delete',
  'shortcuts.key.ctrl': 'Ctrl',
  'shortcuts.key.enter': 'Enter',
  'shortcuts.key.escape': 'Esc',
  'shortcuts.next': 'Další kontakt',
  'shortcuts.previous': 'Předchozí kontakt',
  'shortcuts.on': 'Jediná klávesa udělá totéž co tlačítko tohoto názvu, pokud nepíšete do pole nebo formuláře. Zkratky lze vypnout v předvolbách.',
  'shortcuts.off': 'Tyto zkratky jsou vypnuté. Lze je zapnout v předvolbách.',
  'shortcuts.tip': '{$label} ({$key})',
  'shortcuts.tip.key': 'Zkratka: {$key}',

  'reminders.heading': 'Připomenutí',
  'reminders.news': 'Připomenutí: {$title}, {$when}',
  'reminders.now': 'nyní',
  'reminders.show': 'Zobrazit',
  'reminders.show.label': 'Zobrazit {$title}',
  'reminders.dismiss': 'Zavřít',
  'reminders.dismiss.label': 'Zavřít připomenutí: {$title}',
  'reminders.dismiss.all': 'Zavřít všechna',

  'sync.refresh': 'Obnovit',
  'sync.refresh.hint': 'Zeptat se serveru, co se změnilo',
  'sync.progress': 'Obnovování…',
  'sync.failed': 'Poslední obnovení se nezdařilo.',
  'sync.failed.some': 'Neobnoveno: {$names}. Ostatní je aktuální.',
  'sync.offline': 'Tento prohlížeč je offline.',
  'sync.offline.advice': 'Můžete číst, co uchovává. Dokud se spojení neobnoví, nelze změny ukládat.',
  'sync.as-of': 'Zobrazená data jsou z: {$time}.',

  'calendar.label': 'Události',
  'calendar.side': 'Datum a kalendáře',
  'calendar.picker': 'Vybrat datum',
  'calendar.untitled': 'Bez názvu',
  'calendar.all-day': 'Celý den',
  'calendar.timed': 'V určitý čas',
  'calendar.time': 'Čas',
  'calendar.empty': 'V těchto dnech nejsou žádné události.',
  'calendar.previous-month': 'Předchozí měsíc',
  'calendar.next-month': 'Další měsíc',
  'calendar.more': 'Ještě {$count :number}',
  'calendar.count': `.input {$count :number}
.match $count
one {{{$count} událost}}
few {{{$count} události}}
* {{{$count} událostí}}`,
  'calendar.place.keys': 'Alt a šipky ji přesouvají; Alt, Shift a šipky mění její konec',
  'calendar.place.confirm': 'Enter potvrdí, Escape zruší',
  'calendar.place.cancelled': 'Nepřesunuto',
  'calendar.place.fixed': 'Tuto událost nelze přesunout',
  'calendar.earlier': 'Dříve',
  'calendar.later': 'Později',
  'calendar.today': 'Dnes',
  'calendar.move': 'Data',
  'calendar.view': 'Zobrazení',
  'calendar.view.month': 'Měsíc',
  'calendar.view.weeks': 'Týdny',
  'calendar.view.week': 'Týden',
  'calendar.view.day': 'Den',
  'calendar.view.agenda': 'Seznam',
  'calendar.loading': 'Načítání událostí…',
  'calendar.search': 'Hledat události',
  'calendar.search.found': `.input {$count :number}
.match $count
0 {{Nebyla nalezena žádná událost}}
one {{Nalezena {$count} událost}}
few {{Nalezeny {$count} události}}
* {{Nalezeno {$count} událostí}}`,
  'calendar.search.none': 'Žádná událost v zobrazených kalendářích neobsahuje všechna tato slova.',
  'calendar.search.coming': 'Nadcházející',
  'calendar.search.past': 'Minulé',
  'calendar.search.more': 'Zobrazit další (zbývá {$count :number})',
  'calendar.search.back': 'Zpět do kalendáře',
  'calendar.search.export': 'Exportovat tyto události',
  'calendar.search.export.hint': 'Uložit nalezené události do souboru',
  'calendar.search.show': 'Zobrazit v kalendáři',
  'calendar.unreadable': `.input {$count :number}
.match $count
one {{{$count} událost v {$name} nelze přečíst, a proto se nezobrazuje.}}
few {{{$count} události v {$name} nelze přečíst, a proto se nezobrazují.}}
* {{{$count} událostí v {$name} nelze přečíst, a proto se nezobrazuje.}}`,
  'calendar.zone': 'Časové pásmo: {$zone}',
  'calendar.options': 'Možnosti zobrazení',
  'calendar.option.zone': 'Časové pásmo',
  'calendar.option.zone.default': 'Výchozí ({$zone})',
  'calendar.option.weeks': 'Počet týdnů v zobrazení několika týdnů',
  'calendar.option.first-day': 'První den týdne',
  'calendar.option.as-region': 'Jako ve vaší oblasti ({$value})',
  'calendar.option.weekend': 'Víkend',
  'calendar.option.hours': 'Pracovní doba',
  'calendar.option.hours.from': 'Od',
  'calendar.option.hours.to': 'Do',
  'calendar.option.clock': 'Hodiny',
  'calendar.option.background': 'Kalendáře na pozadí',
  'calendar.option.background.hint': 'Jejich události jsou bledší, ustupují, když je den plný, a nemají připomenutí.',
  'calendar.option.clock.h12': '12hodinové',
  'calendar.option.clock.h23': '24hodinové',
  'calendar.note.repeats': 'opakuje se',
  'calendar.note.tentative': 'předběžná',
  'calendar.note.cancelled': 'zrušená',
  'calendar.note.declined': 'vámi odmítnutá',
  'calendar.note.perhaps': 'možná se zúčastníte',
  'calendar.note.unanswered': 'čeká na vaši odpověď',
  'calendar.note.free': 'neblokuje váš čas',
  'calendar.birthdays': 'Narozeniny',
  'calendar.birthday': '{$name} ({$age :number})',
  'calendar.issue.unknown-zone': 'Její časové pásmo není známo: zobrazený čas může být chybný.',
  'calendar.issue.rule': 'Její opakování se nepodařilo přečíst: zobrazuje se jen první datum.',
  'calendar.issue.incomplete': 'Opakuje se příliš často: některá data se nezobrazují.',
  'calendar.issue.end': 'Její konec se nepodařilo přečíst: zobrazuje se jen začátek.',
  'calendar.issue.same-uid': 'Další události se stejným identifikátorem se nezobrazují.',

  'event-view.loading': 'Načítání…',
  'event-view.missing': 'Tato událost se změnila nebo byla smazána. Zavřete toto okno a uvidíte kalendář v současném stavu.',
  'event-view.close': 'Zavřít',
  'event-view.when': 'Kdy',
  'event-view.own-zone': 'Zadáno v časovém pásmu {$zone}',
  'event-view.repeats': 'Opakování',
  'event-view.calendar': 'Kalendář',
  'event-view.status': 'Stav',
  'event-view.location': 'Místo',
  'event-view.conference': 'Konference',
  'event-view.url': 'Web',
  'event-view.organizer': 'Organizátor',
  'event-view.attendees': 'Účastníci',
  'event-view.attendee': '{$name}: {$answer}',
  'event-view.attendee.optional': '{$name} (nepovinně): {$answer}',
  'event-view.add-contact': 'Přidat do kontaktů: {$name}',
  'event-view.attendee.unreached': 'Server nedokázal pozvánku doručit.',
  'event-view.unsent':
    'Váš server nikomu nepíše: pozvaní se o této události a o jejích změnách dozvědí od vás. Přiložte pozvánku ke zprávě: kdo ji dostane, otevřením přílohy přidá událost do kalendáře.',
  'event-view.unsent.save': 'Uložit pozvánku',
  'event-view.unsent.write': 'Napsat jim',
  'event-view.answer.accepted': 'přijato',
  'event-view.answer.declined': 'odmítnuto',
  'event-view.answer.tentative': 'možná',
  'event-view.answer.delegated': 'předáno někomu jinému',
  'event-view.answer.none': 'zatím bez odpovědi',
  'event-view.alarms': 'Připomenutí',
  'event-view.description': 'Popis',
  'event-view.attachments': 'Přílohy',
  'event-view.attachment.inside': '{$name}, uvnitř události',
  'event-view.attachment.unnamed': 'Soubor uvnitř události',
  'event-view.categories': 'Kategorie',
  'event-view.private': 'Označeno jako soukromé',
  'event-view.confidential': 'Označeno jako důvěrné',

  'event.new': 'Nová událost',
  'event.edit': 'Upravit',
  'event.duplicate': 'Duplikovat',
  'event.move': 'Přesunout do…',
  'event.move.hint': 'Přesunout tuto událost do jiného kalendáře',
  'event.delete': 'Smazat',
  'event.export': 'Exportovat',
  'event.export.hint': 'Uložit tuto událost do souboru',
  'event.actions': 'Co lze s touto událostí udělat',
  'event.card.back': 'Zpět na událost',
  'event.card.open': 'Otevřít v Kontaktech',
  'event.back': 'Zpět',
  'event.scope.this': 'Jen tento výskyt',
  'event.scope.following': 'Tento výskyt a následující',
  'event.scope.all': 'Všechny výskyty',
  'event.edit.question': '{$name} se opakuje. Co chcete upravit?',
  'event.duplicate.question': '{$name} se opakuje. Co chcete duplikovat?',
  'event.duplicate.this': 'Jen tento výskyt',
  'event.duplicate.all': 'Celá řada',
  'event.delete.question': 'Smazat {$name} z kalendáře {$calendar}? Maže se na serveru, pro všechna zařízení a programy, které tento kalendář používají.',
  'event.delete.which': 'Co smazat',
  'event.delete.confirm': 'Smazat',
  'event.delete.cancel': 'Ponechat',
  'event.delete.reply': 'Oznámit organizátorovi ({$people}), že odmítáte',
  'event.delete.changed': 'Tato událost byla mezitím změněna jinde, takže nebylo smazáno nic. Zkontrolujte ji a případně ji smažte znovu.',
  'event.deleted': 'Smazáno: {$name}.',
  'event.deleted.this': 'Byl smazán jeden výskyt: {$name}.',
  'event.deleted.following': 'Smazáno od tohoto výskytu dál: {$name}.',
  'event.move.question':
    'Přesunout {$name} z kalendáře {$calendar} do jiného? Přesouvá se na serveru, pro všechna zařízení a programy, které tyto kalendáře používají.',
  'event.move.all': 'Opakuje se: přesunou se všechny výskyty.',
  'event.move.target': 'Kalendář',
  'event.move.confirm': 'Přesunout',
  'event.move.cancel': 'Ponechat zde',
  'event.move.changed': 'Tato událost byla mezitím změněna jinde, takže nebylo přesunuto nic. Zkontrolujte ji a případně ji přesuňte znovu.',
  'event.move.gone': 'Tato událost byla mezitím smazána jinde: nebylo co přesunout.',
  'event.move.copied': 'Zkopírováno do {$target}: {$name}. Z kalendáře {$calendar} se ale nepodařilo událost odstranit: teď je v obou.',
  'event.move.refused': '{$target} tuto událost odmítá, možná proto, že už ji obsahuje. Nic nebylo přesunuto.',
  'event.moved': 'Přesunuto do {$calendar}: {$name}.',
  'event.moved.hidden': 'Přesunuto do kalendáře {$calendar}, který se nezobrazuje: {$name}.',
  'event.place.question': 'Změnit {$name} na: {$when}?',
  'event.place.repeats': 'Opakuje se. Ostatní výskyty, které vyberete, se změní o tolik co tento.',
  'event.place.drops': `.input {$count :number}
.match $count
one {{Smaže {$count} výskyt, který byl změněn samostatně: do nového opakování nezapadá.}}
few {{Smaže {$count} výskyty, které byly změněny samostatně: do nového opakování nezapadají.}}
* {{Smaže {$count} výskytů, které byly změněny samostatně: do nového opakování nezapadají.}}`,
  'event.place.partial':
    'Výskyty od tohoto dál byly změněny, ale server neuvedl, zda před nimi ukončil dřívější řadu: některé mohou být dvakrát. Dokončete to tím, že je změníte znovu.',
  'event.place.confirm': 'Změnit',
  'event.place.cancel': 'Nechat beze změny',
  'event.place.busy': 'Poslední změna se ještě ukládá. Zkuste to za chvíli znovu.',
  'event.place.organizer': 'Termín události {$name} může změnit jen její organizátor.',
  'event.place.changed': 'Tato událost byla mezitím změněna jinde, takže byla ponechána v současném stavu. Zkontrolujte ji a případně ji změňte znovu.',
  'event.placed': 'Nový termín události {$name}: {$when}.',
  'event.placed.this': 'Nový termín tohoto výskytu události {$name}: {$when}.',
  'event.placed.following': 'Událost {$name} byla změněna od tohoto výskytu dál; jeho nový termín: {$when}.',
  'event.placed.all': 'Byly změněny všechny výskyty události {$name}. Nový termín tohoto: {$when}.',
  'event.created': 'Událost byla vytvořena v kalendáři {$calendar}.',
  'event.created.hidden': 'Událost byla vytvořena v kalendáři {$calendar}, který se nezobrazuje.',
  'event.saved': 'Událost byla uložena.',
  'event.saved.merged': 'Událost byla uložena i se změnami, které mezitím vznikly jinde.',
  'event.saved.stale': 'Událost byla uložena, ale zatím ji nebylo možné znovu načíst ze serveru: příští obnovení ji ukáže tak, jak tam je.',
  'event.refused.missing': 'Tato událost se změnila nebo byla smazána. Kalendář ukazuje současný stav.',
  'event.refused.read-only': 'Tento kalendář je jen pro čtení.',
  'event.refused.stale': 'Tato událost se znovu načítá ze serveru. Zkuste to za chvíli znovu.',
  'event.refused.unreadable': 'Tuto událost nelze přečíst, takže ji nelze změnit.',
  'event.refused.foreign': 'Tato událost je uložena spolu s něčím jiným, například s úkolem, co tato aplikace nesmí zapisovat. Zde ji nelze změnit.',

  'scheduling.asking': 'Zjišťuje se, zda server o této změně uvědomí ostatní…',
  'scheduling.organizer.yes': 'Server pozvané sám uvědomí: {$people}.',
  'scheduling.organizer.maybe': 'Server možná pozvané sám uvědomí: {$people}.',
  'scheduling.organizer.no': 'Server nikoho neuvědomí. O této změně se musí dozvědět od vás: {$people}.',
  'scheduling.attendee.yes': 'Server pošle vaši odpověď organizátorovi: {$people}.',
  'scheduling.attendee.maybe': 'Server možná pošle vaši odpověď organizátorovi: {$people}.',
  'scheduling.attendee.no': 'Server nikoho neuvědomí. Vaši odpověď se organizátor musí dozvědět od vás: {$people}.',

  'event-editor.heading.new': 'Nová událost',
  'event-editor.heading.edit': 'Upravit {$name}',
  'event-editor.heading.copy': 'Kopie: {$name}',
  'event-editor.scope.this': 'Jen výskyt {$date}',
  'event-editor.scope.following': 'Výskyt {$date} a následující',
  'event-editor.scope.all': 'Všechny výskyty',
  'event-editor.copy.invites-nobody': 'Kopie nikoho nezve.',
  'event-editor.calendar': 'Kalendář',
  'event-editor.title': 'Název',
  'event-editor.answer': 'Vaše odpověď',
  'event-editor.answer.hint': 'Jste mezi pozvanými: ostatní pole patří organizátorovi.',
  'event-editor.start-date': 'Datum začátku',
  'event-editor.start-time': 'Čas začátku',
  'event-editor.end-date': 'Datum konce',
  'event-editor.end-time': 'Čas konce',
  'event-editor.first-day': 'První den',
  'event-editor.last-day': 'Poslední den',
  'event-editor.zone': 'Časové pásmo',
  'event-editor.zone.end': 'Časové pásmo konce',
  'event-editor.zone.floating': 'Žádné: všude stejná hodina',
  'event-editor.zone.apart': 'Končí v jiném časovém pásmu',
  'event-editor.zone.here': 'V pásmu {$zone}: {$when}',
  'event-editor.clashes': `.input {$others :number}
.match $others
0 {{Ve stejnou dobu: {$events}}}
one {{Ve stejnou dobu: {$events} a ještě jedna}}
few {{Ve stejnou dobu: {$events} a ještě {$others}}}
* {{Ve stejnou dobu: {$events} a ještě {$others}}}`,

  'event-view.busy-only': 'Tento kalendář sdílí, kdy jeho vlastník nemá čas, nikoli proč.',

  'availability.open': 'Volné termíny…',
  'availability.open.hint': 'Vypsat, kdy máte volno, jako text ke vložení do zprávy',
  'availability.heading': 'Moje volné termíny',
  'availability.hint': 'Co tyto kalendáře nechávají volné: {$calendars}. Text neuvádí žádnou událost.',
  'availability.no-calendar': 'Nezobrazuje se žádný z vašich kalendářů: nelze určit, kdy máte volno.',
  'availability.days': 'Počet dnů',
  'availability.weekends': 'I víkendy',
  'availability.least': 'Trvající alespoň',
  'availability.text': 'Text ke zkopírování',
  'availability.line': '{$day}: {$times}',
  'availability.line.none': '{$day}: žádné volno',
  'availability.zone': '(časové pásmo: {$zone})',
  'availability.copy': 'Kopírovat',
  'availability.copied': 'Text byl zkopírován.',
  'availability.selected': 'Prohlížeč nedovolil text zkopírovat. Je označený: zkopírujte jej klávesnicí.',

  'event-editor.repeat': 'Opakování',
  'event-editor.repeat.frequency': 'Opakuje se',
  'event-editor.repeat.none': 'Neopakuje se',
  'event-editor.repeat.DAILY': 'Denně',
  'event-editor.repeat.WEEKLY': 'Týdně',
  'event-editor.repeat.MONTHLY': 'Měsíčně',
  'event-editor.repeat.YEARLY': 'Ročně',
  'event-editor.repeat.custom': 'Podle vlastního pravidla',
  'event-editor.repeat.custom.kept': 'Tento formulář nenabízí pravidlo, podle něhož se událost opakuje. Zůstane zachováno, pokud nevyberete jiné opakování.',
  'event-editor.repeat.interval.DAILY': 'Po kolika dnech',
  'event-editor.repeat.interval.WEEKLY': 'Po kolika týdnech',
  'event-editor.repeat.interval.MONTHLY': 'Po kolika měsících',
  'event-editor.repeat.interval.YEARLY': 'Po kolika letech',
  'event-editor.repeat.weekdays': 'V těchto dnech',
  'event-editor.repeat.on': 'Kdy',
  'event-editor.repeat.on.day': '{$day :number}. den v měsíci',
  'event-editor.repeat.on.date': 'Stejné datum',
  'event-editor.repeat.on.weekday': `.input {$ordinal :number}
.input {$weekday :string}
.match $ordinal $weekday
1 * {{První {$weekday} v měsíci}}
2 středa {{Druhá {$weekday} v měsíci}}
2 sobota {{Druhá {$weekday} v měsíci}}
2 neděle {{Druhá {$weekday} v měsíci}}
2 pondělí {{Druhé {$weekday} v měsíci}}
2 úterý {{Druhé {$weekday} v měsíci}}
2 * {{Druhý {$weekday} v měsíci}}
3 * {{Třetí {$weekday} v měsíci}}
* středa {{Čtvrtá {$weekday} v měsíci}}
* sobota {{Čtvrtá {$weekday} v měsíci}}
* neděle {{Čtvrtá {$weekday} v měsíci}}
* pondělí {{Čtvrté {$weekday} v měsíci}}
* úterý {{Čtvrté {$weekday} v měsíci}}
* * {{Čtvrtý {$weekday} v měsíci}}`,
  'event-editor.repeat.on.last-weekday': 'Poslední {$weekday} v měsíci',
  'event-editor.repeat.on.last-day': 'Poslední den v měsíci',
  'event-editor.repeat.end': 'Konec',
  'event-editor.repeat.end.never': 'Nikdy',
  'event-editor.repeat.end.until': 'K určitému datu',
  'event-editor.repeat.end.count': 'Po určitém počtu výskytů',
  'event-editor.repeat.until': 'Do',
  'event-editor.repeat.count': 'Počet výskytů',
  'event-editor.alarm': 'Připomenutí {$position :number}',
  'event-editor.alarm.amount': 'Kolik',
  'event-editor.alarm.unit': 'Jednotka',
  'event-editor.alarm.relation': 'Kdy',
  'event-editor.alarm.unit.minutes': 'minut',
  'event-editor.alarm.unit.hours': 'hodin',
  'event-editor.alarm.unit.days': 'dnů',
  'event-editor.alarm.unit.weeks': 'týdnů',
  'event-editor.alarm.relation.before-start': 'před začátkem',
  'event-editor.alarm.relation.after-start': 'po začátku',
  'event-editor.alarm.relation.before-end': 'před koncem',
  'event-editor.alarm.relation.after-end': 'po konci',
  'event-editor.alarm.add': 'Přidat připomenutí',
  'event-editor.alarm.remove': 'Odebrat připomenutí {$position :number}',
  'event-editor.conference': 'Odkaz na online schůzku',
  'event-editor.url': 'Webová adresa',
  'event-editor.more': 'Další pole',
  'event-editor.category': 'Nová kategorie',
  'event-editor.category.add': 'Přidat',
  'event-editor.category.remove': 'Odebrat kategorii {$name}',
  'event-editor.person': 'Pozvat',
  'event-editor.person.hint': 'Jméno nebo skupina z vašich kontaktů, nebo e-mailová adresa.',
  'event-editor.person.add': 'Přidat',
  'event-editor.person.remove': 'Odebrat: {$name}',
  'event-editor.person.role': 'Účast',
  'event-editor.person.answer': 'Odpověď',
  'event-editor.person.group': `.input {$count :number}
.match $count
one {{skupina, {$count} osoba}}
few {{skupina, {$count} osoby}}
* {{skupina, {$count} osob}}`,
  'event-editor.person.found': `.input {$count :number}
.match $count
0 {{Nikdo nebyl nalezen. Koho nemáte v kontaktech, toho můžete pozvat celou e-mailovou adresou.}}
one {{Nalezeno: {$count}.}}
few {{Nalezeno: {$count}.}}
* {{Nalezeno: {$count}.}}`,
  'event-editor.person.found.first': 'Nalezeno: {$count}; zde je prvních {$shown}. Ostatní najdete, když napíšete víc.',
  'event-editor.person.unknown': 'Nikoho toho jména v kontaktech nemáte a není to e-mailová adresa.',
  'event-editor.person.as': 'Zvete jako {$address}.',
  'event-editor.person.again': 'Termín se mění: dosavadní odpovědi platily pro dřívější a všichni budou dotázáni znovu.',
  'event-editor.person.busy': 'V této době nemají čas: {$people}.',
  'event-editor.person.free': 'V této době mají čas: {$people}.',
  'event-editor.person.not-yours':
    'Organizátorem této události je {$name} a zvát může jen organizátor. Pokud jste to vy, zadejte svou e-mailovou adresu v předvolbách.',
  'event-editor.own-address.missing': 'Pozvánky potřebují vaši e-mailovou adresu, na kterou lidé odpovídají.',
  'event-editor.role.required': 'nutná',
  'event-editor.role.optional': 'nepovinná',
  'event-editor.role.chair': 'vede',
  'event-editor.role.informed': 'na vědomí',
  'event-editor.busy': 'Můj čas zobrazit jako',
  'event-editor.busy.busy': 'Obsazený',
  'event-editor.busy.free': 'Volný',
  'event-editor.status.none': 'Neuvedeno',
  'event-editor.status.CONFIRMED': 'Potvrzená',
  'event-editor.status.TENTATIVE': 'Předběžná',
  'event-editor.status.CANCELLED': 'Zrušená',
  'event-editor.privacy': 'Soukromí',
  'event-editor.privacy.PUBLIC': 'Veřejné',
  'event-editor.privacy.PRIVATE': 'Soukromé',
  'event-editor.privacy.CONFIDENTIAL': 'Důvěrné',
  'event-editor.color': 'Barva',
  'event-editor.color.none': 'Podle kalendáře',
  'event-editor.color.crimson': 'Karmínová',
  'event-editor.color.orange': 'Oranžová',
  'event-editor.color.gold': 'Zlatá',
  'event-editor.color.green': 'Zelená',
  'event-editor.color.teal': 'Modrozelená',
  'event-editor.color.skyblue': 'Nebesky modrá',
  'event-editor.color.royalblue': 'Královská modrá',
  'event-editor.color.navy': 'Námořnická modrá',
  'event-editor.color.purple': 'Fialová',
  'event-editor.color.hotpink': 'Růžová',
  'event-editor.color.sienna': 'Hnědá',
  'event-editor.color.gray': 'Šedá',
  'event-editor.problem.date': 'Zadejte úplné datum.',
  'event-editor.problem.time': 'Zadejte úplný čas.',
  'event-editor.problem.number': 'Zadejte celé číslo, nejvýše 9999.',
  'event-editor.problem.end': 'Událost končí dříve, než začíná.',
  'event-editor.problem.until': 'Opakování končí dříve, než událost začíná.',
  'event-editor.error': 'Událost nebyla uložena.',
  'event-editor.error.too-large': 'Událost nebyla uložena: je větší, než tento kalendář přijímá.',
  'event-editor.error.changing': 'Událost nebyla uložena: na serveru se neustále mění. Zkuste to za chvíli znovu.',
  'event-editor.error.forbidden': 'Událost nebyla uložena: tento účet nesmí měnit tento kalendář nebo tuto událost.',
  'event-editor.error.unauthorized': 'Událost nebyla uložena. Přihlaste se znovu a pak ji uložte: vaše změny zůstávají zachovány.',
  'event-editor.error.partial':
    'Výskyty od tohoto dál byly uloženy, ale server neuvedl, zda před nimi ukončil dřívější řadu: některé mohou být dvakrát. Změnu dokončete tím, že ji uložíte znovu.',
  'event-editor.discard.question': 'Zahodit vaše změny této události?',
  'event-editor.conflict.heading': 'Tato událost byla změněna jinde',
  'event-editor.conflict.nothing': 'nic',
  'event-editor.deleted.heading': 'Tato událost byla smazána jinde',
  'event-editor.gone.heading': 'Tento výskyt už neexistuje',
  'event-editor.gone.explanation':
    'Během vašich úprav byl jinde smazán nebo bylo změněno opakování události. Ponechte si svou verzi jako samostatnou událost, nebo ji zahoďte.',
  'event-editor.gone.keep': 'Ponechat jako novou událost',
  'event-editor.drops.heading': 'Některé výskyty by se ztratily',
  'event-editor.drops.explanation': `.input {$count :number}
.match $count
one {{{$count} výskyt byl změněn samostatně a do nového opakování nezapadá. Uložením se smaže.}}
few {{{$count} výskyty byly změněny samostatně a do nového opakování nezapadají. Uložením se smažou.}}
* {{{$count} výskytů bylo změněno samostatně a do nového opakování nezapadá. Uložením se smažou.}}`,
  'event-editor.drops.confirm': 'Přesto uložit',

  'alarm.at-start': 'Na začátku',
  'alarm.before-start': '{$duration} před začátkem',
  'alarm.after-start': '{$duration} po začátku',
  'alarm.at-end': 'Na konci',
  'alarm.before-end': '{$duration} před koncem',
  'alarm.after-end': '{$duration} po konci',

  'recurrence.daily': `.input {$interval :number}
.match $interval
1 {{Každý den}}
one {{Každý {$interval}. den}}
few {{Každé {$interval} dny}}
* {{Každých {$interval} dnů}}`,
  'recurrence.weekly': `.input {$interval :number}
.match $interval
1 {{Každý týden}}
one {{Každý {$interval}. týden}}
few {{Každé {$interval} týdny}}
* {{Každých {$interval} týdnů}}`,
  'recurrence.weekly-on': `.input {$interval :number}
.match $interval
1 {{Každý týden: {$days}}}
one {{Každý {$interval}. týden: {$days}}}
few {{Každé {$interval} týdny: {$days}}}
* {{Každých {$interval} týdnů: {$days}}}`,
  'recurrence.monthly': `.input {$interval :number}
.match $interval
1 {{Každý měsíc}}
one {{Každý {$interval}. měsíc}}
few {{Každé {$interval} měsíce}}
* {{Každých {$interval} měsíců}}`,
  'recurrence.monthly-day': `.input {$interval :number}
.match $interval
1 {{Každý měsíc, {$day :number}. den}}
one {{Každý {$interval}. měsíc, {$day :number}. den}}
few {{Každé {$interval} měsíce, {$day :number}. den}}
* {{Každých {$interval} měsíců, {$day :number}. den}}`,
  'recurrence.monthly-last-day': `.input {$interval :number}
.match $interval
1 {{Každý měsíc, poslední den}}
one {{Každý {$interval}. měsíc, poslední den}}
few {{Každé {$interval} měsíce, poslední den}}
* {{Každých {$interval} měsíců, poslední den}}`,
  'recurrence.monthly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.input {$weekday :string}
.match $interval $ordinal $weekday
1 1 * {{Každý měsíc: první {$weekday}}}
1 2 středa {{Každý měsíc: druhá {$weekday}}}
1 2 sobota {{Každý měsíc: druhá {$weekday}}}
1 2 neděle {{Každý měsíc: druhá {$weekday}}}
1 2 pondělí {{Každý měsíc: druhé {$weekday}}}
1 2 úterý {{Každý měsíc: druhé {$weekday}}}
1 2 * {{Každý měsíc: druhý {$weekday}}}
1 3 * {{Každý měsíc: třetí {$weekday}}}
1 4 středa {{Každý měsíc: čtvrtá {$weekday}}}
1 4 sobota {{Každý měsíc: čtvrtá {$weekday}}}
1 4 neděle {{Každý měsíc: čtvrtá {$weekday}}}
1 4 pondělí {{Každý měsíc: čtvrté {$weekday}}}
1 4 úterý {{Každý měsíc: čtvrté {$weekday}}}
1 4 * {{Každý měsíc: čtvrtý {$weekday}}}
1 5 středa {{Každý měsíc: pátá {$weekday}, pokud nastane}}
1 5 sobota {{Každý měsíc: pátá {$weekday}, pokud nastane}}
1 5 neděle {{Každý měsíc: pátá {$weekday}, pokud nastane}}
1 5 pondělí {{Každý měsíc: páté {$weekday}, pokud nastane}}
1 5 úterý {{Každý měsíc: páté {$weekday}, pokud nastane}}
1 5 * {{Každý měsíc: pátý {$weekday}, pokud nastane}}
1 -1 * {{Každý měsíc: poslední {$weekday}}}
few 1 * {{Každé {$interval} měsíce: první {$weekday}}}
few 2 středa {{Každé {$interval} měsíce: druhá {$weekday}}}
few 2 sobota {{Každé {$interval} měsíce: druhá {$weekday}}}
few 2 neděle {{Každé {$interval} měsíce: druhá {$weekday}}}
few 2 pondělí {{Každé {$interval} měsíce: druhé {$weekday}}}
few 2 úterý {{Každé {$interval} měsíce: druhé {$weekday}}}
few 2 * {{Každé {$interval} měsíce: druhý {$weekday}}}
few 3 * {{Každé {$interval} měsíce: třetí {$weekday}}}
few 4 středa {{Každé {$interval} měsíce: čtvrtá {$weekday}}}
few 4 sobota {{Každé {$interval} měsíce: čtvrtá {$weekday}}}
few 4 neděle {{Každé {$interval} měsíce: čtvrtá {$weekday}}}
few 4 pondělí {{Každé {$interval} měsíce: čtvrté {$weekday}}}
few 4 úterý {{Každé {$interval} měsíce: čtvrté {$weekday}}}
few 4 * {{Každé {$interval} měsíce: čtvrtý {$weekday}}}
few 5 středa {{Každé {$interval} měsíce: pátá {$weekday}, pokud nastane}}
few 5 sobota {{Každé {$interval} měsíce: pátá {$weekday}, pokud nastane}}
few 5 neděle {{Každé {$interval} měsíce: pátá {$weekday}, pokud nastane}}
few 5 pondělí {{Každé {$interval} měsíce: páté {$weekday}, pokud nastane}}
few 5 úterý {{Každé {$interval} měsíce: páté {$weekday}, pokud nastane}}
few 5 * {{Každé {$interval} měsíce: pátý {$weekday}, pokud nastane}}
few -1 * {{Každé {$interval} měsíce: poslední {$weekday}}}
few * * {{Každé {$interval} měsíce: {$weekday}}}
* 1 * {{Každých {$interval} měsíců: první {$weekday}}}
* 2 středa {{Každých {$interval} měsíců: druhá {$weekday}}}
* 2 sobota {{Každých {$interval} měsíců: druhá {$weekday}}}
* 2 neděle {{Každých {$interval} měsíců: druhá {$weekday}}}
* 2 pondělí {{Každých {$interval} měsíců: druhé {$weekday}}}
* 2 úterý {{Každých {$interval} měsíců: druhé {$weekday}}}
* 2 * {{Každých {$interval} měsíců: druhý {$weekday}}}
* 3 * {{Každých {$interval} měsíců: třetí {$weekday}}}
* 4 středa {{Každých {$interval} měsíců: čtvrtá {$weekday}}}
* 4 sobota {{Každých {$interval} měsíců: čtvrtá {$weekday}}}
* 4 neděle {{Každých {$interval} měsíců: čtvrtá {$weekday}}}
* 4 pondělí {{Každých {$interval} měsíců: čtvrté {$weekday}}}
* 4 úterý {{Každých {$interval} měsíců: čtvrté {$weekday}}}
* 4 * {{Každých {$interval} měsíců: čtvrtý {$weekday}}}
* 5 středa {{Každých {$interval} měsíců: pátá {$weekday}, pokud nastane}}
* 5 sobota {{Každých {$interval} měsíců: pátá {$weekday}, pokud nastane}}
* 5 neděle {{Každých {$interval} měsíců: pátá {$weekday}, pokud nastane}}
* 5 pondělí {{Každých {$interval} měsíců: páté {$weekday}, pokud nastane}}
* 5 úterý {{Každých {$interval} měsíců: páté {$weekday}, pokud nastane}}
* 5 * {{Každých {$interval} měsíců: pátý {$weekday}, pokud nastane}}
* -1 * {{Každých {$interval} měsíců: poslední {$weekday}}}
* * * {{Každých {$interval} měsíců: {$weekday}}}`,
  'recurrence.yearly': `.input {$interval :number}
.match $interval
1 {{Každý rok}}
one {{Každý {$interval}. rok}}
few {{Každé {$interval} roky}}
* {{Každých {$interval} let}}`,
  'recurrence.yearly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.input {$weekday :string}
.match $interval $ordinal $weekday
1 1 * {{Každý rok, {$month}: první {$weekday}}}
1 2 středa {{Každý rok, {$month}: druhá {$weekday}}}
1 2 sobota {{Každý rok, {$month}: druhá {$weekday}}}
1 2 neděle {{Každý rok, {$month}: druhá {$weekday}}}
1 2 pondělí {{Každý rok, {$month}: druhé {$weekday}}}
1 2 úterý {{Každý rok, {$month}: druhé {$weekday}}}
1 2 * {{Každý rok, {$month}: druhý {$weekday}}}
1 3 * {{Každý rok, {$month}: třetí {$weekday}}}
1 4 středa {{Každý rok, {$month}: čtvrtá {$weekday}}}
1 4 sobota {{Každý rok, {$month}: čtvrtá {$weekday}}}
1 4 neděle {{Každý rok, {$month}: čtvrtá {$weekday}}}
1 4 pondělí {{Každý rok, {$month}: čtvrté {$weekday}}}
1 4 úterý {{Každý rok, {$month}: čtvrté {$weekday}}}
1 4 * {{Každý rok, {$month}: čtvrtý {$weekday}}}
1 5 středa {{Každý rok, {$month}: pátá {$weekday}, pokud nastane}}
1 5 sobota {{Každý rok, {$month}: pátá {$weekday}, pokud nastane}}
1 5 neděle {{Každý rok, {$month}: pátá {$weekday}, pokud nastane}}
1 5 pondělí {{Každý rok, {$month}: páté {$weekday}, pokud nastane}}
1 5 úterý {{Každý rok, {$month}: páté {$weekday}, pokud nastane}}
1 5 * {{Každý rok, {$month}: pátý {$weekday}, pokud nastane}}
1 -1 * {{Každý rok, {$month}: poslední {$weekday}}}
few 1 * {{Každé {$interval} roky, {$month}: první {$weekday}}}
few 2 středa {{Každé {$interval} roky, {$month}: druhá {$weekday}}}
few 2 sobota {{Každé {$interval} roky, {$month}: druhá {$weekday}}}
few 2 neděle {{Každé {$interval} roky, {$month}: druhá {$weekday}}}
few 2 pondělí {{Každé {$interval} roky, {$month}: druhé {$weekday}}}
few 2 úterý {{Každé {$interval} roky, {$month}: druhé {$weekday}}}
few 2 * {{Každé {$interval} roky, {$month}: druhý {$weekday}}}
few 3 * {{Každé {$interval} roky, {$month}: třetí {$weekday}}}
few 4 středa {{Každé {$interval} roky, {$month}: čtvrtá {$weekday}}}
few 4 sobota {{Každé {$interval} roky, {$month}: čtvrtá {$weekday}}}
few 4 neděle {{Každé {$interval} roky, {$month}: čtvrtá {$weekday}}}
few 4 pondělí {{Každé {$interval} roky, {$month}: čtvrté {$weekday}}}
few 4 úterý {{Každé {$interval} roky, {$month}: čtvrté {$weekday}}}
few 4 * {{Každé {$interval} roky, {$month}: čtvrtý {$weekday}}}
few 5 středa {{Každé {$interval} roky, {$month}: pátá {$weekday}, pokud nastane}}
few 5 sobota {{Každé {$interval} roky, {$month}: pátá {$weekday}, pokud nastane}}
few 5 neděle {{Každé {$interval} roky, {$month}: pátá {$weekday}, pokud nastane}}
few 5 pondělí {{Každé {$interval} roky, {$month}: páté {$weekday}, pokud nastane}}
few 5 úterý {{Každé {$interval} roky, {$month}: páté {$weekday}, pokud nastane}}
few 5 * {{Každé {$interval} roky, {$month}: pátý {$weekday}, pokud nastane}}
few -1 * {{Každé {$interval} roky, {$month}: poslední {$weekday}}}
few * * {{Každé {$interval} roky, {$month}: {$weekday}}}
* 1 * {{Každých {$interval} let, {$month}: první {$weekday}}}
* 2 středa {{Každých {$interval} let, {$month}: druhá {$weekday}}}
* 2 sobota {{Každých {$interval} let, {$month}: druhá {$weekday}}}
* 2 neděle {{Každých {$interval} let, {$month}: druhá {$weekday}}}
* 2 pondělí {{Každých {$interval} let, {$month}: druhé {$weekday}}}
* 2 úterý {{Každých {$interval} let, {$month}: druhé {$weekday}}}
* 2 * {{Každých {$interval} let, {$month}: druhý {$weekday}}}
* 3 * {{Každých {$interval} let, {$month}: třetí {$weekday}}}
* 4 středa {{Každých {$interval} let, {$month}: čtvrtá {$weekday}}}
* 4 sobota {{Každých {$interval} let, {$month}: čtvrtá {$weekday}}}
* 4 neděle {{Každých {$interval} let, {$month}: čtvrtá {$weekday}}}
* 4 pondělí {{Každých {$interval} let, {$month}: čtvrté {$weekday}}}
* 4 úterý {{Každých {$interval} let, {$month}: čtvrté {$weekday}}}
* 4 * {{Každých {$interval} let, {$month}: čtvrtý {$weekday}}}
* 5 středa {{Každých {$interval} let, {$month}: pátá {$weekday}, pokud nastane}}
* 5 sobota {{Každých {$interval} let, {$month}: pátá {$weekday}, pokud nastane}}
* 5 neděle {{Každých {$interval} let, {$month}: pátá {$weekday}, pokud nastane}}
* 5 pondělí {{Každých {$interval} let, {$month}: páté {$weekday}, pokud nastane}}
* 5 úterý {{Každých {$interval} let, {$month}: páté {$weekday}, pokud nastane}}
* 5 * {{Každých {$interval} let, {$month}: pátý {$weekday}, pokud nastane}}
* -1 * {{Každých {$interval} let, {$month}: poslední {$weekday}}}
* * * {{Každých {$interval} let, {$month}: {$weekday}}}`,
  'recurrence.other': 'Vlastní pravidlo: data jsou v kalendáři',
  'recurrence.until': 'Do {$date}',
  'recurrence.times': `.input {$count :number}
.match $count
one {{{$count} výskyt}}
few {{{$count} výskyty}}
* {{{$count} výskytů}}`,

  'contacts.search': 'Hledat kontakty',
  'contacts.group': 'Skupina',
  'contacts.group.all': 'Všechny kontakty',
  'contacts.group.hint': 'Zobrazit jen členy jedné skupiny',
  'contacts.group.option': '{$name} ({$size :number})',
  'contacts.options': 'Možnosti zobrazení',
  'contacts.name-order': 'Zobrazení jmen',
  'contacts.name-order.formatted': 'Jak jsou zapsána v kontaktu',
  'contacts.name-order.given-first': 'Nejprve jméno',
  'contacts.name-order.family-first': 'Nejprve příjmení',
  'contacts.sort-by': 'Řadit podle',
  'contacts.sort-by.family': 'Příjmení',
  'contacts.sort-by.given': 'Jméno',
  'contacts.sort-by.display': 'Zobrazované jméno',
  'contacts.group-by-company': 'Seskupit podle firmy',
  'contacts.back': 'Zpět na seznam',
  'contacts.new': 'Nový kontakt',
  'contacts.new.address-book': 'Adresář nového kontaktu',
  'contacts.edit': 'Upravit',
  'contacts.delete': 'Smazat',
  'contacts.export': 'Exportovat',
  'contacts.export.hint': 'Uložit tento kontakt do souboru',
  'contacts.export-list': 'Exportovat tyto kontakty',
  'contacts.export-list.hint': 'Uložit kontakty z tohoto seznamu do souboru',
  'contacts.duplicates': 'Duplicity…',
  'contacts.duplicates.hint': 'Najít kontakty, které jsou tu dvakrát, a sloučit je',
  'contacts.delete.question': 'Smazat {$name} z adresáře {$book}? Kontakt se maže na serveru, pro všechna zařízení a programy, které tento adresář používají.',
  'contacts.delete.confirm': 'Smazat',
  'contacts.delete.cancel': 'Ponechat',
  'contacts.delete.changed': 'Tento kontakt byl mezitím změněn jinde, takže nebylo smazáno nic. Zkontrolujte jej a případně jej smažte znovu.',
  'contacts.deleted': 'Smazáno: {$name}.',
  'contacts.move': 'Přesunout do…',
  'contacts.move.hint': 'Přesunout tento kontakt do jiného adresáře',
  'contacts.move.question':
    'Přesunout {$name} z adresáře {$book} do jiného? Přesouvá se na serveru, pro všechna zařízení a programy, které tyto adresáře používají.',
  'contacts.move.target': 'Adresář',
  'contacts.move.groups': `.input {$count :number}
.match $count
one {{Opustí skupinu {$groups}, která patří do adresáře {$book}.}}
few {{Opustí skupiny {$groups}, které patří do adresáře {$book}.}}
* {{Opustí skupiny {$groups}, které patří do adresáře {$book}.}}`,
  'contacts.move.confirm': 'Přesunout',
  'contacts.move.cancel': 'Ponechat zde',
  'contacts.move.changed': 'Tento kontakt byl mezitím změněn jinde, takže nebylo přesunuto nic. Zkontrolujte jej a případně jej přesuňte znovu.',
  'contacts.move.gone': 'Tento kontakt byl mezitím smazán jinde: nebylo co přesunout.',
  'contacts.move.copied': 'Zkopírováno do {$target}: {$name}. Z adresáře {$book} se ale nepodařilo kontakt odstranit: teď je v obou.',
  'contacts.move.refused': '{$target} tento kontakt odmítá, možná proto, že už jej obsahuje. Nic nebylo přesunuto.',
  'contacts.groups': 'Skupiny…',
  'contacts.groups.hint': 'Skupiny, do kterých tento kontakt patří',
  'contacts.new-event.hint': 'Pozvat tento kontakt na novou událost',
  'contacts.groups.heading': 'Skupiny: {$name}',
  'contacts.groups.none': 'Zatím nejsou žádné skupiny.',
  'contacts.groups.new': 'Nová skupina',
  'contacts.groups.save': 'Uložit',
  'contacts.groups.cancel': 'Zrušit',
  'contacts.groups.saved': 'Skupiny kontaktu {$name} byly uloženy.',
  'contacts.groups.remove': 'Odebrat ze skupiny {$group}',
  'contacts.groups.removed': 'Odebráno ze skupiny {$group}: {$name}.',
  'contacts.gone': 'Tento kontakt byl mezitím smazán jinde.',
  'contacts.moved': 'Přesunuto do {$book}: {$name}.',
  'contacts.moved.hidden': 'Přesunuto do adresáře {$book}, který se v seznamu nezobrazuje: {$name}.',
  'contacts.several': 'Vybrat více kontaktů',
  'contacts.several.count': 'Vybráno: {$count :number}',
  'contacts.several.all': 'Vybrat vše',
  'contacts.several.end': 'Ukončit výběr',
  'contacts.several.none': 'Zaškrtněte kontakty v seznamu: pak se zde objeví, co s nimi lze udělat.',
  'contacts.several.read-only': 'V adresáři pouze pro čtení, takže je lze jen exportovat: {$count :number}',
  'contacts.several.delete': 'Smazat vybrané kontakty ({$count :number})? Budou smazány na serveru, pro všechna zařízení a programy, které používají jejich adresář.',
  'contacts.several.move': 'Přesunout vybrané kontakty ({$count :number}) do jiného adresáře. Budou přesunuty na serveru, pro všechna zařízení a programy, které používají tyto adresáře.',
  'contacts.several.move.groups': 'Opustí tyto skupiny, které patří k jejich nynějšímu adresáři: {$groups}',
  'contacts.several.groups': 'Skupiny vybraných kontaktů ({$count :number})',
  'contacts.several.deleted': 'Smazané kontakty: {$count :number}',
  'contacts.several.moved': 'Kontakty přesunuté do {$book}: {$count :number}',
  'contacts.several.saved': 'Kontakty, jejichž skupiny byly uloženy: {$count :number}',
  'contacts.several.left': 'Neprovedeno, stále vybráno:',
  'contacts.several.left.changed': 'Mezitím změněné jinde: {$names}',
  'contacts.several.left.missing': 'Již neexistují: {$names}',
  'contacts.several.left.read-only': 'V adresáři pouze pro čtení: {$names}',
  'contacts.several.left.stale': 'Znovu se načítají ze serveru, zkuste to za okamžik: {$names}',
  'contacts.several.left.copied': 'Zkopírované, ale neodstraněné z původního adresáře: {$names}',
  'contacts.several.left.refused': 'Odmítnuté serverem: {$names}',
  'contacts.several.untried': 'Nevyzkoušeno: {$count :number}',
  'contacts.saved': 'Uloženo.',
  'contacts.saved.merged': 'Uloženo. Změny, které mezitím vznikly jinde, byly sloučeny s vašimi.',
  'contacts.saved.stale': 'Uloženo. Kontakt bude znovu načten ze serveru.',

  'duplicates.question': 'Jde o tutéž osobu?',
  'duplicates.position': 'Dvojice {$at :number} z {$count :number}',
  'duplicates.reason.card': 'Kopie jednoho kontaktu',
  'duplicates.reason.name': 'Stejné jméno: {$text}',
  'duplicates.reason.email': 'Stejná e-mailová adresa: {$text}',
  'duplicates.reason.phone': 'Stejné telefonní číslo: {$text}',
  'duplicates.merge': 'Sloučit…',
  'duplicates.distinct': 'Není to tatáž osoba',
  'duplicates.distinct.done': 'Tato dvojice už nebude nabízena.',
  'duplicates.previous': 'Předchozí dvojice',
  'duplicates.next': 'Další dvojice',
  'duplicates.none': 'Žádné dva kontakty nevypadají jako tatáž osoba.',
  'duplicates.none.scope': 'Prohledávají se jen zobrazené adresáře, které smíte měnit.',
  'duplicates.set-aside': `.input {$count :number}
.match $count
one {{Jedna dvojice byla odložena jako dvě různé osoby.}}
few {{{$count} dvojice byly odloženy jako různé osoby.}}
* {{{$count} dvojic bylo odloženo jako různé osoby.}}`,
  'duplicates.propose-again': 'Nabídnout znovu',
  'duplicates.merge.heading': 'Sloučit dva kontakty do jednoho',
  'duplicates.merge.explanation':
    'Zůstane jeden kontakt s obsahem obou. Druhý se smaže na serveru, pro všechna zařízení a programy, které jeho adresář používají.',
  'duplicates.merge.book': 'Adresář kontaktu, který zůstane',
  'duplicates.merge.lost': 'Ztratí se se smazaným kontaktem, protože ponechaný to už nemůže obsahovat: {$properties}.',
  'duplicates.merge.preview': 'Výsledný kontakt',
  'duplicates.merge.confirm': 'Sloučit',
  'duplicates.merge.cancel': 'Zrušit',
  'duplicates.merged': 'Z obou kontaktů je teď jeden: {$name}.',
  'duplicates.changed': 'Jeden z obou byl mezitím jinde změněn nebo smazán, takže nebylo sloučeno nic. Zkontrolujte je a případně je slučte znovu.',
  'duplicates.both': 'Sloučený kontakt byl uložen, ale druhý se nepodařilo smazat: existují oba. Dokončete to tím, že je sloučíte znovu.',
  'duplicates.both.changed': 'Sloučený kontakt byl uložen, ale druhý byl mezitím změněn jinde, takže nebyl smazán. Zkontrolujte oba a slučte je znovu.',

  'editor.heading.new': 'Nový kontakt',
  'editor.heading.edit': 'Upravit {$name}',
  'editor.loading': 'Načítání kontaktu…',
  'editor.refused.missing': 'Tento kontakt už v adresáři není.',
  'editor.refused.read-only': 'Tento adresář je jen pro čtení.',
  'editor.refused.stale': 'Tento kontakt se znovu načítá ze serveru. Zkuste to za chvíli znovu.',
  'editor.refused.unreadable': 'Tento kontakt nelze přečíst, takže jej nelze upravit.',
  'editor.refused.version': 'Tento kontakt je ve verzi vCard, kterou tato aplikace neupravuje.',
  'editor.section.name': 'Jméno',
  'editor.section.work': 'Práce',
  'editor.section.photo': 'Fotografie',
  'editor.photo.choose': 'Vybrat fotografii…',
  'editor.photo.replace': 'Nahradit fotografii…',
  'editor.photo.remove': 'Odebrat fotografii',
  'editor.photo.unreadable': 'Tento soubor se nepodařilo přečíst jako obrázek.',
  'editor.photo.heading': 'Oříznout fotografii',
  'editor.photo.frame': 'Fotografie tak, jak bude uložena',
  'editor.photo.help': 'Výřez nastavíte tažením obrázku nebo šipkami. Přibližujte posuvníkem nebo klávesami + a -.',
  'editor.photo.zoom': 'Přiblížení',
  'editor.photo.use': 'Použít tuto fotografii',
  'editor.given': 'Jméno',
  'editor.additional': 'Prostřední jména',
  'editor.family': 'Příjmení',
  'editor.prefix': 'Předpona',
  'editor.suffix': 'Přípona',
  'editor.formatted': 'Zobrazované jméno',
  'editor.formatted.hint': 'Řídí se jménem výše, pokud je nezměníte; prázdné se vytvoří ze jména, organizace nebo e-mailové adresy.',
  'editor.more-names': 'Další pole jména',
  'editor.nickname': 'Přezdívky, oddělené čárkami',
  'editor.phonetic-given': 'Jméno, jak se vyslovuje',
  'editor.phonetic-family': 'Příjmení, jak se vyslovuje',
  'editor.organisation': 'Organizace',
  'editor.department': 'Oddělení',
  'editor.job-title': 'Pracovní pozice',
  'editor.role': 'Role',
  'editor.label': 'Štítek',
  'editor.label.none': 'Bez štítku',
  'editor.label.custom': 'Vlastní štítek…',
  'editor.label.custom-text': 'Vlastní štítek',
  'editor.preferred': 'Upřednostňované',
  'editor.remove': 'Odebrat',
  'editor.remove.label': 'Odebrat: {$what} {$position :number}',
  'editor.value.phone': 'Číslo',
  'editor.value.email': 'E-mailová adresa',
  'editor.value.url': 'Webová adresa',
  'editor.value.messaging': 'Adresa pro zprávy',
  'editor.value.related': 'Jméno',
  'editor.date.day': 'Den',
  'editor.date.month': 'Měsíc',
  'editor.date.year': 'Rok, je-li znám',
  'editor.date.as-written': 'Zapsáno jako „{$value}“.',
  'editor.date.incomplete': 'Zadejte den a měsíc. Rok má čtyři číslice, nebo zůstane prázdný.',
  'editor.date.impossible': 'Tento měsíc takový den nemá.',
  'editor.value.note': 'Poznámka',
  'editor.street': 'Ulice',
  'editor.locality': 'Město',
  'editor.region': 'Kraj',
  'editor.postal-code': 'PSČ',
  'editor.country': 'Země',
  'editor.categories': 'Kategorie, oddělené čárkami',
  'editor.add.phone': 'Přidat telefonní číslo',
  'editor.add.email': 'Přidat e-mailovou adresu',
  'editor.add.address': 'Přidat adresu',
  'editor.add.url': 'Přidat webovou adresu',
  'editor.add.messaging': 'Přidat adresu pro zprávy',
  'editor.add.related': 'Přidat blízkou osobu',
  'editor.add.date': 'Přidat datum',
  'editor.save': 'Uložit',
  'editor.cancel': 'Zrušit',
  'editor.saving': 'Ukládání…',
  'editor.error': 'Kontakt nebyl uložen.',
  'editor.error.too-large': 'Kontakt je větší, než tento adresář přijímá.',
  'editor.error.changing': 'Kontakt se na serveru neustále mění. Zkuste to za chvíli znovu.',
  'editor.error.forbidden': 'Tento účet nesmí tento adresář měnit.',
  'editor.error.unauthorized': 'Přihlaste se znovu a pak jej uložte: vaše změny zůstávají zachovány.',
  'editor.discard.question': 'Zahodit vaše změny tohoto kontaktu?',
  'editor.discard.confirm': 'Zahodit změny',
  'editor.discard.keep': 'Pokračovat v úpravách',

  'conflict.heading': 'Tento kontakt byl změněn jinde',
  'conflict.explanation': 'Od začátku vašich úprav byla tato pole změněna zde i jinde. U každého vyberte, co ponechat.',
  'conflict.again': 'Během vašeho výběru byla tato pole jinde změněna ještě jednou. Zatím nebylo uloženo nic: vyberte znovu.',
  'conflict.kept': `.input {$count :number}
.match $count
0 {{Změny provedené jinde v ostatních polích zůstávají zachovány.}}
one {{Vaše další změna i změny provedené jinde v ostatních polích zůstávají zachovány.}}
few {{Vaše {$count} další změny i změny provedené jinde v ostatních polích zůstávají zachovány.}}
* {{Vašich {$count} dalších změn i změny provedené jinde v ostatních polích zůstávají zachovány.}}`,
  'conflict.field': '{$field}',
  'conflict.mine': 'Vaše verze: {$value}',
  'conflict.theirs': 'Jinde: {$value}',
  'conflict.both': 'Ponechat obojí',
  'conflict.removed': 'odebráno',
  'conflict.photo': 'fotografie',
  'conflict.save': 'Uložit s tímto výběrem',
  'conflict.cancel': 'Zpět k úpravám',
  'conflict.recreate.heading': 'Tento kontakt byl smazán jinde',
  'conflict.recreate.explanation': 'Během vašich úprav byl smazán. Vytvořte jej znovu se svými změnami, nebo je zahoďte.',
  'conflict.recreate': 'Vytvořit znovu',
  'conflict.discard': 'Zahodit moje změny',

  'contact-list.label': 'Kontakty',
  'contact-list.loading': 'Načítání kontaktů…',
  'contact-list.count': `.input {$count :number}
.match $count
one {{{$count} kontakt}}
few {{{$count} kontakty}}
* {{{$count} kontaktů}}`,
  'contact-list.filtered': `.input {$total :number}
.match $total
one {{{$count :number} z {$total} kontaktu}}
few {{{$count :number} ze {$total} kontaktů}}
* {{{$count :number} z {$total} kontaktů}}`,
  'contact-list.none': 'V zobrazených adresářích nejsou žádné kontakty.',
  'contact-list.no-match': 'Neodpovídá žádný kontakt.',
  'contact-list.no-name': 'Beze jména',
  'contact-list.unreadable': 'Nečitelný kontakt',
  'contact-list.no-company': 'Bez firmy',
  'contact-list.address-book': 'V {$name}',

  'contact-view.empty': 'Vyberte kontakt a zobrazí se zde.',
  'contact-view.loading': 'Načítání…',
  'contact-view.missing': 'Tento kontakt už v zobrazených adresářích není.',
  'contact-view.unreadable': 'Tento kontakt nelze přečíst: jeho data nejsou platná vCard.',
  'contact-view.photo': 'Fotografie: {$name}',
  'contact-view.photo.external': 'Fotografie uložená jinde, nenačtena: {$url}',
  'contact-view.photo.unsupported': 'Fotografie ve formátu, který tato aplikace nezobrazuje.',
  'contact-view.address-book': 'Adresář: {$name}',
  'contact-view.company': 'Firma',
  'contact-view.phonetic': 'Výslovnost: {$name}',
  'contact-view.nicknames': 'Známo také jako {$names}',
  'contact-view.preferred': 'upřednostňované',
  'contact-view.binary': 'Data se nezobrazují',
  'contact-view.map': 'Mapa',
  'contact-view.map.label': 'Mapa: {$place}',
  'contact-view.gender': 'Pohlaví',
  'contact-view.gender.M': 'Muž',
  'contact-view.gender.F': 'Žena',
  'contact-view.gender.O': 'Jiné',
  'contact-view.gender.N': 'Žádné nebo se neuplatní',
  'contact-view.gender.U': 'Neznámé',
  'contact-view.section.phone': 'Telefon',
  'contact-view.section.email': 'E-mail',
  'contact-view.section.address': 'Adresy',
  'contact-view.section.url': 'Web',
  'contact-view.section.messaging': 'Zprávy',
  'contact-view.section.related': 'Blízké osoby',
  'contact-view.section.date': 'Data',
  'contact-view.section.geo': 'Poloha',
  'contact-view.section.note': 'Poznámky',
  'contact-view.section.other': 'Ostatní',
  'contact-view.section.categories': 'Kategorie',
  'contact-view.section.groups': 'Skupiny',
  'contact-view.section.events': 'Události',
  'contact-view.events.limit': 'V zobrazených kalendářích',
  'contact-view.events.none': 'V zobrazených kalendářích není žádná událost s touto osobou.',
  'contact-view.events.all': 'Všechny události',

  'label.home': 'domů',
  'label.work': 'práce',
  'label.mobile': 'mobil',
  'label.iphone': 'iPhone',
  'label.main': 'hlavní',
  'label.fax': 'fax',
  'label.home-fax': 'fax domů',
  'label.work-fax': 'fax do práce',
  'label.other-fax': 'jiný fax',
  'label.pager': 'pager',
  'label.voice': 'hlas',
  'label.text': 'textové zprávy',
  'label.textphone': 'textový telefon',
  'label.video': 'video',
  'label.car': 'auto',
  'label.other': 'jiné',
  'label.homepage': 'domovská stránka',
  'label.blog': 'blog',
  'label.social': 'sociální profil',
  'label.key': 'veřejný klíč',
  'label.source': 'zdroj této vizitky',
  'label.free-busy': 'volný nebo obsazený čas',
  'label.calendar': 'kalendář',
  'label.calendar-request': 'žádosti o schůzku',
  'label.directory': 'katalog',
  'label.contact': 'kontaktní stránka',
  'label.school': 'škola',
  'label.spouse': 'manžel nebo manželka',
  'label.partner': 'partner nebo partnerka',
  'label.child': 'dítě',
  'label.parent': 'rodič',
  'label.father': 'otec',
  'label.mother': 'matka',
  'label.sibling': 'sourozenec',
  'label.brother': 'bratr',
  'label.sister': 'sestra',
  'label.kin': 'příbuzná osoba',
  'label.friend': 'přítel nebo přítelkyně',
  'label.acquaintance': 'známá osoba',
  'label.colleague': 'kolega nebo kolegyně',
  'label.neighbour': 'soused nebo sousedka',
  'label.assistant': 'asistent nebo asistentka',
  'label.manager': 'nadřízená osoba',
  'label.emergency': 'kontakt pro naléhavé případy',
  'label.agent': 'zástupce',
  'label.birthday': 'narozeniny',
  'label.anniversary': 'výročí',
  'label.death': 'datum úmrtí',

  'property.tel': 'telefon',
  'property.email': 'e-mail',
  'property.adr': 'adresa',
  'property.url': 'webová stránka',
  'property.impp': 'zprávy',
  'property.note': 'poznámka',
  'property.fn': 'jméno',
  'property.n': 'jméno',
  'property.org': 'organizace',
  'property.label': 'adresní štítek',
  'property.lang': 'jazyk',
  'property.tz': 'časové pásmo',
  'property.geo': 'poloha',
  'property.kind': 'druh',
  'property.birthplace': 'místo narození',
  'property.deathplace': 'místo úmrtí',
  'property.expertise': 'odbornost',
  'property.hobby': 'koníček',
  'property.interest': 'zájem',
  'property.mailer': 'poštovní program',
  'property.sound': 'zvuk',
  'property.key': 'veřejný klíč',
  'property.maiden-name': 'rodné příjmení',
  'property.date': 'datum',
  'property.related': 'vztah',

  'browser.outdated': 'Tento prohlížeč je příliš starý, takže aplikaci nelze spustit.',
  'browser.outdated.advice': 'Aktualizujte ho prosím. Aplikace potřebuje Firefox {$firefox}, Chrome nebo Edge {$chromium}, Safari {$safari}, nebo novější verzi.',
  'browser.missing': 'Tomuto prohlížeči chybí:',
  'config.failed': 'Tento web není správně nastaven, takže aplikaci nelze spustit.',
  'config.failed.advice': 'Oznamte to prosím správci tohoto webu; pomohou mu podrobnosti níže.',
  'config.unreachable': 'Konfigurační soubor {$url} se nepodařilo načíst: požadavek selhal.',
  'config.status': 'Konfigurační soubor {$url} se nepodařilo načíst: server odpověděl stavem HTTP {$status}.',
  'config.not-json': 'Konfigurační soubor {$url} není platný JSON.',
  'config.invalid': 'Konfigurační soubor {$url} obsahuje chyby:',
  'config.problem.missing': '{$path}: toto nastavení je povinné.',
  'config.problem.unknown': '{$path}: neznámé nastavení; zkontrolujte jeho zápis.',
  'config.problem.not-object': '{$path}: očekáván objekt.',
  'config.problem.not-string': '{$path}: očekáván řetězec.',
  'config.problem.empty': '{$path}: nesmí být prázdné.',
  'config.problem.not-url': '{$path}: neplatná adresa URL.',
  'config.problem.not-http-url': '{$path}: musí být adresa URL http nebo https.',
  'config.problem.insecure': '{$path}: musí používat https; prosté http je povoleno jen pro localhost.',
  'config.problem.credentials': '{$path}: nesmí obsahovat uživatelské jméno ani heslo.',
  'config.problem.mode': '{$path}: očekáváno "pinned" nebo "open".',
  'config.problem.servers': '{$path}: očekáváno "any" nebo seznam povolených serverů.',
  'config.problem.not-origin': '{$path}: očekávána adresa serveru bez cesty, například https://dav.example.org.',
  'config.problem.locale': '{$path}: neplatná značka jazyka.',
  'config.problem.time-zone': '{$path}: časové pásmo, které tento prohlížeč nezná.',
  'config.problem.map-address': '{$path}: musí být absolutní adresa URL http nebo https obsahující zástupný symbol query.',
  'config.problem.map-coordinates': '{$path}: musí být absolutní adresa URL http nebo https obsahující zástupné symboly latitude a longitude.',
  'config.problem.not-count': '{$path}: musí být celé číslo, nejméně 1.',
};
