// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Translation } from './languages.js';

/**
 * The Dutch catalogue. It addresses the reader as "u", and gives commands
 * in the infinitive, as is usual on buttons. No space before a mark
 * (R-UX-24).
 *
 * It is complete: a message that the English catalogue gains and that this
 * one lacks does not compile. Loaded on demand (ADR 0015).
 */
export const nl: Translation = {
  'common.details': 'Details',
  'common.working': 'Bezig…',
  'common.undo': 'Ongedaan maken',
  'common.undone': 'De wijziging is ongedaan gemaakt.',
  'common.undo.changed': 'Intussen is elders een andere wijziging aangebracht, dus er is niets ongedaan gemaakt.',
  'common.undo.partly': 'Niet alles is ongedaan gemaakt: een deel is intussen elders gewijzigd, en dat is gebleven zoals het is.',

  'source-link.label': 'Broncode',
  'accessibility-link.label': 'Toegankelijkheid',

  'shell.signed-in-as': 'Aangemeld als {$user}',
  'shell.signed-in-as-on': 'Aangemeld als {$user} op {$server}',
  'shell.sign-out': 'Afmelden',
  'shell.sections': 'Onderdelen',
  'shell.section.calendar': 'Agenda',
  'shell.section.contacts': 'Contacten',
  'shell.preferences': 'Voorkeuren…',
  'shell.shortcuts': 'Sneltoetsen…',
  'shell.forget': 'Gegevens in deze browser wissen',
  'shell.forget.hint':
    "Wist de agenda's en contacten die in deze browser worden bewaard, en meldt alle tabbladen van deze toepassing af. Aan te raden op een gedeelde computer.",
  'shell.forget.done': 'De gegevens in deze browser zijn gewist.',
  'shell.forget.failed': 'De gegevens in deze browser konden niet worden gewist.',
  'shell.failed': 'De toepassing kon niet starten.',
  'shell.failed.advice': 'Laad de pagina opnieuw; als het probleem blijft, meld dit dan aan de beheerder van deze site.',

  'sign-in.heading': 'Aanmelden',
  'sign-in.username': 'Gebruikersnaam',
  'sign-in.password': 'Wachtwoord',
  'sign-in.advanced': 'Geavanceerd',
  'sign-in.start-url': 'Adres van uw account of van een verzameling',
  'sign-in.start-url.hint': 'Alleen nodig als er geen dienst wordt gevonden: het adres dat u van uw beheerder hebt gekregen, zoals /dav/alice/.',
  'sign-in.submit': 'Aanmelden',
  'sign-in.progress': 'Bezig met aanmelden…',
  'sign-in.colon': 'Een gebruikersnaam kan geen dubbele punt (:) bevatten.',
  'sign-in.start-url.invalid': 'Dit adres staat niet op de server van deze toepassing, {$origin}.',
  'sign-in.server': 'Server of e-mailadres',
  'sign-in.server.hint': 'Zoals dav.example.org. Uw gebruikersnaam en wachtwoord worden alleen naar deze server verzonden.',
  'sign-in.server.hint.listed': 'Een van: {$servers}. Uw gebruikersnaam en wachtwoord worden alleen naar deze server verzonden.',
  'sign-in.server.invalid': 'Dit is geen adres van een server, en ook geen e-mailadres.',
  'sign-in.server.insecure': 'Het adres moet met https beginnen: een wachtwoord wordt nooit onversleuteld verzonden.',
  'sign-in.server.not-allowed': 'Deze toepassing mag niet met deze server worden gebruikt.',
  'sign-in.server.moved':
    "Deze server meldt dat zijn agenda's en contacten op een andere staan, {$server}. Uw gebruikersnaam en wachtwoord zijn daar niet naartoe verzonden.",
  'sign-in.server.moved.advice': 'Ga alleen verder als u die server kent.',
  'sign-in.server.moved.continue': 'Verdergaan met {$server}',

  'reauth.heading': 'Opnieuw aanmelden',
  'reauth.explanation': 'De server accepteert uw wachtwoord niet meer. Voer het opnieuw in om verder te gaan; er gaat niets op dit scherm verloren.',
  'reauth.submit': 'Verdergaan',
  'reauth.progress': 'Bezig met controleren…',

  'diagnosis.unauthorized': 'Gebruikersnaam of wachtwoord onjuist.',
  'diagnosis.unauthorized.advice': 'Controleer ze en probeer het opnieuw.',
  'diagnosis.forbidden': 'Dit account mag deze server niet gebruiken.',
  'diagnosis.forbidden.advice': 'Vraag de beheerder van de server om toegang.',
  'diagnosis.forbidden.explanation': 'De server antwoordde 403 Forbidden: controleer de rechten van het account op de server.',
  'diagnosis.cors': 'De server is bereikbaar, maar weigert verzoeken van deze toepassing.',
  'diagnosis.cors.advice': 'Meld dit aan de beheerder van deze site.',
  'diagnosis.cors.advice.open': 'De beheerder van die server moet het toestaan.',
  'diagnosis.cors.explanation':
    'De browser heeft het antwoord geblokkeerd: de DAV-server moet CORS-headers verzenden die de oorsprong van deze toepassing toestaan (specificatie, paragraaf 8.3).',
  'diagnosis.network': 'De server is niet bereikbaar.',
  'diagnosis.network.advice': 'Controleer uw netwerkverbinding en probeer het opnieuw.',
  'diagnosis.network.advice.open': 'Controleer het adres en uw netwerkverbinding, en probeer het opnieuw.',
  'diagnosis.network.explanation': 'Een probleem met het netwerk, DNS of een certificaat: browsers maken geen onderscheid.',
  'diagnosis.timeout': 'De server heeft niet op tijd geantwoord.',
  'diagnosis.timeout.advice': 'Probeer het zo dadelijk opnieuw.',
  'diagnosis.timeout.explanation': 'Het verzoek is afgebroken nadat de tijdslimiet was verstreken.',
  'diagnosis.no-service': 'Op dit adres is geen agenda- of contactendienst gevonden.',
  'diagnosis.no-service.advice': 'Meld dit aan de beheerder van deze site, of geef het adres van uw account op onder “Geavanceerd”.',
  'diagnosis.no-service.advice.open': 'Controleer het adres, of voer het volledige adres van uw account in, zoals de beheerder van die server het opgeeft.',
  'diagnosis.no-service.explanation': 'Er is geen principal gevonden: de server antwoordde 404 of 405, of een multistatus zonder current-user-principal.',
  'diagnosis.unexpected': 'De server gaf een onverwacht antwoord.',
  'diagnosis.unexpected.advice': 'Meld dit aan de beheerder van deze site.',
  'diagnosis.unexpected.explanation': 'Het antwoord is geen XML, of niet de multistatus die WebDAV voorschrijft.',
  'diagnosis.server-error': 'Bij de server is iets misgegaan tijdens het antwoorden.',
  'diagnosis.server-error.advice': 'Probeer het later opnieuw; als het probleem blijft, meld dit dan aan de beheerder van deze site.',
  'diagnosis.server-error.explanation': 'De server antwoordde met een 5xx-status.',
  'diagnosis.refused': 'Dit adres is niet toegestaan.',
  'diagnosis.refused.advice': 'Verzoeken mogen alleen naar de server van deze toepassing gaan, via HTTPS.',
  'diagnosis.refused.explanation': 'Het verzoek is geweigerd voordat het werd verzonden.',
  'diagnosis.moved': 'De server verwijst deze toepassing naar een ander adres.',
  'diagnosis.moved.advice': 'Meld dit aan de beheerder van deze site.',
  'diagnosis.moved.explanation':
    'Het verzoek is omgeleid naar een andere oorsprong, waar de aanmeldgegevens niet mee naartoe gaan: de DAV-basis moet het adres zijn dat antwoordt.',
  'diagnosis.policy': 'Deze toepassing is niet ingesteld om deze server te bereiken.',
  'diagnosis.policy.advice': 'Meld dit aan de beheerder van deze site.',
  'diagnosis.policy.explanation':
    'De browser heeft het verzoek geblokkeerd: de instructie connect-src in de header Content-Security-Policy van deze site moet de oorsprong van de DAV-server noemen (specificatie, paragraaf 8.3).',
  'diagnosis.storage': 'Deze browser kon de gegevens die hij voor deze toepassing bewaart, niet gebruiken.',
  'diagnosis.storage.advice': 'Laad de pagina opnieuw; als het probleem blijft, maak dan ruimte vrij op dit apparaat.',
  'diagnosis.storage.explanation': 'De lokale database (IndexedDB) is niet bruikbaar: ze is vol, is gewist of is hier niet toegestaan.',
  'diagnosis.not-loaded': 'Dit deel van de toepassing kon niet worden opgehaald.',
  'diagnosis.not-loaded.advice': 'Laad de pagina opnieuw, en probeer het nog eens.',
  'diagnosis.not-loaded.explanation': 'Een van de bestanden is niet aangekomen: het netwerk faalde, of de site is bijgewerkt nadat deze pagina werd geopend.',
  'diagnosis.signed-out': 'U bent afgemeld.',
  'diagnosis.signed-out.advice': 'Meld u aan en probeer het opnieuw.',
  'diagnosis.other': 'Er is iets onverwachts misgegaan.',
  'diagnosis.other.advice': 'Probeer het opnieuw; als het probleem blijft, meld dit dan aan de beheerder van deze site.',
  'diagnosis.other.explanation': 'Een fout die de toepassing niet kan indelen; de regels hieronder helpen bij een foutmelding.',

  'detail.request': 'Verzoek: {$method} {$url}',
  'detail.status': 'HTTP-status: {$status}',
  'detail.content-type': 'Inhoudstype: {$type}',
  'detail.error': 'Fout: {$kind}, {$message}',
  'detail.address': 'Het adres hierboven kan uw gebruikersnaam bevatten: verwijder die voordat u deze regels doorgeeft.',

  'collections.heading': "Uw agenda's en adresboeken",
  'collections.address-books': 'Adresboeken',
  'collections.calendars': "Agenda's",
  'collections.other-calendars': "Agenda's zonder afspraken",
  'collections.other-calendars.hint': "Deze agenda's bevatten alleen taken of dagboeknotities, die deze toepassing niet toont.",
  'collections.read-only': '(alleen lezen)',
  'collections.busy-only': '(alleen bezette tijden)',
  'collections.busy-times.refused': 'De server meldt niet meer wanneer deze persoon bezet is. Misschien wordt dit niet meer gedeeld.',
  'collections.busy-times.failed': 'De server kon niet melden wanneer deze persoon bezet is.',
  'collections.choose': "Kies de agenda's en adresboeken die u wilt tonen. U kunt dit altijd wijzigen.",
  'collections.none': "Dit account heeft nog geen agenda's of adresboeken.",
  'collections.none.advice': 'Maak ze met een andere toepassing, of vraag het aan wie de server beheert.',
  'collections.none.create': 'Maak er hieronder een.',
  'collections.empty.addressbook': 'Nog geen adresboek.',
  'collections.empty.calendar': 'Nog geen agenda.',
  'collections.new.addressbook': 'Nieuw adresboek…',
  'collections.new.calendar': 'Nieuwe agenda…',
  'collections.edit.label.addressbook': 'Adresboek {$name} bewerken',
  'collections.edit.label.calendar': 'Agenda {$name} bewerken',
  'collections.dialog.new.addressbook': 'Nieuw adresboek',
  'collections.dialog.new.calendar': 'Nieuwe agenda',
  'collections.dialog.edit.addressbook': 'Adresboek {$name} bewerken',
  'collections.dialog.edit.calendar': 'Agenda {$name} bewerken',
  'collections.name': 'Naam',
  'collections.name.taken.addressbook': 'Een ander adresboek heeft deze naam al.',
  'collections.name.taken.calendar': 'Een andere agenda heeft deze naam al.',
  'collections.color': 'Kleur',
  'collections.no-color': 'Geen kleur',
  'collections.create': 'Maken',
  'collections.save': 'Opslaan',
  'collections.cancel': 'Annuleren',
  'collections.delete.addressbook': 'Dit adresboek verwijderen…',
  'collections.delete.calendar': 'Deze agenda verwijderen…',
  'collections.delete.question.addressbook': `.input {$count :number}
.match $count
0 {{Het adresboek {$name} verwijderen? Het bevat geen contacten.}}
one {{Het adresboek {$name} en het contact erin verwijderen?}}
* {{Het adresboek {$name} en de {$count} contacten erin verwijderen?}}`,
  'collections.delete.question.calendar': `.input {$count :number}
.match $count
0 {{De agenda {$name} verwijderen? Die bevat geen afspraken.}}
one {{De agenda {$name} en de afspraak erin verwijderen?}}
* {{De agenda {$name} en de {$count} afspraken erin verwijderen?}}`,
  'collections.delete.unseen': 'Hierin staat ook wat deze toepassing niet toont:',
  'collections.delete.unseen.none': 'Er staan geen taken of dagboeknotities in.',
  'collections.delete.unseen.tasks': `.input {$count :number}
.match $count
one {{{$count} taak}}
* {{{$count} taken}}`,
  'collections.delete.unseen.journals': `.input {$count :number}
.match $count
one {{{$count} dagboeknotitie}}
* {{{$count} dagboeknotities}}`,
  'collections.delete.unseen.confirm': 'Ook deze verwijderen',
  'collections.delete.scheduling.yes':
    'Als de afspraken andere deelnemers hebben, brengt de server hen zelf op de hoogte: wie is uitgenodigd, dat de afspraak is geannuleerd; wie heeft uitgenodigd, dat de uitnodiging is afgeslagen.',
  'collections.delete.scheduling.maybe':
    'Als de afspraken andere deelnemers hebben, brengt de server hen mogelijk zelf op de hoogte: wie is uitgenodigd, dat de afspraak is geannuleerd; wie heeft uitgenodigd, dat de uitnodiging is afgeslagen.',
  'collections.delete.warning':
    'Er wordt op de server verwijderd, voor elk apparaat en programma dat hiervan gebruikmaakt. Dit kan niet ongedaan worden gemaakt.',
  'collections.delete.changed.addressbook': 'Het adresboek is intussen gewijzigd, dus er is niets verwijderd.',
  'collections.delete.changed.calendar': 'De agenda is intussen gewijzigd, dus er is niets verwijderd.',
  'collections.delete.confirm.addressbook': 'Adresboek verwijderen',
  'collections.delete.confirm.calendar': 'Agenda verwijderen',
  'collections.delete.keep': 'Behouden',
  'collections.working': 'Bezig…',
  'collections.error': 'Er is niets gewijzigd.',
  'collections.created.addressbook': 'Het adresboek {$name} is gemaakt.',
  'collections.created.calendar': 'De agenda {$name} is gemaakt.',
  'collections.updated.addressbook': 'Het adresboek {$name} is opgeslagen.',
  'collections.updated.calendar': 'De agenda {$name} is opgeslagen.',
  'collections.color-refused.addressbook': 'De server bewaart geen kleuren voor adresboeken, dus dit heeft er geen.',
  'collections.color-refused.calendar': "De server bewaart geen kleuren voor agenda's, dus deze heeft er geen.",
  'collections.deleted.addressbook': 'Het adresboek {$name} is verwijderd.',
  'collections.deleted.calendar': 'De agenda {$name} is verwijderd.',
  'collections.delete.conflict': 'De server weigert {$name} te verwijderen, misschien omdat anderen er toegang toe hebben. Stop eerst met delen.',
  'collections.import': 'Importeren…',
  'collections.import.hint': 'De afspraken of contacten uit een bestand toevoegen aan een agenda of adresboek',
  'collections.export': 'Exporteren…',
  'collections.export.hint': 'Een hele agenda of een heel adresboek opslaan in een bestand',

  'import.heading': 'Importeren uit een bestand',
  'import.heading.named': 'Importeren uit {$name}',
  'import.drop': 'Laat het bestand los om het te importeren',
  'import.drop.several': 'Eén bestand tegelijk',
  'import.intro': 'Afspraken uit een .ics-bestand, of contacten uit een .vcf-bestand. U ziet wat het bevat voordat er iets wordt weggeschreven.',
  'import.file': 'Bestand',
  'import.cancel': 'Annuleren',
  'import.close': 'Sluiten',
  'import.other-file': 'Een ander bestand kiezen',
  'import.reading': '{$name} wordt gelezen…',
  'import.error.nothing': 'Dit bestand bevat geen afspraken en geen contacten: {$name}.',
  'import.error.too-large': 'Het grootste bestand dat hier kan worden geïmporteerd is {$megabytes :number} MB, en {$name} is groter.',
  'import.error.too-many': 'Er kunnen hoogstens {$items :number} afspraken of contacten tegelijk worden geïmporteerd, en {$name} bevat er meer.',
  'import.error.failed': 'Dit bestand kon niet worden gelezen: {$name}.',
  'import.error.encoding': 'Sla {$name} opnieuw op als UTF-8, met het programma waaruit het komt of met een teksteditor, en importeer het daarna.',
  'import.encoding':
    'Het bestand meldt niet hoe zijn letters zijn gecodeerd, en niet in UTF-8 zoals het hoort. Gelezen zoals de meeste West-Europese bestanden (Windows-1252), staat er:',
  'import.encoding.question': 'Is dit goed leesbaar?',
  'import.encoding.yes': 'Ja, ga verder',
  'import.encoding.no': 'Nee',
  'import.count.calendar': `.input {$count :number}
.match $count
one {{Het bestand bevat {$count} afspraak.}}
* {{Het bestand bevat {$count} afspraken.}}`,
  'import.count.addressbook': `.input {$count :number}
.match $count
one {{Het bestand bevat {$count} contact.}}
* {{Het bestand bevat {$count} contacten.}}`,
  'import.target': 'Importeren in',
  'import.no-target.calendar': "Er kan in geen van de getoonde agenda's worden geschreven. Toon of maak er een, en importeer daarna het bestand.",
  'import.no-target.addressbook': 'Er kan in geen van de getoonde adresboeken worden geschreven. Toon of maak er een, en importeer daarna het bestand.',
  'import.comparing': 'Vergelijken met {$name}…',
  'import.compare.failed': 'Het bestand kon niet met {$name} worden vergeleken, dus daar kan niets worden geïmporteerd.',
  'import.new': `.input {$count :number}
.match $count
one {{{$count} is nieuw.}}
* {{{$count} zijn nieuw.}}`,
  'import.same': `.input {$count :number}
.match $count
one {{{$count} is er al, met dezelfde inhoud.}}
* {{{$count} zijn er al, met dezelfde inhoud.}}`,
  'import.differing': `.input {$count :number}
.match $count
one {{{$count} is er al, en verschilt.}}
* {{{$count} zijn er al, en verschillen.}}`,
  'import.policy': 'Wat verschilt',
  'import.policy.skip': 'Laten zoals het op de server is',
  'import.policy.update': 'Vervangen door wat in het bestand staat',
  'import.policy.copy': 'Wat in het bestand staat ernaast importeren, als kopie',
  'import.older': `.input {$count :number}
.match $count
one {{{$count} daarvan is in het bestand ouder dan op de server.}}
* {{{$count} daarvan zijn in het bestand ouder dan op de server.}}`,
  'import.kept': `.input {$count :number}
.match $count
one {{{$count} daarvan bevat ook een taak of dagboeknotitie, of is onleesbaar, en wordt nooit vervangen.}}
* {{{$count} daarvan bevatten ook een taak of dagboeknotitie, of zijn onleesbaar, en worden nooit vervangen.}}`,
  'import.notify': 'Andere mensen',
  'import.notify.attendees': `.input {$count :number}
.match $count
one {{{$count} afspraak is een vergadering van u.}}
* {{{$count} afspraken zijn vergaderingen van u.}}`,
  'import.notify.organizer': `.input {$count :number}
.match $count
one {{{$count} afspraak is een uitnodiging die u hebt beantwoord.}}
* {{{$count} afspraken zijn uitnodigingen die u hebt beantwoord.}}`,
  'import.notify.yes': 'De server schrijft mensen zelf aan: hij zou uw gasten opnieuw uitnodigen, en uw antwoorden opnieuw verzenden.',
  'import.notify.maybe': 'De server schrijft mensen mogelijk zelf aan: hij zou uw gasten opnieuw uitnodigen, en uw antwoorden opnieuw verzenden.',
  'import.notify.option': 'De server hen laten aanschrijven',
  'import.notify.hint': 'Anders krijgt niemand bericht, nu niet en ook niet als u deze afspraken later wijzigt.',
  'import.list': 'Wat het bestand bevat',
  'import.list.title.calendar': 'Afspraak',
  'import.list.title.addressbook': 'Contact',
  'import.list.when': 'Wanneer',
  'import.list.outcome': 'Import',
  'import.outcome.new': 'Nieuw',
  'import.outcome.same': 'Al aanwezig',
  'import.outcome.skip': 'Blijft zoals op de server',
  'import.outcome.update': 'Vervangen',
  'import.outcome.older': 'Vervangen door een oudere versie',
  'import.outcome.copy': 'Gekopieerd',
  'import.outcome.kept': 'Nooit vervangen',
  'import.more': 'Meer tonen (nog {$count :number})',
  'import.skipped': `.input {$count :number}
.match $count
one {{{$count} onderdeel van het bestand wordt weggelaten}}
* {{{$count} onderdelen van het bestand worden weggelaten}}`,
  'import.skipped.line': 'Regel',
  'import.skipped.title': 'Onderdeel',
  'import.skipped.reason': 'Waarom',
  'import.skip.task': 'Een taak: alleen afspraken worden geïmporteerd',
  'import.skip.journal': 'Een dagboeknotitie: alleen afspraken worden geïmporteerd',
  'import.skip.other': 'Geen afspraak en geen contact',
  'import.skip.unreadable': 'Onleesbaar',
  'import.skip.incomplete.calendar': 'Er staat niet wanneer het begint',
  'import.skip.incomplete.addressbook': 'Er staat geen naam in',
  'import.skip.message': 'Een antwoord of een annulering, geen afspraak',
  'import.skip.old-format': 'In vCalendar 1.0, een verouderde indeling',
  'import.skip.repeated': 'Het bestand bevat er een latere versie van',
  'import.submit.calendar': `.input {$count :number}
.match $count
0 {{Niets te importeren}}
one {{{$count} afspraak importeren}}
* {{{$count} afspraken importeren}}`,
  'import.submit.addressbook': `.input {$count :number}
.match $count
0 {{Niets te importeren}}
one {{{$count} contact importeren}}
* {{{$count} contacten importeren}}`,
  'import.writing': 'Importeren in {$name}…',
  'common.progress': '{$done :number} van {$total :number}',
  'common.stop': 'Stoppen',
  'common.stopping': 'Bezig met stoppen…',
  'import.report.created.calendar': `.input {$count :number}
.match $count
0 {{Er is geen nieuwe afspraak geïmporteerd in {$name}.}}
one {{{$count} nieuwe afspraak is geïmporteerd in {$name}.}}
* {{{$count} nieuwe afspraken zijn geïmporteerd in {$name}.}}`,
  'import.report.created.addressbook': `.input {$count :number}
.match $count
0 {{Er is geen nieuw contact geïmporteerd in {$name}.}}
one {{{$count} nieuw contact is geïmporteerd in {$name}.}}
* {{{$count} nieuwe contacten zijn geïmporteerd in {$name}.}}`,
  'import.report.updated': `.input {$count :number}
.match $count
one {{{$count} is vervangen.}}
* {{{$count} zijn vervangen.}}`,
  'import.report.failed': `.input {$count :number}
.match $count
one {{{$count} kon niet worden geïmporteerd.}}
* {{{$count} konden niet worden geïmporteerd.}}`,
  'import.report.left': `.input {$count :number}
.match $count
one {{{$count} is niet geprobeerd. Importeer hetzelfde bestand opnieuw om verder te gaan: wat er al is, wordt herkend.}}
* {{{$count} zijn niet geprobeerd. Importeer hetzelfde bestand opnieuw om verder te gaan: wat er al is, wordt herkend.}}`,
  'import.ended.aborted': 'U hebt de import gestopt.',
  'import.ended.busy': 'De server neemt voorlopig niets meer aan.',
  'import.ended.full': 'De server heeft geen ruimte meer voor dit account.',
  'import.failure.answer': 'Antwoord',
  'import.failure.changed': 'Het is intussen op de server gewijzigd, en blijft zoals het daar is',
  'import.failure.too-large': 'Het is groter dan de server toestaat',
  'import.failure.refused': 'De server heeft het geweigerd',
  'import.failure.failed': 'Er is iets misgegaan op de server',

  'export.heading': 'Exporteren naar een bestand',
  'export.intro': 'Een agenda wordt één .ics-bestand en een adresboek één .vcf-bestand, met alles wat erin staat.',
  'export.which': 'Agenda of adresboek',
  'export.save': 'Bestand opslaan',
  'export.cancel': 'Annuleren',
  'export.empty': 'Er is niets te exporteren in {$name}.',
  'export.unreadable': 'Er is niets geëxporteerd: wat de server bevat, is onleesbaar.',
  'export.done': 'Geëxporteerd naar {$file}.',
  'export.left': `.input {$count :number}
.match $count
one {{Geëxporteerd naar {$file}, zonder {$count} onderdeel dat onleesbaar is.}}
* {{Geëxporteerd naar {$file}, zonder {$count} onderdelen die onleesbaar zijn.}}`,

  'preferences.heading': 'Voorkeuren',
  'preferences.language': 'Taal',
  'preferences.language.default': 'Standaard ({$language})',
  'preferences.refresh': "Agenda's en contacten verversen",
  'preferences.refresh.every': `.input {$minutes :number}
.match $minutes
1 {{Elke minuut}}
60 {{Elk uur}}
one {{Elke {$minutes} minuut}}
* {{Elke {$minutes} minuten}}`,
  'preferences.refresh.never': 'Alleen als ik erom vraag',
  'preferences.shortcuts': 'Losse toetsen als sneltoetsen',
  'preferences.shortcuts.hint': 'Zet ze uit als u de computer dicteert of vaak per ongeluk een toets indrukt. De lijst staat in het menu van uw account.',
  'preferences.reminders': 'Herinneringen aan afspraken',
  'preferences.reminders.page': 'Op deze pagina',
  'preferences.reminders.system': 'Op deze pagina, en als meldingen van het systeem',
  'preferences.reminders.none': 'Geen',
  'preferences.reminders.hint': 'Herinneringen worden getoond zolang deze toepassing open is.',
  'preferences.reminders.ask': 'Deze browser vraagt uw toestemming voordat hij meldingen toont.',
  'preferences.reminders.allow': 'Meldingen toestaan…',
  'preferences.reminders.denied':
    'Deze browser laat deze site geen meldingen tonen: herinneringen verschijnen alleen op deze pagina. Misschien kunt u dat in zijn instellingen wijzigen.',
  'preferences.reminders.unsupported': 'Deze browser kan geen meldingen tonen voor deze site: herinneringen verschijnen alleen op deze pagina.',
  'preferences.address': 'Uw e-mailadres',
  'preferences.address.hint': 'Uitnodigingen voor uw afspraken noemen u met dit adres. Uw server geeft het niet op; het wordt bij uw voorkeuren bewaard.',
  'preferences.address.invalid': 'Dit is geen e-mailadres: het wordt niet bewaard.',
  'preferences.kept.server':
    'Uw server bewaart deze voorkeuren, de weergaveopties van de agenda en de contacten, en de keuze van wat wordt getoond: ze volgen u naar elke browser waarin u zich aanmeldt.',
  'preferences.kept.pending':
    'De laatste wijzigingen konden nog niet naar uw server worden geschreven. Deze browser bewaart ze, en schrijft ze er later naartoe.',
  'preferences.kept.browser': 'Uw server bewaart geen voorkeuren. Ze blijven in deze browser, en gaan verloren als zijn gegevens worden gewist.',
  'preferences.close': 'Sluiten',
  'shortcuts.heading': 'Sneltoetsen',
  'shortcuts.key': 'Toets',
  'shortcuts.key.delete': 'Delete',
  'shortcuts.key.ctrl': 'Ctrl',
  'shortcuts.key.enter': 'Enter',
  'shortcuts.key.escape': 'Esc',
  'shortcuts.next': 'Volgende contact',
  'shortcuts.previous': 'Vorige contact',
  'shortcuts.on': 'Eén toets doet wat de knop met die naam doet, zolang u niet in een veld of formulier schrijft. In de voorkeuren kunt u deze sneltoetsen uitzetten.',
  'shortcuts.off': 'Deze sneltoetsen staan uit. In de voorkeuren kunt u ze aanzetten.',
  'shortcuts.tip': '{$label} ({$key})',
  'shortcuts.tip.key': 'Sneltoets: {$key}',

  'reminders.heading': 'Herinneringen',
  'reminders.news': 'Herinnering: {$title}, {$when}',
  'reminders.now': 'nu',
  'reminders.show': 'Tonen',
  'reminders.show.label': '{$title} tonen',
  'reminders.dismiss': 'Sluiten',
  'reminders.dismiss.label': 'Herinnering aan {$title} sluiten',
  'reminders.dismiss.all': 'Alle sluiten',

  'sync.refresh': 'Verversen',
  'sync.refresh.hint': 'De server vragen wat er is gewijzigd',
  'sync.progress': 'Bezig met verversen…',
  'sync.failed': 'De laatste keer verversen is mislukt.',
  'sync.failed.some': 'Niet ververst: {$names}. De rest is bijgewerkt.',
  'sync.offline': 'Deze browser is offline.',
  'sync.offline.advice': 'U kunt lezen wat hij bewaart. Wijzigingen kunnen pas worden opgeslagen als de verbinding terug is.',
  'sync.as-of': 'Wat u ziet, dateert van {$time}.',

  'calendar.label': 'Afspraken',
  'calendar.side': "Datum en agenda's",
  'calendar.picker': 'Een datum kiezen',
  'calendar.untitled': 'Geen titel',
  'calendar.all-day': 'Hele dag',
  'calendar.timed': 'Met tijden',
  'calendar.time': 'Tijd',
  'calendar.empty': 'Geen afspraken op deze dagen.',
  'calendar.previous-month': 'Vorige maand',
  'calendar.next-month': 'Volgende maand',
  'calendar.more': 'nog {$count :number}',
  'calendar.count': `.input {$count :number}
.match $count
one {{{$count} afspraak}}
* {{{$count} afspraken}}`,
  'calendar.place.keys': 'Alt en de pijltoetsen verplaatsen de afspraak; Alt, Shift en de pijltoetsen wijzigen het einde',
  'calendar.place.confirm': 'Enter om te bevestigen, Escape om te annuleren',
  'calendar.place.cancelled': 'Niet verplaatst',
  'calendar.place.fixed': 'Deze afspraak kan niet worden verplaatst',
  'calendar.earlier': 'Eerder',
  'calendar.later': 'Later',
  'calendar.today': 'Vandaag',
  'calendar.move': 'Datums',
  'calendar.view': 'Weergave',
  'calendar.view.month': 'Maand',
  'calendar.view.weeks': 'Weken',
  'calendar.view.week': 'Week',
  'calendar.view.day': 'Dag',
  'calendar.view.agenda': 'Lijst',
  'calendar.loading': 'Afspraken worden geladen…',
  'calendar.search': 'Afspraken zoeken',
  'calendar.search.found': `.input {$count :number}
.match $count
0 {{Geen afspraak gevonden}}
one {{{$count} afspraak gevonden}}
* {{{$count} afspraken gevonden}}`,
  'calendar.search.none': "Geen afspraak in de getoonde agenda's bevat al deze woorden.",
  'calendar.search.coming': 'Komend',
  'calendar.search.past': 'Voorbij',
  'calendar.search.more': 'Meer tonen (nog {$count :number})',
  'calendar.search.back': 'Terug naar de agenda',
  'calendar.search.export': 'Deze afspraken exporteren',
  'calendar.search.export.hint': 'De gevonden afspraken opslaan in een bestand',
  'calendar.search.show': 'In de agenda tonen',
  'calendar.unreadable': `.input {$count :number}
.match $count
one {{{$count} afspraak in {$name} is onleesbaar, en wordt niet getoond.}}
* {{{$count} afspraken in {$name} zijn onleesbaar, en worden niet getoond.}}`,
  'calendar.zone': 'Tijden in {$zone}',
  'calendar.options': 'Weergaveopties',
  'calendar.option.zone': 'Tijdzone',
  'calendar.option.zone.default': 'Standaard ({$zone})',
  'calendar.option.weeks': 'Aantal weken in de weergave van meerdere weken',
  'calendar.option.first-day': 'Eerste dag van de week',
  'calendar.option.as-region': 'Zoals in uw regio ({$value})',
  'calendar.option.weekend': 'Weekend',
  'calendar.option.hours': 'Werktijden',
  'calendar.option.hours.from': 'Van',
  'calendar.option.hours.to': 'Tot',
  'calendar.option.clock': 'Klok',
  'calendar.option.background': "Agenda's op de achtergrond",
  'calendar.option.background.hint': 'Hun afspraken zijn bleker, wijken als een dag vol is, en hebben geen herinneringen.',
  'calendar.option.clock.h12': '12 uur',
  'calendar.option.clock.h23': '24 uur',
  'calendar.note.repeats': 'herhaalt zich',
  'calendar.note.tentative': 'voorlopig',
  'calendar.note.cancelled': 'geannuleerd',
  'calendar.note.declined': 'door u afgeslagen',
  'calendar.note.perhaps': 'u komt misschien',
  'calendar.note.unanswered': 'wacht op uw antwoord',
  'calendar.note.free': 'maakt u niet bezet',
  'calendar.birthdays': 'Verjaardagen',
  'calendar.birthday': '{$name} ({$age :number})',
  'calendar.issue.unknown-zone': 'De tijdzone is niet bekend: de getoonde tijd kan onjuist zijn.',
  'calendar.issue.rule': 'De herhaling kon niet worden gelezen: alleen de eerste datum wordt getoond.',
  'calendar.issue.incomplete': 'De afspraak herhaalt zich te vaak: niet alle datums worden getoond.',
  'calendar.issue.end': 'Het einde kon niet worden gelezen: alleen het begin wordt getoond.',
  'calendar.issue.same-uid': 'Andere afspraken met dezelfde identificatiecode worden niet getoond.',

  'event-view.loading': 'Bezig met laden…',
  'event-view.missing': 'Deze afspraak is gewijzigd of verwijderd. Sluit dit venster om de agenda te zien zoals die nu is.',
  'event-view.close': 'Sluiten',
  'event-view.when': 'Wanneer',
  'event-view.own-zone': 'Ingevoerd in de tijdzone {$zone}',
  'event-view.repeats': 'Herhaling',
  'event-view.calendar': 'Agenda',
  'event-view.status': 'Status',
  'event-view.location': 'Plaats',
  'event-view.conference': 'Vergadering',
  'event-view.url': 'Web',
  'event-view.organizer': 'Organisator',
  'event-view.attendees': 'Deelnemers',
  'event-view.attendee': '{$name}: {$answer}',
  'event-view.attendee.optional': '{$name} (optioneel): {$answer}',
  'event-view.add-contact': '{$name} aan de contacten toevoegen',
  'event-view.attendee.unreached': 'De server kon de uitnodiging niet bezorgen.',
  'event-view.unsent':
    'Uw server schrijft niemand aan: de genodigden vernemen deze afspraak, en de wijzigingen ervan, van u. Voeg de uitnodiging toe aan een bericht: wie het ontvangt, opent het bijgevoegde bestand om de afspraak aan een agenda toe te voegen.',
  'event-view.unsent.save': 'Uitnodiging opslaan',
  'event-view.unsent.write': 'Hen aanschrijven',
  'event-view.answer.accepted': 'aanvaard',
  'event-view.answer.declined': 'afgeslagen',
  'event-view.answer.tentative': 'misschien',
  'event-view.answer.delegated': 'overgedragen aan iemand anders',
  'event-view.answer.none': 'nog geen antwoord',
  'event-view.alarms': 'Herinneringen',
  'event-view.description': 'Beschrijving',
  'event-view.attachments': 'Bijlagen',
  'event-view.attachment.inside': '{$name}, in de afspraak zelf',
  'event-view.attachment.unnamed': 'Een bestand in de afspraak zelf',
  'event-view.categories': 'Categorieën',
  'event-view.private': 'Aangeduid als privé',
  'event-view.confidential': 'Aangeduid als vertrouwelijk',

  'event.new': 'Nieuwe afspraak',
  'event.edit': 'Bewerken',
  'event.duplicate': 'Dupliceren',
  'event.move': 'Verplaatsen naar…',
  'event.move.hint': 'Deze afspraak naar een andere agenda verplaatsen',
  'event.delete': 'Verwijderen',
  'event.export': 'Exporteren',
  'event.export.hint': 'Deze afspraak opslaan in een bestand',
  'event.actions': 'Wat u met deze afspraak kunt doen',
  'event.card.back': 'Terug naar de afspraak',
  'event.card.open': 'Openen in Contacten',
  'event.back': 'Terug',
  'event.scope.this': 'Alleen deze keer',
  'event.scope.following': 'Deze keer en de volgende',
  'event.scope.all': 'Alle keren',
  'event.edit.question': '{$name} herhaalt zich. Wat wilt u bewerken?',
  'event.duplicate.question': '{$name} herhaalt zich. Wat wilt u dupliceren?',
  'event.duplicate.this': 'Alleen deze keer',
  'event.duplicate.all': 'De hele reeks',
  'event.delete.question':
    '{$name} uit {$calendar} verwijderen? De afspraak wordt op de server verwijderd, voor elk apparaat en programma dat deze agenda gebruikt.',
  'event.delete.which': 'Wat verwijderen',
  'event.delete.confirm': 'Verwijderen',
  'event.delete.cancel': 'Behouden',
  'event.delete.reply': 'De organisator, {$people}, laten weten dat u afslaat',
  'event.delete.changed':
    'Deze afspraak is intussen elders gewijzigd, dus er is niets verwijderd. Bekijk de afspraak, en verwijder die opnieuw als u dat nog wilt.',
  'event.deleted': '{$name} is verwijderd.',
  'event.deleted.this': 'Eén keer van {$name} is verwijderd.',
  'event.deleted.following': '{$name} is vanaf die keer verwijderd.',
  'event.move.question':
    "{$name} van {$calendar} naar een andere agenda verplaatsen? Dit gebeurt op de server, voor elk apparaat en programma dat deze agenda's gebruikt.",
  'event.move.all': 'De afspraak herhaalt zich: alle keren worden verplaatst.',
  'event.move.target': 'Agenda',
  'event.move.confirm': 'Verplaatsen',
  'event.move.cancel': 'Hier laten',
  'event.move.changed':
    'Deze afspraak is intussen elders gewijzigd, dus er is niets verplaatst. Bekijk de afspraak, en verplaats die opnieuw als u dat nog wilt.',
  'event.move.gone': 'Deze afspraak is intussen elders verwijderd: er was niets te verplaatsen.',
  'event.move.copied': "{$name} is gekopieerd naar {$target}, maar kon niet uit {$calendar} worden verwijderd: beide agenda's bevatten de afspraak nu.",
  'event.move.refused': '{$target} heeft deze afspraak geweigerd, misschien omdat die er al in staat. Er is niets verplaatst.',
  'event.moved': '{$name} is verplaatst naar {$calendar}.',
  'event.moved.hidden': '{$name} is verplaatst naar {$calendar}, die niet wordt getoond.',
  'event.place.question': '{$name} wijzigen naar {$when}?',
  'event.place.repeats': 'De afspraak herhaalt zich. De andere keren die u kiest, veranderen evenveel als deze.',
  'event.place.drops': `.input {$count :number}
.match $count
one {{Verwijdert {$count} keer die apart was gewijzigd: die past niet in de nieuwe herhaling.}}
* {{Verwijdert {$count} keren die apart waren gewijzigd: die passen niet in de nieuwe herhaling.}}`,
  'event.place.partial':
    'De keren vanaf deze zijn gewijzigd, maar de server heeft niet gemeld of hij de vorige reeks ervoor heeft beëindigd: sommige staan er misschien twee keer. Wijzig ze opnieuw om het af te maken.',
  'event.place.confirm': 'Wijzigen',
  'event.place.cancel': 'Laten zoals het was',
  'event.place.busy': 'De vorige wijziging wordt nog opgeslagen. Probeer het zo dadelijk opnieuw.',
  'event.place.organizer': 'Alleen de organisator kan wijzigen wanneer {$name} plaatsvindt.',
  'event.place.changed':
    'Deze afspraak is intussen elders gewijzigd, dus die is gelaten zoals die nu is. Bekijk de afspraak, en wijzig die opnieuw als u dat nog wilt.',
  'event.placed': '{$name} vindt nu plaats op {$when}.',
  'event.placed.this': 'Deze keer van {$name} vindt nu plaats op {$when}.',
  'event.placed.following': '{$name} is gewijzigd vanaf deze keer, die nu plaatsvindt op {$when}.',
  'event.placed.all': 'Alle keren van {$name} zijn gewijzigd. Deze vindt nu plaats op {$when}.',
  'event.created': 'De afspraak is gemaakt in {$calendar}.',
  'event.created.hidden': 'De afspraak is gemaakt in {$calendar}, die niet wordt getoond.',
  'event.saved': 'De afspraak is opgeslagen.',
  'event.saved.merged': 'De afspraak is opgeslagen, met de wijzigingen die intussen elders zijn aangebracht.',
  'event.saved.stale': 'De afspraak is opgeslagen, maar kon nog niet opnieuw van de server worden gelezen: na het verversen ziet u die zoals die daar is.',
  'event.refused.missing': 'Deze afspraak is gewijzigd of verwijderd. De agenda toont de huidige toestand.',
  'event.refused.read-only': 'Deze agenda is alleen-lezen.',
  'event.refused.stale': 'Deze afspraak wordt opnieuw van de server gelezen. Probeer het zo dadelijk opnieuw.',
  'event.refused.unreadable': 'Deze afspraak is onleesbaar, en kan dus niet worden gewijzigd.',
  'event.refused.foreign': 'Deze afspraak is samen met iets anders opgeslagen, zoals een taak, dat deze toepassing niet mag schrijven. Wijzigen kan hier niet.',

  'scheduling.asking': 'De server wordt gevraagd of hij anderen van deze wijziging op de hoogte brengt…',
  'scheduling.organizer.yes': 'De server brengt de genodigden zelf op de hoogte: {$people}.',
  'scheduling.organizer.maybe': 'De server brengt de genodigden mogelijk zelf op de hoogte: {$people}.',
  'scheduling.organizer.no': 'De server brengt niemand op de hoogte: {$people} weten alleen van deze wijziging als u het hun vertelt.',
  'scheduling.attendee.yes': 'De server stuurt uw antwoord naar de organisator, {$people}.',
  'scheduling.attendee.maybe': 'De server stuurt uw antwoord mogelijk naar de organisator, {$people}.',
  'scheduling.attendee.no': 'De server brengt niemand op de hoogte: de organisator, {$people}, kent uw antwoord alleen als u het zelf doorgeeft.',

  'event-editor.heading.new': 'Nieuwe afspraak',
  'event-editor.heading.edit': '{$name} bewerken',
  'event-editor.heading.copy': 'Kopie van {$name}',
  'event-editor.scope.this': 'Alleen de keer van {$date}',
  'event-editor.scope.following': 'De keer van {$date} en de volgende',
  'event-editor.scope.all': 'Alle keren',
  'event-editor.copy.invites-nobody': 'De kopie nodigt niemand uit.',
  'event-editor.calendar': 'Agenda',
  'event-editor.title': 'Titel',
  'event-editor.answer': 'Uw antwoord',
  'event-editor.answer.hint': 'U bent uitgenodigd: de andere velden zijn van de organisator.',
  'event-editor.start-date': 'Begindatum',
  'event-editor.start-time': 'Begintijd',
  'event-editor.end-date': 'Einddatum',
  'event-editor.end-time': 'Eindtijd',
  'event-editor.first-day': 'Eerste dag',
  'event-editor.last-day': 'Laatste dag',
  'event-editor.zone': 'Tijdzone',
  'event-editor.zone.end': 'Tijdzone van het einde',
  'event-editor.zone.floating': 'Geen: overal hetzelfde uur',
  'event-editor.zone.apart': 'Eindigt in een andere tijdzone',
  'event-editor.zone.here': 'In {$zone}: {$when}',
  'event-editor.clashes': `.input {$others :number}
.match $others
0 {{Op hetzelfde moment: {$events}}}
one {{Op hetzelfde moment: {$events} en nog één}}
* {{Op hetzelfde moment: {$events} en nog {$others}}}`,

  'event-view.busy-only': 'Deze agenda deelt wanneer de eigenaar bezet is, en niet waarmee.',

  'availability.open': 'Vrije tijden…',
  'availability.open.hint': 'De tijden waarop u vrij bent opsommen, als tekst om in een bericht te plakken',
  'availability.heading': 'Mijn vrije tijden',
  'availability.hint': "Wat deze agenda's vrij laten: {$calendars}. De tekst noemt geen enkele afspraak.",
  'availability.no-calendar': "Geen van uw agenda's wordt getoond: er valt niet te zeggen wat vrij is.",
  'availability.days': 'Aantal dagen',
  'availability.weekends': 'Ook weekends',
  'availability.least': 'Minstens',
  'availability.text': 'Te kopiëren tekst',
  'availability.line': '{$day}: {$times}',
  'availability.line.none': '{$day}: niet beschikbaar',
  'availability.zone': '(tijdzone: {$zone})',
  'availability.copy': 'Kopiëren',
  'availability.copied': 'De tekst is gekopieerd.',
  'availability.selected': 'De browser liet niet toe dat de tekst werd gekopieerd. De tekst is geselecteerd: kopieer die met het toetsenbord.',

  'event-editor.repeat': 'Herhaling',
  'event-editor.repeat.frequency': 'Herhaling',
  'event-editor.repeat.none': 'Herhaalt zich niet',
  'event-editor.repeat.DAILY': 'Per dag',
  'event-editor.repeat.WEEKLY': 'Per week',
  'event-editor.repeat.MONTHLY': 'Per maand',
  'event-editor.repeat.YEARLY': 'Per jaar',
  'event-editor.repeat.custom': 'Volgens een eigen regel',
  'event-editor.repeat.custom.kept':
    'Dit formulier biedt de regel waarmee deze afspraak zich herhaalt niet aan. Die blijft behouden, tenzij u een andere herhaling kiest.',
  'event-editor.repeat.interval.DAILY': 'Om de hoeveel dagen',
  'event-editor.repeat.interval.WEEKLY': 'Om de hoeveel weken',
  'event-editor.repeat.interval.MONTHLY': 'Om de hoeveel maanden',
  'event-editor.repeat.interval.YEARLY': 'Om de hoeveel jaren',
  'event-editor.repeat.weekdays': 'Op deze dagen',
  'event-editor.repeat.on': 'Op',
  'event-editor.repeat.on.day': 'Dag {$day :number} van de maand',
  'event-editor.repeat.on.date': 'Dezelfde datum',
  'event-editor.repeat.on.weekday': `.input {$ordinal :number}
.match $ordinal
1 {{De eerste {$weekday} van de maand}}
2 {{De tweede {$weekday} van de maand}}
3 {{De derde {$weekday} van de maand}}
* {{De vierde {$weekday} van de maand}}`,
  'event-editor.repeat.on.last-weekday': 'De laatste {$weekday} van de maand',
  'event-editor.repeat.on.last-day': 'De laatste dag van de maand',
  'event-editor.repeat.end': 'Einde',
  'event-editor.repeat.end.never': 'Nooit',
  'event-editor.repeat.end.until': 'Op een datum',
  'event-editor.repeat.end.count': 'Na een aantal keren',
  'event-editor.repeat.until': 'Tot en met',
  'event-editor.repeat.count': 'Aantal keren',
  'event-editor.alarm': 'Herinnering {$position :number}',
  'event-editor.alarm.amount': 'Hoe lang',
  'event-editor.alarm.unit': 'Eenheid',
  'event-editor.alarm.relation': 'Wanneer',
  'event-editor.alarm.unit.minutes': 'minuten',
  'event-editor.alarm.unit.hours': 'uur',
  'event-editor.alarm.unit.days': 'dagen',
  'event-editor.alarm.unit.weeks': 'weken',
  'event-editor.alarm.relation.before-start': 'voor het begin',
  'event-editor.alarm.relation.after-start': 'na het begin',
  'event-editor.alarm.relation.before-end': 'voor het einde',
  'event-editor.alarm.relation.after-end': 'na het einde',
  'event-editor.alarm.add': 'Herinnering toevoegen',
  'event-editor.alarm.remove': 'Herinnering {$position :number} verwijderen',
  'event-editor.conference': 'Koppeling naar een online vergadering',
  'event-editor.url': 'Webadres',
  'event-editor.more': 'Meer velden',
  'event-editor.category': 'Nieuwe categorie',
  'event-editor.category.add': 'Toevoegen',
  'event-editor.category.remove': 'Categorie {$name} verwijderen',
  'event-editor.person': 'Uitnodigen',
  'event-editor.person.hint': 'Een naam of groep uit uw contacten, of een e-mailadres.',
  'event-editor.person.add': 'Toevoegen',
  'event-editor.person.remove': '{$name} verwijderen',
  'event-editor.person.role': 'Aanwezigheid',
  'event-editor.person.answer': 'Antwoord',
  'event-editor.person.group': `.input {$count :number}
.match $count
one {{groep, {$count} persoon}}
* {{groep, {$count} personen}}`,
  'event-editor.person.found': `.input {$count :number}
.match $count
0 {{Niemand gevonden. Wie niet in uw contacten staat, kan met een volledig e-mailadres worden uitgenodigd.}}
one {{{$count} gevonden.}}
* {{{$count} gevonden.}}`,
  'event-editor.person.found.first': '{$count} gevonden; dit zijn de eerste {$shown}. Typ meer om de andere te vinden.',
  'event-editor.person.unknown': 'Niemand met die naam in uw contacten, en het is geen e-mailadres.',
  'event-editor.person.as': 'U nodigt uit als {$address}.',
  'event-editor.person.again':
    'De afspraak vindt op een ander moment plaats: de gegeven antwoorden golden voor het vorige, en iedereen wordt opnieuw gevraagd.',
  'event-editor.person.busy': 'Bezet op dit moment: {$people}.',
  'event-editor.person.free': 'Vrij op dit moment: {$people}.',
  'event-editor.person.not-yours':
    '{$name} organiseert deze afspraak, en alleen de organisator nodigt mensen uit. Als u dat bent, geef dan uw e-mailadres op in de voorkeuren.',
  'event-editor.own-address.missing': 'Uitnodigingen hebben een e-mailadres van u nodig, waarnaar mensen antwoorden.',
  'event-editor.role.required': 'vereist',
  'event-editor.role.optional': 'optioneel',
  'event-editor.role.chair': 'leidt',
  'event-editor.role.informed': 'ter informatie',
  'event-editor.busy': 'Mij tonen als',
  'event-editor.busy.busy': 'Bezet',
  'event-editor.busy.free': 'Vrij',
  'event-editor.status.none': 'Niet opgegeven',
  'event-editor.status.CONFIRMED': 'Bevestigd',
  'event-editor.status.TENTATIVE': 'Voorlopig',
  'event-editor.status.CANCELLED': 'Geannuleerd',
  'event-editor.privacy': 'Privacy',
  'event-editor.privacy.PUBLIC': 'Openbaar',
  'event-editor.privacy.PRIVATE': 'Privé',
  'event-editor.privacy.CONFIDENTIAL': 'Vertrouwelijk',
  'event-editor.color': 'Kleur',
  'event-editor.color.none': 'Die van de agenda',
  'event-editor.color.crimson': 'Karmijnrood',
  'event-editor.color.orange': 'Oranje',
  'event-editor.color.gold': 'Goud',
  'event-editor.color.green': 'Groen',
  'event-editor.color.teal': 'Blauwgroen',
  'event-editor.color.skyblue': 'Hemelsblauw',
  'event-editor.color.royalblue': 'Koningsblauw',
  'event-editor.color.navy': 'Marineblauw',
  'event-editor.color.purple': 'Paars',
  'event-editor.color.hotpink': 'Roze',
  'event-editor.color.sienna': 'Bruin',
  'event-editor.color.gray': 'Grijs',
  'event-editor.problem.date': 'Voer een volledige datum in.',
  'event-editor.problem.time': 'Voer een volledige tijd in.',
  'event-editor.problem.number': 'Voer een geheel getal in, hoogstens 9999.',
  'event-editor.problem.end': 'De afspraak eindigt voordat die begint.',
  'event-editor.problem.until': 'De herhaling eindigt voordat de afspraak begint.',
  'event-editor.error': 'De afspraak is niet opgeslagen.',
  'event-editor.error.too-large': 'De afspraak is niet opgeslagen: die is groter dan deze agenda toestaat.',
  'event-editor.error.changing': 'De afspraak is niet opgeslagen: die verandert steeds op de server. Probeer het zo dadelijk opnieuw.',
  'event-editor.error.forbidden': 'De afspraak is niet opgeslagen: dit account mag deze agenda, of deze afspraak, niet wijzigen.',
  'event-editor.error.unauthorized': 'De afspraak is niet opgeslagen. Meld u opnieuw aan en sla dan op: uw wijzigingen blijven behouden.',
  'event-editor.error.partial':
    'De keren vanaf deze zijn opgeslagen, maar de server heeft niet gemeld of hij de vorige reeks ervoor heeft beëindigd: sommige staan er misschien twee keer. Sla opnieuw op om de wijziging af te maken.',
  'event-editor.discard.question': 'Uw wijzigingen in deze afspraak weggooien?',
  'event-editor.conflict.heading': 'Deze afspraak is elders gewijzigd',
  'event-editor.conflict.nothing': 'niets',
  'event-editor.deleted.heading': 'Deze afspraak is elders verwijderd',
  'event-editor.gone.heading': 'Deze keer bestaat niet meer',
  'event-editor.gone.explanation':
    'Terwijl u aan het bewerken was, is deze keer elders verwijderd, of is de herhaling gewijzigd. Behoud uw versie als een afzonderlijke afspraak, of gooi die weg.',
  'event-editor.gone.keep': 'Als nieuwe afspraak behouden',
  'event-editor.drops.heading': 'Sommige keren zouden verloren gaan',
  'event-editor.drops.explanation': `.input {$count :number}
.match $count
one {{{$count} keer was apart gewijzigd en past niet in de nieuwe herhaling. Bij opslaan wordt die verwijderd.}}
* {{{$count} keren waren apart gewijzigd en passen niet in de nieuwe herhaling. Bij opslaan worden die verwijderd.}}`,
  'event-editor.drops.confirm': 'Toch opslaan',

  'alarm.at-start': 'Bij het begin',
  'alarm.before-start': '{$duration} voor het begin',
  'alarm.after-start': '{$duration} na het begin',
  'alarm.at-end': 'Bij het einde',
  'alarm.before-end': '{$duration} voor het einde',
  'alarm.after-end': '{$duration} na het einde',

  'recurrence.daily': `.input {$interval :number}
.match $interval
1 {{Elke dag}}
one {{Elke {$interval} dag}}
* {{Elke {$interval} dagen}}`,
  'recurrence.weekly': `.input {$interval :number}
.match $interval
1 {{Elke week}}
one {{Elke {$interval} week}}
* {{Elke {$interval} weken}}`,
  'recurrence.weekly-on': `.input {$interval :number}
.match $interval
1 {{Elke week, op {$days}}}
one {{Elke {$interval} week, op {$days}}}
* {{Elke {$interval} weken, op {$days}}}`,
  'recurrence.monthly': `.input {$interval :number}
.match $interval
1 {{Elke maand}}
one {{Elke {$interval} maand}}
* {{Elke {$interval} maanden}}`,
  'recurrence.monthly-day': `.input {$interval :number}
.match $interval
1 {{Elke maand, op dag {$day :number}}}
one {{Elke {$interval} maand, op dag {$day :number}}}
* {{Elke {$interval} maanden, op dag {$day :number}}}`,
  'recurrence.monthly-last-day': `.input {$interval :number}
.match $interval
1 {{Elke maand, op de laatste dag}}
one {{Elke {$interval} maand, op de laatste dag}}
* {{Elke {$interval} maanden, op de laatste dag}}`,
  'recurrence.monthly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.match $interval $ordinal
1 1 {{Elke maand, op de eerste {$weekday}}}
1 2 {{Elke maand, op de tweede {$weekday}}}
1 3 {{Elke maand, op de derde {$weekday}}}
1 4 {{Elke maand, op de vierde {$weekday}}}
1 5 {{Elke maand, op de vijfde {$weekday}, als die er is}}
1 -1 {{Elke maand, op de laatste {$weekday}}}
* 1 {{Elke {$interval} maanden, op de eerste {$weekday}}}
* 2 {{Elke {$interval} maanden, op de tweede {$weekday}}}
* 3 {{Elke {$interval} maanden, op de derde {$weekday}}}
* 4 {{Elke {$interval} maanden, op de vierde {$weekday}}}
* 5 {{Elke {$interval} maanden, op de vijfde {$weekday}, als die er is}}
* -1 {{Elke {$interval} maanden, op de laatste {$weekday}}}
* * {{Elke {$interval} maanden, op een {$weekday}}}`,
  'recurrence.yearly': `.input {$interval :number}
.match $interval
1 {{Elk jaar}}
one {{Elke {$interval} jaar}}
* {{Elke {$interval} jaar}}`,
  'recurrence.yearly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.match $interval $ordinal
1 1 {{Elk jaar, op de eerste {$weekday} van {$month}}}
1 2 {{Elk jaar, op de tweede {$weekday} van {$month}}}
1 3 {{Elk jaar, op de derde {$weekday} van {$month}}}
1 4 {{Elk jaar, op de vierde {$weekday} van {$month}}}
1 5 {{Elk jaar, op de vijfde {$weekday} van {$month}, als die er is}}
1 -1 {{Elk jaar, op de laatste {$weekday} van {$month}}}
* 1 {{Elke {$interval} jaar, op de eerste {$weekday} van {$month}}}
* 2 {{Elke {$interval} jaar, op de tweede {$weekday} van {$month}}}
* 3 {{Elke {$interval} jaar, op de derde {$weekday} van {$month}}}
* 4 {{Elke {$interval} jaar, op de vierde {$weekday} van {$month}}}
* 5 {{Elke {$interval} jaar, op de vijfde {$weekday} van {$month}, als die er is}}
* -1 {{Elke {$interval} jaar, op de laatste {$weekday} van {$month}}}
* * {{Elke {$interval} jaar, op een {$weekday} van {$month}}}`,
  'recurrence.other': 'Eigen regel: de datums staan in de agenda',
  'recurrence.until': 'Tot en met {$date}',
  'recurrence.times': `.input {$count :number}
.match $count
one {{{$count} keer}}
* {{{$count} keer}}`,

  'contacts.search': 'Contacten zoeken',
  'contacts.group': 'Groep',
  'contacts.group.all': 'Alle contacten',
  'contacts.group.hint': 'Alleen de leden van één groep tonen',
  'contacts.group.option': '{$name} ({$size :number})',
  'contacts.options': 'Weergaveopties',
  'contacts.name-order': 'Namen tonen',
  'contacts.name-order.formatted': 'Zoals in het contact geschreven',
  'contacts.name-order.given-first': 'Voornaam eerst',
  'contacts.name-order.family-first': 'Achternaam eerst',
  'contacts.sort-by': 'Sorteren op',
  'contacts.sort-by.family': 'Achternaam',
  'contacts.sort-by.given': 'Voornaam',
  'contacts.sort-by.display': 'Getoonde naam',
  'contacts.group-by-company': 'Groeperen per bedrijf',
  'contacts.back': 'Terug naar de lijst',
  'contacts.new': 'Nieuw contact',
  'contacts.new.address-book': 'Adresboek van het nieuwe contact',
  'contacts.edit': 'Bewerken',
  'contacts.delete': 'Verwijderen',
  'contacts.export': 'Exporteren',
  'contacts.export.hint': 'Dit contact opslaan in een bestand',
  'contacts.export-list': 'Deze contacten exporteren',
  'contacts.export-list.hint': 'De contacten van deze lijst opslaan in een bestand',
  'contacts.duplicates': 'Dubbele contacten…',
  'contacts.duplicates.hint': 'Zoeken naar contacten die er twee keer zijn, om ze samen te voegen',
  'contacts.delete.question':
    '{$name} uit {$book} verwijderen? Het contact wordt op de server verwijderd, voor elk apparaat en programma dat dit adresboek gebruikt.',
  'contacts.delete.confirm': 'Verwijderen',
  'contacts.delete.cancel': 'Behouden',
  'contacts.delete.changed':
    'Dit contact is intussen elders gewijzigd, dus er is niets verwijderd. Bekijk het, en verwijder het opnieuw als u dat nog wilt.',
  'contacts.deleted': '{$name} is verwijderd.',
  'contacts.move': 'Verplaatsen naar…',
  'contacts.move.hint': 'Dit contact naar een ander adresboek verplaatsen',
  'contacts.move.question':
    '{$name} van {$book} naar een ander adresboek verplaatsen? Dit gebeurt op de server, voor elk apparaat en programma dat deze adresboeken gebruikt.',
  'contacts.move.target': 'Adresboek',
  'contacts.move.groups': `.input {$count :number}
.match $count
one {{Het verlaat de groep {$groups}, die bij {$book} hoort.}}
* {{Het verlaat de groepen {$groups}, die bij {$book} horen.}}`,
  'contacts.move.confirm': 'Verplaatsen',
  'contacts.move.cancel': 'Hier laten',
  'contacts.move.changed': 'Dit contact is intussen elders gewijzigd, dus er is niets verplaatst. Bekijk het, en verplaats het opnieuw als u dat nog wilt.',
  'contacts.move.gone': 'Dit contact is intussen elders verwijderd: er was niets te verplaatsen.',
  'contacts.move.copied': '{$name} is gekopieerd naar {$target}, maar kon niet uit {$book} worden verwijderd: beide adresboeken bevatten het contact nu.',
  'contacts.move.refused': '{$target} heeft dit contact geweigerd, misschien omdat het er al in staat. Er is niets verplaatst.',
  'contacts.groups': 'Groepen…',
  'contacts.groups.hint': 'Groepen waartoe dit contact behoort',
  'contacts.new-event.hint': 'Dit contact voor een nieuwe afspraak uitnodigen',
  'contacts.groups.heading': 'Groepen van {$name}',
  'contacts.groups.none': 'Er zijn nog geen groepen.',
  'contacts.groups.new': 'Nieuwe groep',
  'contacts.groups.save': 'Opslaan',
  'contacts.groups.cancel': 'Annuleren',
  'contacts.groups.saved': 'De groepen van {$name} zijn opgeslagen.',
  'contacts.groups.remove': 'Uit {$group} verwijderen',
  'contacts.groups.removed': '{$name} is uit {$group} verwijderd.',
  'contacts.gone': 'Dit contact is intussen elders verwijderd.',
  'contacts.moved': '{$name} is verplaatst naar {$book}.',
  'contacts.moved.hidden': '{$name} is verplaatst naar {$book}, dat niet in de lijst wordt getoond.',
  'contacts.several': 'Meerdere contacten selecteren',
  'contacts.several.count': 'Geselecteerd: {$count :number}',
  'contacts.several.all': 'Alles selecteren',
  'contacts.several.end': 'Selectie beëindigen',
  'contacts.several.none': 'Vink contacten in de lijst aan: wat ermee mogelijk is, staat dan hier.',
  'contacts.several.read-only': 'In een adresboek dat u alleen mag lezen, zodat ze alleen kunnen worden geëxporteerd: {$count :number}',
  'contacts.several.delete': 'De geselecteerde contacten ({$count :number}) verwijderen? Ze worden op de server verwijderd, voor elk apparaat en programma dat hun adresboek gebruikt.',
  'contacts.several.move': 'De geselecteerde contacten ({$count :number}) naar een ander adresboek verplaatsen. Ze worden op de server verplaatst, voor elk apparaat en programma dat deze adresboeken gebruikt.',
  'contacts.several.move.groups': 'Ze verlaten deze groepen, die bij hun huidige adresboek horen: {$groups}',
  'contacts.several.groups': 'Groepen van de geselecteerde contacten ({$count :number})',
  'contacts.several.deleted': 'Verwijderde contacten: {$count :number}',
  'contacts.several.moved': 'Naar {$book} verplaatste contacten: {$count :number}',
  'contacts.several.saved': 'Contacten waarvan de groepen zijn opgeslagen: {$count :number}',
  'contacts.several.left': 'Niet gedaan, en nog steeds geselecteerd:',
  'contacts.several.left.changed': 'Intussen elders gewijzigd: {$names}',
  'contacts.several.left.missing': 'Niet meer aanwezig: {$names}',
  'contacts.several.left.read-only': 'In een adresboek dat u alleen mag lezen: {$names}',
  'contacts.several.left.stale': 'Worden opnieuw van de server gelezen, probeer het zo nog eens: {$names}',
  'contacts.several.left.copied': 'Gekopieerd, maar niet uit het vorige adresboek verwijderd: {$names}',
  'contacts.several.left.refused': 'Door de server geweigerd: {$names}',
  'contacts.several.untried': 'Niet geprobeerd: {$count :number}',
  'contacts.saved': 'Opgeslagen.',
  'contacts.saved.merged': 'Opgeslagen. Wijzigingen die intussen elders zijn aangebracht, zijn met de uwe samengevoegd.',
  'contacts.saved.stale': 'Opgeslagen. Het contact wordt opnieuw van de server gelezen.',

  'duplicates.question': 'Is dit dezelfde persoon?',
  'duplicates.position': 'Paar {$at :number} van {$count :number}',
  'duplicates.reason.card': 'Kopieën van één contact',
  'duplicates.reason.name': 'Dezelfde naam: {$text}',
  'duplicates.reason.email': 'Hetzelfde e-mailadres: {$text}',
  'duplicates.reason.phone': 'Hetzelfde telefoonnummer: {$text}',
  'duplicates.merge': 'Samenvoegen…',
  'duplicates.distinct': 'Niet dezelfde persoon',
  'duplicates.distinct.done': 'Dit paar wordt niet meer voorgesteld.',
  'duplicates.previous': 'Vorige paar',
  'duplicates.next': 'Volgende paar',
  'duplicates.none': 'Geen twee contacten lijken dezelfde persoon te zijn.',
  'duplicates.none.scope': 'Alleen de adresboeken die worden getoond, en die u mag wijzigen, worden doorzocht.',
  'duplicates.set-aside': `.input {$count :number}
.match $count
one {{Eén paar is terzijde gelegd, als twee verschillende mensen.}}
* {{{$count} paren zijn terzijde gelegd, als verschillende mensen.}}`,
  'duplicates.propose-again': 'Opnieuw voorstellen',
  'duplicates.merge.heading': 'Twee contacten samenvoegen tot één',
  'duplicates.merge.explanation':
    'Eén contact blijft, met wat beide bevatten. Het andere wordt op de server verwijderd, voor elk apparaat en programma dat dat adresboek gebruikt.',
  'duplicates.merge.book': 'Adresboek van het contact dat blijft',
  'duplicates.merge.lost': 'Gaat verloren met het verwijderde contact, omdat het contact dat blijft het er niet bij kan hebben: {$properties}.',
  'duplicates.merge.preview': 'Het contact zoals het wordt',
  'duplicates.merge.confirm': 'Samenvoegen',
  'duplicates.merge.cancel': 'Annuleren',
  'duplicates.merged': 'De twee contacten zijn nu één: {$name}.',
  'duplicates.changed':
    'Een van de twee is intussen elders gewijzigd of verwijderd, dus er is niets samengevoegd. Bekijk ze, en voeg ze opnieuw samen als u dat nog wilt.',
  'duplicates.both':
    'Het samengevoegde contact is opgeslagen, maar het andere kon niet worden verwijderd: beide zijn er nog. Voeg ze opnieuw samen om het af te maken.',
  'duplicates.both.changed':
    'Het samengevoegde contact is opgeslagen, maar het andere is intussen elders gewijzigd, dus dat is niet verwijderd. Bekijk beide, en voeg ze opnieuw samen.',

  'editor.heading.new': 'Nieuw contact',
  'editor.heading.edit': '{$name} bewerken',
  'editor.loading': 'Het contact wordt geladen…',
  'editor.refused.missing': 'Dit contact staat niet meer in het adresboek.',
  'editor.refused.read-only': 'Dit adresboek is alleen-lezen.',
  'editor.refused.stale': 'Dit contact wordt opnieuw van de server gelezen. Probeer het zo dadelijk opnieuw.',
  'editor.refused.unreadable': 'Dit contact is onleesbaar, en kan dus niet worden bewerkt.',
  'editor.refused.version': 'Dit contact heeft een versie van vCard die deze toepassing niet bewerkt.',
  'editor.section.name': 'Naam',
  'editor.section.work': 'Werk',
  'editor.section.photo': 'Foto',
  'editor.photo.choose': 'Een foto kiezen…',
  'editor.photo.replace': 'De foto vervangen…',
  'editor.photo.remove': 'De foto verwijderen',
  'editor.photo.unreadable': 'Dit bestand kon niet als afbeelding worden gelezen.',
  'editor.photo.heading': 'De foto uitsnijden',
  'editor.photo.frame': 'De foto zoals die wordt opgeslagen',
  'editor.photo.help':
    'Sleep de afbeelding, of verplaats die met de pijltoetsen, om de uitsnede te kiezen. Zoom met de schuifregelaar, of met de toetsen + en -.',
  'editor.photo.zoom': 'Zoom',
  'editor.photo.use': 'Deze foto gebruiken',
  'editor.given': 'Voornaam',
  'editor.additional': 'Tweede voornamen',
  'editor.family': 'Achternaam',
  'editor.prefix': 'Voorvoegsel',
  'editor.suffix': 'Achtervoegsel',
  'editor.formatted': 'Getoonde naam',
  'editor.formatted.hint': 'Volgt de naam hierboven, tenzij u die wijzigt; als het veld leeg is, wordt de naam, de organisatie of het e-mailadres gebruikt.',
  'editor.more-names': 'Meer naamvelden',
  'editor.nickname': "Bijnamen, gescheiden door komma's",
  'editor.phonetic-given': 'Voornaam, zoals uitgesproken',
  'editor.phonetic-family': 'Achternaam, zoals uitgesproken',
  'editor.organisation': 'Organisatie',
  'editor.department': 'Afdeling',
  'editor.job-title': 'Functietitel',
  'editor.role': 'Rol',
  'editor.label': 'Label',
  'editor.label.none': 'Geen label',
  'editor.label.custom': 'Eigen label…',
  'editor.label.custom-text': 'Eigen label',
  'editor.preferred': 'Voorkeur',
  'editor.remove': 'Verwijderen',
  'editor.remove.label': '{$what} {$position :number} verwijderen',
  'editor.value.phone': 'Nummer',
  'editor.value.email': 'E-mailadres',
  'editor.value.url': 'Webadres',
  'editor.value.messaging': 'Berichtenadres',
  'editor.value.related': 'Naam',
  'editor.date.day': 'Dag',
  'editor.date.month': 'Maand',
  'editor.date.year': 'Jaar, indien bekend',
  'editor.date.as-written': 'Geschreven als “{$value}”.',
  'editor.date.incomplete': 'Geef een dag en een maand op. Het jaar heeft vier cijfers, of blijft leeg.',
  'editor.date.impossible': 'Deze maand heeft die dag niet.',
  'editor.value.note': 'Notitie',
  'editor.street': 'Straat',
  'editor.locality': 'Woonplaats',
  'editor.region': 'Regio',
  'editor.postal-code': 'Postcode',
  'editor.country': 'Land',
  'editor.categories': "Categorieën, gescheiden door komma's",
  'editor.add.phone': 'Telefoonnummer toevoegen',
  'editor.add.email': 'E-mailadres toevoegen',
  'editor.add.address': 'Adres toevoegen',
  'editor.add.url': 'Webadres toevoegen',
  'editor.add.messaging': 'Berichtenadres toevoegen',
  'editor.add.related': 'Verwante persoon toevoegen',
  'editor.add.date': 'Datum toevoegen',
  'editor.save': 'Opslaan',
  'editor.cancel': 'Annuleren',
  'editor.saving': 'Bezig met opslaan…',
  'editor.error': 'Het contact is niet opgeslagen.',
  'editor.error.too-large': 'Het contact is groter dan dit adresboek toestaat.',
  'editor.error.changing': 'Het contact verandert steeds op de server. Probeer het zo dadelijk opnieuw.',
  'editor.error.forbidden': 'Dit account mag dit adresboek niet wijzigen.',
  'editor.error.unauthorized': 'Meld u opnieuw aan en sla dan op: uw wijzigingen blijven behouden.',
  'editor.discard.question': 'Uw wijzigingen in dit contact weggooien?',
  'editor.discard.confirm': 'Wijzigingen weggooien',
  'editor.discard.keep': 'Verder bewerken',

  'conflict.heading': 'Dit contact is elders gewijzigd',
  'conflict.explanation': 'Deze velden zijn sinds u begon zowel hier als elders gewijzigd. Kies voor elk veld wat u wilt behouden.',
  'conflict.again': 'Deze velden zijn elders nogmaals gewijzigd terwijl u koos. Er is nog niets opgeslagen: kies opnieuw.',
  'conflict.kept': `.input {$count :number}
.match $count
0 {{De wijzigingen die elders in andere velden zijn aangebracht, blijven behouden.}}
one {{Uw andere wijziging, en de wijzigingen die elders in andere velden zijn aangebracht, blijven behouden.}}
* {{Uw {$count} andere wijzigingen, en de wijzigingen die elders in andere velden zijn aangebracht, blijven behouden.}}`,
  'conflict.field': '{$field}',
  'conflict.mine': 'Uw versie: {$value}',
  'conflict.theirs': 'Elders: {$value}',
  'conflict.both': 'Beide behouden',
  'conflict.removed': 'verwijderd',
  'conflict.photo': 'een foto',
  'conflict.save': 'Opslaan met deze keuzes',
  'conflict.cancel': 'Terug naar bewerken',
  'conflict.recreate.heading': 'Dit contact is elders verwijderd',
  'conflict.recreate.explanation': 'Het is verwijderd terwijl u aan het bewerken was. Maak het opnieuw met uw wijzigingen, of gooi ze weg.',
  'conflict.recreate': 'Opnieuw maken',
  'conflict.discard': 'Mijn wijzigingen weggooien',

  'contact-list.label': 'Contacten',
  'contact-list.loading': 'Contacten worden geladen…',
  'contact-list.count': `.input {$count :number}
.match $count
one {{{$count} contact}}
* {{{$count} contacten}}`,
  'contact-list.filtered': `.input {$total :number}
.match $total
one {{{$count :number} van {$total} contact}}
* {{{$count :number} van {$total} contacten}}`,
  'contact-list.none': 'Geen contacten in de getoonde adresboeken.',
  'contact-list.no-match': 'Geen overeenkomend contact.',
  'contact-list.no-name': 'Geen naam',
  'contact-list.unreadable': 'Onleesbaar contact',
  'contact-list.no-company': 'Geen bedrijf',
  'contact-list.address-book': 'In {$name}',

  'contact-view.empty': 'Kies een contact om het hier te zien.',
  'contact-view.loading': 'Bezig met laden…',
  'contact-view.missing': 'Dit contact staat niet meer in de getoonde adresboeken.',
  'contact-view.unreadable': 'Dit contact is onleesbaar: de gegevens zijn geen geldige vCard.',
  'contact-view.photo': 'Foto van {$name}',
  'contact-view.photo.external': 'Elders bewaarde foto, niet geladen: {$url}',
  'contact-view.photo.unsupported': 'Foto in een indeling die deze toepassing niet toont.',
  'contact-view.address-book': 'Adresboek: {$name}',
  'contact-view.company': 'Bedrijf',
  'contact-view.phonetic': 'Uitgesproken als {$name}',
  'contact-view.nicknames': 'Ook bekend als {$names}',
  'contact-view.preferred': 'voorkeur',
  'contact-view.binary': 'Gegevens niet getoond',
  'contact-view.map': 'Kaart',
  'contact-view.map.label': 'Kaart van {$place}',
  'contact-view.gender': 'Geslacht',
  'contact-view.gender.M': 'Man',
  'contact-view.gender.F': 'Vrouw',
  'contact-view.gender.O': 'Anders',
  'contact-view.gender.N': 'Geen of niet van toepassing',
  'contact-view.gender.U': 'Onbekend',
  'contact-view.section.phone': 'Telefoon',
  'contact-view.section.email': 'E-mail',
  'contact-view.section.address': 'Adressen',
  'contact-view.section.url': 'Web',
  'contact-view.section.messaging': 'Berichten',
  'contact-view.section.related': 'Verwante personen',
  'contact-view.section.date': 'Datums',
  'contact-view.section.geo': 'Locatie',
  'contact-view.section.note': 'Notities',
  'contact-view.section.other': 'Overig',
  'contact-view.section.categories': 'Categorieën',
  'contact-view.section.groups': 'Groepen',
  'contact-view.section.events': 'Afspraken',
  'contact-view.events.limit': "In de getoonde agenda's",
  'contact-view.events.none': "Geen afspraak met deze persoon in de getoonde agenda's.",
  'contact-view.events.all': 'Alle afspraken',

  'label.home': 'thuis',
  'label.work': 'werk',
  'label.mobile': 'mobiel',
  'label.iphone': 'iPhone',
  'label.main': 'hoofdnummer',
  'label.fax': 'fax',
  'label.home-fax': 'fax thuis',
  'label.work-fax': 'fax werk',
  'label.other-fax': 'andere fax',
  'label.pager': 'pieper',
  'label.voice': 'spraak',
  'label.text': 'sms-berichten',
  'label.textphone': 'teksttelefoon',
  'label.video': 'video',
  'label.car': 'auto',
  'label.other': 'overig',
  'label.homepage': 'startpagina',
  'label.blog': 'blog',
  'label.social': 'sociaal profiel',
  'label.key': 'publieke sleutel',
  'label.source': 'bron van deze kaart',
  'label.free-busy': 'vrije of bezette tijden',
  'label.calendar': 'agenda',
  'label.calendar-request': 'vergaderverzoeken',
  'label.directory': 'adreslijst',
  'label.contact': 'contactpagina',
  'label.school': 'school',
  'label.spouse': 'echtgeno(o)t(e)',
  'label.partner': 'partner',
  'label.child': 'kind',
  'label.parent': 'ouder',
  'label.father': 'vader',
  'label.mother': 'moeder',
  'label.sibling': 'broer of zus',
  'label.brother': 'broer',
  'label.sister': 'zus',
  'label.kin': 'familielid',
  'label.friend': 'vriend(in)',
  'label.acquaintance': 'kennis',
  'label.colleague': 'collega',
  'label.neighbour': 'buur',
  'label.assistant': 'assistent',
  'label.manager': 'leidinggevende',
  'label.emergency': 'contact voor noodgevallen',
  'label.agent': 'vertegenwoordiger',
  'label.birthday': 'verjaardag',
  'label.anniversary': 'jubileum',
  'label.death': 'overlijdensdatum',

  'property.tel': 'telefoon',
  'property.email': 'e-mail',
  'property.adr': 'adres',
  'property.url': 'webpagina',
  'property.impp': 'berichten',
  'property.note': 'notitie',
  'property.fn': 'naam',
  'property.n': 'naam',
  'property.org': 'organisatie',
  'property.label': 'adreslabel',
  'property.lang': 'taal',
  'property.tz': 'tijdzone',
  'property.geo': 'positie',
  'property.kind': 'soort',
  'property.birthplace': 'geboorteplaats',
  'property.deathplace': 'plaats van overlijden',
  'property.expertise': 'deskundigheid',
  'property.hobby': 'hobby',
  'property.interest': 'interesse',
  'property.mailer': 'e-mailprogramma',
  'property.sound': 'geluid',
  'property.key': 'publieke sleutel',
  'property.maiden-name': 'geboortenaam',
  'property.date': 'datum',
  'property.related': 'verwant',

  'browser.outdated': 'Deze browser is te oud, dus de toepassing kan niet starten.',
  'browser.outdated.advice': 'Werk de browser bij. De toepassing heeft Firefox {$firefox}, Chrome of Edge {$chromium}, Safari {$safari} of een nieuwere versie nodig.',
  'browser.missing': 'In deze browser ontbreekt:',
  'config.failed': 'Deze site is niet goed ingesteld, dus de toepassing kan niet starten.',
  'config.failed.advice': 'Meld dit aan de beheerder van deze site; de details hieronder helpen daarbij.',
  'config.unreachable': 'Het configuratiebestand {$url} kon niet worden geladen: het verzoek is mislukt.',
  'config.status': 'Het configuratiebestand {$url} kon niet worden geladen: de server antwoordde met HTTP-status {$status}.',
  'config.not-json': 'Het configuratiebestand {$url} is geen geldige JSON.',
  'config.invalid': 'Het configuratiebestand {$url} bevat fouten:',
  'config.problem.missing': '{$path}: deze instelling is vereist.',
  'config.problem.unknown': '{$path}: onbekende instelling; controleer de spelling.',
  'config.problem.not-object': '{$path}: hier hoort een object.',
  'config.problem.not-string': '{$path}: hier hoort een tekenreeks.',
  'config.problem.empty': '{$path}: mag niet leeg zijn.',
  'config.problem.not-url': '{$path}: geen geldige URL.',
  'config.problem.not-http-url': '{$path}: moet een http- of https-URL zijn.',
  'config.problem.insecure': '{$path}: moet https gebruiken; gewoon http is alleen voor localhost toegestaan.',
  'config.problem.credentials': '{$path}: mag geen gebruikersnaam of wachtwoord bevatten.',
  'config.problem.mode': '{$path}: hier hoort "pinned" of "open".',
  'config.problem.servers': '{$path}: hier hoort "any", of een lijst van toegestane servers.',
  'config.problem.not-origin': '{$path}: hier hoort het adres van een server zonder pad, zoals https://dav.example.org.',
  'config.problem.locale': '{$path}: geen geldige taalcode.',
  'config.problem.time-zone': '{$path}: geen tijdzone die deze browser kent.',
  'config.problem.map-address': '{$path}: moet een absolute http- of https-URL zijn met de tijdelijke aanduiding query.',
  'config.problem.map-coordinates': '{$path}: moet een absolute http- of https-URL zijn met de tijdelijke aanduidingen latitude en longitude.',
  'config.problem.not-count': '{$path}: moet een geheel getal zijn, 1 of meer.',
};
