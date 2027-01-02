// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Translation } from './languages.js';

/**
 * The Danish catalogue. It addresses the reader as "du", as Danish programs
 * do: the formal "De" would sound of another age. No space before a mark
 * (R-UX-24).
 *
 * It is complete: a message that the English catalogue gains and that this
 * one lacks does not compile. Loaded on demand (ADR 0015).
 */
export const da: Translation = {
  'common.details': 'Detaljer',
  'common.working': 'Arbejder…',
  'common.undo': 'Fortryd',
  'common.undone': 'Ændringen blev fortrudt.',
  'common.undo.changed': 'Der er foretaget en anden ændring et andet sted i mellemtiden, så intet blev fortrudt.',
  'common.undo.partly': 'Ikke alt blev fortrudt: En del af det er ændret et andet sted i mellemtiden, og den del er ladt uændret.',

  'source-link.label': 'Kildekode',
  'accessibility-link.label': 'Tilgængelighed',

  'shell.signed-in-as': 'Logget ind som {$user}',
  'shell.signed-in-as-on': 'Logget ind som {$user} på {$server}',
  'shell.sign-out': 'Log ud',
  'shell.sections': 'Afsnit',
  'shell.section.calendar': 'Kalender',
  'shell.section.contacts': 'Kontakter',
  'shell.preferences': 'Indstillinger…',
  'shell.shortcuts': 'Tastaturgenveje…',
  'shell.forget': 'Glem data i denne browser',
  'shell.forget.hint':
    'Sletter de kalendere og kontakter, der er gemt i denne browser, og logger ud i alle programmets faneblade. Tilrådeligt på en delt computer.',
  'shell.forget.done': 'De data, der var gemt i denne browser, er slettet.',
  'shell.forget.failed': 'De data, der er gemt i denne browser, kunne ikke slettes.',
  'shell.failed': 'Programmet kunne ikke starte.',
  'shell.failed.advice': 'Genindlæs siden; hvis det fortsætter, så fortæl det til dette websteds administrator.',

  'sign-in.heading': 'Log ind',
  'sign-in.username': 'Brugernavn',
  'sign-in.password': 'Adgangskode',
  'sign-in.advanced': 'Avanceret',
  'sign-in.start-url': 'Adressen på din konto eller på en samling',
  'sign-in.start-url.hint': 'Kun nødvendig, når der ikke findes nogen tjeneste: den adresse, du har fået af din administrator, f.eks. /dav/alice/.',
  'sign-in.submit': 'Log ind',
  'sign-in.progress': 'Logger ind…',
  'sign-in.colon': 'Et brugernavn kan ikke indeholde et kolon (:).',
  'sign-in.start-url.invalid': 'Denne adresse ligger ikke på programmets server, {$origin}.',
  'sign-in.server': 'Server eller e-mailadresse',
  'sign-in.server.hint': 'F.eks. dav.example.org. Dit brugernavn og din adgangskode sendes kun til denne server.',
  'sign-in.server.hint.listed': 'En af: {$servers}. Dit brugernavn og din adgangskode sendes kun til denne server.',
  'sign-in.server.invalid': 'Dette er hverken adressen på en server eller en e-mailadresse.',
  'sign-in.server.insecure': 'Adressen skal begynde med https: En adgangskode sendes aldrig uden kryptering.',
  'sign-in.server.not-allowed': 'Dette program må ikke bruges med denne server.',
  'sign-in.server.moved':
    'Denne server oplyser, at dens kalendere og kontakter ligger på en anden, {$server}. Dit brugernavn og din adgangskode er ikke sendt dertil.',
  'sign-in.server.moved.advice': 'Fortsæt kun, hvis du kender den server.',
  'sign-in.server.moved.continue': 'Fortsæt med {$server}',

  'reauth.heading': 'Log ind igen',
  'reauth.explanation': 'Serveren accepterer ikke længere din adgangskode. Skriv den igen for at fortsætte; intet på denne skærm går tabt.',
  'reauth.submit': 'Fortsæt',
  'reauth.progress': 'Kontrollerer…',

  'diagnosis.unauthorized': 'Forkert brugernavn eller adgangskode.',
  'diagnosis.unauthorized.advice': 'Kontrollér dem, og prøv igen.',
  'diagnosis.forbidden': 'Denne konto har ikke lov til at bruge denne server.',
  'diagnosis.forbidden.advice': 'Bed serverens administrator om at give den adgang.',
  'diagnosis.forbidden.explanation': 'Serveren svarede 403 Forbidden: Kontrollér kontoens rettigheder på serveren.',
  'diagnosis.cors': 'Serveren kan nås, men afviser anmodninger fra dette program.',
  'diagnosis.cors.advice': 'Fortæl det til dette websteds administrator.',
  'diagnosis.cors.advice.open': 'Den servers administrator skal tillade det.',
  'diagnosis.cors.explanation':
    'Browseren blokerede svaret: DAV-serveren skal sende CORS-headere, der tillader dette programs oprindelse (specifikationen, afsnit 8.3).',
  'diagnosis.network': 'Serveren kan ikke nås.',
  'diagnosis.network.advice': 'Kontrollér din netværksforbindelse, og prøv igen.',
  'diagnosis.network.advice.open': 'Kontrollér adressen og din netværksforbindelse, og prøv igen.',
  'diagnosis.network.explanation': 'Et problem med netværk, DNS eller certifikat: Browsere skelner ikke mellem dem.',
  'diagnosis.timeout': 'Serveren svarede ikke i tide.',
  'diagnosis.timeout.advice': 'Prøv igen om et øjeblik.',
  'diagnosis.timeout.explanation': 'Anmodningen blev opgivet efter tidsfristen.',
  'diagnosis.no-service': 'Der blev ikke fundet nogen kalender- eller kontakttjeneste på denne adresse.',
  'diagnosis.no-service.advice': 'Fortæl det til dette websteds administrator, eller angiv adressen på din konto under “Avanceret”.',
  'diagnosis.no-service.advice.open': 'Kontrollér adressen, eller skriv hele adressen på din konto, som den servers administrator oplyser den.',
  'diagnosis.no-service.explanation': 'Der blev ikke fundet nogen principal: Serveren svarede 404 eller 405 eller et multistatus uden current-user-principal.',
  'diagnosis.unexpected': 'Serveren gav et uventet svar.',
  'diagnosis.unexpected.advice': 'Fortæl det til dette websteds administrator.',
  'diagnosis.unexpected.explanation': 'Svaret er ikke XML eller ikke det multistatus, som WebDAV kræver.',
  'diagnosis.server-error': 'Der opstod en fejl på serveren, mens den svarede.',
  'diagnosis.server-error.advice': 'Prøv igen senere; hvis det fortsætter, så fortæl det til dette websteds administrator.',
  'diagnosis.server-error.explanation': 'Serveren svarede med en 5xx-status.',
  'diagnosis.refused': 'Denne adresse er ikke tilladt.',
  'diagnosis.refused.advice': 'Anmodninger må kun gå til programmets server, over HTTPS.',
  'diagnosis.refused.explanation': 'Anmodningen blev afvist, før den blev sendt.',
  'diagnosis.moved': 'Serveren sender dette program til en anden adresse.',
  'diagnosis.moved.advice': 'Fortæl det til dette websteds administrator.',
  'diagnosis.moved.explanation':
    'Anmodningen blev omdirigeret til en anden oprindelse, hvor loginoplysningerne ikke følger med: DAV-basen skal være den adresse, der svarer.',
  'diagnosis.policy': 'Dette program er ikke sat op til at nå denne server.',
  'diagnosis.policy.advice': 'Fortæl det til dette websteds administrator.',
  'diagnosis.policy.explanation':
    'Browseren blokerede anmodningen: Direktivet connect-src i dette websteds Content-Security-Policy-header skal nævne DAV-serverens oprindelse (specifikationen, afsnit 8.3).',
  'diagnosis.storage': 'Denne browser kunne ikke bruge de data, som den gemmer for dette program.',
  'diagnosis.storage.advice': 'Genindlæs siden; hvis det fortsætter, så gør plads på denne enhed.',
  'diagnosis.storage.explanation': 'Den lokale database (IndexedDB) kan ikke bruges: Den er fuld, er blevet slettet eller er ikke tilladt her.',
  'diagnosis.not-loaded': 'Denne del af programmet kunne ikke hentes.',
  'diagnosis.not-loaded.advice': 'Genindlæs siden, og prøv igen.',
  'diagnosis.not-loaded.explanation': 'En af filerne nåede ikke frem: Netværket svigtede, eller webstedet er blevet opdateret, efter at denne side blev åbnet.',
  'diagnosis.signed-out': 'Du er logget ud.',
  'diagnosis.signed-out.advice': 'Log ind, og prøv igen.',
  'diagnosis.other': 'Der gik noget uventet galt.',
  'diagnosis.other.advice': 'Prøv igen; hvis det fortsætter, så fortæl det til dette websteds administrator.',
  'diagnosis.other.explanation': 'En fejl, som programmet ikke kan placere; linjerne nedenfor hjælper i en fejlrapport.',

  'detail.request': 'Anmodning: {$method} {$url}',
  'detail.status': 'HTTP-status: {$status}',
  'detail.content-type': 'Indholdstype: {$type}',
  'detail.error': 'Fejl: {$kind}, {$message}',
  'detail.address': 'Adressen ovenfor kan indeholde dit brugernavn: Fjern det, før du giver disse linjer videre.',

  'collections.heading': 'Dine kalendere og adressebøger',
  'collections.address-books': 'Adressebøger',
  'collections.calendars': 'Kalendere',
  'collections.other-calendars': 'Kalendere uden begivenheder',
  'collections.other-calendars.hint': 'Disse kalendere indeholder kun opgaver eller journalnotater, som dette program ikke viser.',
  'collections.read-only': '(skrivebeskyttet)',
  'collections.busy-only': '(kun optagne tider)',
  'collections.busy-times.refused': 'Serveren oplyser ikke længere, hvornår denne person er optaget. Måske deles det ikke mere.',
  'collections.busy-times.failed': 'Serveren kunne ikke oplyse, hvornår denne person er optaget.',
  'collections.choose': 'Vælg de kalendere og adressebøger, der skal vises. Du kan altid ændre det.',
  'collections.none': 'Der er endnu ingen kalendere eller adressebøger på denne konto.',
  'collections.none.advice': 'Opret dem med et andet program, eller spørg den, der driver serveren.',
  'collections.none.create': 'Opret en nedenfor.',
  'collections.empty.addressbook': 'Ingen adressebog endnu.',
  'collections.empty.calendar': 'Ingen kalender endnu.',
  'collections.new.addressbook': 'Ny adressebog…',
  'collections.new.calendar': 'Ny kalender…',
  'collections.edit.label.addressbook': 'Rediger adressebogen {$name}',
  'collections.edit.label.calendar': 'Rediger kalenderen {$name}',
  'collections.dialog.new.addressbook': 'Ny adressebog',
  'collections.dialog.new.calendar': 'Ny kalender',
  'collections.dialog.edit.addressbook': 'Rediger adressebogen {$name}',
  'collections.dialog.edit.calendar': 'Rediger kalenderen {$name}',
  'collections.name': 'Navn',
  'collections.name.taken.addressbook': 'En anden adressebog har allerede dette navn.',
  'collections.name.taken.calendar': 'En anden kalender har allerede dette navn.',
  'collections.color': 'Farve',
  'collections.no-color': 'Ingen farve',
  'collections.create': 'Opret',
  'collections.save': 'Gem',
  'collections.cancel': 'Annuller',
  'collections.delete.addressbook': 'Slet denne adressebog…',
  'collections.delete.calendar': 'Slet denne kalender…',
  'collections.delete.question.addressbook': `.input {$count :number}
.match $count
0 {{Vil du slette adressebogen {$name}? Den indeholder ingen kontakter.}}
one {{Vil du slette adressebogen {$name} og dens kontakt?}}
* {{Vil du slette adressebogen {$name} og dens {$count} kontakter?}}`,
  'collections.delete.question.calendar': `.input {$count :number}
.match $count
0 {{Vil du slette kalenderen {$name}? Den indeholder ingen begivenheder.}}
one {{Vil du slette kalenderen {$name} og dens begivenhed?}}
* {{Vil du slette kalenderen {$name} og dens {$count} begivenheder?}}`,
  'collections.delete.unseen': 'Den indeholder også det, som dette program ikke viser:',
  'collections.delete.unseen.none': 'Den indeholder ingen opgaver og ingen journalnotater.',
  'collections.delete.unseen.tasks': `.input {$count :number}
.match $count
one {{{$count} opgave}}
* {{{$count} opgaver}}`,
  'collections.delete.unseen.journals': `.input {$count :number}
.match $count
one {{{$count} journalnotat}}
* {{{$count} journalnotater}}`,
  'collections.delete.unseen.confirm': 'Slet også disse',
  'collections.delete.scheduling.yes':
    'Hvor begivenhederne har andre deltagere, giver serveren dem selv besked: de inviterede om, at begivenheden er aflyst; dem, der har inviteret, om, at invitationen er afslået.',
  'collections.delete.scheduling.maybe':
    'Hvor begivenhederne har andre deltagere, giver serveren dem måske selv besked: de inviterede om, at begivenheden er aflyst; dem, der har inviteret, om, at invitationen er afslået.',
  'collections.delete.warning': 'Der slettes på serveren, for alle enheder og programmer, der bruger den. Det kan ikke fortrydes.',
  'collections.delete.changed.addressbook': 'Adressebogen er ændret i mellemtiden, så intet blev slettet.',
  'collections.delete.changed.calendar': 'Kalenderen er ændret i mellemtiden, så intet blev slettet.',
  'collections.delete.confirm.addressbook': 'Slet adressebogen',
  'collections.delete.confirm.calendar': 'Slet kalenderen',
  'collections.delete.keep': 'Behold',
  'collections.working': 'Arbejder…',
  'collections.error': 'Intet blev ændret.',
  'collections.created.addressbook': 'Adressebogen {$name} blev oprettet.',
  'collections.created.calendar': 'Kalenderen {$name} blev oprettet.',
  'collections.updated.addressbook': 'Adressebogen {$name} blev gemt.',
  'collections.updated.calendar': 'Kalenderen {$name} blev gemt.',
  'collections.color-refused.addressbook': 'Serveren gemmer ikke farver for adressebøger, så den har ingen.',
  'collections.color-refused.calendar': 'Serveren gemmer ikke farver for kalendere, så den har ingen.',
  'collections.deleted.addressbook': 'Adressebogen {$name} blev slettet.',
  'collections.deleted.calendar': 'Kalenderen {$name} blev slettet.',
  'collections.delete.conflict': 'Serveren vil ikke slette {$name}, måske fordi andre har adgang. Hold først op med at dele.',
  'collections.import': 'Importér…',
  'collections.import.hint': 'Føj begivenhederne eller kontakterne i en fil til en kalender eller en adressebog',
  'collections.export': 'Eksportér…',
  'collections.export.hint': 'Gem en hel kalender eller adressebog i en fil',

  'import.heading': 'Importér fra en fil',
  'import.heading.named': 'Importér fra {$name}',
  'import.drop': 'Slip filen for at importere den',
  'import.drop.several': 'Én fil ad gangen',
  'import.intro': 'Begivenheder fra en .ics-fil eller kontakter fra en .vcf-fil. Du ser, hvad den indeholder, før noget skrives.',
  'import.file': 'Fil',
  'import.cancel': 'Annuller',
  'import.close': 'Luk',
  'import.other-file': 'Vælg en anden fil',
  'import.reading': 'Læser {$name}…',
  'import.error.nothing': 'Denne fil indeholder hverken begivenheder eller kontakter: {$name}.',
  'import.error.too-large': 'Den største fil, der kan importeres her, er på {$megabytes :number} MB, og {$name} er større.',
  'import.error.too-many': 'Der kan højst importeres {$items :number} begivenheder eller kontakter ad gangen, og {$name} indeholder flere.',
  'import.error.failed': 'Denne fil kunne ikke læses: {$name}.',
  'import.error.encoding': 'Gem {$name} igen som UTF-8, med det program den kommer fra eller med en teksteditor, og importér den så.',
  'import.encoding':
    'Filen oplyser ikke, hvordan dens bogstaver er kodet, og det er ikke i UTF-8, som det burde være. Læst som de fleste vesteuropæiske filer (Windows-1252) står der:',
  'import.encoding.question': 'Kan dette læses rigtigt?',
  'import.encoding.yes': 'Ja, fortsæt',
  'import.encoding.no': 'Nej',
  'import.count.calendar': `.input {$count :number}
.match $count
one {{Filen indeholder {$count} begivenhed.}}
* {{Filen indeholder {$count} begivenheder.}}`,
  'import.count.addressbook': `.input {$count :number}
.match $count
one {{Filen indeholder {$count} kontakt.}}
* {{Filen indeholder {$count} kontakter.}}`,
  'import.target': 'Importér til',
  'import.no-target.calendar': 'Der kan ikke skrives i nogen af de viste kalendere. Vis eller opret en, og importér så filen.',
  'import.no-target.addressbook': 'Der kan ikke skrives i nogen af de viste adressebøger. Vis eller opret en, og importér så filen.',
  'import.comparing': 'Sammenligner med {$name}…',
  'import.compare.failed': 'Filen kunne ikke sammenlignes med {$name}, så intet kan importeres dertil.',
  'import.new': `.input {$count :number}
.match $count
one {{{$count} er ny.}}
* {{{$count} er nye.}}`,
  'import.same': `.input {$count :number}
.match $count
one {{{$count} findes allerede med samme indhold.}}
* {{{$count} findes allerede med samme indhold.}}`,
  'import.differing': `.input {$count :number}
.match $count
one {{{$count} findes allerede og er anderledes.}}
* {{{$count} findes allerede og er anderledes.}}`,
  'import.policy': 'Dem, der er anderledes',
  'import.policy.skip': 'Lad dem være, som de er på serveren',
  'import.policy.update': 'Erstat dem med dem i filen',
  'import.policy.copy': 'Importér dem i filen ved siden af, som kopier',
  'import.older': `.input {$count :number}
.match $count
one {{{$count} af dem er ældre i filen end på serveren.}}
* {{{$count} af dem er ældre i filen end på serveren.}}`,
  'import.kept': `.input {$count :number}
.match $count
one {{{$count} af dem indeholder også en opgave eller et journalnotat eller kan ikke læses, og erstattes aldrig.}}
* {{{$count} af dem indeholder også en opgave eller et journalnotat eller kan ikke læses, og erstattes aldrig.}}`,
  'import.notify': 'Andre personer',
  'import.notify.attendees': `.input {$count :number}
.match $count
one {{{$count} begivenhed er et møde, du holder.}}
* {{{$count} begivenheder er møder, du holder.}}`,
  'import.notify.organizer': `.input {$count :number}
.match $count
one {{{$count} begivenhed er en invitation, som du har svaret på.}}
* {{{$count} begivenheder er invitationer, som du har svaret på.}}`,
  'import.notify.yes': 'Serveren skriver selv til folk: Den ville invitere dine gæster igen og sende dine svar igen.',
  'import.notify.maybe': 'Serveren skriver måske selv til folk: Den ville invitere dine gæster igen og sende dine svar igen.',
  'import.notify.option': 'Lad serveren skrive til dem',
  'import.notify.hint': 'Ellers får ingen besked, hverken nu eller når du senere ændrer disse begivenheder.',
  'import.list': 'Hvad filen indeholder',
  'import.list.title.calendar': 'Begivenhed',
  'import.list.title.addressbook': 'Kontakt',
  'import.list.when': 'Hvornår',
  'import.list.outcome': 'Import',
  'import.outcome.new': 'Ny',
  'import.outcome.same': 'Findes allerede',
  'import.outcome.skip': 'Forbliver som på serveren',
  'import.outcome.update': 'Erstattes',
  'import.outcome.older': 'Erstattes af en ældre version',
  'import.outcome.copy': 'Kopieres',
  'import.outcome.kept': 'Erstattes aldrig',
  'import.more': 'Vis flere ({$count :number} tilbage)',
  'import.skipped': `.input {$count :number}
.match $count
one {{{$count} element i filen udelades}}
* {{{$count} elementer i filen udelades}}`,
  'import.skipped.line': 'Linje',
  'import.skipped.title': 'Element',
  'import.skipped.reason': 'Hvorfor',
  'import.skip.task': 'En opgave: Kun begivenheder importeres',
  'import.skip.journal': 'Et journalnotat: Kun begivenheder importeres',
  'import.skip.other': 'Hverken en begivenhed eller en kontakt',
  'import.skip.unreadable': 'Den kan ikke læses',
  'import.skip.incomplete.calendar': 'Den angiver ikke, hvornår den begynder',
  'import.skip.incomplete.addressbook': 'Den nævner ingen ved navn',
  'import.skip.message': 'Et svar eller en aflysning, ikke en begivenhed',
  'import.skip.old-format': 'Den er i vCalendar 1.0, et forældet format',
  'import.skip.repeated': 'Filen indeholder en senere version af den',
  'import.submit.calendar': `.input {$count :number}
.match $count
0 {{Intet at importere}}
one {{Importér {$count} begivenhed}}
* {{Importér {$count} begivenheder}}`,
  'import.submit.addressbook': `.input {$count :number}
.match $count
0 {{Intet at importere}}
one {{Importér {$count} kontakt}}
* {{Importér {$count} kontakter}}`,
  'import.writing': 'Importerer til {$name}…',
  'common.progress': '{$done :number} af {$total :number}',
  'common.stop': 'Stop',
  'common.stopping': 'Stopper…',
  'import.report.created.calendar': `.input {$count :number}
.match $count
0 {{Ingen nye begivenheder blev importeret til {$name}.}}
one {{{$count} ny begivenhed blev importeret til {$name}.}}
* {{{$count} nye begivenheder blev importeret til {$name}.}}`,
  'import.report.created.addressbook': `.input {$count :number}
.match $count
0 {{Ingen nye kontakter blev importeret til {$name}.}}
one {{{$count} ny kontakt blev importeret til {$name}.}}
* {{{$count} nye kontakter blev importeret til {$name}.}}`,
  'import.report.updated': `.input {$count :number}
.match $count
one {{{$count} blev erstattet.}}
* {{{$count} blev erstattet.}}`,
  'import.report.failed': `.input {$count :number}
.match $count
one {{{$count} kunne ikke importeres.}}
* {{{$count} kunne ikke importeres.}}`,
  'import.report.left': `.input {$count :number}
.match $count
one {{{$count} blev ikke forsøgt. Importér den samme fil igen for at fortsætte: Det, der allerede findes, genkendes.}}
* {{{$count} blev ikke forsøgt. Importér den samme fil igen for at fortsætte: Det, der allerede findes, genkendes.}}`,
  'import.ended.aborted': 'Du stoppede importen.',
  'import.ended.busy': 'Serveren tager ikke imod mere for øjeblikket.',
  'import.ended.full': 'Serveren har ikke mere plads til denne konto.',
  'import.failure.answer': 'Svar',
  'import.failure.changed': 'Den er ændret på serveren i mellemtiden og forbliver, som den er der',
  'import.failure.too-large': 'Den er større, end serveren accepterer',
  'import.failure.refused': 'Serveren afviste den',
  'import.failure.failed': 'Der opstod en fejl på serveren',

  'export.heading': 'Eksportér til en fil',
  'export.intro': 'En kalender bliver til én .ics-fil og en adressebog til én .vcf-fil, med alt, hvad de indeholder.',
  'export.which': 'Kalender eller adressebog',
  'export.save': 'Gem filen',
  'export.cancel': 'Annuller',
  'export.empty': 'Der er intet at eksportere i {$name}.',
  'export.unreadable': 'Intet blev eksporteret: Det, serveren indeholder, kan ikke læses.',
  'export.done': 'Eksporteret til {$file}.',
  'export.left': `.input {$count :number}
.match $count
one {{Eksporteret til {$file}, uden {$count} element, der ikke kan læses.}}
* {{Eksporteret til {$file}, uden {$count} elementer, der ikke kan læses.}}`,

  'preferences.heading': 'Indstillinger',
  'preferences.language': 'Sprog',
  'preferences.language.default': 'Standard ({$language})',
  'preferences.refresh': 'Opdater kalendere og kontakter',
  'preferences.refresh.every': `.input {$minutes :number}
.match $minutes
1 {{Hvert minut}}
60 {{Hver time}}
one {{Hvert {$minutes}. minut}}
* {{Hvert {$minutes}. minut}}`,
  'preferences.refresh.never': 'Kun når jeg beder om det',
  'preferences.shortcuts': 'Enkelte taster som genveje',
  'preferences.shortcuts.hint': 'Slå dem fra, hvis du dikterer til computeren eller ofte kommer til at trykke på en tast. Listen over dem er i menuen for din konto.',
  'preferences.reminders': 'Påmindelser om begivenheder',
  'preferences.reminders.page': 'På denne side',
  'preferences.reminders.system': 'På denne side og som meddelelser fra systemet',
  'preferences.reminders.none': 'Ingen',
  'preferences.reminders.hint': 'Påmindelser vises, så længe dette program er åbent.',
  'preferences.reminders.ask': 'Denne browser beder om din tilladelse, før den viser meddelelser.',
  'preferences.reminders.allow': 'Tillad meddelelser…',
  'preferences.reminders.denied':
    'Denne browser lader ikke dette websted vise meddelelser: Påmindelser vises kun på denne side. Måske kan du ændre det i dens indstillinger.',
  'preferences.reminders.unsupported': 'Denne browser kan ikke vise meddelelser for dette websted: Påmindelser vises kun på denne side.',
  'preferences.address': 'Din e-mailadresse',
  'preferences.address.hint': 'Den er dit navn i invitationer til dine begivenheder. Din server oplyser den ikke; den gemmes sammen med dine indstillinger.',
  'preferences.address.invalid': 'Dette er ikke en e-mailadresse: Den gemmes ikke.',
  'preferences.kept.server':
    'Din server gemmer disse indstillinger, visningsindstillingerne for kalenderen og kontakterne og valget af det, der vises: De følger dig til enhver browser, hvor du logger ind.',
  'preferences.kept.pending': 'De seneste ændringer kunne endnu ikke skrives til din server. Denne browser gemmer dem og skriver dem dertil senere.',
  'preferences.kept.browser': 'Din server gemmer ikke indstillinger. De bliver i denne browser og går tabt sammen med dens data.',
  'preferences.close': 'Luk',
  'shortcuts.heading': 'Tastaturgenveje',
  'shortcuts.key': 'Tast',
  'shortcuts.key.delete': 'Delete',
  'shortcuts.key.ctrl': 'Ctrl',
  'shortcuts.key.enter': 'Enter',
  'shortcuts.key.escape': 'Esc',
  'shortcuts.next': 'Næste kontakt',
  'shortcuts.previous': 'Forrige kontakt',
  'shortcuts.on': 'En enkelt tast gør det samme som knappen med det navn, så længe du ikke skriver i et felt eller en formular. Genvejene kan slås fra i indstillingerne.',
  'shortcuts.off': 'Genvejene er slået fra. De kan slås til i indstillingerne.',
  'shortcuts.tip': '{$label} ({$key})',
  'shortcuts.tip.key': 'Genvej: {$key}',

  'reminders.heading': 'Påmindelser',
  'reminders.news': 'Påmindelse: {$title}, {$when}',
  'reminders.now': 'nu',
  'reminders.show': 'Vis',
  'reminders.show.label': 'Vis {$title}',
  'reminders.dismiss': 'Afvis',
  'reminders.dismiss.label': 'Afvis påmindelsen om {$title}',
  'reminders.dismiss.all': 'Afvis alle',

  'sync.refresh': 'Opdater',
  'sync.refresh.hint': 'Spørg serveren, hvad der er ændret',
  'sync.progress': 'Opdaterer…',
  'sync.failed': 'Den seneste opdatering mislykkedes.',
  'sync.failed.some': 'Ikke opdateret: {$names}. Resten er ajour.',
  'sync.offline': 'Denne browser er offline.',
  'sync.offline.advice': 'Du kan læse det, den har gemt. Ændringer kan ikke gemmes, før forbindelsen er tilbage.',
  'sync.as-of': 'Det, du ser, er fra {$time}.',

  'calendar.label': 'Begivenheder',
  'calendar.side': 'Dato og kalendere',
  'calendar.picker': 'Vælg en dato',
  'calendar.untitled': 'Ingen titel',
  'calendar.all-day': 'Hele dagen',
  'calendar.timed': 'Med klokkeslæt',
  'calendar.time': 'Klokkeslæt',
  'calendar.empty': 'Ingen begivenheder på disse dage.',
  'calendar.previous-month': 'Forrige måned',
  'calendar.next-month': 'Næste måned',
  'calendar.more': '{$count :number} mere',
  'calendar.count': `.input {$count :number}
.match $count
one {{{$count} begivenhed}}
* {{{$count} begivenheder}}`,
  'calendar.place.keys': 'Alt og piletasterne flytter den; Alt, Skift og piletasterne ændrer dens slutning',
  'calendar.place.confirm': 'Enter for at bekræfte, Escape for at annullere',
  'calendar.place.cancelled': 'Ikke flyttet',
  'calendar.place.fixed': 'Denne begivenhed kan ikke flyttes',
  'calendar.earlier': 'Tidligere',
  'calendar.later': 'Senere',
  'calendar.today': 'I dag',
  'calendar.move': 'Datoer',
  'calendar.view': 'Visning',
  'calendar.view.month': 'Måned',
  'calendar.view.weeks': 'Uger',
  'calendar.view.week': 'Uge',
  'calendar.view.day': 'Dag',
  'calendar.view.agenda': 'Liste',
  'calendar.loading': 'Indlæser begivenheder…',
  'calendar.search': 'Søg i begivenheder',
  'calendar.search.found': `.input {$count :number}
.match $count
0 {{Ingen begivenhed fundet}}
one {{{$count} begivenhed fundet}}
* {{{$count} begivenheder fundet}}`,
  'calendar.search.none': 'Ingen begivenhed i de viste kalendere indeholder alle disse ord.',
  'calendar.search.coming': 'Kommende',
  'calendar.search.past': 'Tidligere',
  'calendar.search.more': 'Vis flere ({$count :number} tilbage)',
  'calendar.search.back': 'Tilbage til kalenderen',
  'calendar.search.export': 'Eksportér disse begivenheder',
  'calendar.search.export.hint': 'Gem de fundne begivenheder i en fil',
  'calendar.search.show': 'Vis i kalenderen',
  'calendar.unreadable': `.input {$count :number}
.match $count
one {{{$count} begivenhed i {$name} kan ikke læses og vises ikke.}}
* {{{$count} begivenheder i {$name} kan ikke læses og vises ikke.}}`,
  'calendar.zone': 'Klokkeslæt i {$zone}',
  'calendar.options': 'Visningsindstillinger',
  'calendar.option.zone': 'Tidszone',
  'calendar.option.zone.default': 'Standard ({$zone})',
  'calendar.option.weeks': 'Antal uger i visningen af flere uger',
  'calendar.option.first-day': 'Ugen begynder med',
  'calendar.option.as-region': 'Som i dit område ({$value})',
  'calendar.option.weekend': 'Weekend',
  'calendar.option.hours': 'Arbejdstid',
  'calendar.option.hours.from': 'Fra',
  'calendar.option.hours.to': 'Til',
  'calendar.option.clock': 'Ur',
  'calendar.option.background': 'Kalendere i baggrunden',
  'calendar.option.background.hint': 'Deres begivenheder er blegere, viger, når en dag er fuld, og har ingen påmindelser.',
  'calendar.option.clock.h12': '12 timer',
  'calendar.option.clock.h23': '24 timer',
  'calendar.note.repeats': 'gentages',
  'calendar.note.tentative': 'foreløbig',
  'calendar.note.cancelled': 'aflyst',
  'calendar.note.declined': 'du har sagt nej',
  'calendar.note.perhaps': 'du kommer måske',
  'calendar.note.unanswered': 'venter på dit svar',
  'calendar.note.free': 'gør dig ikke optaget',
  'calendar.birthdays': 'Fødselsdage',
  'calendar.birthday': '{$name} ({$age :number})',
  'calendar.issue.unknown-zone': 'Dens tidszone er ukendt: Det viste klokkeslæt kan være forkert.',
  'calendar.issue.rule': 'Dens gentagelse kunne ikke læses: Kun den første dato vises.',
  'calendar.issue.incomplete': 'Den gentages for ofte: Nogle af datoerne vises ikke.',
  'calendar.issue.end': 'Dens slutning kunne ikke læses: Kun starten vises.',
  'calendar.issue.same-uid': 'Andre begivenheder med samme identifikator vises ikke.',

  'event-view.loading': 'Indlæser…',
  'event-view.missing': 'Denne begivenhed er ændret eller slettet. Luk vinduet for at se kalenderen, som den er nu.',
  'event-view.close': 'Luk',
  'event-view.when': 'Hvornår',
  'event-view.own-zone': 'Angivet i tidszonen {$zone}',
  'event-view.repeats': 'Gentages',
  'event-view.calendar': 'Kalender',
  'event-view.status': 'Status',
  'event-view.location': 'Sted',
  'event-view.conference': 'Møde',
  'event-view.url': 'Web',
  'event-view.organizer': 'Arrangør',
  'event-view.attendees': 'Deltagere',
  'event-view.attendee': '{$name}: {$answer}',
  'event-view.attendee.optional': '{$name} (valgfri): {$answer}',
  'event-view.add-contact': 'Føj {$name} til kontakterne',
  'event-view.attendee.unreached': 'Serveren kunne ikke levere invitationen.',
  'event-view.unsent':
    'Din server skriver ikke til nogen: De inviterede får besked om denne begivenhed og ændringer i den af dig. Vedhæft invitationen til en besked: Den, der modtager den, åbner den vedhæftede fil for at føje begivenheden til en kalender.',
  'event-view.unsent.save': 'Gem invitationen',
  'event-view.unsent.write': 'Skriv til dem',
  'event-view.answer.accepted': 'sagt ja',
  'event-view.answer.declined': 'sagt nej',
  'event-view.answer.tentative': 'måske',
  'event-view.answer.delegated': 'overdraget til en anden',
  'event-view.answer.none': 'intet svar endnu',
  'event-view.alarms': 'Påmindelser',
  'event-view.description': 'Beskrivelse',
  'event-view.attachments': 'Vedhæftede filer',
  'event-view.attachment.inside': '{$name}, i selve begivenheden',
  'event-view.attachment.unnamed': 'En fil i selve begivenheden',
  'event-view.categories': 'Kategorier',
  'event-view.private': 'Markeret som privat',
  'event-view.confidential': 'Markeret som fortrolig',

  'event.new': 'Ny begivenhed',
  'event.edit': 'Rediger',
  'event.duplicate': 'Duplikér',
  'event.move': 'Flyt til…',
  'event.move.hint': 'Flyt denne begivenhed til en anden kalender',
  'event.delete': 'Slet',
  'event.export': 'Eksportér',
  'event.export.hint': 'Gem denne begivenhed i en fil',
  'event.actions': 'Hvad du kan gøre med denne begivenhed',
  'event.card.back': 'Tilbage til begivenheden',
  'event.card.open': 'Åbn i Kontakter',
  'event.back': 'Tilbage',
  'event.scope.this': 'Kun denne forekomst',
  'event.scope.following': 'Denne forekomst og de følgende',
  'event.scope.all': 'Alle forekomster',
  'event.edit.question': '{$name} gentages. Hvad vil du redigere?',
  'event.duplicate.question': '{$name} gentages. Hvad vil du duplikere?',
  'event.duplicate.this': 'Kun denne forekomst',
  'event.duplicate.all': 'Hele serien',
  'event.delete.question': 'Vil du slette {$name} fra {$calendar}? Den slettes på serveren, for alle enheder og programmer, der bruger denne kalender.',
  'event.delete.which': 'Hvad skal slettes',
  'event.delete.confirm': 'Slet',
  'event.delete.cancel': 'Behold',
  'event.delete.reply': 'Fortæl arrangøren, {$people}, at du siger nej',
  'event.delete.changed': 'Denne begivenhed er ændret et andet sted i mellemtiden, så intet blev slettet. Se på den, og slet den igen, hvis du stadig vil.',
  'event.deleted': '{$name} blev slettet.',
  'event.deleted.this': 'Én forekomst af {$name} blev slettet.',
  'event.deleted.following': '{$name} blev slettet fra og med den forekomst.',
  'event.move.question':
    'Vil du flytte {$name} fra {$calendar} til en anden kalender? Den flyttes på serveren, for alle enheder og programmer, der bruger disse kalendere.',
  'event.move.all': 'Den gentages: Alle forekomster flyttes.',
  'event.move.target': 'Kalender',
  'event.move.confirm': 'Flyt',
  'event.move.cancel': 'Behold den her',
  'event.move.changed': 'Denne begivenhed er ændret et andet sted i mellemtiden, så intet blev flyttet. Se på den, og flyt den igen, hvis du stadig vil.',
  'event.move.gone': 'Denne begivenhed er slettet et andet sted i mellemtiden: Der var intet at flytte.',
  'event.move.copied': '{$name} blev kopieret til {$target}, men kunne ikke fjernes fra {$calendar}: Begge kalendere indeholder den nu.',
  'event.move.refused': '{$target} afviste denne begivenhed, måske fordi den allerede indeholder den. Intet blev flyttet.',
  'event.moved': '{$name} blev flyttet til {$calendar}.',
  'event.moved.hidden': '{$name} blev flyttet til {$calendar}, som ikke vises.',
  'event.place.question': 'Vil du ændre {$name} til {$when}?',
  'event.place.repeats': 'Den gentages. De andre forekomster, du vælger, ændres lige så meget som denne.',
  'event.place.drops': `.input {$count :number}
.match $count
one {{Sletter {$count} forekomst, der var ændret for sig: Den passer ikke i den nye gentagelse.}}
* {{Sletter {$count} forekomster, der var ændret for sig: De passer ikke i den nye gentagelse.}}`,
  'event.place.partial':
    'Forekomsterne fra og med denne blev ændret, men serveren oplyste ikke, om den afsluttede den tidligere serie før dem: Nogle findes måske to gange. Ændr dem igen for at gøre det færdigt.',
  'event.place.confirm': 'Ændr',
  'event.place.cancel': 'Lad den være, som den var',
  'event.place.busy': 'Den seneste ændring er stadig ved at blive gemt. Prøv igen om et øjeblik.',
  'event.place.organizer': 'Kun arrangøren kan ændre, hvornår {$name} finder sted.',
  'event.place.changed': 'Denne begivenhed er ændret et andet sted i mellemtiden, så den er ladt, som den er nu. Se på den, og ændr den igen, hvis du stadig vil.',
  'event.placed': '{$name} finder nu sted {$when}.',
  'event.placed.this': 'Denne forekomst af {$name} finder nu sted {$when}.',
  'event.placed.following': '{$name} blev ændret fra og med denne forekomst, som nu finder sted {$when}.',
  'event.placed.all': 'Alle forekomster af {$name} blev ændret. Denne finder nu sted {$when}.',
  'event.created': 'Begivenheden blev oprettet i {$calendar}.',
  'event.created.hidden': 'Begivenheden blev oprettet i {$calendar}, som ikke vises.',
  'event.saved': 'Begivenheden blev gemt.',
  'event.saved.merged': 'Begivenheden blev gemt med de ændringer, der er foretaget et andet sted i mellemtiden.',
  'event.saved.stale': 'Begivenheden blev gemt, men kunne endnu ikke læses igen fra serveren: Den næste opdatering viser den, som den er der.',
  'event.refused.missing': 'Denne begivenhed er ændret eller slettet. Kalenderen viser den, som den er nu.',
  'event.refused.read-only': 'Denne kalender er skrivebeskyttet.',
  'event.refused.stale': 'Denne begivenhed læses igen fra serveren. Prøv igen om et øjeblik.',
  'event.refused.unreadable': 'Denne begivenhed kan ikke læses, så den kan ikke ændres.',
  'event.refused.foreign': 'Denne begivenhed er gemt sammen med noget andet, f.eks. en opgave, som dette program ikke må skrive. Den kan ikke ændres her.',

  'scheduling.asking': 'Spørger serveren, om den giver andre besked om denne ændring…',
  'scheduling.organizer.yes': 'Serveren giver selv de inviterede besked: {$people}.',
  'scheduling.organizer.maybe': 'Serveren giver måske selv de inviterede besked: {$people}.',
  'scheduling.organizer.no': 'Serveren giver ingen besked: {$people} hører kun om denne ændring, hvis du fortæller det.',
  'scheduling.attendee.yes': 'Serveren sender dit svar til arrangøren, {$people}.',
  'scheduling.attendee.maybe': 'Serveren sender måske dit svar til arrangøren, {$people}.',
  'scheduling.attendee.no': 'Serveren giver ingen besked: Arrangøren, {$people}, kender kun dit svar, hvis du selv giver det.',

  'event-editor.heading.new': 'Ny begivenhed',
  'event-editor.heading.edit': 'Rediger {$name}',
  'event-editor.heading.copy': 'Kopi af {$name}',
  'event-editor.scope.this': 'Kun forekomsten den {$date}',
  'event-editor.scope.following': 'Forekomsten den {$date} og de følgende',
  'event-editor.scope.all': 'Alle forekomster',
  'event-editor.copy.invites-nobody': 'Kopien inviterer ingen.',
  'event-editor.calendar': 'Kalender',
  'event-editor.title': 'Titel',
  'event-editor.answer': 'Dit svar',
  'event-editor.answer.hint': 'Du er inviteret: De andre felter er arrangørens.',
  'event-editor.start-date': 'Startdato',
  'event-editor.start-time': 'Starttidspunkt',
  'event-editor.end-date': 'Slutdato',
  'event-editor.end-time': 'Sluttidspunkt',
  'event-editor.first-day': 'Første dag',
  'event-editor.last-day': 'Sidste dag',
  'event-editor.zone': 'Tidszone',
  'event-editor.zone.end': 'Slutningens tidszone',
  'event-editor.zone.floating': 'Ingen: samme klokkeslæt overalt',
  'event-editor.zone.apart': 'Den slutter i en anden tidszone',
  'event-editor.zone.here': 'I {$zone}: {$when}',
  'event-editor.clashes': `.input {$others :number}
.match $others
0 {{Samtidig: {$events}}}
one {{Samtidig: {$events} og én mere}}
* {{Samtidig: {$events} og {$others} mere}}`,

  'event-view.busy-only': 'Denne kalender deler, hvornår ejeren er optaget, og ikke med hvad.',

  'availability.open': 'Ledige tider…',
  'availability.open.hint': 'Opstil de tider, hvor du er ledig, som en tekst til at indsætte i en besked',
  'availability.heading': 'Mine ledige tider',
  'availability.hint': 'Det, disse kalendere lader stå åbent: {$calendars}. Teksten nævner ingen begivenheder.',
  'availability.no-calendar': 'Ingen af dine kalendere vises: Der er intet at afgøre det ud fra.',
  'availability.days': 'Antal dage',
  'availability.weekends': 'Også weekender',
  'availability.least': 'Af mindst',
  'availability.text': 'Tekst til kopiering',
  'availability.line': '{$day}: {$times}',
  'availability.line.none': '{$day}: ikke ledig',
  'availability.zone': '(tidszone: {$zone})',
  'availability.copy': 'Kopiér',
  'availability.copied': 'Teksten er kopieret.',
  'availability.selected': 'Browseren tillod ikke, at teksten blev kopieret. Den er markeret: Kopiér den med tastaturet.',

  'event-editor.repeat': 'Gentagelse',
  'event-editor.repeat.frequency': 'Gentages',
  'event-editor.repeat.none': 'Gentages ikke',
  'event-editor.repeat.DAILY': 'Dagligt',
  'event-editor.repeat.WEEKLY': 'Ugentligt',
  'event-editor.repeat.MONTHLY': 'Månedligt',
  'event-editor.repeat.YEARLY': 'Årligt',
  'event-editor.repeat.custom': 'Efter en særlig regel',
  'event-editor.repeat.custom.kept':
    'Denne formular tilbyder ikke den regel, som begivenheden gentages efter. Den bevares, medmindre du vælger en anden gentagelse.',
  'event-editor.repeat.interval.DAILY': 'Med hvor mange dages mellemrum',
  'event-editor.repeat.interval.WEEKLY': 'Med hvor mange ugers mellemrum',
  'event-editor.repeat.interval.MONTHLY': 'Med hvor mange måneders mellemrum',
  'event-editor.repeat.interval.YEARLY': 'Med hvor mange års mellemrum',
  'event-editor.repeat.weekdays': 'På disse dage',
  'event-editor.repeat.on': 'På',
  'event-editor.repeat.on.day': 'Dag {$day :number} i måneden',
  'event-editor.repeat.on.date': 'Den samme dato',
  'event-editor.repeat.on.weekday': `.input {$ordinal :number}
.match $ordinal
1 {{Den første {$weekday} i måneden}}
2 {{Den anden {$weekday} i måneden}}
3 {{Den tredje {$weekday} i måneden}}
* {{Den fjerde {$weekday} i måneden}}`,
  'event-editor.repeat.on.last-weekday': 'Den sidste {$weekday} i måneden',
  'event-editor.repeat.on.last-day': 'Månedens sidste dag',
  'event-editor.repeat.end': 'Slutter',
  'event-editor.repeat.end.never': 'Aldrig',
  'event-editor.repeat.end.until': 'På en dato',
  'event-editor.repeat.end.count': 'Efter et antal gange',
  'event-editor.repeat.until': 'Til og med',
  'event-editor.repeat.count': 'Antal gange',
  'event-editor.alarm': 'Påmindelse {$position :number}',
  'event-editor.alarm.amount': 'Hvor lang tid',
  'event-editor.alarm.unit': 'Enhed',
  'event-editor.alarm.relation': 'Hvornår',
  'event-editor.alarm.unit.minutes': 'minutter',
  'event-editor.alarm.unit.hours': 'timer',
  'event-editor.alarm.unit.days': 'dage',
  'event-editor.alarm.unit.weeks': 'uger',
  'event-editor.alarm.relation.before-start': 'før begyndelsen',
  'event-editor.alarm.relation.after-start': 'efter begyndelsen',
  'event-editor.alarm.relation.before-end': 'før slutningen',
  'event-editor.alarm.relation.after-end': 'efter slutningen',
  'event-editor.alarm.add': 'Tilføj en påmindelse',
  'event-editor.alarm.remove': 'Fjern påmindelse {$position :number}',
  'event-editor.conference': 'Link til et onlinemøde',
  'event-editor.url': 'Webadresse',
  'event-editor.more': 'Flere felter',
  'event-editor.category': 'Ny kategori',
  'event-editor.category.add': 'Tilføj',
  'event-editor.category.remove': 'Fjern kategorien {$name}',
  'event-editor.person': 'Invitér',
  'event-editor.person.hint': 'Et navn eller en gruppe fra dine kontakter eller en e-mailadresse.',
  'event-editor.person.add': 'Tilføj',
  'event-editor.person.remove': 'Fjern {$name}',
  'event-editor.person.role': 'Deltagelse',
  'event-editor.person.answer': 'Svar',
  'event-editor.person.group': `.input {$count :number}
.match $count
one {{gruppe, {$count} person}}
* {{gruppe, {$count} personer}}`,
  'event-editor.person.found': `.input {$count :number}
.match $count
0 {{Ingen fundet. En person, der ikke er i dine kontakter, kan inviteres med en hel e-mailadresse.}}
one {{{$count} fundet.}}
* {{{$count} fundet.}}`,
  'event-editor.person.found.first': '{$count} fundet; her er de første {$shown}. Skriv mere for at finde de andre.',
  'event-editor.person.unknown': 'Ingen af det navn i dine kontakter, og det er ikke en e-mailadresse.',
  'event-editor.person.as': 'Du inviterer som {$address}.',
  'event-editor.person.again': 'Den finder sted på et andet tidspunkt: Svarene gjaldt det tidligere, og alle bliver spurgt igen.',
  'event-editor.person.busy': 'Optaget på dette tidspunkt: {$people}.',
  'event-editor.person.free': 'Ledig på dette tidspunkt: {$people}.',
  'event-editor.person.not-yours':
    '{$name} arrangerer denne begivenhed, og kun arrangøren inviterer. Hvis det er dig, så angiv din e-mailadresse i indstillingerne.',
  'event-editor.own-address.missing': 'Invitationer kræver en e-mailadresse fra dig, som folk svarer til.',
  'event-editor.role.required': 'nødvendig',
  'event-editor.role.optional': 'valgfri',
  'event-editor.role.chair': 'leder',
  'event-editor.role.informed': 'til orientering',
  'event-editor.busy': 'Vis mig som',
  'event-editor.busy.busy': 'Optaget',
  'event-editor.busy.free': 'Ledig',
  'event-editor.status.none': 'Ikke angivet',
  'event-editor.status.CONFIRMED': 'Bekræftet',
  'event-editor.status.TENTATIVE': 'Foreløbig',
  'event-editor.status.CANCELLED': 'Aflyst',
  'event-editor.privacy': 'Fortrolighed',
  'event-editor.privacy.PUBLIC': 'Offentlig',
  'event-editor.privacy.PRIVATE': 'Privat',
  'event-editor.privacy.CONFIDENTIAL': 'Fortrolig',
  'event-editor.color': 'Farve',
  'event-editor.color.none': 'Kalenderens',
  'event-editor.color.crimson': 'Karminrød',
  'event-editor.color.orange': 'Orange',
  'event-editor.color.gold': 'Guld',
  'event-editor.color.green': 'Grøn',
  'event-editor.color.teal': 'Blågrøn',
  'event-editor.color.skyblue': 'Himmelblå',
  'event-editor.color.royalblue': 'Kongeblå',
  'event-editor.color.navy': 'Marineblå',
  'event-editor.color.purple': 'Lilla',
  'event-editor.color.hotpink': 'Lyserød',
  'event-editor.color.sienna': 'Brun',
  'event-editor.color.gray': 'Grå',
  'event-editor.problem.date': 'Angiv en hel dato.',
  'event-editor.problem.time': 'Angiv et helt klokkeslæt.',
  'event-editor.problem.number': 'Angiv et helt tal, højst 9999.',
  'event-editor.problem.end': 'Begivenheden slutter, før den begynder.',
  'event-editor.problem.until': 'Gentagelsen slutter, før begivenheden begynder.',
  'event-editor.error': 'Begivenheden blev ikke gemt.',
  'event-editor.error.too-large': 'Begivenheden blev ikke gemt: Den er større, end denne kalender accepterer.',
  'event-editor.error.changing': 'Begivenheden blev ikke gemt: Den bliver ved med at ændre sig på serveren. Prøv igen om et øjeblik.',
  'event-editor.error.forbidden': 'Begivenheden blev ikke gemt: Denne konto må ikke ændre denne kalender eller denne begivenhed.',
  'event-editor.error.unauthorized': 'Begivenheden blev ikke gemt. Log ind igen, og gem så: Dine ændringer er bevaret.',
  'event-editor.error.partial':
    'Forekomsterne fra og med denne blev gemt, men serveren oplyste ikke, om den afsluttede den tidligere serie før dem: Nogle findes måske to gange. Gem igen for at gøre ændringen færdig.',
  'event-editor.discard.question': 'Vil du kassere dine ændringer af denne begivenhed?',
  'event-editor.conflict.heading': 'Denne begivenhed er ændret et andet sted',
  'event-editor.conflict.nothing': 'intet',
  'event-editor.deleted.heading': 'Denne begivenhed er slettet et andet sted',
  'event-editor.gone.heading': 'Denne forekomst findes ikke mere',
  'event-editor.gone.explanation':
    'Mens du redigerede, blev den slettet et andet sted, eller også blev det ændret, hvordan begivenheden gentages. Behold din version som en selvstændig begivenhed, eller kassér den.',
  'event-editor.gone.keep': 'Behold som ny begivenhed',
  'event-editor.drops.heading': 'Nogle forekomster ville gå tabt',
  'event-editor.drops.explanation': `.input {$count :number}
.match $count
one {{{$count} forekomst var ændret for sig og passer ikke i den nye gentagelse. Den slettes, når du gemmer.}}
* {{{$count} forekomster var ændret for sig og passer ikke i den nye gentagelse. De slettes, når du gemmer.}}`,
  'event-editor.drops.confirm': 'Gem alligevel',

  'alarm.at-start': 'Ved begyndelsen',
  'alarm.before-start': '{$duration} før begyndelsen',
  'alarm.after-start': '{$duration} efter begyndelsen',
  'alarm.at-end': 'Ved slutningen',
  'alarm.before-end': '{$duration} før slutningen',
  'alarm.after-end': '{$duration} efter slutningen',

  'recurrence.daily': `.input {$interval :number}
.match $interval
1 {{Hver dag}}
one {{Hver {$interval}. dag}}
* {{Hver {$interval}. dag}}`,
  'recurrence.weekly': `.input {$interval :number}
.match $interval
1 {{Hver uge}}
one {{Hver {$interval}. uge}}
* {{Hver {$interval}. uge}}`,
  'recurrence.weekly-on': `.input {$interval :number}
.match $interval
1 {{Hver uge: {$days}}}
one {{Hver {$interval}. uge: {$days}}}
* {{Hver {$interval}. uge: {$days}}}`,
  'recurrence.monthly': `.input {$interval :number}
.match $interval
1 {{Hver måned}}
one {{Hver {$interval}. måned}}
* {{Hver {$interval}. måned}}`,
  'recurrence.monthly-day': `.input {$interval :number}
.match $interval
1 {{Hver måned, på dag {$day :number}}}
one {{Hver {$interval}. måned, på dag {$day :number}}}
* {{Hver {$interval}. måned, på dag {$day :number}}}`,
  'recurrence.monthly-last-day': `.input {$interval :number}
.match $interval
1 {{Hver måned, på den sidste dag}}
one {{Hver {$interval}. måned, på den sidste dag}}
* {{Hver {$interval}. måned, på den sidste dag}}`,
  'recurrence.monthly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.match $interval $ordinal
1 1 {{Hver måned, den første {$weekday}}}
1 2 {{Hver måned, den anden {$weekday}}}
1 3 {{Hver måned, den tredje {$weekday}}}
1 4 {{Hver måned, den fjerde {$weekday}}}
1 5 {{Hver måned, den femte {$weekday}, når der er en}}
1 -1 {{Hver måned, den sidste {$weekday}}}
* 1 {{Hver {$interval}. måned, den første {$weekday}}}
* 2 {{Hver {$interval}. måned, den anden {$weekday}}}
* 3 {{Hver {$interval}. måned, den tredje {$weekday}}}
* 4 {{Hver {$interval}. måned, den fjerde {$weekday}}}
* 5 {{Hver {$interval}. måned, den femte {$weekday}, når der er en}}
* -1 {{Hver {$interval}. måned, den sidste {$weekday}}}
* * {{Hver {$interval}. måned, på en {$weekday}}}`,
  'recurrence.yearly': `.input {$interval :number}
.match $interval
1 {{Hvert år}}
one {{Hvert {$interval}. år}}
* {{Hvert {$interval}. år}}`,
  'recurrence.yearly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.match $interval $ordinal
1 1 {{Hvert år, den første {$weekday} i {$month}}}
1 2 {{Hvert år, den anden {$weekday} i {$month}}}
1 3 {{Hvert år, den tredje {$weekday} i {$month}}}
1 4 {{Hvert år, den fjerde {$weekday} i {$month}}}
1 5 {{Hvert år, den femte {$weekday} i {$month}, når der er en}}
1 -1 {{Hvert år, den sidste {$weekday} i {$month}}}
* 1 {{Hvert {$interval}. år, den første {$weekday} i {$month}}}
* 2 {{Hvert {$interval}. år, den anden {$weekday} i {$month}}}
* 3 {{Hvert {$interval}. år, den tredje {$weekday} i {$month}}}
* 4 {{Hvert {$interval}. år, den fjerde {$weekday} i {$month}}}
* 5 {{Hvert {$interval}. år, den femte {$weekday} i {$month}, når der er en}}
* -1 {{Hvert {$interval}. år, den sidste {$weekday} i {$month}}}
* * {{Hvert {$interval}. år, på en {$weekday} i {$month}}}`,
  'recurrence.other': 'Særlig regel: Datoerne står i kalenderen',
  'recurrence.until': 'Til og med {$date}',
  'recurrence.times': `.input {$count :number}
.match $count
one {{{$count} gang}}
* {{{$count} gange}}`,

  'contacts.search': 'Søg i kontakter',
  'contacts.group': 'Gruppe',
  'contacts.group.all': 'Alle kontakter',
  'contacts.group.hint': 'Vis kun medlemmerne af én gruppe',
  'contacts.group.option': '{$name} ({$size :number})',
  'contacts.options': 'Visningsindstillinger',
  'contacts.name-order': 'Vis navne',
  'contacts.name-order.formatted': 'Som skrevet i kontakten',
  'contacts.name-order.given-first': 'Fornavn først',
  'contacts.name-order.family-first': 'Efternavn først',
  'contacts.sort-by': 'Sortér efter',
  'contacts.sort-by.family': 'Efternavn',
  'contacts.sort-by.given': 'Fornavn',
  'contacts.sort-by.display': 'Vist navn',
  'contacts.group-by-company': 'Gruppér efter firma',
  'contacts.back': 'Tilbage til listen',
  'contacts.new': 'Ny kontakt',
  'contacts.new.address-book': 'Den nye kontakts adressebog',
  'contacts.edit': 'Rediger',
  'contacts.delete': 'Slet',
  'contacts.export': 'Eksportér',
  'contacts.export.hint': 'Gem denne kontakt i en fil',
  'contacts.export-list': 'Eksportér disse kontakter',
  'contacts.export-list.hint': 'Gem kontakterne på denne liste i en fil',
  'contacts.duplicates': 'Dubletter…',
  'contacts.duplicates.hint': 'Find de kontakter, der er der to gange, for at flette dem',
  'contacts.delete.question': 'Vil du slette {$name} fra {$book}? Kontakten slettes på serveren, for alle enheder og programmer, der bruger denne adressebog.',
  'contacts.delete.confirm': 'Slet',
  'contacts.delete.cancel': 'Behold',
  'contacts.delete.changed': 'Denne kontakt er ændret et andet sted i mellemtiden, så intet blev slettet. Se på den, og slet den igen, hvis du stadig vil.',
  'contacts.deleted': '{$name} blev slettet.',
  'contacts.move': 'Flyt til…',
  'contacts.move.hint': 'Flyt denne kontakt til en anden adressebog',
  'contacts.move.question':
    'Vil du flytte {$name} fra {$book} til en anden adressebog? Kontakten flyttes på serveren, for alle enheder og programmer, der bruger disse adressebøger.',
  'contacts.move.target': 'Adressebog',
  'contacts.move.groups': `.input {$count :number}
.match $count
one {{Den forlader gruppen {$groups}, som hører til {$book}.}}
* {{Den forlader grupperne {$groups}, som hører til {$book}.}}`,
  'contacts.move.confirm': 'Flyt',
  'contacts.move.cancel': 'Behold den her',
  'contacts.move.changed': 'Denne kontakt er ændret et andet sted i mellemtiden, så intet blev flyttet. Se på den, og flyt den igen, hvis du stadig vil.',
  'contacts.move.gone': 'Denne kontakt er slettet et andet sted i mellemtiden: Der var intet at flytte.',
  'contacts.move.copied': '{$name} blev kopieret til {$target}, men kunne ikke fjernes fra {$book}: Begge adressebøger indeholder nu kontakten.',
  'contacts.move.refused': '{$target} afviste denne kontakt, måske fordi den allerede indeholder den. Intet blev flyttet.',
  'contacts.groups': 'Grupper…',
  'contacts.groups.hint': 'Grupper, som denne kontakt hører til',
  'contacts.new-event.hint': 'Inviter denne kontakt til en ny begivenhed',
  'contacts.groups.heading': 'Grupper for {$name}',
  'contacts.groups.none': 'Der er endnu ingen grupper.',
  'contacts.groups.new': 'Ny gruppe',
  'contacts.groups.save': 'Gem',
  'contacts.groups.cancel': 'Annuller',
  'contacts.groups.saved': 'Grupperne for {$name} blev gemt.',
  'contacts.groups.remove': 'Fjern fra {$group}',
  'contacts.groups.removed': '{$name} blev fjernet fra {$group}.',
  'contacts.gone': 'Denne kontakt er slettet et andet sted i mellemtiden.',
  'contacts.moved': '{$name} blev flyttet til {$book}.',
  'contacts.moved.hidden': '{$name} blev flyttet til {$book}, som ikke vises på listen.',
  'contacts.several': 'Vælg flere kontakter',
  'contacts.several.count': 'Valgt: {$count :number}',
  'contacts.several.all': 'Vælg alle',
  'contacts.several.end': 'Afslut valg',
  'contacts.several.none': 'Sæt flueben ved kontakter på listen: så står her, hvad der kan gøres med dem.',
  'contacts.several.read-only': 'I en adressebog, som du kun må læse, så de kun kan eksporteres: {$count :number}',
  'contacts.several.delete': 'Slet de valgte kontakter ({$count :number})? De slettes på serveren, for alle enheder og programmer, der bruger deres adressebog.',
  'contacts.several.move': 'Flyt de valgte kontakter ({$count :number}) til en anden adressebog. De flyttes på serveren, for alle enheder og programmer, der bruger disse adressebøger.',
  'contacts.several.move.groups': 'De forlader disse grupper, som hører til deres nuværende adressebog: {$groups}',
  'contacts.several.groups': 'Grupper for de valgte kontakter ({$count :number})',
  'contacts.several.deleted': 'Slettede kontakter: {$count :number}',
  'contacts.several.moved': 'Kontakter flyttet til {$book}: {$count :number}',
  'contacts.several.saved': 'Kontakter, hvis grupper blev gemt: {$count :number}',
  'contacts.several.left': 'Ikke gjort, og stadig valgt:',
  'contacts.several.left.changed': 'Ændret et andet sted i mellemtiden: {$names}',
  'contacts.several.left.missing': 'Findes ikke længere: {$names}',
  'contacts.several.left.read-only': 'I en adressebog, som du kun må læse: {$names}',
  'contacts.several.left.stale': 'Læses igen fra serveren, prøv igen om et øjeblik: {$names}',
  'contacts.several.left.copied': 'Kopieret, men ikke fjernet fra den tidligere adressebog: {$names}',
  'contacts.several.left.refused': 'Afvist af serveren: {$names}',
  'contacts.several.untried': 'Ikke forsøgt: {$count :number}',
  'contacts.saved': 'Gemt.',
  'contacts.saved.merged': 'Gemt. Ændringer foretaget andre steder i mellemtiden blev flettet med dine.',
  'contacts.saved.stale': 'Gemt. Kontakten bliver læst igen fra serveren.',

  'duplicates.question': 'Er det den samme person?',
  'duplicates.position': 'Par {$at :number} af {$count :number}',
  'duplicates.reason.card': 'Kopier af én kontakt',
  'duplicates.reason.name': 'Samme navn: {$text}',
  'duplicates.reason.email': 'Samme e-mailadresse: {$text}',
  'duplicates.reason.phone': 'Samme telefonnummer: {$text}',
  'duplicates.merge': 'Flet…',
  'duplicates.distinct': 'Ikke samme person',
  'duplicates.distinct.done': 'Dette par bliver ikke foreslået igen.',
  'duplicates.previous': 'Forrige par',
  'duplicates.next': 'Næste par',
  'duplicates.none': 'Ingen kontakter ligner to udgaver af samme person.',
  'duplicates.none.scope': 'Der søges kun i de adressebøger, der vises, og som du må ændre.',
  'duplicates.set-aside': `.input {$count :number}
.match $count
one {{Ét par er lagt til side som to forskellige personer.}}
* {{{$count} par er lagt til side som forskellige personer.}}`,
  'duplicates.propose-again': 'Foreslå igen',
  'duplicates.merge.heading': 'Flet to kontakter til én',
  'duplicates.merge.explanation':
    'Én kontakt bevares med det, begge indeholder. Den anden slettes på serveren, for alle enheder og programmer, der bruger dens adressebog.',
  'duplicates.merge.book': 'Adressebog for den kontakt, der bevares',
  'duplicates.merge.lost': 'Går tabt med den slettede kontakt, fordi den bevarede ikke også kan rumme det: {$properties}.',
  'duplicates.merge.preview': 'Kontakten, som den bliver',
  'duplicates.merge.confirm': 'Flet',
  'duplicates.merge.cancel': 'Annuller',
  'duplicates.merged': 'De to kontakter er nu én: {$name}.',
  'duplicates.changed': 'En af de to er ændret eller slettet et andet sted i mellemtiden, så intet blev flettet. Se på dem, og flet dem igen, hvis du stadig vil.',
  'duplicates.both': 'Den flettede kontakt blev gemt, men den anden kunne ikke slettes: Begge findes. Flet dem igen for at gøre det færdigt.',
  'duplicates.both.changed':
    'Den flettede kontakt blev gemt, men den anden er ændret et andet sted i mellemtiden, så den blev ikke slettet. Se på begge, og flet dem igen.',

  'editor.heading.new': 'Ny kontakt',
  'editor.heading.edit': 'Rediger {$name}',
  'editor.loading': 'Indlæser kontakten…',
  'editor.refused.missing': 'Denne kontakt er ikke længere i adressebogen.',
  'editor.refused.read-only': 'Denne adressebog er skrivebeskyttet.',
  'editor.refused.stale': 'Denne kontakt læses igen fra serveren. Prøv igen om et øjeblik.',
  'editor.refused.unreadable': 'Denne kontakt kan ikke læses, så den kan ikke redigeres.',
  'editor.refused.version': 'Denne kontakt er i en version af vCard, som dette program ikke redigerer.',
  'editor.section.name': 'Navn',
  'editor.section.work': 'Arbejde',
  'editor.section.photo': 'Foto',
  'editor.photo.choose': 'Vælg et foto…',
  'editor.photo.replace': 'Udskift fotoet…',
  'editor.photo.remove': 'Fjern fotoet',
  'editor.photo.unreadable': 'Denne fil kunne ikke læses som et billede.',
  'editor.photo.heading': 'Beskær fotoet',
  'editor.photo.frame': 'Fotoet, som det bliver gemt',
  'editor.photo.help': 'Træk billedet, eller flyt det med piletasterne, for at vælge udsnittet. Zoom med skyderen eller med tasterne + og -.',
  'editor.photo.zoom': 'Zoom',
  'editor.photo.use': 'Brug dette foto',
  'editor.given': 'Fornavn',
  'editor.additional': 'Mellemnavne',
  'editor.family': 'Efternavn',
  'editor.prefix': 'Præfiks',
  'editor.suffix': 'Suffiks',
  'editor.formatted': 'Vist navn',
  'editor.formatted.hint': 'Følger navnet ovenfor, medmindre du ændrer det; hvis det er tomt, dannes det af navnet, organisationen eller e-mailadressen.',
  'editor.more-names': 'Flere navnefelter',
  'editor.nickname': 'Kaldenavne, adskilt af kommaer',
  'editor.phonetic-given': 'Fornavn, som det udtales',
  'editor.phonetic-family': 'Efternavn, som det udtales',
  'editor.organisation': 'Organisation',
  'editor.department': 'Afdeling',
  'editor.job-title': 'Stilling',
  'editor.role': 'Rolle',
  'editor.label': 'Etiket',
  'editor.label.none': 'Ingen etiket',
  'editor.label.custom': 'Egen etiket…',
  'editor.label.custom-text': 'Egen etiket',
  'editor.preferred': 'Foretrukken',
  'editor.remove': 'Fjern',
  'editor.remove.label': 'Fjern {$what} {$position :number}',
  'editor.value.phone': 'Nummer',
  'editor.value.email': 'E-mailadresse',
  'editor.value.url': 'Webadresse',
  'editor.value.messaging': 'Beskedadresse',
  'editor.value.related': 'Navn',
  'editor.date.day': 'Dag',
  'editor.date.month': 'Måned',
  'editor.date.year': 'År, hvis det kendes',
  'editor.date.as-written': 'Skrevet som “{$value}”.',
  'editor.date.incomplete': 'Angiv en dag og en måned. Året har fire cifre eller forbliver tomt.',
  'editor.date.impossible': 'Denne måned har ikke den dag.',
  'editor.value.note': 'Note',
  'editor.street': 'Gade',
  'editor.locality': 'By',
  'editor.region': 'Område',
  'editor.postal-code': 'Postnummer',
  'editor.country': 'Land',
  'editor.categories': 'Kategorier, adskilt af kommaer',
  'editor.add.phone': 'Tilføj et telefonnummer',
  'editor.add.email': 'Tilføj en e-mailadresse',
  'editor.add.address': 'Tilføj en adresse',
  'editor.add.url': 'Tilføj en webadresse',
  'editor.add.messaging': 'Tilføj en beskedadresse',
  'editor.add.related': 'Tilføj en beslægtet person',
  'editor.add.date': 'Tilføj en dato',
  'editor.save': 'Gem',
  'editor.cancel': 'Annuller',
  'editor.saving': 'Gemmer…',
  'editor.error': 'Kontakten blev ikke gemt.',
  'editor.error.too-large': 'Kontakten er større, end denne adressebog accepterer.',
  'editor.error.changing': 'Kontakten bliver ved med at ændre sig på serveren. Prøv igen om et øjeblik.',
  'editor.error.forbidden': 'Denne konto må ikke ændre denne adressebog.',
  'editor.error.unauthorized': 'Log ind igen, og gem så: Dine ændringer er bevaret.',
  'editor.discard.question': 'Vil du kassere dine ændringer af denne kontakt?',
  'editor.discard.confirm': 'Kassér ændringer',
  'editor.discard.keep': 'Fortsæt med at redigere',

  'conflict.heading': 'Denne kontakt er ændret et andet sted',
  'conflict.explanation': 'Disse felter er ændret både her og et andet sted, siden du begyndte. Vælg for hvert af dem, hvad der skal beholdes.',
  'conflict.again': 'Disse felter blev ændret endnu en gang et andet sted, mens du valgte. Intet er gemt endnu: Vælg igen.',
  'conflict.kept': `.input {$count :number}
.match $count
0 {{Ændringer foretaget andre steder i andre felter bevares.}}
one {{Din anden ændring og ændringer foretaget andre steder i andre felter bevares.}}
* {{Dine {$count} andre ændringer og ændringer foretaget andre steder i andre felter bevares.}}`,
  'conflict.field': '{$field}',
  'conflict.mine': 'Din: {$value}',
  'conflict.theirs': 'Andetsteds: {$value}',
  'conflict.both': 'Behold begge',
  'conflict.removed': 'fjernet',
  'conflict.photo': 'et foto',
  'conflict.save': 'Gem med disse valg',
  'conflict.cancel': 'Tilbage til redigering',
  'conflict.recreate.heading': 'Denne kontakt er slettet et andet sted',
  'conflict.recreate.explanation': 'Den blev slettet, mens du redigerede. Opret den igen med dine ændringer, eller kassér dem.',
  'conflict.recreate': 'Opret igen',
  'conflict.discard': 'Kassér mine ændringer',

  'contact-list.label': 'Kontakter',
  'contact-list.loading': 'Indlæser kontakter…',
  'contact-list.count': `.input {$count :number}
.match $count
one {{{$count} kontakt}}
* {{{$count} kontakter}}`,
  'contact-list.filtered': `.input {$total :number}
.match $total
one {{{$count :number} af {$total} kontakt}}
* {{{$count :number} af {$total} kontakter}}`,
  'contact-list.none': 'Ingen kontakter i de viste adressebøger.',
  'contact-list.no-match': 'Ingen kontakt passer.',
  'contact-list.no-name': 'Intet navn',
  'contact-list.unreadable': 'Ulæselig kontakt',
  'contact-list.no-company': 'Intet firma',
  'contact-list.address-book': 'I {$name}',

  'contact-view.empty': 'Vælg en kontakt for at se den her.',
  'contact-view.loading': 'Indlæser…',
  'contact-view.missing': 'Denne kontakt er ikke længere i de viste adressebøger.',
  'contact-view.unreadable': 'Denne kontakt kan ikke læses: Dens data er ikke et gyldigt vCard.',
  'contact-view.photo': 'Foto af {$name}',
  'contact-view.photo.external': 'Foto gemt et andet sted, ikke indlæst: {$url}',
  'contact-view.photo.unsupported': 'Foto i et format, som dette program ikke viser.',
  'contact-view.address-book': 'Adressebog: {$name}',
  'contact-view.company': 'Firma',
  'contact-view.phonetic': 'Udtales {$name}',
  'contact-view.nicknames': 'Også kendt som {$names}',
  'contact-view.preferred': 'foretrukken',
  'contact-view.binary': 'Data ikke vist',
  'contact-view.map': 'Kort',
  'contact-view.map.label': 'Kort over {$place}',
  'contact-view.gender': 'Køn',
  'contact-view.gender.M': 'Mand',
  'contact-view.gender.F': 'Kvinde',
  'contact-view.gender.O': 'Andet',
  'contact-view.gender.N': 'Intet eller ikke relevant',
  'contact-view.gender.U': 'Ukendt',
  'contact-view.section.phone': 'Telefon',
  'contact-view.section.email': 'E-mail',
  'contact-view.section.address': 'Adresser',
  'contact-view.section.url': 'Web',
  'contact-view.section.messaging': 'Beskeder',
  'contact-view.section.related': 'Beslægtede personer',
  'contact-view.section.date': 'Datoer',
  'contact-view.section.geo': 'Placering',
  'contact-view.section.note': 'Noter',
  'contact-view.section.other': 'Andet',
  'contact-view.section.categories': 'Kategorier',
  'contact-view.section.groups': 'Grupper',
  'contact-view.section.events': 'Begivenheder',
  'contact-view.events.limit': 'I de viste kalendere',
  'contact-view.events.none': 'Ingen begivenhed med denne person i de viste kalendere.',
  'contact-view.events.all': 'Alle begivenheder',

  'label.home': 'hjem',
  'label.work': 'arbejde',
  'label.mobile': 'mobil',
  'label.iphone': 'iPhone',
  'label.main': 'hovednummer',
  'label.fax': 'fax',
  'label.home-fax': 'fax hjem',
  'label.work-fax': 'fax arbejde',
  'label.other-fax': 'anden fax',
  'label.pager': 'personsøger',
  'label.voice': 'tale',
  'label.text': 'sms-beskeder',
  'label.textphone': 'teksttelefon',
  'label.video': 'video',
  'label.car': 'bil',
  'label.other': 'andet',
  'label.homepage': 'hjemmeside',
  'label.blog': 'blog',
  'label.social': 'social profil',
  'label.key': 'offentlig nøgle',
  'label.source': 'kilde til dette kort',
  'label.free-busy': 'ledige eller optagne tider',
  'label.calendar': 'kalender',
  'label.calendar-request': 'mødeanmodninger',
  'label.directory': 'adresseliste',
  'label.contact': 'kontaktside',
  'label.school': 'skole',
  'label.spouse': 'ægtefælle',
  'label.partner': 'partner',
  'label.child': 'barn',
  'label.parent': 'forælder',
  'label.father': 'far',
  'label.mother': 'mor',
  'label.sibling': 'bror eller søster',
  'label.brother': 'bror',
  'label.sister': 'søster',
  'label.kin': 'slægtning',
  'label.friend': 'ven',
  'label.acquaintance': 'bekendt',
  'label.colleague': 'kollega',
  'label.neighbour': 'nabo',
  'label.assistant': 'assistent',
  'label.manager': 'leder',
  'label.emergency': 'nødkontakt',
  'label.agent': 'repræsentant',
  'label.birthday': 'fødselsdag',
  'label.anniversary': 'mærkedag',
  'label.death': 'dødsdato',

  'property.tel': 'telefon',
  'property.email': 'e-mail',
  'property.adr': 'adresse',
  'property.url': 'webside',
  'property.impp': 'beskeder',
  'property.note': 'note',
  'property.fn': 'navn',
  'property.n': 'navn',
  'property.org': 'organisation',
  'property.label': 'adresseetiket',
  'property.lang': 'sprog',
  'property.tz': 'tidszone',
  'property.geo': 'position',
  'property.kind': 'art',
  'property.birthplace': 'fødested',
  'property.deathplace': 'dødssted',
  'property.expertise': 'ekspertise',
  'property.hobby': 'hobby',
  'property.interest': 'interesse',
  'property.mailer': 'mailprogram',
  'property.sound': 'lyd',
  'property.key': 'offentlig nøgle',
  'property.maiden-name': 'fødenavn',
  'property.date': 'dato',
  'property.related': 'beslægtet',

  'browser.outdated': 'Denne browser er for gammel, så programmet kan ikke starte.',
  'browser.outdated.advice': 'Opdater den. Programmet kræver Firefox {$firefox}, Chrome eller Edge {$chromium}, Safari {$safari} eller en nyere version.',
  'browser.missing': 'Denne browser mangler:',
  'config.failed': 'Dette websted er ikke sat rigtigt op, så programmet kan ikke starte.',
  'config.failed.advice': 'Fortæl det til dette websteds administrator; detaljerne nedenfor vil være til hjælp.',
  'config.unreachable': 'Konfigurationsfilen {$url} kunne ikke indlæses: Anmodningen mislykkedes.',
  'config.status': 'Konfigurationsfilen {$url} kunne ikke indlæses: Serveren svarede med HTTP-status {$status}.',
  'config.not-json': 'Konfigurationsfilen {$url} er ikke gyldig JSON.',
  'config.invalid': 'Konfigurationsfilen {$url} har fejl:',
  'config.problem.missing': '{$path}: Denne indstilling er påkrævet.',
  'config.problem.unknown': '{$path}: ukendt indstilling; kontrollér stavningen.',
  'config.problem.not-object': '{$path}: Et objekt var ventet.',
  'config.problem.not-string': '{$path}: En streng var ventet.',
  'config.problem.empty': '{$path}: må ikke være tom.',
  'config.problem.not-url': '{$path}: ikke en gyldig URL.',
  'config.problem.not-http-url': '{$path}: skal være en http- eller https-URL.',
  'config.problem.insecure': '{$path}: skal bruge https; almindelig http er kun tilladt for localhost.',
  'config.problem.credentials': '{$path}: må ikke indeholde et brugernavn eller en adgangskode.',
  'config.problem.mode': '{$path}: "pinned" eller "open" var ventet.',
  'config.problem.servers': '{$path}: "any" eller en liste over de tilladte servere var ventet.',
  'config.problem.not-origin': '{$path}: Adressen på en server uden sti var ventet, f.eks. https://dav.example.org.',
  'config.problem.locale': '{$path}: ikke et gyldigt sprogmærke.',
  'config.problem.time-zone': '{$path}: ikke en tidszone, som denne browser kender.',
  'config.problem.map-address': '{$path}: skal være en absolut http- eller https-URL, der indeholder pladsholderen query.',
  'config.problem.map-coordinates': '{$path}: skal være en absolut http- eller https-URL, der indeholder pladsholderne latitude og longitude.',
  'config.problem.not-count': '{$path}: skal være et helt tal, 1 eller mere.',
};
