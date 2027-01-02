// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Translation } from './languages.js';

/**
 * The Swedish catalogue. It addresses the reader as "du", as everybody
 * does in Swedish. No space before a mark (R-UX-24).
 *
 * It is complete: a message that the English catalogue gains and that this
 * one lacks does not compile. Loaded on demand (ADR 0015).
 */
export const sv: Translation = {
  'common.details': 'Detaljer',
  'common.working': 'Arbetar…',
  'common.undo': 'Ångra',
  'common.undone': 'Ändringen ångrades.',
  'common.undo.changed': 'En annan ändring har gjorts på annat håll under tiden, så inget ångrades.',
  'common.undo.partly': 'Allt ångrades inte: en del av det har ändrats på annat håll under tiden, och den delen lämnades som den är.',

  'source-link.label': 'Källkod',
  'accessibility-link.label': 'Tillgänglighet',

  'shell.signed-in-as': 'Inloggad som {$user}',
  'shell.signed-in-as-on': 'Inloggad som {$user} på {$server}',
  'shell.sign-out': 'Logga ut',
  'shell.sections': 'Avdelningar',
  'shell.section.calendar': 'Kalender',
  'shell.section.contacts': 'Kontakter',
  'shell.preferences': 'Inställningar…',
  'shell.shortcuts': 'Kortkommandon…',
  'shell.forget': 'Glöm data i den här webbläsaren',
  'shell.forget.hint':
    'Raderar de kalendrar och kontakter som sparats i den här webbläsaren och loggar ut alla flikar med programmet. Lämpligt på en delad dator.',
  'shell.forget.done': 'De data som sparats i den här webbläsaren raderades.',
  'shell.forget.failed': 'De data som sparats i den här webbläsaren kunde inte raderas.',
  'shell.failed': 'Programmet kunde inte starta.',
  'shell.failed.advice': 'Läs in sidan på nytt; meddela webbplatsens administratör om det består.',

  'sign-in.heading': 'Logga in',
  'sign-in.username': 'Användarnamn',
  'sign-in.password': 'Lösenord',
  'sign-in.advanced': 'Avancerat',
  'sign-in.start-url': 'Adressen till ditt konto eller till en samling',
  'sign-in.start-url.hint': 'Behövs bara när ingen tjänst hittas: adressen du fått av din administratör, till exempel /dav/alice/.',
  'sign-in.submit': 'Logga in',
  'sign-in.progress': 'Loggar in…',
  'sign-in.colon': 'Ett användarnamn kan inte innehålla kolon (:).',
  'sign-in.start-url.invalid': 'Den här adressen finns inte på programmets server, {$origin}.',
  'sign-in.server': 'Server eller e-postadress',
  'sign-in.server.hint': 'Till exempel dav.example.org. Ditt användarnamn och lösenord skickas bara till den här servern.',
  'sign-in.server.hint.listed': 'En av: {$servers}. Ditt användarnamn och lösenord skickas bara till den här servern.',
  'sign-in.server.invalid': 'Det här är varken en serveradress eller en e-postadress.',
  'sign-in.server.insecure': 'Adressen måste börja med https: ett lösenord skickas aldrig okrypterat.',
  'sign-in.server.not-allowed': 'Det här programmet får inte användas med den här servern.',
  'sign-in.server.moved': 'Servern uppger att dess kalendrar och kontakter finns på en annan, {$server}. Ditt användarnamn och lösenord har inte skickats dit.',
  'sign-in.server.moved.advice': 'Fortsätt bara om du känner till den servern.',
  'sign-in.server.moved.continue': 'Fortsätt med {$server}',

  'reauth.heading': 'Logga in igen',
  'reauth.explanation': 'Servern godtar inte längre ditt lösenord. Skriv det igen för att fortsätta; inget på skärmen går förlorat.',
  'reauth.submit': 'Fortsätt',
  'reauth.progress': 'Kontrollerar…',

  'diagnosis.unauthorized': 'Fel användarnamn eller lösenord.',
  'diagnosis.unauthorized.advice': 'Kontrollera dem och försök igen.',
  'diagnosis.forbidden': 'Det här kontot får inte använda den här servern.',
  'diagnosis.forbidden.advice': 'Be serverns administratör att ge det åtkomst.',
  'diagnosis.forbidden.explanation': 'Servern svarade 403 Forbidden: kontrollera kontots behörigheter på servern.',
  'diagnosis.cors': 'Servern går att nå men avvisar förfrågningar från det här programmet.',
  'diagnosis.cors.advice': 'Meddela webbplatsens administratör.',
  'diagnosis.cors.advice.open': 'Den serverns administratör måste tillåta det.',
  'diagnosis.cors.explanation':
    'Webbläsaren blockerade svaret: DAV-servern måste skicka CORS-huvuden som tillåter programmets ursprung (specifikationen, avsnitt 8.3).',
  'diagnosis.network': 'Servern går inte att nå.',
  'diagnosis.network.advice': 'Kontrollera nätverksanslutningen och försök igen.',
  'diagnosis.network.advice.open': 'Kontrollera adressen och nätverksanslutningen och försök igen.',
  'diagnosis.network.explanation': 'Ett problem med nätverk, DNS eller certifikat: webbläsare skiljer inte på dem.',
  'diagnosis.timeout': 'Servern svarade inte i tid.',
  'diagnosis.timeout.advice': 'Försök igen om en stund.',
  'diagnosis.timeout.explanation': 'Förfrågan avbröts när tidsgränsen hade gått ut.',
  'diagnosis.no-service': 'Ingen kalender- eller kontakttjänst hittades på den här adressen.',
  'diagnosis.no-service.advice': 'Meddela webbplatsens administratör, eller ange adressen till ditt konto under ”Avancerat”.',
  'diagnosis.no-service.advice.open': 'Kontrollera adressen, eller skriv hela adressen till ditt konto så som den serverns administratör anger den.',
  'diagnosis.no-service.explanation': 'Ingen principal hittades: servern svarade 404 eller 405, eller en multistatus utan current-user-principal.',
  'diagnosis.unexpected': 'Servern gav ett oväntat svar.',
  'diagnosis.unexpected.advice': 'Meddela webbplatsens administratör.',
  'diagnosis.unexpected.explanation': 'Svaret är inte XML, eller inte den multistatus som WebDAV kräver.',
  'diagnosis.server-error': 'Ett fel uppstod på servern när den svarade.',
  'diagnosis.server-error.advice': 'Försök igen senare; meddela webbplatsens administratör om det består.',
  'diagnosis.server-error.explanation': 'Servern svarade med en 5xx-status.',
  'diagnosis.refused': 'Den här adressen är inte tillåten.',
  'diagnosis.refused.advice': 'Förfrågningar får bara gå till programmets server, via HTTPS.',
  'diagnosis.refused.explanation': 'Förfrågan avvisades innan den skickades.',
  'diagnosis.moved': 'Servern hänvisar programmet till en annan adress.',
  'diagnosis.moved.advice': 'Meddela webbplatsens administratör.',
  'diagnosis.moved.explanation':
    'Förfrågan omdirigerades till ett annat ursprung, dit inloggningsuppgifterna inte följer med: DAV-basen måste vara den adress som svarar.',
  'diagnosis.policy': 'Programmet är inte inställt för att nå den här servern.',
  'diagnosis.policy.advice': 'Meddela webbplatsens administratör.',
  'diagnosis.policy.explanation':
    'Webbläsaren blockerade förfrågan: direktivet connect-src i webbplatsens huvud Content-Security-Policy måste ange DAV-serverns ursprung (specifikationen, avsnitt 8.3).',
  'diagnosis.storage': 'Webbläsaren kunde inte använda de data som den sparar för det här programmet.',
  'diagnosis.storage.advice': 'Läs in sidan på nytt; frigör utrymme på enheten om det består.',
  'diagnosis.storage.explanation': 'Den lokala databasen (IndexedDB) går inte att använda: den är full, har raderats eller är inte tillåten här.',
  'diagnosis.not-loaded': 'Den här delen av programmet kunde inte hämtas.',
  'diagnosis.not-loaded.advice': 'Läs in sidan på nytt och försök igen.',
  'diagnosis.not-loaded.explanation': 'En av filerna kom inte fram: nätverket svek, eller så har webbplatsen uppdaterats sedan den här sidan öppnades.',
  'diagnosis.signed-out': 'Du är utloggad.',
  'diagnosis.signed-out.advice': 'Logga in och försök igen.',
  'diagnosis.other': 'Något oväntat gick fel.',
  'diagnosis.other.advice': 'Försök igen; meddela webbplatsens administratör om det består.',
  'diagnosis.other.explanation': 'Ett fel som programmet inte kan klassificera; raderna nedan är till hjälp i en felrapport.',

  'detail.request': 'Förfrågan: {$method} {$url}',
  'detail.status': 'HTTP-status: {$status}',
  'detail.content-type': 'Innehållstyp: {$type}',
  'detail.error': 'Fel: {$kind}, {$message}',
  'detail.address': 'Adressen ovan kan innehålla ditt användarnamn: ta bort det innan du skickar de här raderna vidare.',

  'collections.heading': 'Dina kalendrar och adressböcker',
  'collections.address-books': 'Adressböcker',
  'collections.calendars': 'Kalendrar',
  'collections.other-calendars': 'Kalendrar utan händelser',
  'collections.other-calendars.hint': 'De här kalendrarna innehåller bara uppgifter eller journalanteckningar, som programmet inte visar.',
  'collections.read-only': '(skrivskyddad)',
  'collections.busy-only': '(bara upptagna tider)',
  'collections.busy-times.refused': 'Servern uppger inte längre när den här personen är upptagen. Kanske delas det inte längre.',
  'collections.busy-times.failed': 'Servern kunde inte uppge när den här personen är upptagen.',
  'collections.choose': 'Välj vilka kalendrar och adressböcker som ska visas. Du kan ändra det när som helst.',
  'collections.none': 'Det finns inga kalendrar eller adressböcker på det här kontot ännu.',
  'collections.none.advice': 'Skapa dem med ett annat program, eller fråga den som sköter servern.',
  'collections.none.create': 'Skapa en nedan.',
  'collections.empty.addressbook': 'Ingen adressbok ännu.',
  'collections.empty.calendar': 'Ingen kalender ännu.',
  'collections.new.addressbook': 'Ny adressbok…',
  'collections.new.calendar': 'Ny kalender…',
  'collections.edit.label.addressbook': 'Redigera adressboken {$name}',
  'collections.edit.label.calendar': 'Redigera kalendern {$name}',
  'collections.dialog.new.addressbook': 'Ny adressbok',
  'collections.dialog.new.calendar': 'Ny kalender',
  'collections.dialog.edit.addressbook': 'Redigera adressboken {$name}',
  'collections.dialog.edit.calendar': 'Redigera kalendern {$name}',
  'collections.name': 'Namn',
  'collections.name.taken.addressbook': 'En annan adressbok har redan det här namnet.',
  'collections.name.taken.calendar': 'En annan kalender har redan det här namnet.',
  'collections.color': 'Färg',
  'collections.no-color': 'Ingen färg',
  'collections.create': 'Skapa',
  'collections.save': 'Spara',
  'collections.cancel': 'Avbryt',
  'collections.delete.addressbook': 'Ta bort den här adressboken…',
  'collections.delete.calendar': 'Ta bort den här kalendern…',
  'collections.delete.question.addressbook': `.input {$count :number}
.match $count
0 {{Vill du ta bort adressboken {$name}? Den innehåller inga kontakter.}}
one {{Vill du ta bort adressboken {$name} och dess kontakt?}}
* {{Vill du ta bort adressboken {$name} och dess {$count} kontakter?}}`,
  'collections.delete.question.calendar': `.input {$count :number}
.match $count
0 {{Vill du ta bort kalendern {$name}? Den innehåller inga händelser.}}
one {{Vill du ta bort kalendern {$name} och dess händelse?}}
* {{Vill du ta bort kalendern {$name} och dess {$count} händelser?}}`,
  'collections.delete.unseen': 'Den innehåller också sådant som programmet inte visar:',
  'collections.delete.unseen.none': 'Den innehåller inga uppgifter och inga journalanteckningar.',
  'collections.delete.unseen.tasks': `.input {$count :number}
.match $count
one {{{$count} uppgift}}
* {{{$count} uppgifter}}`,
  'collections.delete.unseen.journals': `.input {$count :number}
.match $count
one {{{$count} journalanteckning}}
* {{{$count} journalanteckningar}}`,
  'collections.delete.unseen.confirm': 'Ta bort även dessa',
  'collections.delete.scheduling.yes':
    'Där händelserna har andra deltagare meddelar servern dem själv: de inbjudna att händelsen är inställd; de som bjudit in att inbjudan har avböjts.',
  'collections.delete.scheduling.maybe':
    'Där händelserna har andra deltagare meddelar servern dem kanske själv: de inbjudna att händelsen är inställd; de som bjudit in att inbjudan har avböjts.',
  'collections.delete.warning': 'Borttagningen sker på servern, för alla enheter och program som använder den. Det går inte att ångra.',
  'collections.delete.changed.addressbook': 'Adressboken har ändrats under tiden, så inget togs bort.',
  'collections.delete.changed.calendar': 'Kalendern har ändrats under tiden, så inget togs bort.',
  'collections.delete.confirm.addressbook': 'Ta bort adressboken',
  'collections.delete.confirm.calendar': 'Ta bort kalendern',
  'collections.delete.keep': 'Behåll',
  'collections.working': 'Arbetar…',
  'collections.error': 'Inget ändrades.',
  'collections.created.addressbook': 'Adressboken {$name} skapades.',
  'collections.created.calendar': 'Kalendern {$name} skapades.',
  'collections.updated.addressbook': 'Adressboken {$name} sparades.',
  'collections.updated.calendar': 'Kalendern {$name} sparades.',
  'collections.color-refused.addressbook': 'Servern sparar inte färger för adressböcker, så den har ingen.',
  'collections.color-refused.calendar': 'Servern sparar inte färger för kalendrar, så den har ingen.',
  'collections.deleted.addressbook': 'Adressboken {$name} togs bort.',
  'collections.deleted.calendar': 'Kalendern {$name} togs bort.',
  'collections.delete.conflict': 'Servern vägrar ta bort {$name}, kanske för att andra har åtkomst. Sluta dela först.',
  'collections.import': 'Importera…',
  'collections.import.hint': 'Lägg till händelserna eller kontakterna i en fil i en kalender eller adressbok',
  'collections.export': 'Exportera…',
  'collections.export.hint': 'Spara en hel kalender eller adressbok i en fil',

  'import.heading': 'Importera från en fil',
  'import.heading.named': 'Importera från {$name}',
  'import.drop': 'Släpp filen för att importera den',
  'import.drop.several': 'En fil i taget',
  'import.intro': 'Händelser från en .ics-fil, eller kontakter från en .vcf-fil. Du ser vad den innehåller innan något skrivs.',
  'import.file': 'Fil',
  'import.cancel': 'Avbryt',
  'import.close': 'Stäng',
  'import.other-file': 'Välj en annan fil',
  'import.reading': 'Läser {$name}…',
  'import.error.nothing': 'Filen innehåller varken händelser eller kontakter: {$name}.',
  'import.error.too-large': 'Den största fil som kan importeras här är {$megabytes :number} MB, och {$name} är större.',
  'import.error.too-many': 'Högst {$items :number} händelser eller kontakter kan importeras på en gång, och {$name} innehåller fler.',
  'import.error.failed': 'Filen kunde inte läsas: {$name}.',
  'import.error.encoding': 'Spara {$name} igen som UTF-8, med programmet den kommer från eller med en textredigerare, och importera den sedan.',
  'import.encoding':
    'Filen anger inte hur dess bokstäver är kodade, och de är inte i UTF-8 som de borde. Läst som de flesta västeuropeiska filer (Windows-1252) står det:',
  'import.encoding.question': 'Går detta att läsa rätt?',
  'import.encoding.yes': 'Ja, fortsätt',
  'import.encoding.no': 'Nej',
  'import.count.calendar': `.input {$count :number}
.match $count
one {{Filen innehåller {$count} händelse.}}
* {{Filen innehåller {$count} händelser.}}`,
  'import.count.addressbook': `.input {$count :number}
.match $count
one {{Filen innehåller {$count} kontakt.}}
* {{Filen innehåller {$count} kontakter.}}`,
  'import.target': 'Importera till',
  'import.no-target.calendar': 'Det går inte att skriva i någon av de kalendrar som visas. Visa eller skapa en, och importera sedan filen.',
  'import.no-target.addressbook': 'Det går inte att skriva i någon av de adressböcker som visas. Visa eller skapa en, och importera sedan filen.',
  'import.comparing': 'Jämför med {$name}…',
  'import.compare.failed': 'Filen kunde inte jämföras med {$name}, så inget kan importeras dit.',
  'import.new': `.input {$count :number}
.match $count
one {{{$count} är ny.}}
* {{{$count} är nya.}}`,
  'import.same': `.input {$count :number}
.match $count
one {{{$count} finns redan, med samma innehåll.}}
* {{{$count} finns redan, med samma innehåll.}}`,
  'import.differing': `.input {$count :number}
.match $count
one {{{$count} finns redan, och skiljer sig.}}
* {{{$count} finns redan, och skiljer sig.}}`,
  'import.policy': 'De som skiljer sig',
  'import.policy.skip': 'Lämna dem som de är på servern',
  'import.policy.update': 'Ersätt dem med dem i filen',
  'import.policy.copy': 'Importera dem i filen bredvid, som kopior',
  'import.older': `.input {$count :number}
.match $count
one {{{$count} av dem är äldre i filen än på servern.}}
* {{{$count} av dem är äldre i filen än på servern.}}`,
  'import.kept': `.input {$count :number}
.match $count
one {{{$count} av dem innehåller också en uppgift eller en journalanteckning, eller går inte att läsa, och ersätts aldrig.}}
* {{{$count} av dem innehåller också en uppgift eller en journalanteckning, eller går inte att läsa, och ersätts aldrig.}}`,
  'import.notify': 'Andra personer',
  'import.notify.attendees': `.input {$count :number}
.match $count
one {{{$count} händelse är ett möte som du håller.}}
* {{{$count} händelser är möten som du håller.}}`,
  'import.notify.organizer': `.input {$count :number}
.match $count
one {{{$count} händelse är en inbjudan som du har besvarat.}}
* {{{$count} händelser är inbjudningar som du har besvarat.}}`,
  'import.notify.yes': 'Servern skriver själv till folk: den skulle bjuda in dina gäster igen, och skicka dina svar igen.',
  'import.notify.maybe': 'Servern skriver kanske själv till folk: den skulle bjuda in dina gäster igen, och skicka dina svar igen.',
  'import.notify.option': 'Låt servern skriva till dem',
  'import.notify.hint': 'Annars meddelas ingen, varken nu eller när du ändrar händelserna senare.',
  'import.list': 'Vad filen innehåller',
  'import.list.title.calendar': 'Händelse',
  'import.list.title.addressbook': 'Kontakt',
  'import.list.when': 'När',
  'import.list.outcome': 'Import',
  'import.outcome.new': 'Ny',
  'import.outcome.same': 'Finns redan',
  'import.outcome.skip': 'Lämnas som på servern',
  'import.outcome.update': 'Ersätts',
  'import.outcome.older': 'Ersätts av en äldre version',
  'import.outcome.copy': 'Kopieras',
  'import.outcome.kept': 'Ersätts aldrig',
  'import.more': 'Visa fler ({$count :number} kvar)',
  'import.skipped': `.input {$count :number}
.match $count
one {{{$count} objekt i filen utelämnas}}
* {{{$count} objekt i filen utelämnas}}`,
  'import.skipped.line': 'Rad',
  'import.skipped.title': 'Objekt',
  'import.skipped.reason': 'Varför',
  'import.skip.task': 'En uppgift: bara händelser importeras',
  'import.skip.journal': 'En journalanteckning: bara händelser importeras',
  'import.skip.other': 'Varken en händelse eller en kontakt',
  'import.skip.unreadable': 'Det går inte att läsa',
  'import.skip.incomplete.calendar': 'Det anger inte när det börjar',
  'import.skip.incomplete.addressbook': 'Det nämner ingen vid namn',
  'import.skip.message': 'Ett svar eller en avbokning, inte en händelse',
  'import.skip.old-format': 'Det är i vCalendar 1.0, ett föråldrat format',
  'import.skip.repeated': 'Filen innehåller en senare version av det',
  'import.submit.calendar': `.input {$count :number}
.match $count
0 {{Inget att importera}}
one {{Importera {$count} händelse}}
* {{Importera {$count} händelser}}`,
  'import.submit.addressbook': `.input {$count :number}
.match $count
0 {{Inget att importera}}
one {{Importera {$count} kontakt}}
* {{Importera {$count} kontakter}}`,
  'import.writing': 'Importerar till {$name}…',
  'common.progress': '{$done :number} av {$total :number}',
  'common.stop': 'Stoppa',
  'common.stopping': 'Stoppar…',
  'import.report.created.calendar': `.input {$count :number}
.match $count
0 {{Ingen ny händelse importerades till {$name}.}}
one {{{$count} ny händelse importerades till {$name}.}}
* {{{$count} nya händelser importerades till {$name}.}}`,
  'import.report.created.addressbook': `.input {$count :number}
.match $count
0 {{Ingen ny kontakt importerades till {$name}.}}
one {{{$count} ny kontakt importerades till {$name}.}}
* {{{$count} nya kontakter importerades till {$name}.}}`,
  'import.report.updated': `.input {$count :number}
.match $count
one {{{$count} ersattes.}}
* {{{$count} ersattes.}}`,
  'import.report.failed': `.input {$count :number}
.match $count
one {{{$count} kunde inte importeras.}}
* {{{$count} kunde inte importeras.}}`,
  'import.report.left': `.input {$count :number}
.match $count
one {{{$count} prövades inte. Importera samma fil igen för att fortsätta: det som redan finns känns igen.}}
* {{{$count} prövades inte. Importera samma fil igen för att fortsätta: det som redan finns känns igen.}}`,
  'import.ended.aborted': 'Du stoppade importen.',
  'import.ended.busy': 'Servern tar inte emot mer för tillfället.',
  'import.ended.full': 'Servern har inget utrymme kvar för det här kontot.',
  'import.failure.answer': 'Svar',
  'import.failure.changed': 'Det har ändrats på servern under tiden, och lämnas som det är där',
  'import.failure.too-large': 'Det är större än servern godtar',
  'import.failure.refused': 'Servern avvisade det',
  'import.failure.failed': 'Ett fel uppstod på servern',

  'export.heading': 'Exportera till en fil',
  'export.intro': 'En kalender blir en .ics-fil och en adressbok en .vcf-fil, med allt de innehåller.',
  'export.which': 'Kalender eller adressbok',
  'export.save': 'Spara filen',
  'export.cancel': 'Avbryt',
  'export.empty': 'Det finns inget att exportera i {$name}.',
  'export.unreadable': 'Inget exporterades: det som servern innehåller går inte att läsa.',
  'export.done': 'Exporterat till {$file}.',
  'export.left': `.input {$count :number}
.match $count
one {{Exporterat till {$file}, utan {$count} objekt som inte går att läsa.}}
* {{Exporterat till {$file}, utan {$count} objekt som inte går att läsa.}}`,

  'preferences.heading': 'Inställningar',
  'preferences.language': 'Språk',
  'preferences.language.default': 'Standard ({$language})',
  'preferences.refresh': 'Uppdatera kalendrar och kontakter',
  'preferences.refresh.every': `.input {$minutes :number}
.match $minutes
1 {{Varje minut}}
60 {{Varje timme}}
one {{Var {$minutes}:e minut}}
* {{Med {$minutes} minuters mellanrum}}`,
  'preferences.refresh.never': 'Bara när jag ber om det',
  'preferences.shortcuts': 'Enstaka tangenter som kortkommandon',
  'preferences.shortcuts.hint': 'Stäng av dem om du dikterar för datorn eller ofta råkar trycka på en tangent. Listan över dem finns i menyn för ditt konto.',
  'preferences.reminders': 'Påminnelser om händelser',
  'preferences.reminders.page': 'På den här sidan',
  'preferences.reminders.system': 'På den här sidan, och som systemmeddelanden',
  'preferences.reminders.none': 'Inga',
  'preferences.reminders.hint': 'Påminnelser visas så länge programmet är öppet.',
  'preferences.reminders.ask': 'Webbläsaren ber om din tillåtelse innan den visar meddelanden.',
  'preferences.reminders.allow': 'Tillåt meddelanden…',
  'preferences.reminders.denied':
    'Webbläsaren låter inte webbplatsen visa meddelanden: påminnelser visas bara på den här sidan. Kanske kan du ändra det i dess inställningar.',
  'preferences.reminders.unsupported': 'Webbläsaren kan inte visa meddelanden för den här webbplatsen: påminnelser visas bara på den här sidan.',
  'preferences.address': 'Din e-postadress',
  'preferences.address.hint': 'Inbjudningar till dina händelser anger dig med den. Din server uppger den inte; den sparas med dina inställningar.',
  'preferences.address.invalid': 'Det här är ingen e-postadress: den sparas inte.',
  'preferences.kept.server':
    'Din server sparar de här inställningarna, visningsalternativen för kalendern och kontakterna, och valet av vad som visas: de följer dig till varje webbläsare där du loggar in.',
  'preferences.kept.pending': 'De senaste ändringarna kunde inte skrivas till servern ännu. Webbläsaren sparar dem och skriver dem dit senare.',
  'preferences.kept.browser': 'Din server sparar inte inställningar. De finns kvar i den här webbläsaren, och försvinner med dess data.',
  'preferences.close': 'Stäng',
  'shortcuts.heading': 'Kortkommandon',
  'shortcuts.key': 'Tangent',
  'shortcuts.key.delete': 'Delete',
  'shortcuts.key.ctrl': 'Ctrl',
  'shortcuts.key.enter': 'Enter',
  'shortcuts.key.escape': 'Esc',
  'shortcuts.next': 'Nästa kontakt',
  'shortcuts.previous': 'Föregående kontakt',
  'shortcuts.on': 'En enda tangent gör det som knappen med det namnet gör, så länge du inte skriver i ett fält eller formulär. Kortkommandona kan stängas av i inställningarna.',
  'shortcuts.off': 'Kortkommandona är avstängda. De kan slås på i inställningarna.',
  'shortcuts.tip': '{$label} ({$key})',
  'shortcuts.tip.key': 'Kortkommando: {$key}',

  'reminders.heading': 'Påminnelser',
  'reminders.news': 'Påminnelse: {$title}, {$when}',
  'reminders.now': 'nu',
  'reminders.show': 'Visa',
  'reminders.show.label': 'Visa {$title}',
  'reminders.dismiss': 'Stäng',
  'reminders.dismiss.label': 'Stäng påminnelsen om {$title}',
  'reminders.dismiss.all': 'Stäng alla',

  'sync.refresh': 'Uppdatera',
  'sync.refresh.hint': 'Fråga servern vad som har ändrats',
  'sync.progress': 'Uppdaterar…',
  'sync.failed': 'Den senaste uppdateringen misslyckades.',
  'sync.failed.some': 'Inte uppdaterade: {$names}. Resten är aktuellt.',
  'sync.offline': 'Webbläsaren är offline.',
  'sync.offline.advice': 'Du kan läsa det som den har sparat. Ändringar kan inte sparas förrän anslutningen är tillbaka.',
  'sync.as-of': 'Det du ser är från {$time}.',

  'calendar.label': 'Händelser',
  'calendar.side': 'Datum och kalendrar',
  'calendar.picker': 'Välj ett datum',
  'calendar.untitled': 'Ingen titel',
  'calendar.all-day': 'Hela dagen',
  'calendar.timed': 'Med klockslag',
  'calendar.time': 'Tid',
  'calendar.empty': 'Inga händelser de här dagarna.',
  'calendar.previous-month': 'Föregående månad',
  'calendar.next-month': 'Nästa månad',
  'calendar.more': '{$count :number} till',
  'calendar.count': `.input {$count :number}
.match $count
one {{{$count} händelse}}
* {{{$count} händelser}}`,
  'calendar.place.keys': 'Alt och piltangenterna flyttar den; Alt, Skift och piltangenterna ändrar dess slut',
  'calendar.place.confirm': 'Enter för att bekräfta, Escape för att avbryta',
  'calendar.place.cancelled': 'Inte flyttad',
  'calendar.place.fixed': 'Den här händelsen kan inte flyttas',
  'calendar.earlier': 'Tidigare',
  'calendar.later': 'Senare',
  'calendar.today': 'I dag',
  'calendar.move': 'Datum',
  'calendar.view': 'Vy',
  'calendar.view.month': 'Månad',
  'calendar.view.weeks': 'Veckor',
  'calendar.view.week': 'Vecka',
  'calendar.view.day': 'Dag',
  'calendar.view.agenda': 'Lista',
  'calendar.loading': 'Läser in händelser…',
  'calendar.search': 'Sök händelser',
  'calendar.search.found': `.input {$count :number}
.match $count
0 {{Ingen händelse hittades}}
one {{{$count} händelse hittades}}
* {{{$count} händelser hittades}}`,
  'calendar.search.none': 'Ingen händelse i de kalendrar som visas innehåller alla de här orden.',
  'calendar.search.coming': 'Kommande',
  'calendar.search.past': 'Tidigare',
  'calendar.search.more': 'Visa fler ({$count :number} kvar)',
  'calendar.search.back': 'Tillbaka till kalendern',
  'calendar.search.export': 'Exportera de här händelserna',
  'calendar.search.export.hint': 'Spara de händelser som hittades i en fil',
  'calendar.search.show': 'Visa i kalendern',
  'calendar.unreadable': `.input {$count :number}
.match $count
one {{{$count} händelse i {$name} går inte att läsa, och visas inte.}}
* {{{$count} händelser i {$name} går inte att läsa, och visas inte.}}`,
  'calendar.zone': 'Tider i {$zone}',
  'calendar.options': 'Visningsalternativ',
  'calendar.option.zone': 'Tidszon',
  'calendar.option.zone.default': 'Standard ({$zone})',
  'calendar.option.weeks': 'Antal veckor i vyn med flera veckor',
  'calendar.option.first-day': 'Veckan börjar med',
  'calendar.option.as-region': 'Som i din region ({$value})',
  'calendar.option.weekend': 'Helg',
  'calendar.option.hours': 'Arbetstid',
  'calendar.option.hours.from': 'Från',
  'calendar.option.hours.to': 'Till',
  'calendar.option.clock': 'Klocka',
  'calendar.option.background': 'Kalendrar i bakgrunden',
  'calendar.option.background.hint': 'Deras händelser är blekare, ger vika när en dag är full, och har inga påminnelser.',
  'calendar.option.clock.h12': '12 timmar',
  'calendar.option.clock.h23': '24 timmar',
  'calendar.note.repeats': 'upprepas',
  'calendar.note.tentative': 'preliminär',
  'calendar.note.cancelled': 'inställd',
  'calendar.note.declined': 'du har tackat nej',
  'calendar.note.perhaps': 'du kommer kanske',
  'calendar.note.unanswered': 'väntar på ditt svar',
  'calendar.note.free': 'gör dig inte upptagen',
  'calendar.birthdays': 'Födelsedagar',
  'calendar.birthday': '{$name} ({$age :number})',
  'calendar.issue.unknown-zone': 'Dess tidszon är okänd: tiden som visas kan vara fel.',
  'calendar.issue.rule': 'Dess upprepning kunde inte läsas: bara det första datumet visas.',
  'calendar.issue.incomplete': 'Den upprepas för ofta: en del av datumen visas inte.',
  'calendar.issue.end': 'Dess slut kunde inte läsas: bara början visas.',
  'calendar.issue.same-uid': 'Andra händelser med samma identifierare visas inte.',

  'event-view.loading': 'Läser in…',
  'event-view.missing': 'Händelsen har ändrats eller tagits bort. Stäng fönstret för att se kalendern som den är nu.',
  'event-view.close': 'Stäng',
  'event-view.when': 'När',
  'event-view.own-zone': 'Angiven i tidszonen {$zone}',
  'event-view.repeats': 'Upprepas',
  'event-view.calendar': 'Kalender',
  'event-view.status': 'Status',
  'event-view.location': 'Plats',
  'event-view.conference': 'Möte',
  'event-view.url': 'Webb',
  'event-view.organizer': 'Arrangör',
  'event-view.attendees': 'Deltagare',
  'event-view.attendee': '{$name}: {$answer}',
  'event-view.attendee.optional': '{$name} (valfri): {$answer}',
  'event-view.add-contact': 'Lägg till {$name} i kontakterna',
  'event-view.attendee.unreached': 'Servern kunde inte leverera inbjudan.',
  'event-view.unsent':
    'Din server skriver inte till någon: de inbjudna får veta om händelsen, och ändringarna i den, av dig. Bifoga inbjudan i ett meddelande: den som får det öppnar den bifogade filen för att lägga till händelsen i en kalender.',
  'event-view.unsent.save': 'Spara inbjudan',
  'event-view.unsent.write': 'Skriv till dem',
  'event-view.answer.accepted': 'tackat ja',
  'event-view.answer.declined': 'tackat nej',
  'event-view.answer.tentative': 'kanske',
  'event-view.answer.delegated': 'överlåten till någon annan',
  'event-view.answer.none': 'inget svar ännu',
  'event-view.alarms': 'Påminnelser',
  'event-view.description': 'Beskrivning',
  'event-view.attachments': 'Bilagor',
  'event-view.attachment.inside': '{$name}, i själva händelsen',
  'event-view.attachment.unnamed': 'En fil i själva händelsen',
  'event-view.categories': 'Kategorier',
  'event-view.private': 'Markerad som privat',
  'event-view.confidential': 'Markerad som konfidentiell',

  'event.new': 'Ny händelse',
  'event.edit': 'Redigera',
  'event.duplicate': 'Duplicera',
  'event.move': 'Flytta till…',
  'event.move.hint': 'Flytta händelsen till en annan kalender',
  'event.delete': 'Ta bort',
  'event.export': 'Exportera',
  'event.export.hint': 'Spara händelsen i en fil',
  'event.actions': 'Vad du kan göra med händelsen',
  'event.card.back': 'Tillbaka till händelsen',
  'event.card.open': 'Öppna i Kontakter',
  'event.back': 'Tillbaka',
  'event.scope.this': 'Bara den här förekomsten',
  'event.scope.following': 'Den här förekomsten och de följande',
  'event.scope.all': 'Alla förekomster',
  'event.edit.question': '{$name} upprepas. Vad vill du redigera?',
  'event.duplicate.question': '{$name} upprepas. Vad vill du duplicera?',
  'event.duplicate.this': 'Bara den här förekomsten',
  'event.duplicate.all': 'Hela serien',
  'event.delete.question': 'Vill du ta bort {$name} från {$calendar}? Den tas bort på servern, för alla enheter och program som använder kalendern.',
  'event.delete.which': 'Vad som ska tas bort',
  'event.delete.confirm': 'Ta bort',
  'event.delete.cancel': 'Behåll',
  'event.delete.reply': 'Meddela arrangören, {$people}, att du tackar nej',
  'event.delete.changed': 'Händelsen har ändrats på annat håll under tiden, så inget togs bort. Titta på den, och ta sedan bort den igen om du fortfarande vill.',
  'event.deleted': '{$name} togs bort.',
  'event.deleted.this': 'En förekomst av {$name} togs bort.',
  'event.deleted.following': '{$name} togs bort från och med den förekomsten.',
  'event.move.question':
    'Vill du flytta {$name} från {$calendar} till en annan kalender? Den flyttas på servern, för alla enheter och program som använder kalendrarna.',
  'event.move.all': 'Den upprepas: alla förekomster flyttas.',
  'event.move.target': 'Kalender',
  'event.move.confirm': 'Flytta',
  'event.move.cancel': 'Behåll den här',
  'event.move.changed': 'Händelsen har ändrats på annat håll under tiden, så inget flyttades. Titta på den, och flytta den igen om du fortfarande vill.',
  'event.move.gone': 'Händelsen har tagits bort på annat håll under tiden: det fanns inget att flytta.',
  'event.move.copied': '{$name} kopierades till {$target}, men kunde inte tas bort från {$calendar}: båda kalendrarna innehåller den nu.',
  'event.move.refused': '{$target} avvisade händelsen, kanske för att den redan finns där. Inget flyttades.',
  'event.moved': '{$name} flyttades till {$calendar}.',
  'event.moved.hidden': '{$name} flyttades till {$calendar}, som inte visas.',
  'event.place.question': 'Vill du ändra {$name} till {$when}?',
  'event.place.repeats': 'Den upprepas. De andra förekomster du väljer ändras lika mycket som den här.',
  'event.place.drops': `.input {$count :number}
.match $count
one {{Tar bort {$count} förekomst som hade ändrats för sig: den passar inte i den nya upprepningen.}}
* {{Tar bort {$count} förekomster som hade ändrats för sig: de passar inte i den nya upprepningen.}}`,
  'event.place.partial':
    'Förekomsterna från och med den här ändrades, men servern uppgav inte om den avslutade den tidigare serien före dem: en del kan finnas två gånger. Ändra dem igen för att slutföra.',
  'event.place.confirm': 'Ändra',
  'event.place.cancel': 'Lämna den som den var',
  'event.place.busy': 'Den senaste ändringen sparas fortfarande. Försök igen om en stund.',
  'event.place.organizer': 'Bara arrangören kan ändra när {$name} äger rum.',
  'event.place.changed': 'Händelsen har ändrats på annat håll under tiden, så den lämnades som den är nu. Titta på den, och ändra den igen om du fortfarande vill.',
  'event.placed': '{$name} äger nu rum {$when}.',
  'event.placed.this': 'Den här förekomsten av {$name} äger nu rum {$when}.',
  'event.placed.following': '{$name} ändrades från och med den här förekomsten, som nu äger rum {$when}.',
  'event.placed.all': 'Alla förekomster av {$name} ändrades. Den här äger nu rum {$when}.',
  'event.created': 'Händelsen skapades i {$calendar}.',
  'event.created.hidden': 'Händelsen skapades i {$calendar}, som inte visas.',
  'event.saved': 'Händelsen sparades.',
  'event.saved.merged': 'Händelsen sparades, med de ändringar som gjorts på annat håll under tiden.',
  'event.saved.stale': 'Händelsen sparades, men kunde inte läsas på nytt från servern ännu: nästa uppdatering visar den som den är där.',
  'event.refused.missing': 'Händelsen har ändrats eller tagits bort. Kalendern visar hur det är nu.',
  'event.refused.read-only': 'Kalendern är skrivskyddad.',
  'event.refused.stale': 'Händelsen läses på nytt från servern. Försök igen om en stund.',
  'event.refused.unreadable': 'Händelsen går inte att läsa, så den kan inte ändras.',
  'event.refused.foreign': 'Händelsen är lagrad tillsammans med något annat, till exempel en uppgift, som programmet inte får skriva. Den kan inte ändras här.',

  'scheduling.asking': 'Frågar servern om den meddelar andra om ändringen…',
  'scheduling.organizer.yes': 'Servern meddelar själv de inbjudna: {$people}.',
  'scheduling.organizer.maybe': 'Servern meddelar kanske själv de inbjudna: {$people}.',
  'scheduling.organizer.no': 'Servern meddelar ingen: {$people} får bara veta om ändringen om du berättar.',
  'scheduling.attendee.yes': 'Servern skickar ditt svar till arrangören, {$people}.',
  'scheduling.attendee.maybe': 'Servern skickar kanske ditt svar till arrangören, {$people}.',
  'scheduling.attendee.no': 'Servern meddelar ingen: arrangören, {$people}, får bara veta ditt svar om du berättar.',

  'event-editor.heading.new': 'Ny händelse',
  'event-editor.heading.edit': 'Redigera {$name}',
  'event-editor.heading.copy': 'Kopia av {$name}',
  'event-editor.scope.this': 'Bara förekomsten {$date}',
  'event-editor.scope.following': 'Förekomsten {$date} och de följande',
  'event-editor.scope.all': 'Alla förekomster',
  'event-editor.copy.invites-nobody': 'Kopian bjuder inte in någon.',
  'event-editor.calendar': 'Kalender',
  'event-editor.title': 'Titel',
  'event-editor.answer': 'Ditt svar',
  'event-editor.answer.hint': 'Du är inbjuden: de andra fälten är arrangörens.',
  'event-editor.start-date': 'Startdatum',
  'event-editor.start-time': 'Starttid',
  'event-editor.end-date': 'Slutdatum',
  'event-editor.end-time': 'Sluttid',
  'event-editor.first-day': 'Första dagen',
  'event-editor.last-day': 'Sista dagen',
  'event-editor.zone': 'Tidszon',
  'event-editor.zone.end': 'Slutets tidszon',
  'event-editor.zone.floating': 'Ingen: samma klockslag överallt',
  'event-editor.zone.apart': 'Den slutar i en annan tidszon',
  'event-editor.zone.here': 'I {$zone}: {$when}',
  'event-editor.clashes': `.input {$others :number}
.match $others
0 {{Samtidigt: {$events}}}
one {{Samtidigt: {$events} och en till}}
* {{Samtidigt: {$events} och {$others} till}}`,

  'event-view.busy-only': 'Kalendern delar när dess ägare är upptagen, men inte med vad.',

  'availability.open': 'Lediga tider…',
  'availability.open.hint': 'Lista tiderna då du är ledig, som en text att klistra in i ett meddelande',
  'availability.heading': 'Mina lediga tider',
  'availability.hint': 'Det som de här kalendrarna lämnar ledigt: {$calendars}. Texten nämner ingen händelse.',
  'availability.no-calendar': 'Ingen av dina kalendrar visas: det finns inget som visar vad som är ledigt.',
  'availability.days': 'Antal dagar',
  'availability.weekends': 'Även helger',
  'availability.least': 'Minst så långa',
  'availability.text': 'Text att kopiera',
  'availability.line': '{$day}: {$times}',
  'availability.line.none': '{$day}: inte tillgänglig',
  'availability.zone': '(tidszon: {$zone})',
  'availability.copy': 'Kopiera',
  'availability.copied': 'Texten har kopierats.',
  'availability.selected': 'Webbläsaren tillät inte att texten kopierades. Den är markerad: kopiera den med tangentbordet.',

  'event-editor.repeat': 'Upprepning',
  'event-editor.repeat.frequency': 'Upprepas',
  'event-editor.repeat.none': 'Upprepas inte',
  'event-editor.repeat.DAILY': 'Dagligen',
  'event-editor.repeat.WEEKLY': 'Veckovis',
  'event-editor.repeat.MONTHLY': 'Månadsvis',
  'event-editor.repeat.YEARLY': 'Årligen',
  'event-editor.repeat.custom': 'Enligt en egen regel',
  'event-editor.repeat.custom.kept': 'Formuläret erbjuder inte den regel som händelsen upprepas efter. Den behålls om du inte väljer en annan upprepning.',
  'event-editor.repeat.interval.DAILY': 'Antal dagar mellan gångerna',
  'event-editor.repeat.interval.WEEKLY': 'Antal veckor mellan gångerna',
  'event-editor.repeat.interval.MONTHLY': 'Antal månader mellan gångerna',
  'event-editor.repeat.interval.YEARLY': 'Antal år mellan gångerna',
  'event-editor.repeat.weekdays': 'På de här dagarna',
  'event-editor.repeat.on': 'På',
  'event-editor.repeat.on.day': 'Dag {$day :number} i månaden',
  'event-editor.repeat.on.date': 'Samma datum',
  'event-editor.repeat.on.weekday': `.input {$ordinal :number}
.match $ordinal
1 {{Den första {$weekday}en i månaden}}
2 {{Den andra {$weekday}en i månaden}}
3 {{Den tredje {$weekday}en i månaden}}
* {{Den fjärde {$weekday}en i månaden}}`,
  'event-editor.repeat.on.last-weekday': 'Den sista {$weekday}en i månaden',
  'event-editor.repeat.on.last-day': 'Månadens sista dag',
  'event-editor.repeat.end': 'Slutar',
  'event-editor.repeat.end.never': 'Aldrig',
  'event-editor.repeat.end.until': 'Ett visst datum',
  'event-editor.repeat.end.count': 'Efter ett antal gånger',
  'event-editor.repeat.until': 'Till och med',
  'event-editor.repeat.count': 'Antal gånger',
  'event-editor.alarm': 'Påminnelse {$position :number}',
  'event-editor.alarm.amount': 'Hur lång tid',
  'event-editor.alarm.unit': 'Enhet',
  'event-editor.alarm.relation': 'När',
  'event-editor.alarm.unit.minutes': 'minuter',
  'event-editor.alarm.unit.hours': 'timmar',
  'event-editor.alarm.unit.days': 'dagar',
  'event-editor.alarm.unit.weeks': 'veckor',
  'event-editor.alarm.relation.before-start': 'före början',
  'event-editor.alarm.relation.after-start': 'efter början',
  'event-editor.alarm.relation.before-end': 'före slutet',
  'event-editor.alarm.relation.after-end': 'efter slutet',
  'event-editor.alarm.add': 'Lägg till en påminnelse',
  'event-editor.alarm.remove': 'Ta bort påminnelse {$position :number}',
  'event-editor.conference': 'Länk till ett onlinemöte',
  'event-editor.url': 'Webbadress',
  'event-editor.more': 'Fler fält',
  'event-editor.category': 'Ny kategori',
  'event-editor.category.add': 'Lägg till',
  'event-editor.category.remove': 'Ta bort kategorin {$name}',
  'event-editor.person': 'Bjud in',
  'event-editor.person.hint': 'Ett namn eller en grupp från dina kontakter, eller en e-postadress.',
  'event-editor.person.add': 'Lägg till',
  'event-editor.person.remove': 'Ta bort {$name}',
  'event-editor.person.role': 'Deltagande',
  'event-editor.person.answer': 'Svar',
  'event-editor.person.group': `.input {$count :number}
.match $count
one {{grupp, {$count} person}}
* {{grupp, {$count} personer}}`,
  'event-editor.person.found': `.input {$count :number}
.match $count
0 {{Ingen hittades. Den som inte finns bland dina kontakter kan bjudas in med en fullständig e-postadress.}}
one {{{$count} hittades.}}
* {{{$count} hittades.}}`,
  'event-editor.person.found.first': '{$count} hittades; här är de första {$shown}. Skriv mer för att hitta de andra.',
  'event-editor.person.unknown': 'Ingen med det namnet bland dina kontakter, och det är ingen e-postadress.',
  'event-editor.person.as': 'Du bjuder in som {$address}.',
  'event-editor.person.again': 'Den äger rum en annan tid: svaren gällde den tidigare, och alla blir tillfrågade igen.',
  'event-editor.person.busy': 'Upptagna vid den här tiden: {$people}.',
  'event-editor.person.free': 'Lediga vid den här tiden: {$people}.',
  'event-editor.person.not-yours': '{$name} arrangerar händelsen, och bara arrangören bjuder in. Om det är du, ange din e-postadress i inställningarna.',
  'event-editor.own-address.missing': 'Inbjudningar behöver en e-postadress till dig, dit folk svarar.',
  'event-editor.role.required': 'behövs',
  'event-editor.role.optional': 'valfri',
  'event-editor.role.chair': 'leder',
  'event-editor.role.informed': 'för kännedom',
  'event-editor.busy': 'Visa mig som',
  'event-editor.busy.busy': 'Upptagen',
  'event-editor.busy.free': 'Ledig',
  'event-editor.status.none': 'Inte angivet',
  'event-editor.status.CONFIRMED': 'Bekräftad',
  'event-editor.status.TENTATIVE': 'Preliminär',
  'event-editor.status.CANCELLED': 'Inställd',
  'event-editor.privacy': 'Sekretess',
  'event-editor.privacy.PUBLIC': 'Offentlig',
  'event-editor.privacy.PRIVATE': 'Privat',
  'event-editor.privacy.CONFIDENTIAL': 'Konfidentiell',
  'event-editor.color': 'Färg',
  'event-editor.color.none': 'Kalenderns',
  'event-editor.color.crimson': 'Karmosinröd',
  'event-editor.color.orange': 'Orange',
  'event-editor.color.gold': 'Guld',
  'event-editor.color.green': 'Grön',
  'event-editor.color.teal': 'Blågrön',
  'event-editor.color.skyblue': 'Himmelsblå',
  'event-editor.color.royalblue': 'Kungsblå',
  'event-editor.color.navy': 'Marinblå',
  'event-editor.color.purple': 'Lila',
  'event-editor.color.hotpink': 'Rosa',
  'event-editor.color.sienna': 'Brun',
  'event-editor.color.gray': 'Grå',
  'event-editor.problem.date': 'Ange ett fullständigt datum.',
  'event-editor.problem.time': 'Ange en fullständig tid.',
  'event-editor.problem.number': 'Ange ett heltal, högst 9999.',
  'event-editor.problem.end': 'Händelsen slutar innan den börjar.',
  'event-editor.problem.until': 'Upprepningen slutar innan händelsen börjar.',
  'event-editor.error': 'Händelsen sparades inte.',
  'event-editor.error.too-large': 'Händelsen sparades inte: den är större än vad kalendern godtar.',
  'event-editor.error.changing': 'Händelsen sparades inte: den ändras hela tiden på servern. Försök igen om en stund.',
  'event-editor.error.forbidden': 'Händelsen sparades inte: kontot får inte ändra kalendern, eller händelsen.',
  'event-editor.error.unauthorized': 'Händelsen sparades inte. Logga in igen och spara sedan: dina ändringar finns kvar.',
  'event-editor.error.partial':
    'Förekomsterna från och med den här sparades, men servern uppgav inte om den avslutade den tidigare serien före dem: en del kan finnas två gånger. Spara igen för att slutföra ändringen.',
  'event-editor.discard.question': 'Vill du kasta dina ändringar av händelsen?',
  'event-editor.conflict.heading': 'Händelsen har ändrats på annat håll',
  'event-editor.conflict.nothing': 'inget',
  'event-editor.deleted.heading': 'Händelsen har tagits bort på annat håll',
  'event-editor.gone.heading': 'Förekomsten finns inte längre',
  'event-editor.gone.explanation':
    'Medan du redigerade togs den bort på annat håll, eller så ändrades hur händelsen upprepas. Behåll din version som en egen händelse, eller kasta den.',
  'event-editor.gone.keep': 'Behåll som en ny händelse',
  'event-editor.drops.heading': 'En del förekomster skulle gå förlorade',
  'event-editor.drops.explanation': `.input {$count :number}
.match $count
one {{{$count} förekomst hade ändrats för sig och passar inte i den nya upprepningen. Den tas bort när du sparar.}}
* {{{$count} förekomster hade ändrats för sig och passar inte i den nya upprepningen. De tas bort när du sparar.}}`,
  'event-editor.drops.confirm': 'Spara ändå',

  'alarm.at-start': 'Vid början',
  'alarm.before-start': '{$duration} före början',
  'alarm.after-start': '{$duration} efter början',
  'alarm.at-end': 'Vid slutet',
  'alarm.before-end': '{$duration} före slutet',
  'alarm.after-end': '{$duration} efter slutet',

  'recurrence.daily': `.input {$interval :number}
.match $interval
1 {{Varje dag}}
one {{Var {$interval}:e dag}}
* {{Med {$interval} dagars mellanrum}}`,
  'recurrence.weekly': `.input {$interval :number}
.match $interval
1 {{Varje vecka}}
one {{Var {$interval}:e vecka}}
* {{Med {$interval} veckors mellanrum}}`,
  'recurrence.weekly-on': `.input {$interval :number}
.match $interval
1 {{Varje vecka, på {$days}}}
one {{Var {$interval}:e vecka, på {$days}}}
* {{Med {$interval} veckors mellanrum, på {$days}}}`,
  'recurrence.monthly': `.input {$interval :number}
.match $interval
1 {{Varje månad}}
one {{Var {$interval}:e månad}}
* {{Med {$interval} månaders mellanrum}}`,
  'recurrence.monthly-day': `.input {$interval :number}
.match $interval
1 {{Varje månad, dag {$day :number}}}
one {{Var {$interval}:e månad, dag {$day :number}}}
* {{Med {$interval} månaders mellanrum, dag {$day :number}}}`,
  'recurrence.monthly-last-day': `.input {$interval :number}
.match $interval
1 {{Varje månad, den sista dagen}}
one {{Var {$interval}:e månad, den sista dagen}}
* {{Med {$interval} månaders mellanrum, den sista dagen}}`,
  'recurrence.monthly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.match $interval $ordinal
1 1 {{Varje månad, den första {$weekday}en}}
1 2 {{Varje månad, den andra {$weekday}en}}
1 3 {{Varje månad, den tredje {$weekday}en}}
1 4 {{Varje månad, den fjärde {$weekday}en}}
1 5 {{Varje månad, den femte {$weekday}en, när det finns en}}
1 -1 {{Varje månad, den sista {$weekday}en}}
* 1 {{Med {$interval} månaders mellanrum, den första {$weekday}en}}
* 2 {{Med {$interval} månaders mellanrum, den andra {$weekday}en}}
* 3 {{Med {$interval} månaders mellanrum, den tredje {$weekday}en}}
* 4 {{Med {$interval} månaders mellanrum, den fjärde {$weekday}en}}
* 5 {{Med {$interval} månaders mellanrum, den femte {$weekday}en, när det finns en}}
* -1 {{Med {$interval} månaders mellanrum, den sista {$weekday}en}}
* * {{Med {$interval} månaders mellanrum, på en {$weekday}}}`,
  'recurrence.yearly': `.input {$interval :number}
.match $interval
1 {{Varje år}}
one {{Var {$interval}:e år}}
* {{Med {$interval} års mellanrum}}`,
  'recurrence.yearly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.match $interval $ordinal
1 1 {{Varje år, den första {$weekday}en i {$month}}}
1 2 {{Varje år, den andra {$weekday}en i {$month}}}
1 3 {{Varje år, den tredje {$weekday}en i {$month}}}
1 4 {{Varje år, den fjärde {$weekday}en i {$month}}}
1 5 {{Varje år, den femte {$weekday}en i {$month}, när det finns en}}
1 -1 {{Varje år, den sista {$weekday}en i {$month}}}
* 1 {{Med {$interval} års mellanrum, den första {$weekday}en i {$month}}}
* 2 {{Med {$interval} års mellanrum, den andra {$weekday}en i {$month}}}
* 3 {{Med {$interval} års mellanrum, den tredje {$weekday}en i {$month}}}
* 4 {{Med {$interval} års mellanrum, den fjärde {$weekday}en i {$month}}}
* 5 {{Med {$interval} års mellanrum, den femte {$weekday}en i {$month}, när det finns en}}
* -1 {{Med {$interval} års mellanrum, den sista {$weekday}en i {$month}}}
* * {{Med {$interval} års mellanrum, på en {$weekday} i {$month}}}`,
  'recurrence.other': 'Egen regel: datumen finns i kalendern',
  'recurrence.until': 'Till och med {$date}',
  'recurrence.times': `.input {$count :number}
.match $count
one {{{$count} gång}}
* {{{$count} gånger}}`,

  'contacts.search': 'Sök kontakter',
  'contacts.group': 'Grupp',
  'contacts.group.all': 'Alla kontakter',
  'contacts.group.hint': 'Visa bara medlemmarna i en grupp',
  'contacts.group.option': '{$name} ({$size :number})',
  'contacts.options': 'Visningsalternativ',
  'contacts.name-order': 'Visa namn',
  'contacts.name-order.formatted': 'Som de är skrivna i kontakten',
  'contacts.name-order.given-first': 'Förnamn först',
  'contacts.name-order.family-first': 'Efternamn först',
  'contacts.sort-by': 'Sortera efter',
  'contacts.sort-by.family': 'Efternamn',
  'contacts.sort-by.given': 'Förnamn',
  'contacts.sort-by.display': 'Namn som visas',
  'contacts.group-by-company': 'Gruppera efter företag',
  'contacts.back': 'Tillbaka till listan',
  'contacts.new': 'Ny kontakt',
  'contacts.new.address-book': 'Adressbok för den nya kontakten',
  'contacts.edit': 'Redigera',
  'contacts.delete': 'Ta bort',
  'contacts.export': 'Exportera',
  'contacts.export.hint': 'Spara kontakten i en fil',
  'contacts.export-list': 'Exportera de här kontakterna',
  'contacts.export-list.hint': 'Spara kontakterna i listan i en fil',
  'contacts.duplicates': 'Dubbletter…',
  'contacts.duplicates.hint': 'Leta efter kontakter som finns två gånger, för att slå ihop dem',
  'contacts.delete.question': 'Vill du ta bort {$name} från {$book}? Kontakten tas bort på servern, för alla enheter och program som använder adressboken.',
  'contacts.delete.confirm': 'Ta bort',
  'contacts.delete.cancel': 'Behåll',
  'contacts.delete.changed': 'Kontakten har ändrats på annat håll under tiden, så inget togs bort. Titta på den, och ta sedan bort den igen om du fortfarande vill.',
  'contacts.deleted': '{$name} togs bort.',
  'contacts.move': 'Flytta till…',
  'contacts.move.hint': 'Flytta kontakten till en annan adressbok',
  'contacts.move.question':
    'Vill du flytta {$name} från {$book} till en annan adressbok? Kontakten flyttas på servern, för alla enheter och program som använder adressböckerna.',
  'contacts.move.target': 'Adressbok',
  'contacts.move.groups': `.input {$count :number}
.match $count
one {{Kontakten lämnar gruppen {$groups}, som hör till {$book}.}}
* {{Kontakten lämnar grupperna {$groups}, som hör till {$book}.}}`,
  'contacts.move.confirm': 'Flytta',
  'contacts.move.cancel': 'Behåll den här',
  'contacts.move.changed': 'Kontakten har ändrats på annat håll under tiden, så inget flyttades. Titta på den, och flytta den igen om du fortfarande vill.',
  'contacts.move.gone': 'Kontakten har tagits bort på annat håll under tiden: det fanns inget att flytta.',
  'contacts.move.copied': '{$name} kopierades till {$target}, men kunde inte tas bort från {$book}: båda adressböckerna innehåller kontakten nu.',
  'contacts.move.refused': '{$target} avvisade kontakten, kanske för att den redan finns där. Inget flyttades.',
  'contacts.groups': 'Grupper…',
  'contacts.groups.hint': 'Grupper som kontakten hör till',
  'contacts.new-event.hint': 'Bjud in kontakten till en ny händelse',
  'contacts.groups.heading': 'Grupper för {$name}',
  'contacts.groups.none': 'Det finns inga grupper ännu.',
  'contacts.groups.new': 'Ny grupp',
  'contacts.groups.save': 'Spara',
  'contacts.groups.cancel': 'Avbryt',
  'contacts.groups.saved': 'Grupperna för {$name} sparades.',
  'contacts.groups.remove': 'Ta bort från {$group}',
  'contacts.groups.removed': '{$name} togs bort från {$group}.',
  'contacts.gone': 'Kontakten har tagits bort på annat håll under tiden.',
  'contacts.moved': '{$name} flyttades till {$book}.',
  'contacts.moved.hidden': '{$name} flyttades till {$book}, som inte visas i listan.',
  'contacts.several': 'Välj flera kontakter',
  'contacts.several.count': 'Valda: {$count :number}',
  'contacts.several.all': 'Välj alla',
  'contacts.several.end': 'Avsluta valet',
  'contacts.several.none': 'Kryssa för kontakter i listan: här visas sedan vad som kan göras med dem.',
  'contacts.several.read-only': 'I en adressbok som du bara får läsa, så att de bara kan exporteras: {$count :number}',
  'contacts.several.delete': 'Ta bort de valda kontakterna ({$count :number})? De tas bort på servern, för alla enheter och program som använder deras adressbok.',
  'contacts.several.move': 'Flytta de valda kontakterna ({$count :number}) till en annan adressbok. De flyttas på servern, för alla enheter och program som använder dessa adressböcker.',
  'contacts.several.move.groups': 'De lämnar de här grupperna, som hör till deras nuvarande adressbok: {$groups}',
  'contacts.several.groups': 'Grupper för de valda kontakterna ({$count :number})',
  'contacts.several.deleted': 'Borttagna kontakter: {$count :number}',
  'contacts.several.moved': 'Kontakter flyttade till {$book}: {$count :number}',
  'contacts.several.saved': 'Kontakter vars grupper sparades: {$count :number}',
  'contacts.several.left': 'Inte gjort, och fortfarande valda:',
  'contacts.several.left.changed': 'Ändrade på annat håll under tiden: {$names}',
  'contacts.several.left.missing': 'Finns inte längre: {$names}',
  'contacts.several.left.read-only': 'I en adressbok som du bara får läsa: {$names}',
  'contacts.several.left.stale': 'Läses på nytt från servern, försök igen om en stund: {$names}',
  'contacts.several.left.copied': 'Kopierade, men inte borttagna från den tidigare adressboken: {$names}',
  'contacts.several.left.refused': 'Avvisade av servern: {$names}',
  'contacts.several.untried': 'Inte försökt: {$count :number}',
  'contacts.saved': 'Sparat.',
  'contacts.saved.merged': 'Sparat. Ändringar som gjorts på annat håll under tiden slogs ihop med dina.',
  'contacts.saved.stale': 'Sparat. Kontakten läses på nytt från servern.',

  'duplicates.question': 'Är det samma person?',
  'duplicates.position': 'Par {$at :number} av {$count :number}',
  'duplicates.reason.card': 'Kopior av en och samma kontakt',
  'duplicates.reason.name': 'Samma namn: {$text}',
  'duplicates.reason.email': 'Samma e-postadress: {$text}',
  'duplicates.reason.phone': 'Samma telefonnummer: {$text}',
  'duplicates.merge': 'Slå ihop…',
  'duplicates.distinct': 'Inte samma person',
  'duplicates.distinct.done': 'Paret kommer inte att föreslås igen.',
  'duplicates.previous': 'Föregående par',
  'duplicates.next': 'Nästa par',
  'duplicates.none': 'Inga två kontakter ser ut att vara samma person.',
  'duplicates.none.scope': 'Bara de adressböcker som visas, och som du får ändra, genomsöks.',
  'duplicates.set-aside': `.input {$count :number}
.match $count
one {{Ett par har lagts åt sidan, som två olika personer.}}
* {{{$count} par har lagts åt sidan, som olika personer.}}`,
  'duplicates.propose-again': 'Föreslå igen',
  'duplicates.merge.heading': 'Slå ihop två kontakter till en',
  'duplicates.merge.explanation':
    'En kontakt behålls, med det som båda innehåller. Den andra tas bort på servern, för alla enheter och program som använder dess adressbok.',
  'duplicates.merge.book': 'Adressbok för kontakten som behålls',
  'duplicates.merge.lost': 'Går förlorat med den borttagna kontakten, eftersom den som behålls inte också kan rymma det: {$properties}.',
  'duplicates.merge.preview': 'Kontakten som den kommer att bli',
  'duplicates.merge.confirm': 'Slå ihop',
  'duplicates.merge.cancel': 'Avbryt',
  'duplicates.merged': 'De två kontakterna är nu en: {$name}.',
  'duplicates.changed':
    'En av de två har ändrats eller tagits bort på annat håll under tiden, så inget slogs ihop. Titta på dem, och slå ihop dem igen om du fortfarande vill.',
  'duplicates.both': 'Den sammanslagna kontakten sparades, men den andra kunde inte tas bort: båda finns kvar. Slå ihop dem igen för att slutföra.',
  'duplicates.both.changed':
    'Den sammanslagna kontakten sparades, men den andra har ändrats på annat håll under tiden, så den togs inte bort. Titta på båda, och slå ihop dem igen.',

  'editor.heading.new': 'Ny kontakt',
  'editor.heading.edit': 'Redigera {$name}',
  'editor.loading': 'Läser in kontakten…',
  'editor.refused.missing': 'Kontakten finns inte längre i adressboken.',
  'editor.refused.read-only': 'Adressboken är skrivskyddad.',
  'editor.refused.stale': 'Kontakten läses på nytt från servern. Försök igen om en stund.',
  'editor.refused.unreadable': 'Kontakten går inte att läsa, så den kan inte redigeras.',
  'editor.refused.version': 'Kontakten är i en version av vCard som programmet inte redigerar.',
  'editor.section.name': 'Namn',
  'editor.section.work': 'Arbete',
  'editor.section.photo': 'Foto',
  'editor.photo.choose': 'Välj ett foto…',
  'editor.photo.replace': 'Byt ut fotot…',
  'editor.photo.remove': 'Ta bort fotot',
  'editor.photo.unreadable': 'Filen kunde inte läsas som en bild.',
  'editor.photo.heading': 'Beskär fotot',
  'editor.photo.frame': 'Fotot som det kommer att sparas',
  'editor.photo.help': 'Dra bilden, eller flytta den med piltangenterna, för att välja utsnittet. Zooma med reglaget, eller med tangenterna + och -.',
  'editor.photo.zoom': 'Zooma',
  'editor.photo.use': 'Använd det här fotot',
  'editor.given': 'Förnamn',
  'editor.additional': 'Mellannamn',
  'editor.family': 'Efternamn',
  'editor.prefix': 'Prefix',
  'editor.suffix': 'Suffix',
  'editor.formatted': 'Namn som visas',
  'editor.formatted.hint': 'Följer namnet ovan om du inte ändrar det; lämnas det tomt bildas det av namnet, organisationen eller e-postadressen.',
  'editor.more-names': 'Fler namnfält',
  'editor.nickname': 'Smeknamn, åtskilda med kommatecken',
  'editor.phonetic-given': 'Förnamn, som det uttalas',
  'editor.phonetic-family': 'Efternamn, som det uttalas',
  'editor.organisation': 'Organisation',
  'editor.department': 'Avdelning',
  'editor.job-title': 'Befattning',
  'editor.role': 'Roll',
  'editor.label': 'Etikett',
  'editor.label.none': 'Ingen etikett',
  'editor.label.custom': 'Egen etikett…',
  'editor.label.custom-text': 'Egen etikett',
  'editor.preferred': 'Föredragen',
  'editor.remove': 'Ta bort',
  'editor.remove.label': 'Ta bort {$what} {$position :number}',
  'editor.value.phone': 'Nummer',
  'editor.value.email': 'E-postadress',
  'editor.value.url': 'Webbadress',
  'editor.value.messaging': 'Meddelandeadress',
  'editor.value.related': 'Namn',
  'editor.date.day': 'Dag',
  'editor.date.month': 'Månad',
  'editor.date.year': 'År, om det är känt',
  'editor.date.as-written': 'Skrivet som ”{$value}”.',
  'editor.date.incomplete': 'Ange en dag och en månad. Året har fyra siffror, eller lämnas tomt.',
  'editor.date.impossible': 'Månaden har ingen sådan dag.',
  'editor.value.note': 'Anteckning',
  'editor.street': 'Gata',
  'editor.locality': 'Ort',
  'editor.region': 'Region',
  'editor.postal-code': 'Postnummer',
  'editor.country': 'Land',
  'editor.categories': 'Kategorier, åtskilda med kommatecken',
  'editor.add.phone': 'Lägg till ett telefonnummer',
  'editor.add.email': 'Lägg till en e-postadress',
  'editor.add.address': 'Lägg till en adress',
  'editor.add.url': 'Lägg till en webbadress',
  'editor.add.messaging': 'Lägg till en meddelandeadress',
  'editor.add.related': 'Lägg till en närstående person',
  'editor.add.date': 'Lägg till ett datum',
  'editor.save': 'Spara',
  'editor.cancel': 'Avbryt',
  'editor.saving': 'Sparar…',
  'editor.error': 'Kontakten sparades inte.',
  'editor.error.too-large': 'Kontakten är större än vad adressboken godtar.',
  'editor.error.changing': 'Kontakten ändras hela tiden på servern. Försök igen om en stund.',
  'editor.error.forbidden': 'Kontot får inte ändra adressboken.',
  'editor.error.unauthorized': 'Logga in igen och spara sedan: dina ändringar finns kvar.',
  'editor.discard.question': 'Vill du kasta dina ändringar av kontakten?',
  'editor.discard.confirm': 'Kasta ändringarna',
  'editor.discard.keep': 'Fortsätt redigera',

  'conflict.heading': 'Kontakten har ändrats på annat håll',
  'conflict.explanation': 'De här fälten har ändrats både här och på annat håll sedan du började. Välj för vart och ett vad som ska behållas.',
  'conflict.again': 'Fälten har ändrats en gång till på annat håll medan du valde. Inget har sparats ännu: välj igen.',
  'conflict.kept': `.input {$count :number}
.match $count
0 {{Ändringar som gjorts på annat håll i andra fält behålls.}}
one {{Din andra ändring, och ändringar som gjorts på annat håll i andra fält, behålls.}}
* {{Dina {$count} andra ändringar, och ändringar som gjorts på annat håll i andra fält, behålls.}}`,
  'conflict.field': '{$field}',
  'conflict.mine': 'Din version: {$value}',
  'conflict.theirs': 'På annat håll: {$value}',
  'conflict.both': 'Behåll båda',
  'conflict.removed': 'borttaget',
  'conflict.photo': 'ett foto',
  'conflict.save': 'Spara med de här valen',
  'conflict.cancel': 'Tillbaka till redigeringen',
  'conflict.recreate.heading': 'Kontakten har tagits bort på annat håll',
  'conflict.recreate.explanation': 'Den togs bort medan du redigerade. Skapa den igen med dina ändringar, eller kasta dem.',
  'conflict.recreate': 'Skapa igen',
  'conflict.discard': 'Kasta mina ändringar',

  'contact-list.label': 'Kontakter',
  'contact-list.loading': 'Läser in kontakter…',
  'contact-list.count': `.input {$count :number}
.match $count
one {{{$count} kontakt}}
* {{{$count} kontakter}}`,
  'contact-list.filtered': `.input {$total :number}
.match $total
one {{{$count :number} av {$total} kontakt}}
* {{{$count :number} av {$total} kontakter}}`,
  'contact-list.none': 'Inga kontakter i de adressböcker som visas.',
  'contact-list.no-match': 'Ingen kontakt stämmer.',
  'contact-list.no-name': 'Inget namn',
  'contact-list.unreadable': 'Oläslig kontakt',
  'contact-list.no-company': 'Inget företag',
  'contact-list.address-book': 'I {$name}',

  'contact-view.empty': 'Välj en kontakt för att se den här.',
  'contact-view.loading': 'Läser in…',
  'contact-view.missing': 'Kontakten finns inte längre i de adressböcker som visas.',
  'contact-view.unreadable': 'Kontakten går inte att läsa: dess data är inte ett giltigt vCard.',
  'contact-view.photo': 'Foto av {$name}',
  'contact-view.photo.external': 'Foto lagrat på annat håll, inte inläst: {$url}',
  'contact-view.photo.unsupported': 'Foto i ett format som programmet inte visar.',
  'contact-view.address-book': 'Adressbok: {$name}',
  'contact-view.company': 'Företag',
  'contact-view.phonetic': 'Uttalas {$name}',
  'contact-view.nicknames': 'Kallas även {$names}',
  'contact-view.preferred': 'föredragen',
  'contact-view.binary': 'Data visas inte',
  'contact-view.map': 'Karta',
  'contact-view.map.label': 'Karta över {$place}',
  'contact-view.gender': 'Kön',
  'contact-view.gender.M': 'Man',
  'contact-view.gender.F': 'Kvinna',
  'contact-view.gender.O': 'Annat',
  'contact-view.gender.N': 'Inget eller inte tillämpligt',
  'contact-view.gender.U': 'Okänt',
  'contact-view.section.phone': 'Telefon',
  'contact-view.section.email': 'E-post',
  'contact-view.section.address': 'Adresser',
  'contact-view.section.url': 'Webb',
  'contact-view.section.messaging': 'Meddelanden',
  'contact-view.section.related': 'Närstående personer',
  'contact-view.section.date': 'Datum',
  'contact-view.section.geo': 'Position',
  'contact-view.section.note': 'Anteckningar',
  'contact-view.section.other': 'Övrigt',
  'contact-view.section.categories': 'Kategorier',
  'contact-view.section.groups': 'Grupper',
  'contact-view.section.events': 'Händelser',
  'contact-view.events.limit': 'I de kalendrar som visas',
  'contact-view.events.none': 'Ingen händelse med den här personen i de kalendrar som visas.',
  'contact-view.events.all': 'Alla händelser',

  'label.home': 'hem',
  'label.work': 'arbete',
  'label.mobile': 'mobil',
  'label.iphone': 'iPhone',
  'label.main': 'huvudnummer',
  'label.fax': 'fax',
  'label.home-fax': 'fax hem',
  'label.work-fax': 'fax arbete',
  'label.other-fax': 'annan fax',
  'label.pager': 'personsökare',
  'label.voice': 'röst',
  'label.text': 'sms',
  'label.textphone': 'texttelefon',
  'label.video': 'video',
  'label.car': 'bil',
  'label.other': 'övrigt',
  'label.homepage': 'hemsida',
  'label.blog': 'blogg',
  'label.social': 'social profil',
  'label.key': 'offentlig nyckel',
  'label.source': 'källa till kortet',
  'label.free-busy': 'lediga eller upptagna tider',
  'label.calendar': 'kalender',
  'label.calendar-request': 'mötesförfrågningar',
  'label.directory': 'katalog',
  'label.contact': 'kontaktsida',
  'label.school': 'skola',
  'label.spouse': 'make eller maka',
  'label.partner': 'partner',
  'label.child': 'barn',
  'label.parent': 'förälder',
  'label.father': 'pappa',
  'label.mother': 'mamma',
  'label.sibling': 'syskon',
  'label.brother': 'bror',
  'label.sister': 'syster',
  'label.kin': 'släkting',
  'label.friend': 'vän',
  'label.acquaintance': 'bekant',
  'label.colleague': 'kollega',
  'label.neighbour': 'granne',
  'label.assistant': 'assistent',
  'label.manager': 'chef',
  'label.emergency': 'kontakt i nödfall',
  'label.agent': 'ombud',
  'label.birthday': 'födelsedag',
  'label.anniversary': 'årsdag',
  'label.death': 'dödsdatum',

  'property.tel': 'telefon',
  'property.email': 'e-post',
  'property.adr': 'adress',
  'property.url': 'webbsida',
  'property.impp': 'meddelanden',
  'property.note': 'anteckning',
  'property.fn': 'namn',
  'property.n': 'namn',
  'property.org': 'organisation',
  'property.label': 'adressetikett',
  'property.lang': 'språk',
  'property.tz': 'tidszon',
  'property.geo': 'position',
  'property.kind': 'slag',
  'property.birthplace': 'födelseort',
  'property.deathplace': 'dödsort',
  'property.expertise': 'sakkunskap',
  'property.hobby': 'hobby',
  'property.interest': 'intresse',
  'property.mailer': 'e-postprogram',
  'property.sound': 'ljud',
  'property.key': 'offentlig nyckel',
  'property.maiden-name': 'födelsenamn',
  'property.date': 'datum',
  'property.related': 'närstående',

  'browser.outdated': 'Webbläsaren är för gammal, så programmet kan inte starta.',
  'browser.outdated.advice': 'Uppdatera den. Programmet kräver Firefox {$firefox}, Chrome eller Edge {$chromium}, Safari {$safari} eller en senare version.',
  'browser.missing': 'Webbläsaren saknar:',
  'config.failed': 'Webbplatsen är inte rätt inställd, så programmet kan inte starta.',
  'config.failed.advice': 'Meddela webbplatsens administratör; detaljerna nedan är till hjälp.',
  'config.unreachable': 'Konfigurationsfilen {$url} kunde inte läsas in: förfrågan misslyckades.',
  'config.status': 'Konfigurationsfilen {$url} kunde inte läsas in: servern svarade med HTTP-status {$status}.',
  'config.not-json': 'Konfigurationsfilen {$url} är inte giltig JSON.',
  'config.invalid': 'Konfigurationsfilen {$url} innehåller fel:',
  'config.problem.missing': '{$path}: inställningen krävs.',
  'config.problem.unknown': '{$path}: okänd inställning; kontrollera stavningen.',
  'config.problem.not-object': '{$path}: ett objekt förväntades.',
  'config.problem.not-string': '{$path}: en sträng förväntades.',
  'config.problem.empty': '{$path}: får inte vara tom.',
  'config.problem.not-url': '{$path}: ingen giltig URL.',
  'config.problem.not-http-url': '{$path}: måste vara en http- eller https-URL.',
  'config.problem.insecure': '{$path}: måste använda https; vanlig http är bara tillåten för localhost.',
  'config.problem.credentials': '{$path}: får inte innehålla användarnamn eller lösenord.',
  'config.problem.mode': '{$path}: "pinned" eller "open" förväntades.',
  'config.problem.servers': '{$path}: "any" förväntades, eller en lista över tillåtna servrar.',
  'config.problem.not-origin': '{$path}: adressen till en server utan sökväg förväntades, till exempel https://dav.example.org.',
  'config.problem.locale': '{$path}: ingen giltig språkkod.',
  'config.problem.time-zone': '{$path}: ingen tidszon som webbläsaren känner till.',
  'config.problem.map-address': '{$path}: måste vara en absolut http- eller https-URL som innehåller platshållaren query.',
  'config.problem.map-coordinates': '{$path}: måste vara en absolut http- eller https-URL som innehåller platshållarna latitude och longitude.',
  'config.problem.not-count': '{$path}: måste vara ett heltal, 1 eller mer.',
};
