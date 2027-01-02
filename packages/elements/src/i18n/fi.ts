// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Translation } from './languages.js';

/**
 * The Finnish catalogue. It addresses the reader in the singular, as Finnish
 * programs do. A name that comes from elsewhere is never inflected: a noun
 * stands before it ("kalenteri Työ") and takes the case. No space before a
 * mark (R-UX-24).
 *
 * It is complete: a message that the English catalogue gains and that this
 * one lacks does not compile. Loaded on demand (ADR 0015).
 */
export const fi: Translation = {
  'common.details': 'Tiedot',
  'common.working': 'Käsitellään…',
  'common.undo': 'Kumoa',
  'common.undone': 'Muutos kumottiin.',
  'common.undo.changed': 'Muualla tehtiin sillä välin toinen muutos, joten mitään ei kumottu.',
  'common.undo.partly': 'Kaikkea ei kumottu: osaa siitä muutettiin muualla sillä välin, ja se jätettiin ennalleen.',

  'source-link.label': 'Lähdekoodi',
  'accessibility-link.label': 'Saavutettavuus',

  'shell.signed-in-as': 'Kirjautunut: {$user}',
  'shell.signed-in-as-on': 'Kirjautunut: {$user}, palvelin {$server}',
  'shell.sign-out': 'Kirjaudu ulos',
  'shell.sections': 'Osiot',
  'shell.section.calendar': 'Kalenteri',
  'shell.section.contacts': 'Yhteystiedot',
  'shell.preferences': 'Asetukset…',
  'shell.shortcuts': 'Pikanäppäimet…',
  'shell.forget': 'Unohda tiedot tästä selaimesta',
  'shell.forget.hint':
    'Poistaa tähän selaimeen tallennetut kalenterit ja yhteystiedot ja kirjaa ulos sovelluksen kaikki välilehdet. Suositeltavaa jaetulla tietokoneella.',
  'shell.forget.done': 'Tähän selaimeen tallennetut tiedot poistettiin.',
  'shell.forget.failed': 'Tähän selaimeen tallennettuja tietoja ei voitu poistaa.',
  'shell.failed': 'Sovellus ei voinut käynnistyä.',
  'shell.failed.advice': 'Lataa sivu uudelleen; jos ongelma jatkuu, kerro siitä tämän sivuston ylläpitäjälle.',

  'sign-in.heading': 'Kirjaudu sisään',
  'sign-in.username': 'Käyttäjätunnus',
  'sign-in.password': 'Salasana',
  'sign-in.advanced': 'Lisäasetukset',
  'sign-in.start-url': 'Tilisi tai kokoelman osoite',
  'sign-in.start-url.hint': 'Tarvitaan vain, jos palvelua ei löydy: ylläpitäjältä saamasi osoite, esimerkiksi /dav/alice/.',
  'sign-in.submit': 'Kirjaudu sisään',
  'sign-in.progress': 'Kirjaudutaan…',
  'sign-in.colon': 'Käyttäjätunnuksessa ei voi olla kaksoispistettä (:).',
  'sign-in.start-url.invalid': 'Tämä osoite ei ole sovelluksen palvelimella, {$origin}.',
  'sign-in.server': 'Palvelin tai sähköpostiosoite',
  'sign-in.server.hint': 'Esimerkiksi dav.example.org. Käyttäjätunnus ja salasana lähetetään vain tälle palvelimelle.',
  'sign-in.server.hint.listed': 'Jokin näistä: {$servers}. Käyttäjätunnus ja salasana lähetetään vain tälle palvelimelle.',
  'sign-in.server.invalid': 'Tämä ei ole palvelimen osoite eikä sähköpostiosoite.',
  'sign-in.server.insecure': 'Osoitteen alussa on oltava https: salasanaa ei koskaan lähetetä salaamatta.',
  'sign-in.server.not-allowed': 'Tätä sovellusta ei saa käyttää tämän palvelimen kanssa.',
  'sign-in.server.moved':
    'Palvelin ilmoittaa, että sen kalenterit ja yhteystiedot ovat toisella palvelimella: {$server}. Käyttäjätunnusta ja salasanaa ei ole lähetetty sinne.',
  'sign-in.server.moved.advice': 'Jatka vain, jos tunnet kyseisen palvelimen.',
  'sign-in.server.moved.continue': 'Jatka: {$server}',

  'reauth.heading': 'Kirjaudu uudelleen',
  'reauth.explanation': 'Palvelin ei enää hyväksy salasanaasi. Jatka kirjoittamalla se uudelleen; mitään tällä näytöllä olevaa ei menetetä.',
  'reauth.submit': 'Jatka',
  'reauth.progress': 'Tarkistetaan…',

  'diagnosis.unauthorized': 'Väärä käyttäjätunnus tai salasana.',
  'diagnosis.unauthorized.advice': 'Tarkista ne ja yritä uudelleen.',
  'diagnosis.forbidden': 'Tällä tilillä ei ole lupaa käyttää tätä palvelinta.',
  'diagnosis.forbidden.advice': 'Pyydä käyttöoikeutta palvelimen ylläpitäjältä.',
  'diagnosis.forbidden.explanation': 'Palvelin vastasi 403 Forbidden: tarkista tilin oikeudet palvelimella.',
  'diagnosis.cors': 'Palvelimeen saa yhteyden, mutta se hylkää tämän sovelluksen pyynnöt.',
  'diagnosis.cors.advice': 'Kerro asiasta tämän sivuston ylläpitäjälle.',
  'diagnosis.cors.advice.open': 'Kyseisen palvelimen ylläpitäjän on sallittava se.',
  'diagnosis.cors.explanation':
    'Selain esti vastauksen: DAV-palvelimen on lähetettävä CORS-otsakkeet, jotka sallivat sovelluksen alkuperän (määrittely, luku 8.3).',
  'diagnosis.network': 'Palvelimeen ei saada yhteyttä.',
  'diagnosis.network.advice': 'Tarkista verkkoyhteys ja yritä uudelleen.',
  'diagnosis.network.advice.open': 'Tarkista osoite ja verkkoyhteys ja yritä uudelleen.',
  'diagnosis.network.explanation': 'Verkko-, DNS- tai varmenneongelma: selaimet eivät erottele niitä.',
  'diagnosis.timeout': 'Palvelin ei vastannut ajoissa.',
  'diagnosis.timeout.advice': 'Yritä hetken kuluttua uudelleen.',
  'diagnosis.timeout.explanation': 'Pyynnöstä luovuttiin, kun sen määräaika kului umpeen.',
  'diagnosis.no-service': 'Tästä osoitteesta ei löytynyt kalenteri- tai yhteystietopalvelua.',
  'diagnosis.no-service.advice': 'Kerro asiasta tämän sivuston ylläpitäjälle, tai anna tilisi osoite kohdassa ”Lisäasetukset”.',
  'diagnosis.no-service.advice.open': 'Tarkista osoite, tai kirjoita tilisi koko osoite sellaisena kuin kyseisen palvelimen ylläpitäjä sen antaa.',
  'diagnosis.no-service.explanation':
    'Principal-resurssia ei löytynyt: palvelin vastasi 404 tai 405, tai multistatus-vastauksella ilman current-user-principal-ominaisuutta.',
  'diagnosis.unexpected': 'Palvelin vastasi odottamattomasti.',
  'diagnosis.unexpected.advice': 'Kerro asiasta tämän sivuston ylläpitäjälle.',
  'diagnosis.unexpected.explanation': 'Vastaus ei ole XML:ää, tai se ei ole WebDAVin edellyttämä multistatus.',
  'diagnosis.server-error': 'Palvelimella tapahtui virhe sen vastatessa.',
  'diagnosis.server-error.advice': 'Yritä myöhemmin uudelleen; jos ongelma jatkuu, kerro siitä tämän sivuston ylläpitäjälle.',
  'diagnosis.server-error.explanation': 'Palvelin vastasi 5xx-tilalla.',
  'diagnosis.refused': 'Tämä osoite ei ole sallittu.',
  'diagnosis.refused.advice': 'Pyyntöjä voi lähettää vain sovelluksen omalle palvelimelle, HTTPS-yhteydellä.',
  'diagnosis.refused.explanation': 'Pyyntö hylättiin ennen sen lähettämistä.',
  'diagnosis.moved': 'Palvelin ohjaa sovelluksen toiseen osoitteeseen.',
  'diagnosis.moved.advice': 'Kerro asiasta tämän sivuston ylläpitäjälle.',
  'diagnosis.moved.explanation':
    'Pyyntö ohjattiin toiseen alkuperään, jonne tunnistetiedot eivät seuraa mukana: DAV-perusosoitteen on oltava se osoite, joka vastaa.',
  'diagnosis.policy': 'Sovellusta ei ole määritetty ottamaan yhteyttä tähän palvelimeen.',
  'diagnosis.policy.advice': 'Kerro asiasta tämän sivuston ylläpitäjälle.',
  'diagnosis.policy.explanation':
    'Selain esti pyynnön: sivuston Content-Security-Policy-otsakkeen connect-src-määreessä on mainittava DAV-palvelimen alkuperä (määrittely, luku 8.3).',
  'diagnosis.storage': 'Selain ei voinut käyttää tietoja, joita se säilyttää tätä sovellusta varten.',
  'diagnosis.storage.advice': 'Lataa sivu uudelleen; jos ongelma jatkuu, vapauta tilaa tästä laitteesta.',
  'diagnosis.storage.explanation': 'Paikallista tietokantaa (IndexedDB) ei voi käyttää: se on täynnä, se on tyhjennetty tai sitä ei sallita täällä.',
  'diagnosis.not-loaded': 'Tätä sovelluksen osaa ei voitu noutaa.',
  'diagnosis.not-loaded.advice': 'Lataa sivu uudelleen ja yritä sitten uudelleen.',
  'diagnosis.not-loaded.explanation': 'Yksi tiedostoista ei tullut perille: verkko petti tai sivusto on päivitetty tämän sivun avaamisen jälkeen.',
  'diagnosis.signed-out': 'Olet kirjautunut ulos.',
  'diagnosis.signed-out.advice': 'Kirjaudu sisään ja yritä sitten uudelleen.',
  'diagnosis.other': 'Jotain odottamatonta meni vikaan.',
  'diagnosis.other.advice': 'Yritä uudelleen; jos ongelma jatkuu, kerro siitä tämän sivuston ylläpitäjälle.',
  'diagnosis.other.explanation': 'Virhe, jota sovellus ei osaa luokitella; alla olevat rivit auttavat vikailmoituksen teossa.',

  'detail.request': 'Pyyntö: {$method} {$url}',
  'detail.status': 'HTTP-tila: {$status}',
  'detail.content-type': 'Sisältötyyppi: {$type}',
  'detail.error': 'Virhe: {$kind}, {$message}',
  'detail.address': 'Yllä oleva osoite voi sisältää käyttäjätunnuksesi: poista se, ennen kuin lähetät nämä rivit eteenpäin.',

  'collections.heading': 'Omat kalenterit ja osoitekirjat',
  'collections.address-books': 'Osoitekirjat',
  'collections.calendars': 'Kalenterit',
  'collections.other-calendars': 'Kalenterit ilman tapahtumia',
  'collections.other-calendars.hint': 'Näissä kalentereissa on vain tehtäviä tai päiväkirjamerkintöjä, joita tämä sovellus ei näytä.',
  'collections.read-only': '(vain luku)',
  'collections.busy-only': '(vain varatut ajat)',
  'collections.busy-times.refused': 'Palvelin ei enää kerro, milloin tämä henkilö on varattu. Ehkä tietoa ei enää jaeta.',
  'collections.busy-times.failed': 'Palvelin ei pystynyt kertomaan, milloin tämä henkilö on varattu.',
  'collections.choose': 'Valitse näytettävät kalenterit ja osoitekirjat. Voit muuttaa valintaa milloin tahansa.',
  'collections.none': 'Tällä tilillä ei ole vielä kalentereita eikä osoitekirjoja.',
  'collections.none.advice': 'Luo ne toisella sovelluksella, tai kysy palvelimen ylläpitäjältä.',
  'collections.none.create': 'Luo sellainen alla.',
  'collections.empty.addressbook': 'Ei vielä osoitekirjaa.',
  'collections.empty.calendar': 'Ei vielä kalenteria.',
  'collections.new.addressbook': 'Uusi osoitekirja…',
  'collections.new.calendar': 'Uusi kalenteri…',
  'collections.edit.label.addressbook': 'Muokkaa osoitekirjaa {$name}',
  'collections.edit.label.calendar': 'Muokkaa kalenteria {$name}',
  'collections.dialog.new.addressbook': 'Uusi osoitekirja',
  'collections.dialog.new.calendar': 'Uusi kalenteri',
  'collections.dialog.edit.addressbook': 'Muokkaa osoitekirjaa {$name}',
  'collections.dialog.edit.calendar': 'Muokkaa kalenteria {$name}',
  'collections.name': 'Nimi',
  'collections.name.taken.addressbook': 'Toisella osoitekirjalla on jo tämä nimi.',
  'collections.name.taken.calendar': 'Toisella kalenterilla on jo tämä nimi.',
  'collections.color': 'Väri',
  'collections.no-color': 'Ei väriä',
  'collections.create': 'Luo',
  'collections.save': 'Tallenna',
  'collections.cancel': 'Peruuta',
  'collections.delete.addressbook': 'Poista tämä osoitekirja…',
  'collections.delete.calendar': 'Poista tämä kalenteri…',
  'collections.delete.question.addressbook': `.input {$count :number}
.match $count
0 {{Poistetaanko osoitekirja {$name}? Siinä ei ole yhteystietoja.}}
one {{Poistetaanko osoitekirja {$name} ja sen yhteystieto?}}
* {{Poistetaanko osoitekirja {$name} ja sen {$count} yhteystietoa?}}`,
  'collections.delete.question.calendar': `.input {$count :number}
.match $count
0 {{Poistetaanko kalenteri {$name}? Siinä ei ole tapahtumia.}}
one {{Poistetaanko kalenteri {$name} ja sen tapahtuma?}}
* {{Poistetaanko kalenteri {$name} ja sen {$count} tapahtumaa?}}`,
  'collections.delete.unseen': 'Siinä on myös sellaista, mitä tämä sovellus ei näytä:',
  'collections.delete.unseen.none': 'Siinä ei ole tehtäviä eikä päiväkirjamerkintöjä.',
  'collections.delete.unseen.tasks': `.input {$count :number}
.match $count
one {{{$count} tehtävä}}
* {{{$count} tehtävää}}`,
  'collections.delete.unseen.journals': `.input {$count :number}
.match $count
one {{{$count} päiväkirjamerkintä}}
* {{{$count} päiväkirjamerkintää}}`,
  'collections.delete.unseen.confirm': 'Poista nämäkin',
  'collections.delete.scheduling.yes':
    'Jos tapahtumilla on muita osallistujia, palvelin ilmoittaa heille itse: kutsutuille, että tapahtuma on peruttu; kutsujille, että kutsu on hylätty.',
  'collections.delete.scheduling.maybe':
    'Jos tapahtumilla on muita osallistujia, palvelin saattaa ilmoittaa heille itse: kutsutuille, että tapahtuma on peruttu; kutsujille, että kutsu on hylätty.',
  'collections.delete.warning': 'Poisto tehdään palvelimella, kaikilta sitä käyttäviltä laitteilta ja ohjelmilta. Sitä ei voi kumota.',
  'collections.delete.changed.addressbook': 'Osoitekirja muuttui sillä välin, joten mitään ei poistettu.',
  'collections.delete.changed.calendar': 'Kalenteri muuttui sillä välin, joten mitään ei poistettu.',
  'collections.delete.confirm.addressbook': 'Poista osoitekirja',
  'collections.delete.confirm.calendar': 'Poista kalenteri',
  'collections.delete.keep': 'Säilytä',
  'collections.working': 'Käsitellään…',
  'collections.error': 'Mitään ei muutettu.',
  'collections.created.addressbook': 'Osoitekirja {$name} luotiin.',
  'collections.created.calendar': 'Kalenteri {$name} luotiin.',
  'collections.updated.addressbook': 'Osoitekirja {$name} tallennettiin.',
  'collections.updated.calendar': 'Kalenteri {$name} tallennettiin.',
  'collections.color-refused.addressbook': 'Palvelin ei tallenna osoitekirjojen värejä, joten väriä ei ole.',
  'collections.color-refused.calendar': 'Palvelin ei tallenna kalenterien värejä, joten väriä ei ole.',
  'collections.deleted.addressbook': 'Osoitekirja {$name} poistettiin.',
  'collections.deleted.calendar': 'Kalenteri {$name} poistettiin.',
  'collections.delete.conflict': 'Palvelin ei suostu poistamaan kohdetta {$name}, ehkä koska muillakin on siihen käyttöoikeus. Lopeta jakaminen ensin.',
  'collections.import': 'Tuo…',
  'collections.import.hint': 'Lisää tiedoston tapahtumat tai yhteystiedot kalenteriin tai osoitekirjaan',
  'collections.export': 'Vie…',
  'collections.export.hint': 'Tallenna koko kalenteri tai osoitekirja tiedostoon',

  'import.heading': 'Tuo tiedostosta',
  'import.heading.named': 'Tuo tiedostosta {$name}',
  'import.drop': 'Tuo tiedosto pudottamalla se',
  'import.drop.several': 'Yksi tiedosto kerrallaan',
  'import.intro': 'Tapahtumia .ics-tiedostosta tai yhteystietoja .vcf-tiedostosta. Näet sisällön ennen kuin mitään kirjoitetaan.',
  'import.file': 'Tiedosto',
  'import.cancel': 'Peruuta',
  'import.close': 'Sulje',
  'import.other-file': 'Valitse toinen tiedosto',
  'import.reading': 'Luetaan tiedostoa {$name}…',
  'import.error.nothing': 'Tiedostossa ei ole tapahtumia eikä yhteystietoja: {$name}.',
  'import.error.too-large': 'Suurin tuotavissa oleva tiedosto on {$megabytes :number} Mt, ja {$name} on suurempi.',
  'import.error.too-many': 'Kerralla voi tuoda enintään {$items :number} tapahtumaa tai yhteystietoa, ja tiedostossa {$name} on enemmän.',
  'import.error.failed': 'Tiedostoa ei voitu lukea: {$name}.',
  'import.error.encoding': 'Tallenna {$name} uudelleen UTF-8-muodossa ohjelmalla, josta se on peräisin, tai tekstieditorilla, ja tuo se sitten.',
  'import.encoding':
    'Tiedosto ei kerro, miten sen kirjaimet on koodattu, eivätkä ne ole UTF-8-muodossa kuten pitäisi. Luettuna kuten useimmat länsieurooppalaiset tiedostot (Windows-1252) siinä lukee:',
  'import.encoding.question': 'Onko tämä luettavissa oikein?',
  'import.encoding.yes': 'Kyllä, jatka',
  'import.encoding.no': 'Ei',
  'import.count.calendar': `.input {$count :number}
.match $count
one {{Tiedostossa on {$count} tapahtuma.}}
* {{Tiedostossa on {$count} tapahtumaa.}}`,
  'import.count.addressbook': `.input {$count :number}
.match $count
one {{Tiedostossa on {$count} yhteystieto.}}
* {{Tiedostossa on {$count} yhteystietoa.}}`,
  'import.target': 'Tuontikohde',
  'import.no-target.calendar': 'Mihinkään näytettävistä kalentereista ei voi kirjoittaa. Näytä tai luo sellainen ja tuo tiedosto sitten.',
  'import.no-target.addressbook': 'Mihinkään näytettävistä osoitekirjoista ei voi kirjoittaa. Näytä tai luo sellainen ja tuo tiedosto sitten.',
  'import.comparing': 'Verrataan kohteeseen {$name}…',
  'import.compare.failed': 'Tiedostoa ei voitu verrata kohteeseen {$name}, joten sinne ei voi tuoda mitään.',
  'import.new': `.input {$count :number}
.match $count
one {{{$count} on uusi.}}
* {{{$count} on uusia.}}`,
  'import.same': `.input {$count :number}
.match $count
one {{{$count} on jo olemassa, samansisältöisenä.}}
* {{{$count} on jo olemassa, samansisältöisinä.}}`,
  'import.differing': `.input {$count :number}
.match $count
one {{{$count} on jo olemassa, erilaisena.}}
* {{{$count} on jo olemassa, erilaisina.}}`,
  'import.policy': 'Eroavat',
  'import.policy.skip': 'Jätä sellaisiksi kuin ne ovat palvelimella',
  'import.policy.update': 'Korvaa tiedostossa olevilla',
  'import.policy.copy': 'Tuo tiedostossa olevat niiden rinnalle kopioina',
  'import.older': `.input {$count :number}
.match $count
one {{{$count} niistä on tiedostossa vanhempi kuin palvelimella.}}
* {{{$count} niistä on tiedostossa vanhempia kuin palvelimella.}}`,
  'import.kept': `.input {$count :number}
.match $count
one {{{$count} niistä sisältää myös tehtävän tai päiväkirjamerkinnän tai on lukukelvoton, eikä sitä korvata koskaan.}}
* {{{$count} niistä sisältää myös tehtävän tai päiväkirjamerkinnän tai on lukukelvottomia, eikä niitä korvata koskaan.}}`,
  'import.notify': 'Muut ihmiset',
  'import.notify.attendees': `.input {$count :number}
.match $count
one {{{$count} tapahtuma on järjestämäsi kokous.}}
* {{{$count} tapahtumaa on järjestämiäsi kokouksia.}}`,
  'import.notify.organizer': `.input {$count :number}
.match $count
one {{{$count} tapahtuma on kutsu, johon olet vastannut.}}
* {{{$count} tapahtumaa on kutsuja, joihin olet vastannut.}}`,
  'import.notify.yes': 'Palvelin kirjoittaa ihmisille itse: se kutsuisi vieraasi uudelleen ja lähettäisi vastauksesi uudelleen.',
  'import.notify.maybe': 'Palvelin saattaa kirjoittaa ihmisille itse: se kutsuisi vieraasi uudelleen ja lähettäisi vastauksesi uudelleen.',
  'import.notify.option': 'Anna palvelimen kirjoittaa heille',
  'import.notify.hint': 'Muuten kenellekään ei ilmoiteta, ei nyt eikä silloin, kun muutat näitä tapahtumia myöhemmin.',
  'import.list': 'Tiedoston sisältö',
  'import.list.title.calendar': 'Tapahtuma',
  'import.list.title.addressbook': 'Yhteystieto',
  'import.list.when': 'Milloin',
  'import.list.outcome': 'Tuonti',
  'import.outcome.new': 'Uusi',
  'import.outcome.same': 'On jo olemassa',
  'import.outcome.skip': 'Jätetään palvelimen mukaiseksi',
  'import.outcome.update': 'Korvataan',
  'import.outcome.older': 'Korvataan vanhemmalla versiolla',
  'import.outcome.copy': 'Kopioidaan',
  'import.outcome.kept': 'Ei korvata koskaan',
  'import.more': 'Näytä lisää ({$count :number} jäljellä)',
  'import.skipped': `.input {$count :number}
.match $count
one {{{$count} tiedoston kohde jätetään pois}}
* {{{$count} tiedoston kohdetta jätetään pois}}`,
  'import.skipped.line': 'Rivi',
  'import.skipped.title': 'Kohde',
  'import.skipped.reason': 'Miksi',
  'import.skip.task': 'Tehtävä: vain tapahtumat tuodaan',
  'import.skip.journal': 'Päiväkirjamerkintä: vain tapahtumat tuodaan',
  'import.skip.other': 'Ei tapahtuma eikä yhteystieto',
  'import.skip.unreadable': 'Sitä ei voi lukea',
  'import.skip.incomplete.calendar': 'Siinä ei sanota, milloin se alkaa',
  'import.skip.incomplete.addressbook': 'Siinä ei ole kenenkään nimeä',
  'import.skip.message': 'Vastaus tai peruutus, ei tapahtuma',
  'import.skip.old-format': 'Se on vCalendar 1.0 -muodossa, joka on vanhentunut',
  'import.skip.repeated': 'Tiedostossa on siitä uudempi versio',
  'import.submit.calendar': `.input {$count :number}
.match $count
0 {{Ei mitään tuotavaa}}
one {{Tuo {$count} tapahtuma}}
* {{Tuo {$count} tapahtumaa}}`,
  'import.submit.addressbook': `.input {$count :number}
.match $count
0 {{Ei mitään tuotavaa}}
one {{Tuo {$count} yhteystieto}}
* {{Tuo {$count} yhteystietoa}}`,
  'import.writing': 'Tuodaan kohteeseen {$name}…',
  'common.progress': '{$done :number} / {$total :number}',
  'common.stop': 'Pysäytä',
  'common.stopping': 'Pysäytetään…',
  'import.report.created.calendar': `.input {$count :number}
.match $count
0 {{Kohteeseen {$name} ei tuotu uusia tapahtumia.}}
one {{Kohteeseen {$name} tuotiin {$count} uusi tapahtuma.}}
* {{Kohteeseen {$name} tuotiin {$count} uutta tapahtumaa.}}`,
  'import.report.created.addressbook': `.input {$count :number}
.match $count
0 {{Kohteeseen {$name} ei tuotu uusia yhteystietoja.}}
one {{Kohteeseen {$name} tuotiin {$count} uusi yhteystieto.}}
* {{Kohteeseen {$name} tuotiin {$count} uutta yhteystietoa.}}`,
  'import.report.updated': `.input {$count :number}
.match $count
one {{{$count} korvattiin.}}
* {{{$count} korvattiin.}}`,
  'import.report.failed': `.input {$count :number}
.match $count
one {{{$count} jäi tuomatta.}}
* {{{$count} jäi tuomatta.}}`,
  'import.report.left': `.input {$count :number}
.match $count
one {{{$count} jäi yrittämättä. Jatka tuomalla sama tiedosto uudelleen: jo olemassa olevat tunnistetaan.}}
* {{{$count} jäi yrittämättä. Jatka tuomalla sama tiedosto uudelleen: jo olemassa olevat tunnistetaan.}}`,
  'import.ended.aborted': 'Pysäytit tuonnin.',
  'import.ended.busy': 'Palvelin ei ota nyt vastaan enempää.',
  'import.ended.full': 'Palvelimella ei ole enää tilaa tälle tilille.',
  'import.failure.answer': 'Vastaus',
  'import.failure.changed': 'Se muuttui sillä välin palvelimella ja jää sellaiseksi kuin se siellä on',
  'import.failure.too-large': 'Se on suurempi kuin palvelin hyväksyy',
  'import.failure.refused': 'Palvelin hylkäsi sen',
  'import.failure.failed': 'Palvelimella tapahtui virhe',

  'export.heading': 'Vie tiedostoon',
  'export.intro': 'Kalenterista tulee yksi .ics-tiedosto ja osoitekirjasta yksi .vcf-tiedosto, kaikkine sisältöineen.',
  'export.which': 'Kalenteri tai osoitekirja',
  'export.save': 'Tallenna tiedosto',
  'export.cancel': 'Peruuta',
  'export.empty': 'Kohteessa {$name} ei ole mitään vietävää.',
  'export.unreadable': 'Mitään ei viety: palvelimen sisältöä ei voi lukea.',
  'export.done': 'Vietiin tiedostoon {$file}.',
  'export.left': `.input {$count :number}
.match $count
one {{Vietiin tiedostoon {$file}, lukuun ottamatta {$count} kohdetta, jota ei voi lukea.}}
* {{Vietiin tiedostoon {$file}, lukuun ottamatta {$count} kohdetta, joita ei voi lukea.}}`,

  'preferences.heading': 'Asetukset',
  'preferences.language': 'Kieli',
  'preferences.language.default': 'Oletus ({$language})',
  'preferences.refresh': 'Päivitä kalenterit ja yhteystiedot',
  'preferences.refresh.every': `.input {$minutes :number}
.match $minutes
1 {{Joka minuutti}}
60 {{Joka tunti}}
one {{{$minutes} minuutin välein}}
* {{{$minutes} minuutin välein}}`,
  'preferences.refresh.never': 'Vain pyynnöstä',
  'preferences.shortcuts': 'Yksittäiset näppäimet pikanäppäiminä',
  'preferences.shortcuts.hint': 'Poista ne käytöstä, jos sanelet tietokoneelle tai painat usein näppäintä vahingossa. Niiden luettelo on tilisi valikossa.',
  'preferences.reminders': 'Tapahtumien muistutukset',
  'preferences.reminders.page': 'Tällä sivulla',
  'preferences.reminders.system': 'Tällä sivulla ja järjestelmän ilmoituksina',
  'preferences.reminders.none': 'Ei mitään',
  'preferences.reminders.hint': 'Muistutukset näytetään, kun sovellus on auki.',
  'preferences.reminders.ask': 'Selain pyytää lupaasi ennen kuin se näyttää ilmoituksia.',
  'preferences.reminders.allow': 'Salli ilmoitukset…',
  'preferences.reminders.denied':
    'Selain ei anna sivuston näyttää ilmoituksia: muistutukset näytetään vain tällä sivulla. Voit ehkä muuttaa tätä selaimen asetuksissa.',
  'preferences.reminders.unsupported': 'Selain ei voi näyttää tämän sivuston ilmoituksia: muistutukset näytetään vain tällä sivulla.',
  'preferences.address': 'Sähköpostiosoitteesi',
  'preferences.address.hint': 'Se yksilöi sinut tapahtumiesi kutsuissa. Palvelimesi ei kerro sitä; se säilytetään asetustesi mukana.',
  'preferences.address.invalid': 'Tämä ei ole sähköpostiosoite: sitä ei säilytetä.',
  'preferences.kept.server':
    'Palvelimesi säilyttää nämä asetukset, kalenterin ja yhteystietojen näyttöasetukset sekä valinnan siitä, mitä näytetään: ne seuraavat sinua jokaiseen selaimeen, jossa kirjaudut sisään.',
  'preferences.kept.pending': 'Viimeisimpiä muutoksia ei voitu vielä kirjoittaa palvelimelle. Selain säilyttää ne ja kirjoittaa ne sinne myöhemmin.',
  'preferences.kept.browser': 'Palvelimesi ei säilytä asetuksia. Ne pysyvät tässä selaimessa ja katoavat sen tietojen mukana.',
  'preferences.close': 'Sulje',
  'shortcuts.heading': 'Pikanäppäimet',
  'shortcuts.key': 'Näppäin',
  'shortcuts.key.delete': 'Delete',
  'shortcuts.key.ctrl': 'Ctrl',
  'shortcuts.key.enter': 'Enter',
  'shortcuts.key.escape': 'Esc',
  'shortcuts.next': 'Seuraava yhteystieto',
  'shortcuts.previous': 'Edellinen yhteystieto',
  'shortcuts.on': 'Yksi näppäin tekee saman kuin samanniminen painike, kun et kirjoita kenttään tai lomakkeeseen. Pikanäppäimet voi poistaa käytöstä asetuksissa.',
  'shortcuts.off': 'Pikanäppäimet ovat poissa käytöstä. Ne voi ottaa käyttöön asetuksissa.',
  'shortcuts.tip': '{$label} ({$key})',
  'shortcuts.tip.key': 'Pikanäppäin: {$key}',

  'reminders.heading': 'Muistutukset',
  'reminders.news': 'Muistutus: {$title}, {$when}',
  'reminders.now': 'nyt',
  'reminders.show': 'Näytä',
  'reminders.show.label': 'Näytä {$title}',
  'reminders.dismiss': 'Hylkää',
  'reminders.dismiss.label': 'Hylkää muistutus: {$title}',
  'reminders.dismiss.all': 'Hylkää kaikki',

  'sync.refresh': 'Päivitä',
  'sync.refresh.hint': 'Kysy palvelimelta, mikä on muuttunut',
  'sync.progress': 'Päivitetään…',
  'sync.failed': 'Viimeisin päivitys epäonnistui.',
  'sync.failed.some': 'Ei päivitetty: {$names}. Muut ovat ajan tasalla.',
  'sync.offline': 'Selain on offline-tilassa.',
  'sync.offline.advice': 'Voit lukea sen säilyttämiä tietoja. Muutoksia ei voi tallentaa ennen kuin yhteys palautuu.',
  'sync.as-of': 'Näkemäsi tiedot ovat ajalta {$time}.',

  'calendar.label': 'Tapahtumat',
  'calendar.side': 'Päivämäärä ja kalenterit',
  'calendar.picker': 'Valitse päivämäärä',
  'calendar.untitled': 'Ei otsikkoa',
  'calendar.all-day': 'Koko päivä',
  'calendar.timed': 'Kellonajan mukaan',
  'calendar.time': 'Aika',
  'calendar.empty': 'Ei tapahtumia näinä päivinä.',
  'calendar.previous-month': 'Edellinen kuukausi',
  'calendar.next-month': 'Seuraava kuukausi',
  'calendar.more': '{$count :number} lisää',
  'calendar.count': `.input {$count :number}
.match $count
one {{{$count} tapahtuma}}
* {{{$count} tapahtumaa}}`,
  'calendar.place.keys': 'Alt ja nuolinäppäimet siirtävät sitä; Alt, vaihto ja nuolinäppäimet muuttavat sen loppua',
  'calendar.place.confirm': 'Enter vahvistaa, Esc peruuttaa',
  'calendar.place.cancelled': 'Ei siirretty',
  'calendar.place.fixed': 'Tätä tapahtumaa ei voi siirtää',
  'calendar.earlier': 'Aiemmin',
  'calendar.later': 'Myöhemmin',
  'calendar.today': 'Tänään',
  'calendar.move': 'Päivämäärät',
  'calendar.view': 'Näkymä',
  'calendar.view.month': 'Kuukausi',
  'calendar.view.weeks': 'Viikot',
  'calendar.view.week': 'Viikko',
  'calendar.view.day': 'Päivä',
  'calendar.view.agenda': 'Luettelo',
  'calendar.loading': 'Ladataan tapahtumia…',
  'calendar.search': 'Etsi tapahtumia',
  'calendar.search.found': `.input {$count :number}
.match $count
0 {{Tapahtumia ei löytynyt}}
one {{{$count} tapahtuma löytyi}}
* {{{$count} tapahtumaa löytyi}}`,
  'calendar.search.none': 'Missään näytettävien kalenterien tapahtumassa ei ole kaikkia näitä sanoja.',
  'calendar.search.coming': 'Tulevat',
  'calendar.search.past': 'Menneet',
  'calendar.search.more': 'Näytä lisää ({$count :number} jäljellä)',
  'calendar.search.back': 'Takaisin kalenteriin',
  'calendar.search.export': 'Vie nämä tapahtumat',
  'calendar.search.export.hint': 'Tallenna löytyneet tapahtumat tiedostoon',
  'calendar.search.show': 'Näytä kalenterissa',
  'calendar.unreadable': `.input {$count :number}
.match $count
one {{{$count} tapahtumaa kalenterissa {$name} ei voi lukea, eikä sitä näytetä.}}
* {{{$count} tapahtumaa kalenterissa {$name} ei voi lukea, eikä niitä näytetä.}}`,
  'calendar.zone': 'Ajat vyöhykkeellä {$zone}',
  'calendar.options': 'Näyttöasetukset',
  'calendar.option.zone': 'Aikavyöhyke',
  'calendar.option.zone.default': 'Oletus ({$zone})',
  'calendar.option.weeks': 'Viikkojen määrä usean viikon näkymässä',
  'calendar.option.first-day': 'Viikon ensimmäinen päivä',
  'calendar.option.as-region': 'Kuten alueellasi ({$value})',
  'calendar.option.weekend': 'Viikonloppu',
  'calendar.option.hours': 'Työaika',
  'calendar.option.hours.from': 'Alkaa',
  'calendar.option.hours.to': 'Päättyy',
  'calendar.option.clock': 'Kello',
  'calendar.option.background': 'Taustakalenterit',
  'calendar.option.background.hint': 'Niiden tapahtumat ovat vaaleampia, väistyvät täytenä päivänä, eikä niillä ole muistutuksia.',
  'calendar.option.clock.h12': '12 tuntia',
  'calendar.option.clock.h23': '24 tuntia',
  'calendar.note.repeats': 'toistuu',
  'calendar.note.tentative': 'alustava',
  'calendar.note.cancelled': 'peruttu',
  'calendar.note.declined': 'olet kieltäytynyt',
  'calendar.note.perhaps': 'tulet ehkä',
  'calendar.note.unanswered': 'odottaa vastaustasi',
  'calendar.note.free': 'ei varaa aikaasi',
  'calendar.birthdays': 'Syntymäpäivät',
  'calendar.birthday': '{$name} ({$age :number})',
  'calendar.issue.unknown-zone': 'Sen aikavyöhykettä ei tunneta: näytetty aika voi olla väärä.',
  'calendar.issue.rule': 'Sen toistoa ei voitu lukea: vain ensimmäinen päivämäärä näytetään.',
  'calendar.issue.incomplete': 'Se toistuu liian usein: kaikkia päivämääriä ei näytetä.',
  'calendar.issue.end': 'Sen loppua ei voitu lukea: vain alku näytetään.',
  'calendar.issue.same-uid': 'Muita tapahtumia, joilla on sama tunniste, ei näytetä.',

  'event-view.loading': 'Ladataan…',
  'event-view.missing': 'Tapahtuma on muuttunut tai poistettu. Sulje ikkuna, niin näet kalenterin nykyisellään.',
  'event-view.close': 'Sulje',
  'event-view.when': 'Milloin',
  'event-view.own-zone': 'Annettu aikavyöhykkeellä {$zone}',
  'event-view.repeats': 'Toistuu',
  'event-view.calendar': 'Kalenteri',
  'event-view.status': 'Tila',
  'event-view.location': 'Paikka',
  'event-view.conference': 'Verkkokokous',
  'event-view.url': 'Verkko',
  'event-view.organizer': 'Järjestäjä',
  'event-view.attendees': 'Osallistujat',
  'event-view.attendee': '{$name}: {$answer}',
  'event-view.attendee.optional': '{$name} (valinnainen): {$answer}',
  'event-view.add-contact': 'Lisää yhteystietoihin: {$name}',
  'event-view.attendee.unreached': 'Palvelin ei voinut toimittaa kutsua.',
  'event-view.unsent':
    'Palvelimesi ei kirjoita kenellekään: kutsutut saavat tiedon tapahtumasta ja sen muutoksista sinulta. Liitä kutsu viestiin: viestin saaja lisää tapahtuman kalenteriin avaamalla liitetiedoston.',
  'event-view.unsent.save': 'Tallenna kutsu',
  'event-view.unsent.write': 'Kirjoita heille',
  'event-view.answer.accepted': 'hyväksytty',
  'event-view.answer.declined': 'hylätty',
  'event-view.answer.tentative': 'ehkä',
  'event-view.answer.delegated': 'siirretty toiselle',
  'event-view.answer.none': 'ei vielä vastausta',
  'event-view.alarms': 'Muistutukset',
  'event-view.description': 'Kuvaus',
  'event-view.attachments': 'Liitteet',
  'event-view.attachment.inside': '{$name}, tapahtuman sisällä',
  'event-view.attachment.unnamed': 'Tapahtuman sisällä oleva tiedosto',
  'event-view.categories': 'Luokat',
  'event-view.private': 'Merkitty yksityiseksi',
  'event-view.confidential': 'Merkitty luottamukselliseksi',

  'event.new': 'Uusi tapahtuma',
  'event.edit': 'Muokkaa',
  'event.duplicate': 'Monista',
  'event.move': 'Siirrä…',
  'event.move.hint': 'Siirrä tapahtuma toiseen kalenteriin',
  'event.delete': 'Poista',
  'event.export': 'Vie',
  'event.export.hint': 'Tallenna tapahtuma tiedostoon',
  'event.actions': 'Mitä tapahtumalle voi tehdä',
  'event.card.back': 'Takaisin tapahtumaan',
  'event.card.open': 'Avaa yhteystiedoissa',
  'event.back': 'Takaisin',
  'event.scope.this': 'Vain tämä kerta',
  'event.scope.following': 'Tämä kerta ja seuraavat',
  'event.scope.all': 'Kaikki kerrat',
  'event.edit.question': '{$name} toistuu. Mitä haluat muokata?',
  'event.duplicate.question': '{$name} toistuu. Mitä haluat monistaa?',
  'event.duplicate.this': 'Vain tämä kerta',
  'event.duplicate.all': 'Koko sarja',
  'event.delete.question':
    'Poistetaanko {$name} kalenterista {$calendar}? Se poistetaan palvelimelta, kaikilta kalenteria käyttäviltä laitteilta ja ohjelmilta.',
  'event.delete.which': 'Mitä poistetaan',
  'event.delete.confirm': 'Poista',
  'event.delete.cancel': 'Säilytä',
  'event.delete.reply': 'Ilmoita järjestäjälle ({$people}), että kieltäydyt',
  'event.delete.changed': 'Tapahtumaa muutettiin muualla sillä välin, joten mitään ei poistettu. Tarkista se ja poista se uudelleen, jos vielä haluat.',
  'event.deleted': '{$name} poistettiin.',
  'event.deleted.this': 'Yksi kerta poistettiin: {$name}.',
  'event.deleted.following': '{$name} poistettiin kyseisestä kerrasta alkaen.',
  'event.move.question':
    'Siirretäänkö {$name} kalenterista {$calendar} toiseen kalenteriin? Se siirtyy palvelimella, kaikille näitä kalentereita käyttäville laitteille ja ohjelmille.',
  'event.move.all': 'Se toistuu: kaikki kerrat siirtyvät.',
  'event.move.target': 'Kalenteri',
  'event.move.confirm': 'Siirrä',
  'event.move.cancel': 'Pidä tässä',
  'event.move.changed': 'Tapahtumaa muutettiin muualla sillä välin, joten mitään ei siirretty. Tarkista se ja siirrä se uudelleen, jos vielä haluat.',
  'event.move.gone': 'Tapahtuma poistettiin muualla sillä välin: siirrettävää ei ollut.',
  'event.move.copied': '{$name} kopioitiin kalenteriin {$target}, mutta sitä ei voitu poistaa kalenterista {$calendar}: se on nyt molemmissa kalentereissa.',
  'event.move.refused': '{$target} hylkäsi tapahtuman, ehkä koska se on siellä jo. Mitään ei siirretty.',
  'event.moved': '{$name} siirrettiin kalenteriin {$calendar}.',
  'event.moved.hidden': '{$name} siirrettiin kalenteriin {$calendar}, jota ei näytetä.',
  'event.place.question': 'Muutetaanko {$name}: {$when}?',
  'event.place.repeats': 'Se toistuu. Muut valitsemasi kerrat muuttuvat yhtä paljon kuin tämä.',
  'event.place.drops': `.input {$count :number}
.match $count
one {{Poistaa {$count} erikseen muutetun kerran: se ei sovi uuteen toistoon.}}
* {{Poistaa {$count} erikseen muutettua kertaa: ne eivät sovi uuteen toistoon.}}`,
  'event.place.partial':
    'Kerrat tästä alkaen muutettiin, mutta palvelin ei kertonut, päättikö se aiemman sarjan ennen niitä: jotkin voivat olla kahteen kertaan. Vie muutos loppuun muuttamalla ne uudelleen.',
  'event.place.confirm': 'Muuta',
  'event.place.cancel': 'Jätä ennalleen',
  'event.place.busy': 'Edellistä muutosta tallennetaan vielä. Yritä hetken kuluttua uudelleen.',
  'event.place.organizer': 'Vain järjestäjä voi muuttaa tapahtuman {$name} ajankohtaa.',
  'event.place.changed': 'Tapahtumaa muutettiin muualla sillä välin, joten se jätettiin nykyiselleen. Tarkista se ja muuta sitä uudelleen, jos vielä haluat.',
  'event.placed': '{$name}: uusi ajankohta on {$when}.',
  'event.placed.this': '{$name}: tämän kerran uusi ajankohta on {$when}.',
  'event.placed.following': '{$name} muutettiin tästä kerrasta alkaen; tämän kerran uusi ajankohta on {$when}.',
  'event.placed.all': '{$name}: kaikki kerrat muutettiin. Tämän kerran uusi ajankohta on {$when}.',
  'event.created': 'Tapahtuma luotiin kalenteriin {$calendar}.',
  'event.created.hidden': 'Tapahtuma luotiin kalenteriin {$calendar}, jota ei näytetä.',
  'event.saved': 'Tapahtuma tallennettiin.',
  'event.saved.merged': 'Tapahtuma tallennettiin, mukaan lukien muualla sillä välin tehdyt muutokset.',
  'event.saved.stale':
    'Tapahtuma tallennettiin, mutta sitä ei voitu vielä lukea uudelleen palvelimelta: seuraava päivitys näyttää sen sellaisena kuin se siellä on.',
  'event.refused.missing': 'Tapahtuma on muuttunut tai poistettu. Kalenteri näyttää nykyisen tilanteen.',
  'event.refused.read-only': 'Tämä kalenteri on vain luettavissa.',
  'event.refused.stale': 'Tapahtumaa luetaan uudelleen palvelimelta. Yritä hetken kuluttua uudelleen.',
  'event.refused.unreadable': 'Tapahtumaa ei voi lukea, joten sitä ei voi muuttaa.',
  'event.refused.foreign':
    'Tapahtuma on tallennettu yhdessä jonkin muun, kuten tehtävän, kanssa, jota tämä sovellus ei saa kirjoittaa. Sitä ei voi muuttaa täällä.',

  'scheduling.asking': 'Kysytään palvelimelta, ilmoittaako se muutoksesta muille…',
  'scheduling.organizer.yes': 'Palvelin ilmoittaa itse kutsutuille: {$people}.',
  'scheduling.organizer.maybe': 'Palvelin saattaa itse ilmoittaa kutsutuille: {$people}.',
  'scheduling.organizer.no': 'Palvelin ei ilmoita kenellekään. Näille henkilöille on kerrottava muutoksesta itse: {$people}.',
  'scheduling.attendee.yes': 'Palvelin lähettää vastauksesi järjestäjälle: {$people}.',
  'scheduling.attendee.maybe': 'Palvelin saattaa lähettää vastauksesi järjestäjälle: {$people}.',
  'scheduling.attendee.no': 'Palvelin ei ilmoita kenellekään. Järjestäjälle on kerrottava vastauksesi itse: {$people}.',

  'event-editor.heading.new': 'Uusi tapahtuma',
  'event-editor.heading.edit': 'Muokkaa: {$name}',
  'event-editor.heading.copy': 'Kopio: {$name}',
  'event-editor.scope.this': 'Vain kerta {$date}',
  'event-editor.scope.following': 'Kerta {$date} ja seuraavat',
  'event-editor.scope.all': 'Kaikki kerrat',
  'event-editor.copy.invites-nobody': 'Kopio ei kutsu ketään.',
  'event-editor.calendar': 'Kalenteri',
  'event-editor.title': 'Otsikko',
  'event-editor.answer': 'Vastauksesi',
  'event-editor.answer.hint': 'Sinut on kutsuttu: muut kentät kuuluvat järjestäjälle.',
  'event-editor.start-date': 'Alkamispäivä',
  'event-editor.start-time': 'Alkamisaika',
  'event-editor.end-date': 'Päättymispäivä',
  'event-editor.end-time': 'Päättymisaika',
  'event-editor.first-day': 'Ensimmäinen päivä',
  'event-editor.last-day': 'Viimeinen päivä',
  'event-editor.zone': 'Aikavyöhyke',
  'event-editor.zone.end': 'Päättymisajan aikavyöhyke',
  'event-editor.zone.floating': 'Ei mitään: sama kellonaika kaikkialla',
  'event-editor.zone.apart': 'Se päättyy toisella aikavyöhykkeellä',
  'event-editor.zone.here': '{$zone}: {$when}',
  'event-editor.clashes': `.input {$others :number}
.match $others
0 {{Samaan aikaan: {$events}}}
one {{Samaan aikaan: {$events} ja vielä yksi}}
* {{Samaan aikaan: {$events} ja {$others} muuta}}`,

  'event-view.busy-only': 'Tämä kalenteri kertoo, milloin sen omistaja on varattu, mutta ei syytä.',

  'availability.open': 'Vapaat ajat…',
  'availability.open.hint': 'Luettele vapaat aikasi tekstinä, jonka voi liittää viestiin',
  'availability.heading': 'Vapaat aikani',
  'availability.hint': 'Näiden kalenterien vapaaksi jättämät ajat: {$calendars}. Tekstissä ei mainita tapahtumia.',
  'availability.no-calendar': 'Mitään omista kalentereistasi ei näytetä: vapaita aikoja ei voi päätellä.',
  'availability.days': 'Päivien määrä',
  'availability.weekends': 'Myös viikonloput',
  'availability.least': 'Kesto vähintään',
  'availability.text': 'Kopioitava teksti',
  'availability.line': '{$day}: {$times}',
  'availability.line.none': '{$day}: ei vapaata',
  'availability.zone': '(aikavyöhyke: {$zone})',
  'availability.copy': 'Kopioi',
  'availability.copied': 'Teksti on kopioitu.',
  'availability.selected': 'Selain ei antanut kopioida tekstiä. Se on valittuna: kopioi se näppäimistöllä.',

  'event-editor.repeat': 'Toisto',
  'event-editor.repeat.frequency': 'Toistuu',
  'event-editor.repeat.none': 'Ei toistu',
  'event-editor.repeat.DAILY': 'Päivittäin',
  'event-editor.repeat.WEEKLY': 'Viikoittain',
  'event-editor.repeat.MONTHLY': 'Kuukausittain',
  'event-editor.repeat.YEARLY': 'Vuosittain',
  'event-editor.repeat.custom': 'Mukautetulla säännöllä',
  'event-editor.repeat.custom.kept': 'Tämä lomake ei tarjoa sääntöä, jonka mukaan tapahtuma toistuu. Se säilytetään, ellet valitse toista toistoa.',
  'event-editor.repeat.interval.DAILY': 'Kuinka monen päivän välein',
  'event-editor.repeat.interval.WEEKLY': 'Kuinka monen viikon välein',
  'event-editor.repeat.interval.MONTHLY': 'Kuinka monen kuukauden välein',
  'event-editor.repeat.interval.YEARLY': 'Kuinka monen vuoden välein',
  'event-editor.repeat.weekdays': 'Näinä päivinä',
  'event-editor.repeat.on': 'Ajankohta',
  'event-editor.repeat.on.day': 'Kuukauden {$day :number}. päivä',
  'event-editor.repeat.on.date': 'Sama päivämäärä',
  'event-editor.repeat.on.weekday': `.input {$ordinal :number}
.match $ordinal
1 {{Kuukauden ensimmäinen {$weekday}}}
2 {{Kuukauden toinen {$weekday}}}
3 {{Kuukauden kolmas {$weekday}}}
* {{Kuukauden neljäs {$weekday}}}`,
  'event-editor.repeat.on.last-weekday': 'Kuukauden viimeinen {$weekday}',
  'event-editor.repeat.on.last-day': 'Kuukauden viimeinen päivä',
  'event-editor.repeat.end': 'Päättyy',
  'event-editor.repeat.end.never': 'Ei koskaan',
  'event-editor.repeat.end.until': 'Tiettynä päivänä',
  'event-editor.repeat.end.count': 'Tietyn kertamäärän jälkeen',
  'event-editor.repeat.until': 'Viimeinen päivä',
  'event-editor.repeat.count': 'Kertojen määrä',
  'event-editor.alarm': 'Muistutus {$position :number}',
  'event-editor.alarm.amount': 'Kuinka paljon',
  'event-editor.alarm.unit': 'Yksikkö',
  'event-editor.alarm.relation': 'Milloin',
  'event-editor.alarm.unit.minutes': 'minuuttia',
  'event-editor.alarm.unit.hours': 'tuntia',
  'event-editor.alarm.unit.days': 'päivää',
  'event-editor.alarm.unit.weeks': 'viikkoa',
  'event-editor.alarm.relation.before-start': 'ennen alkua',
  'event-editor.alarm.relation.after-start': 'alun jälkeen',
  'event-editor.alarm.relation.before-end': 'ennen loppua',
  'event-editor.alarm.relation.after-end': 'lopun jälkeen',
  'event-editor.alarm.add': 'Lisää muistutus',
  'event-editor.alarm.remove': 'Poista muistutus {$position :number}',
  'event-editor.conference': 'Verkkokokouksen linkki',
  'event-editor.url': 'Verkko-osoite',
  'event-editor.more': 'Lisää kenttiä',
  'event-editor.category': 'Uusi luokka',
  'event-editor.category.add': 'Lisää',
  'event-editor.category.remove': 'Poista luokka {$name}',
  'event-editor.person': 'Kutsu',
  'event-editor.person.hint': 'Nimi tai ryhmä yhteystiedoistasi, tai sähköpostiosoite.',
  'event-editor.person.add': 'Lisää',
  'event-editor.person.remove': 'Poista {$name}',
  'event-editor.person.role': 'Osallistuminen',
  'event-editor.person.answer': 'Vastaus',
  'event-editor.person.group': `.input {$count :number}
.match $count
one {{ryhmä, {$count} henkilö}}
* {{ryhmä, {$count} henkilöä}}`,
  'event-editor.person.found': `.input {$count :number}
.match $count
0 {{Ketään ei löytynyt. Yhteystietojesi ulkopuolisen henkilön voi kutsua koko sähköpostiosoitteella.}}
one {{{$count} löytyi.}}
* {{{$count} löytyi.}}`,
  'event-editor.person.found.first': '{$count} löytyi; tässä ensimmäiset {$shown}. Löydät muut kirjoittamalla lisää.',
  'event-editor.person.unknown': 'Yhteystiedoissasi ei ole tämännimistä, eikä se ole sähköpostiosoite.',
  'event-editor.person.as': 'Kutsut osoitteella {$address}.',
  'event-editor.person.again': 'Ajankohta on toinen: annetut vastaukset koskivat aiempaa, ja kaikilta kysytään uudelleen.',
  'event-editor.person.busy': 'Varattuna tähän aikaan: {$people}.',
  'event-editor.person.free': 'Vapaana tähän aikaan: {$people}.',
  'event-editor.person.not-yours': '{$name} järjestää tämän tapahtuman, ja vain järjestäjä kutsuu. Jos se olet sinä, anna sähköpostiosoitteesi asetuksissa.',
  'event-editor.own-address.missing': 'Kutsuihin tarvitaan sähköpostiosoitteesi, johon ihmiset vastaavat.',
  'event-editor.role.required': 'tarvitaan',
  'event-editor.role.optional': 'valinnainen',
  'event-editor.role.chair': 'vetää',
  'event-editor.role.informed': 'tiedoksi',
  'event-editor.busy': 'Näytä minut',
  'event-editor.busy.busy': 'Varattuna',
  'event-editor.busy.free': 'Vapaana',
  'event-editor.status.none': 'Ei kerrottu',
  'event-editor.status.CONFIRMED': 'Vahvistettu',
  'event-editor.status.TENTATIVE': 'Alustava',
  'event-editor.status.CANCELLED': 'Peruttu',
  'event-editor.privacy': 'Yksityisyys',
  'event-editor.privacy.PUBLIC': 'Julkinen',
  'event-editor.privacy.PRIVATE': 'Yksityinen',
  'event-editor.privacy.CONFIDENTIAL': 'Luottamuksellinen',
  'event-editor.color': 'Väri',
  'event-editor.color.none': 'Kalenterin väri',
  'event-editor.color.crimson': 'Karmiininpunainen',
  'event-editor.color.orange': 'Oranssi',
  'event-editor.color.gold': 'Kulta',
  'event-editor.color.green': 'Vihreä',
  'event-editor.color.teal': 'Sinivihreä',
  'event-editor.color.skyblue': 'Taivaansininen',
  'event-editor.color.royalblue': 'Kuninkaansininen',
  'event-editor.color.navy': 'Laivastonsininen',
  'event-editor.color.purple': 'Violetti',
  'event-editor.color.hotpink': 'Vaaleanpunainen',
  'event-editor.color.sienna': 'Ruskea',
  'event-editor.color.gray': 'Harmaa',
  'event-editor.problem.date': 'Anna täydellinen päivämäärä.',
  'event-editor.problem.time': 'Anna täydellinen kellonaika.',
  'event-editor.problem.number': 'Anna kokonaisluku, enintään 9999.',
  'event-editor.problem.end': 'Tapahtuma päättyy ennen kuin se alkaa.',
  'event-editor.problem.until': 'Toisto päättyy ennen kuin tapahtuma alkaa.',
  'event-editor.error': 'Tapahtumaa ei tallennettu.',
  'event-editor.error.too-large': 'Tapahtumaa ei tallennettu: se on suurempi kuin kalenteri hyväksyy.',
  'event-editor.error.changing': 'Tapahtumaa ei tallennettu: se muuttuu jatkuvasti palvelimella. Yritä hetken kuluttua uudelleen.',
  'event-editor.error.forbidden': 'Tapahtumaa ei tallennettu: tili ei saa muuttaa tätä kalenteria tai tapahtumaa.',
  'event-editor.error.unauthorized': 'Tapahtumaa ei tallennettu. Kirjaudu uudelleen ja tallenna sitten: muutoksesi ovat tallessa.',
  'event-editor.error.partial':
    'Kerrat tästä alkaen tallennettiin, mutta palvelin ei kertonut, päättikö se aiemman sarjan ennen niitä: jotkin voivat olla kahteen kertaan. Vie muutos loppuun tallentamalla uudelleen.',
  'event-editor.discard.question': 'Hylätäänkö tapahtumaan tekemäsi muutokset?',
  'event-editor.conflict.heading': 'Tätä tapahtumaa muutettiin muualla',
  'event-editor.conflict.nothing': 'ei mitään',
  'event-editor.deleted.heading': 'Tapahtuma poistettiin muualla',
  'event-editor.gone.heading': 'Tätä kertaa ei enää ole',
  'event-editor.gone.explanation': 'Muokatessasi se poistettiin muualla, tai tapahtuman toistoa muutettiin. Säilytä oma versiosi erillisenä tapahtumana, tai hylkää se.',
  'event-editor.gone.keep': 'Säilytä uutena tapahtumana',
  'event-editor.drops.heading': 'Joitakin kertoja menetettäisiin',
  'event-editor.drops.explanation': `.input {$count :number}
.match $count
one {{{$count} kerta oli muutettu erikseen, eikä se sovi uuteen toistoon. Tallentaminen poistaa sen.}}
* {{{$count} kertaa oli muutettu erikseen, eivätkä ne sovi uuteen toistoon. Tallentaminen poistaa ne.}}`,
  'event-editor.drops.confirm': 'Tallenna silti',

  'alarm.at-start': 'Alkaessa',
  'alarm.before-start': '{$duration} ennen alkua',
  'alarm.after-start': '{$duration} alun jälkeen',
  'alarm.at-end': 'Päättyessä',
  'alarm.before-end': '{$duration} ennen loppua',
  'alarm.after-end': '{$duration} lopun jälkeen',

  'recurrence.daily': `.input {$interval :number}
.match $interval
1 {{Joka päivä}}
one {{Joka {$interval}. päivä}}
* {{Joka {$interval}. päivä}}`,
  'recurrence.weekly': `.input {$interval :number}
.match $interval
1 {{Joka viikko}}
one {{Joka {$interval}. viikko}}
* {{Joka {$interval}. viikko}}`,
  'recurrence.weekly-on': `.input {$interval :number}
.match $interval
1 {{Joka viikko: {$days}}}
one {{Joka {$interval}. viikko: {$days}}}
* {{Joka {$interval}. viikko: {$days}}}`,
  'recurrence.monthly': `.input {$interval :number}
.match $interval
1 {{Joka kuukausi}}
one {{Joka {$interval}. kuukausi}}
* {{Joka {$interval}. kuukausi}}`,
  'recurrence.monthly-day': `.input {$interval :number}
.match $interval
1 {{Joka kuukauden {$day :number}. päivä}}
one {{Joka {$interval}. kuukauden {$day :number}. päivä}}
* {{Joka {$interval}. kuukauden {$day :number}. päivä}}`,
  'recurrence.monthly-last-day': `.input {$interval :number}
.match $interval
1 {{Joka kuukauden viimeinen päivä}}
one {{Joka {$interval}. kuukauden viimeinen päivä}}
* {{Joka {$interval}. kuukauden viimeinen päivä}}`,
  'recurrence.monthly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.match $interval $ordinal
1 1 {{Joka kuukauden ensimmäinen {$weekday}}}
1 2 {{Joka kuukauden toinen {$weekday}}}
1 3 {{Joka kuukauden kolmas {$weekday}}}
1 4 {{Joka kuukauden neljäs {$weekday}}}
1 5 {{Joka kuukauden viides {$weekday}, jos sellainen on}}
1 -1 {{Joka kuukauden viimeinen {$weekday}}}
* 1 {{Joka {$interval}. kuukauden ensimmäinen {$weekday}}}
* 2 {{Joka {$interval}. kuukauden toinen {$weekday}}}
* 3 {{Joka {$interval}. kuukauden kolmas {$weekday}}}
* 4 {{Joka {$interval}. kuukauden neljäs {$weekday}}}
* 5 {{Joka {$interval}. kuukauden viides {$weekday}, jos sellainen on}}
* -1 {{Joka {$interval}. kuukauden viimeinen {$weekday}}}
* * {{Joka {$interval}. kuukauden {$weekday}}}`,
  'recurrence.yearly': `.input {$interval :number}
.match $interval
1 {{Joka vuosi}}
one {{Joka {$interval}. vuosi}}
* {{Joka {$interval}. vuosi}}`,
  'recurrence.yearly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.match $interval $ordinal
1 1 {{Joka vuosi, {$month}: ensimmäinen {$weekday}}}
1 2 {{Joka vuosi, {$month}: toinen {$weekday}}}
1 3 {{Joka vuosi, {$month}: kolmas {$weekday}}}
1 4 {{Joka vuosi, {$month}: neljäs {$weekday}}}
1 5 {{Joka vuosi, {$month}: viides {$weekday}, jos sellainen on}}
1 -1 {{Joka vuosi, {$month}: viimeinen {$weekday}}}
* 1 {{Joka {$interval}. vuosi, {$month}: ensimmäinen {$weekday}}}
* 2 {{Joka {$interval}. vuosi, {$month}: toinen {$weekday}}}
* 3 {{Joka {$interval}. vuosi, {$month}: kolmas {$weekday}}}
* 4 {{Joka {$interval}. vuosi, {$month}: neljäs {$weekday}}}
* 5 {{Joka {$interval}. vuosi, {$month}: viides {$weekday}, jos sellainen on}}
* -1 {{Joka {$interval}. vuosi, {$month}: viimeinen {$weekday}}}
* * {{Joka {$interval}. vuosi, {$month}: {$weekday}}}`,
  'recurrence.other': 'Mukautettu sääntö: päivämäärät näkyvät kalenterissa',
  'recurrence.until': 'Viimeinen päivä {$date}',
  'recurrence.times': `.input {$count :number}
.match $count
one {{{$count} kerta}}
* {{{$count} kertaa}}`,

  'contacts.search': 'Etsi yhteystietoja',
  'contacts.group': 'Ryhmä',
  'contacts.group.all': 'Kaikki yhteystiedot',
  'contacts.group.hint': 'Näytä vain yhden ryhmän jäsenet',
  'contacts.group.option': '{$name} ({$size :number})',
  'contacts.options': 'Näyttöasetukset',
  'contacts.name-order': 'Nimien esitystapa',
  'contacts.name-order.formatted': 'Kuten yhteystiedossa',
  'contacts.name-order.given-first': 'Etunimi ensin',
  'contacts.name-order.family-first': 'Sukunimi ensin',
  'contacts.sort-by': 'Järjestys',
  'contacts.sort-by.family': 'Sukunimi',
  'contacts.sort-by.given': 'Etunimi',
  'contacts.sort-by.display': 'Näytettävä nimi',
  'contacts.group-by-company': 'Ryhmittele yrityksen mukaan',
  'contacts.back': 'Takaisin luetteloon',
  'contacts.new': 'Uusi yhteystieto',
  'contacts.new.address-book': 'Uuden yhteystiedon osoitekirja',
  'contacts.edit': 'Muokkaa',
  'contacts.delete': 'Poista',
  'contacts.export': 'Vie',
  'contacts.export.hint': 'Tallenna yhteystieto tiedostoon',
  'contacts.export-list': 'Vie nämä yhteystiedot',
  'contacts.export-list.hint': 'Tallenna luettelon yhteystiedot tiedostoon',
  'contacts.duplicates': 'Kaksoiskappaleet…',
  'contacts.duplicates.hint': 'Etsi kahteen kertaan olevat yhteystiedot niiden yhdistämiseksi',
  'contacts.delete.question':
    'Poistetaanko {$name} osoitekirjasta {$book}? Yhteystieto poistetaan palvelimelta, kaikilta osoitekirjaa käyttäviltä laitteilta ja ohjelmilta.',
  'contacts.delete.confirm': 'Poista',
  'contacts.delete.cancel': 'Säilytä',
  'contacts.delete.changed': 'Yhteystietoa muutettiin muualla sillä välin, joten mitään ei poistettu. Tarkista se ja poista se uudelleen, jos vielä haluat.',
  'contacts.deleted': '{$name} poistettiin.',
  'contacts.move': 'Siirrä…',
  'contacts.move.hint': 'Siirrä yhteystieto toiseen osoitekirjaan',
  'contacts.move.question':
    'Siirretäänkö {$name} osoitekirjasta {$book} toiseen osoitekirjaan? Yhteystieto siirtyy palvelimella, kaikille näitä osoitekirjoja käyttäville laitteille ja ohjelmille.',
  'contacts.move.target': 'Osoitekirja',
  'contacts.move.groups': `.input {$count :number}
.match $count
one {{Se poistuu ryhmästä {$groups}, joka kuuluu osoitekirjaan {$book}.}}
* {{Se poistuu ryhmistä {$groups}, jotka kuuluvat osoitekirjaan {$book}.}}`,
  'contacts.move.confirm': 'Siirrä',
  'contacts.move.cancel': 'Pidä tässä',
  'contacts.move.changed': 'Yhteystietoa muutettiin muualla sillä välin, joten mitään ei siirretty. Tarkista se ja siirrä se uudelleen, jos vielä haluat.',
  'contacts.move.gone': 'Yhteystieto poistettiin muualla sillä välin: siirrettävää ei ollut.',
  'contacts.move.copied': '{$name} kopioitiin osoitekirjaan {$target}, mutta sitä ei voitu poistaa osoitekirjasta {$book}: yhteystieto on nyt molemmissa.',
  'contacts.move.refused': '{$target} hylkäsi yhteystiedon, ehkä koska se on siellä jo. Mitään ei siirretty.',
  'contacts.groups': 'Ryhmät…',
  'contacts.groups.hint': 'Ryhmät, joihin yhteystieto kuuluu',
  'contacts.new-event.hint': 'Kutsu tämä yhteyshenkilö uuteen tapahtumaan',
  'contacts.groups.heading': 'Ryhmät: {$name}',
  'contacts.groups.none': 'Ryhmiä ei vielä ole.',
  'contacts.groups.new': 'Uusi ryhmä',
  'contacts.groups.save': 'Tallenna',
  'contacts.groups.cancel': 'Peruuta',
  'contacts.groups.saved': 'Ryhmät tallennettiin: {$name}.',
  'contacts.groups.remove': 'Poista ryhmästä {$group}',
  'contacts.groups.removed': '{$name} poistettiin ryhmästä {$group}.',
  'contacts.gone': 'Yhteystieto poistettiin muualla sillä välin.',
  'contacts.moved': '{$name} siirrettiin osoitekirjaan {$book}.',
  'contacts.moved.hidden': '{$name} siirrettiin osoitekirjaan {$book}, jota ei näytetä luettelossa.',
  'contacts.several': 'Valitse useita yhteystietoja',
  'contacts.several.count': 'Valittu: {$count :number}',
  'contacts.several.all': 'Valitse kaikki',
  'contacts.several.end': 'Lopeta valinta',
  'contacts.several.none': 'Valitse yhteystietoja luettelosta: niille mahdolliset toiminnot näkyvät sitten tässä.',
  'contacts.several.read-only': 'Osoitekirjassa, jota voit vain lukea, joten ne voi vain viedä tiedostoon: {$count :number}',
  'contacts.several.delete': 'Poistetaanko valitut yhteystiedot ({$count :number})? Ne poistetaan palvelimelta kaikilta laitteilta ja ohjelmilta, jotka käyttävät niiden osoitekirjaa.',
  'contacts.several.move': 'Siirrä valitut yhteystiedot ({$count :number}) toiseen osoitekirjaan. Ne siirtyvät palvelimella kaikilla laitteilla ja ohjelmilla, jotka käyttävät näitä osoitekirjoja.',
  'contacts.several.move.groups': 'Ne poistuvat näistä ryhmistä, jotka kuuluvat niiden nykyiseen osoitekirjaan: {$groups}',
  'contacts.several.groups': 'Valittujen yhteystietojen ryhmät ({$count :number})',
  'contacts.several.deleted': 'Poistettu yhteystietoja: {$count :number}',
  'contacts.several.moved': 'Siirretty yhteystietoja osoitekirjaan {$book}: {$count :number}',
  'contacts.several.saved': 'Yhteystiedot, joiden ryhmät tallennettiin: {$count :number}',
  'contacts.several.left': 'Tekemättä ja edelleen valittuna:',
  'contacts.several.left.changed': 'Muutettu muualla sillä välin: {$names}',
  'contacts.several.left.missing': 'Ei enää olemassa: {$names}',
  'contacts.several.left.read-only': 'Osoitekirjassa, jota voit vain lukea: {$names}',
  'contacts.several.left.stale': 'Luetaan uudelleen palvelimelta, yritä hetken kuluttua: {$names}',
  'contacts.several.left.copied': 'Kopioitu, mutta ei poistettu entisestä osoitekirjasta: {$names}',
  'contacts.several.left.refused': 'Palvelin hylkäsi: {$names}',
  'contacts.several.untried': 'Yrittämättä: {$count :number}',
  'contacts.saved': 'Tallennettu.',
  'contacts.saved.merged': 'Tallennettu. Muualla sillä välin tehdyt muutokset yhdistettiin omiisi.',
  'contacts.saved.stale': 'Tallennettu. Yhteystieto luetaan uudelleen palvelimelta.',

  'duplicates.question': 'Onko tämä sama henkilö?',
  'duplicates.position': 'Pari {$at :number} / {$count :number}',
  'duplicates.reason.card': 'Saman yhteystiedon kopioita',
  'duplicates.reason.name': 'Sama nimi: {$text}',
  'duplicates.reason.email': 'Sama sähköpostiosoite: {$text}',
  'duplicates.reason.phone': 'Sama puhelinnumero: {$text}',
  'duplicates.merge': 'Yhdistä…',
  'duplicates.distinct': 'Ei sama henkilö',
  'duplicates.distinct.done': 'Tätä paria ei enää ehdoteta.',
  'duplicates.previous': 'Edellinen pari',
  'duplicates.next': 'Seuraava pari',
  'duplicates.none': 'Mitkään kaksi yhteystietoa eivät näytä samalta henkilöltä.',
  'duplicates.none.scope': 'Haku koskee vain näytettäviä osoitekirjoja, joita saat muuttaa.',
  'duplicates.set-aside': `.input {$count :number}
.match $count
one {{Yksi pari on jätetty sivuun kahtena eri henkilönä.}}
* {{{$count} paria on jätetty sivuun eri henkilöinä.}}`,
  'duplicates.propose-again': 'Ehdota uudelleen',
  'duplicates.merge.heading': 'Yhdistä kaksi yhteystietoa yhdeksi',
  'duplicates.merge.explanation':
    'Yksi yhteystieto säilyy, ja siinä on molempien sisältö. Toinen poistetaan palvelimelta, kaikilta sen osoitekirjaa käyttäviltä laitteilta ja ohjelmilta.',
  'duplicates.merge.book': 'Säilyvän yhteystiedon osoitekirja',
  'duplicates.merge.lost': 'Katoaa poistettavan yhteystiedon mukana, koska säilyvään se ei enää mahdu: {$properties}.',
  'duplicates.merge.preview': 'Yhteystieto yhdistämisen jälkeen',
  'duplicates.merge.confirm': 'Yhdistä',
  'duplicates.merge.cancel': 'Peruuta',
  'duplicates.merged': 'Kaksi yhteystietoa on nyt yksi: {$name}.',
  'duplicates.changed': 'Toista muutettiin tai se poistettiin muualla sillä välin, joten mitään ei yhdistetty. Tarkista ne ja yhdistä ne uudelleen, jos vielä haluat.',
  'duplicates.both':
    'Yhdistetty yhteystieto tallennettiin, mutta toista ei voitu poistaa: molemmat ovat olemassa. Vie yhdistäminen loppuun yhdistämällä ne uudelleen.',
  'duplicates.both.changed':
    'Yhdistetty yhteystieto tallennettiin, mutta toista muutettiin muualla sillä välin, joten sitä ei poistettu. Tarkista molemmat ja yhdistä ne uudelleen.',

  'editor.heading.new': 'Uusi yhteystieto',
  'editor.heading.edit': 'Muokkaa: {$name}',
  'editor.loading': 'Ladataan yhteystietoa…',
  'editor.refused.missing': 'Yhteystieto ei ole enää osoitekirjassa.',
  'editor.refused.read-only': 'Tämä osoitekirja on vain luettavissa.',
  'editor.refused.stale': 'Yhteystietoa luetaan uudelleen palvelimelta. Yritä hetken kuluttua uudelleen.',
  'editor.refused.unreadable': 'Yhteystietoa ei voi lukea, joten sitä ei voi muokata.',
  'editor.refused.version': 'Yhteystieto on vCard-versiossa, jota tämä sovellus ei muokkaa.',
  'editor.section.name': 'Nimi',
  'editor.section.work': 'Työ',
  'editor.section.photo': 'Kuva',
  'editor.photo.choose': 'Valitse kuva…',
  'editor.photo.replace': 'Vaihda kuva…',
  'editor.photo.remove': 'Poista kuva',
  'editor.photo.unreadable': 'Tiedostoa ei voitu lukea kuvana.',
  'editor.photo.heading': 'Rajaa kuva',
  'editor.photo.frame': 'Kuva sellaisena kuin se tallennetaan',
  'editor.photo.help': 'Rajaa kuva vetämällä sitä tai siirtämällä sitä nuolinäppäimillä. Zoomaa liukusäätimellä tai näppäimillä + ja -.',
  'editor.photo.zoom': 'Zoomaus',
  'editor.photo.use': 'Käytä tätä kuvaa',
  'editor.given': 'Etunimi',
  'editor.additional': 'Muut etunimet',
  'editor.family': 'Sukunimi',
  'editor.prefix': 'Etuliite',
  'editor.suffix': 'Jälkiliite',
  'editor.formatted': 'Näytettävä nimi',
  'editor.formatted.hint': 'Seuraa yllä olevaa nimeä, ellet muuta sitä; tyhjänä se muodostetaan nimestä, organisaatiosta tai sähköpostiosoitteesta.',
  'editor.more-names': 'Lisää nimikenttiä',
  'editor.nickname': 'Lempinimet pilkuilla erotettuina',
  'editor.phonetic-given': 'Etunimi ääntämyksen mukaan',
  'editor.phonetic-family': 'Sukunimi ääntämyksen mukaan',
  'editor.organisation': 'Organisaatio',
  'editor.department': 'Osasto',
  'editor.job-title': 'Tehtävänimike',
  'editor.role': 'Rooli',
  'editor.label': 'Nimiö',
  'editor.label.none': 'Ei nimiötä',
  'editor.label.custom': 'Oma nimiö…',
  'editor.label.custom-text': 'Oma nimiö',
  'editor.preferred': 'Ensisijainen',
  'editor.remove': 'Poista',
  'editor.remove.label': 'Poista {$what} {$position :number}',
  'editor.value.phone': 'Numero',
  'editor.value.email': 'Sähköpostiosoite',
  'editor.value.url': 'Verkko-osoite',
  'editor.value.messaging': 'Viestintäosoite',
  'editor.value.related': 'Nimi',
  'editor.date.day': 'Päivä',
  'editor.date.month': 'Kuukausi',
  'editor.date.year': 'Vuosi, jos tiedossa',
  'editor.date.as-written': 'Kirjoitettu muodossa ”{$value}”.',
  'editor.date.incomplete': 'Anna päivä ja kuukausi. Vuodessa on neljä numeroa, tai se jää tyhjäksi.',
  'editor.date.impossible': 'Tässä kuussa ei ole tätä päivää.',
  'editor.value.note': 'Muistiinpano',
  'editor.street': 'Katuosoite',
  'editor.locality': 'Paikkakunta',
  'editor.region': 'Alue',
  'editor.postal-code': 'Postinumero',
  'editor.country': 'Maa',
  'editor.categories': 'Luokat pilkuilla erotettuina',
  'editor.add.phone': 'Lisää puhelinnumero',
  'editor.add.email': 'Lisää sähköpostiosoite',
  'editor.add.address': 'Lisää osoite',
  'editor.add.url': 'Lisää verkko-osoite',
  'editor.add.messaging': 'Lisää viestintäosoite',
  'editor.add.related': 'Lisää läheinen',
  'editor.add.date': 'Lisää päivämäärä',
  'editor.save': 'Tallenna',
  'editor.cancel': 'Peruuta',
  'editor.saving': 'Tallennetaan…',
  'editor.error': 'Yhteystietoa ei tallennettu.',
  'editor.error.too-large': 'Yhteystieto on suurempi kuin osoitekirja hyväksyy.',
  'editor.error.changing': 'Yhteystieto muuttuu jatkuvasti palvelimella. Yritä hetken kuluttua uudelleen.',
  'editor.error.forbidden': 'Tili ei saa muuttaa tätä osoitekirjaa.',
  'editor.error.unauthorized': 'Kirjaudu uudelleen ja tallenna sitten: muutoksesi ovat tallessa.',
  'editor.discard.question': 'Hylätäänkö yhteystietoon tekemäsi muutokset?',
  'editor.discard.confirm': 'Hylkää muutokset',
  'editor.discard.keep': 'Jatka muokkaamista',

  'conflict.heading': 'Tätä yhteystietoa muutettiin muualla',
  'conflict.explanation': 'Näitä kenttiä on muutettu sekä täällä että muualla sen jälkeen, kun aloitit. Valitse kunkin kohdalla, mitä säilytetään.',
  'conflict.again': 'Näitä kenttiä muutettiin muualla vielä kerran valintojesi aikana. Mitään ei ole vielä tallennettu: valitse uudelleen.',
  'conflict.kept': `.input {$count :number}
.match $count
0 {{Muualla muihin kenttiin tehdyt muutokset säilytetään.}}
one {{Toinen muutoksesi ja muualla muihin kenttiin tehdyt muutokset säilytetään.}}
* {{{$count} muuta muutostasi ja muualla muihin kenttiin tehdyt muutokset säilytetään.}}`,
  'conflict.field': '{$field}',
  'conflict.mine': 'Oma: {$value}',
  'conflict.theirs': 'Muualla: {$value}',
  'conflict.both': 'Säilytä molemmat',
  'conflict.removed': 'poistettu',
  'conflict.photo': 'kuva',
  'conflict.save': 'Tallenna näillä valinnoilla',
  'conflict.cancel': 'Takaisin muokkaukseen',
  'conflict.recreate.heading': 'Yhteystieto poistettiin muualla',
  'conflict.recreate.explanation': 'Se poistettiin muokatessasi. Luo se uudelleen muutoksinesi, tai hylkää ne.',
  'conflict.recreate': 'Luo uudelleen',
  'conflict.discard': 'Hylkää muutokseni',

  'contact-list.label': 'Yhteystiedot',
  'contact-list.loading': 'Ladataan yhteystietoja…',
  'contact-list.count': `.input {$count :number}
.match $count
one {{{$count} yhteystieto}}
* {{{$count} yhteystietoa}}`,
  'contact-list.filtered': `.input {$total :number}
.match $total
one {{{$count :number} / {$total} yhteystieto}}
* {{{$count :number} / {$total} yhteystietoa}}`,
  'contact-list.none': 'Näytettävissä osoitekirjoissa ei ole yhteystietoja.',
  'contact-list.no-match': 'Mikään yhteystieto ei täsmää.',
  'contact-list.no-name': 'Ei nimeä',
  'contact-list.unreadable': 'Lukukelvoton yhteystieto',
  'contact-list.no-company': 'Ei yritystä',
  'contact-list.address-book': 'Osoitekirjassa {$name}',

  'contact-view.empty': 'Valitse yhteystieto, niin näet sen tässä.',
  'contact-view.loading': 'Ladataan…',
  'contact-view.missing': 'Yhteystieto ei ole enää näytettävissä osoitekirjoissa.',
  'contact-view.unreadable': 'Yhteystietoa ei voi lukea: sen tiedot eivät ole kelvollinen vCard.',
  'contact-view.photo': 'Kuva: {$name}',
  'contact-view.photo.external': 'Muualle tallennettu kuva, ei ladattu: {$url}',
  'contact-view.photo.unsupported': 'Kuva on muodossa, jota tämä sovellus ei näytä.',
  'contact-view.address-book': 'Osoitekirja: {$name}',
  'contact-view.company': 'Yritys',
  'contact-view.phonetic': 'Ääntämys: {$name}',
  'contact-view.nicknames': 'Tunnetaan myös nimellä {$names}',
  'contact-view.preferred': 'ensisijainen',
  'contact-view.binary': 'Tietoja ei näytetä',
  'contact-view.map': 'Kartta',
  'contact-view.map.label': 'Kartta: {$place}',
  'contact-view.gender': 'Sukupuoli',
  'contact-view.gender.M': 'Mies',
  'contact-view.gender.F': 'Nainen',
  'contact-view.gender.O': 'Muu',
  'contact-view.gender.N': 'Ei mikään tai ei sovellu',
  'contact-view.gender.U': 'Tuntematon',
  'contact-view.section.phone': 'Puhelin',
  'contact-view.section.email': 'Sähköposti',
  'contact-view.section.address': 'Osoitteet',
  'contact-view.section.url': 'Verkko',
  'contact-view.section.messaging': 'Viestintä',
  'contact-view.section.related': 'Läheiset',
  'contact-view.section.date': 'Päivämäärät',
  'contact-view.section.geo': 'Sijainti',
  'contact-view.section.note': 'Muistiinpanot',
  'contact-view.section.other': 'Muut',
  'contact-view.section.categories': 'Luokat',
  'contact-view.section.groups': 'Ryhmät',
  'contact-view.section.events': 'Tapahtumat',
  'contact-view.events.limit': 'Näytettävissä kalentereissa',
  'contact-view.events.none': 'Näytettävissä kalentereissa ei ole tapahtumia tämän henkilön kanssa.',
  'contact-view.events.all': 'Kaikki tapahtumat',

  'label.home': 'koti',
  'label.work': 'työ',
  'label.mobile': 'matkapuhelin',
  'label.iphone': 'iPhone',
  'label.main': 'päänumero',
  'label.fax': 'faksi',
  'label.home-fax': 'kotifaksi',
  'label.work-fax': 'työfaksi',
  'label.other-fax': 'muu faksi',
  'label.pager': 'hakulaite',
  'label.voice': 'puhe',
  'label.text': 'tekstiviestit',
  'label.textphone': 'tekstipuhelin',
  'label.video': 'video',
  'label.car': 'auto',
  'label.other': 'muu',
  'label.homepage': 'kotisivu',
  'label.blog': 'blogi',
  'label.social': 'some-profiili',
  'label.key': 'julkinen avain',
  'label.source': 'kortin lähde',
  'label.free-busy': 'vapaat tai varatut ajat',
  'label.calendar': 'kalenteri',
  'label.calendar-request': 'kokouspyynnöt',
  'label.directory': 'hakemisto',
  'label.contact': 'yhteydenottosivu',
  'label.school': 'koulu',
  'label.spouse': 'aviopuoliso',
  'label.partner': 'kumppani',
  'label.child': 'lapsi',
  'label.parent': 'vanhempi',
  'label.father': 'isä',
  'label.mother': 'äiti',
  'label.sibling': 'sisarus',
  'label.brother': 'veli',
  'label.sister': 'sisko',
  'label.kin': 'sukulainen',
  'label.friend': 'ystävä',
  'label.acquaintance': 'tuttava',
  'label.colleague': 'kollega',
  'label.neighbour': 'naapuri',
  'label.assistant': 'avustaja',
  'label.manager': 'esihenkilö',
  'label.emergency': 'yhteyshenkilö hätätilanteessa',
  'label.agent': 'edustaja',
  'label.birthday': 'syntymäpäivä',
  'label.anniversary': 'vuosipäivä',
  'label.death': 'kuolinpäivä',

  'property.tel': 'puhelin',
  'property.email': 'sähköposti',
  'property.adr': 'osoite',
  'property.url': 'verkkosivu',
  'property.impp': 'viestintä',
  'property.note': 'muistiinpano',
  'property.fn': 'nimi',
  'property.n': 'nimi',
  'property.org': 'organisaatio',
  'property.label': 'osoitetarra',
  'property.lang': 'kieli',
  'property.tz': 'aikavyöhyke',
  'property.geo': 'sijainti',
  'property.kind': 'laji',
  'property.birthplace': 'syntymäpaikka',
  'property.deathplace': 'kuolinpaikka',
  'property.expertise': 'asiantuntemus',
  'property.hobby': 'harrastus',
  'property.interest': 'kiinnostuksen kohde',
  'property.mailer': 'sähköpostiohjelma',
  'property.sound': 'ääni',
  'property.key': 'julkinen avain',
  'property.maiden-name': 'syntymänimi',
  'property.date': 'päivämäärä',
  'property.related': 'läheinen',

  'browser.outdated': 'Selain on liian vanha, joten sovellus ei voi käynnistyä.',
  'browser.outdated.advice': 'Päivitä selain. Sovellus vaatii selaimen Firefox {$firefox}, Chrome tai Edge {$chromium}, Safari {$safari} tai uudemman version.',
  'browser.missing': 'Selaimesta puuttuu:',
  'config.failed': 'Sivustoa ei ole määritetty oikein, joten sovellus ei voi käynnistyä.',
  'config.failed.advice': 'Kerro asiasta sivuston ylläpitäjälle; alla olevista tiedoista on hänelle apua.',
  'config.unreachable': 'Määritystiedostoa {$url} ei voitu ladata: pyyntö epäonnistui.',
  'config.status': 'Määritystiedostoa {$url} ei voitu ladata: palvelin vastasi HTTP-tilalla {$status}.',
  'config.not-json': 'Määritystiedosto {$url} ei ole kelvollista JSONia.',
  'config.invalid': 'Määritystiedostossa {$url} on virheitä:',
  'config.problem.missing': '{$path}: tämä asetus on pakollinen.',
  'config.problem.unknown': '{$path}: tuntematon asetus; tarkista sen kirjoitusasu.',
  'config.problem.not-object': '{$path}: odotettiin objektia.',
  'config.problem.not-string': '{$path}: odotettiin merkkijonoa.',
  'config.problem.empty': '{$path}: ei saa olla tyhjä.',
  'config.problem.not-url': '{$path}: ei kelvollinen URL.',
  'config.problem.not-http-url': '{$path}: on oltava http- tai https-URL.',
  'config.problem.insecure': '{$path}: on käytettävä https-yhteyttä; pelkkä http on sallittu vain localhostille.',
  'config.problem.credentials': '{$path}: ei saa sisältää käyttäjätunnusta tai salasanaa.',
  'config.problem.mode': '{$path}: odotettiin arvoa "pinned" tai "open".',
  'config.problem.servers': '{$path}: odotettiin arvoa "any" tai luetteloa sallituista palvelimista.',
  'config.problem.not-origin': '{$path}: odotettiin palvelimen osoitetta ilman polkua, esimerkiksi https://dav.example.org.',
  'config.problem.locale': '{$path}: ei kelvollinen kielitunniste.',
  'config.problem.time-zone': '{$path}: ei aikavyöhyke, jonka tämä selain tuntee.',
  'config.problem.map-address': '{$path}: on oltava absoluuttinen http- tai https-URL, jossa on paikkamerkki query.',
  'config.problem.map-coordinates': '{$path}: on oltava absoluuttinen http- tai https-URL, jossa ovat paikkamerkit latitude ja longitude.',
  'config.problem.not-count': '{$path}: on oltava kokonaisluku, vähintään 1.',
};
