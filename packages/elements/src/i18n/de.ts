// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Translation } from './languages.js';

/**
 * The German catalogue, addressed formally ("Sie"). It avoids the masculine
 * for people of whom nothing is known ("Teilnehmende", "die Administration").
 *
 * It is complete: a message that the English catalogue gains and that this
 * one lacks does not compile. Loaded on demand (ADR 0015).
 */
export const de: Translation = {
  'common.details': 'Details',
  'common.working': 'In Arbeit…',
  'common.undo': 'Rückgängig machen',
  'common.undone': 'Die Änderung wurde rückgängig gemacht.',
  'common.undo.changed': 'Inzwischen wurde anderswo noch etwas geändert, daher wurde nichts rückgängig gemacht.',
  'common.undo.partly': 'Nicht alles wurde rückgängig gemacht: Ein Teil wurde inzwischen anderswo geändert und blieb, wie er ist.',
  'source-link.label': 'Quellcode',
  'accessibility-link.label': 'Barrierefreiheit',

  'shell.signed-in-as': 'Angemeldet als {$user}',
  'shell.signed-in-as-on': 'Angemeldet als {$user} auf {$server}',
  'shell.sign-out': 'Abmelden',
  'shell.sections': 'Bereiche',
  'shell.section.calendar': 'Kalender',
  'shell.section.contacts': 'Kontakte',
  'shell.preferences': 'Einstellungen…',
  'shell.shortcuts': 'Tastenkürzel…',
  'shell.forget': 'Daten in diesem Browser löschen',
  'shell.forget.hint':
    'Löscht die in diesem Browser gespeicherten Kalender und Kontakte und meldet alle Tabs dieser Anwendung ab. Auf einem gemeinsam genutzten Computer ratsam.',
  'shell.forget.done': 'Die in diesem Browser gespeicherten Daten wurden gelöscht.',
  'shell.forget.failed': 'Die in diesem Browser gespeicherten Daten konnten nicht gelöscht werden.',
  'shell.failed': 'Die Anwendung konnte nicht starten.',
  'shell.failed.advice': 'Laden Sie die Seite neu; besteht das Problem weiter, informieren Sie die Administration dieser Website.',

  'sign-in.heading': 'Anmelden',
  'sign-in.username': 'Benutzername',
  'sign-in.password': 'Passwort',
  'sign-in.advanced': 'Erweitert',
  'sign-in.start-url': 'Adresse Ihres Kontos oder einer Sammlung',
  'sign-in.start-url.hint': 'Nur nötig, wenn kein Dienst gefunden wird: die Adresse, die Sie von der Administration erhalten haben, etwa /dav/alice/.',
  'sign-in.submit': 'Anmelden',
  'sign-in.progress': 'Anmeldung läuft…',
  'sign-in.colon': 'Ein Benutzername darf keinen Doppelpunkt (:) enthalten.',
  'sign-in.start-url.invalid': 'Diese Adresse gehört nicht zum Server dieser Anwendung, {$origin}.',
  'sign-in.server': 'Server oder E-Mail-Adresse',
  'sign-in.server.hint': 'Zum Beispiel dav.example.org. Ihr Benutzername und Ihr Passwort werden nur an diesen Server gesendet.',
  'sign-in.server.hint.listed': 'Zur Auswahl: {$servers}. Ihr Benutzername und Ihr Passwort werden nur an diesen Server gesendet.',
  'sign-in.server.invalid': 'Das ist weder die Adresse eines Servers noch eine E-Mail-Adresse.',
  'sign-in.server.insecure': 'Die Adresse muss mit https beginnen: Ein Passwort wird nie unverschlüsselt gesendet.',
  'sign-in.server.not-allowed': 'Diese Anwendung darf nicht mit diesem Server verwendet werden.',
  'sign-in.server.moved':
    'Dieser Server gibt an, dass seine Kalender und Kontakte auf einem anderen liegen: {$server}. Ihr Benutzername und Ihr Passwort wurden nicht dorthin gesendet.',
  'sign-in.server.moved.advice': 'Fahren Sie nur fort, wenn Sie diesen Server kennen.',
  'sign-in.server.moved.continue': 'Weiter mit {$server}',

  'reauth.heading': 'Erneut anmelden',
  'reauth.explanation': 'Der Server akzeptiert Ihr Passwort nicht mehr. Geben Sie es erneut ein, um fortzufahren; nichts auf diesem Bildschirm geht verloren.',
  'reauth.submit': 'Weiter',
  'reauth.progress': 'Wird geprüft…',

  'diagnosis.unauthorized': 'Benutzername oder Passwort falsch.',
  'diagnosis.unauthorized.advice': 'Prüfen Sie beides und versuchen Sie es erneut.',
  'diagnosis.forbidden': 'Dieses Konto darf diesen Server nicht verwenden.',
  'diagnosis.forbidden.advice': 'Bitten Sie die Administration des Servers um Zugriff.',
  'diagnosis.forbidden.explanation': 'Der Server antwortete mit 403 Forbidden: Prüfen Sie die Rechte des Kontos auf dem Server.',
  'diagnosis.cors': 'Der Server ist erreichbar, lehnt aber Anfragen dieser Anwendung ab.',
  'diagnosis.cors.advice': 'Informieren Sie die Administration dieser Website.',
  'diagnosis.cors.advice.open': 'Die Administration jenes Servers muss sie zulassen.',
  'diagnosis.cors.explanation':
    'Der Browser hat die Antwort blockiert: Der DAV-Server muss CORS-Header senden, die den Ursprung dieser Anwendung zulassen (Spezifikation, Abschnitt 8.3).',
  'diagnosis.network': 'Der Server ist nicht erreichbar.',
  'diagnosis.network.advice': 'Prüfen Sie Ihre Netzwerkverbindung und versuchen Sie es dann erneut.',
  'diagnosis.network.advice.open': 'Prüfen Sie die Adresse und Ihre Netzwerkverbindung und versuchen Sie es dann erneut.',
  'diagnosis.network.explanation': 'Ein Problem mit dem Netzwerk, dem DNS oder dem Zertifikat: Browser unterscheiden sie nicht.',
  'diagnosis.timeout': 'Der Server hat nicht rechtzeitig geantwortet.',
  'diagnosis.timeout.advice': 'Versuchen Sie es gleich noch einmal.',
  'diagnosis.timeout.explanation': 'Die Anfrage wurde nach Ablauf der Frist abgebrochen.',
  'diagnosis.no-service': 'Unter dieser Adresse wurde kein Kalender- oder Kontaktdienst gefunden.',
  'diagnosis.no-service.advice': 'Informieren Sie die Administration dieser Website oder geben Sie unter „Erweitert“ die Adresse Ihres Kontos an.',
  'diagnosis.no-service.advice.open':
    'Prüfen Sie die Adresse oder geben Sie die vollständige Adresse Ihres Kontos ein, wie die Administration jenes Servers sie angibt.',
  'diagnosis.no-service.explanation':
    'Es wurde kein Principal gefunden: Der Server antwortete mit 404 oder 405 oder mit einem Multistatus ohne current-user-principal.',
  'diagnosis.unexpected': 'Der Server hat unerwartet geantwortet.',
  'diagnosis.unexpected.advice': 'Informieren Sie die Administration dieser Website.',
  'diagnosis.unexpected.explanation': 'Die Antwort ist kein XML oder nicht der Multistatus, den WebDAV verlangt.',
  'diagnosis.server-error': 'Beim Antworten ist auf dem Server ein Fehler aufgetreten.',
  'diagnosis.server-error.advice': 'Versuchen Sie es später erneut; besteht das Problem weiter, informieren Sie die Administration dieser Website.',
  'diagnosis.server-error.explanation': 'Der Server antwortete mit einem 5xx-Status.',
  'diagnosis.refused': 'Diese Adresse ist nicht zulässig.',
  'diagnosis.refused.advice': 'Anfragen dürfen nur an den Server dieser Anwendung gehen, über HTTPS.',
  'diagnosis.refused.explanation': 'Die Anfrage wurde vor dem Senden abgelehnt.',
  'diagnosis.moved': 'Der Server verweist diese Anwendung an eine andere Adresse.',
  'diagnosis.moved.advice': 'Informieren Sie die Administration dieser Website.',
  'diagnosis.moved.explanation':
    'Die Anfrage wurde an einen anderen Ursprung umgeleitet, wohin die Anmeldedaten nicht folgen: Die DAV-Basis muss die Adresse sein, die antwortet.',
  'diagnosis.policy': 'Diese Anwendung ist nicht dafür eingerichtet, diesen Server zu erreichen.',
  'diagnosis.policy.advice': 'Informieren Sie die Administration dieser Website.',
  'diagnosis.policy.explanation':
    'Der Browser hat die Anfrage blockiert: Die Direktive connect-src im Header Content-Security-Policy dieser Website muss den Ursprung des DAV-Servers nennen (Spezifikation, Abschnitt 8.3).',
  'diagnosis.storage': 'Dieser Browser konnte die Daten, die er für diese Anwendung speichert, nicht verwenden.',
  'diagnosis.storage.advice': 'Laden Sie die Seite neu; besteht das Problem weiter, schaffen Sie Platz auf diesem Gerät.',
  'diagnosis.storage.explanation': 'Die lokale Datenbank (IndexedDB) ist nicht nutzbar: Sie ist voll, wurde gelöscht oder ist hier nicht erlaubt.',
  'diagnosis.not-loaded': 'Dieser Teil der Anwendung konnte nicht geladen werden.',
  'diagnosis.not-loaded.advice': 'Laden Sie die Seite neu und versuchen Sie es noch einmal.',
  'diagnosis.not-loaded.explanation': 'Eine der Dateien ist nicht angekommen: Das Netzwerk hat versagt, oder die Website wurde aktualisiert, nachdem diese Seite geöffnet wurde.',
  'diagnosis.signed-out': 'Sie sind abgemeldet.',
  'diagnosis.signed-out.advice': 'Melden Sie sich an und versuchen Sie es noch einmal.',
  'diagnosis.other': 'Es ist ein unerwarteter Fehler aufgetreten.',
  'diagnosis.other.advice': 'Versuchen Sie es erneut; besteht das Problem weiter, informieren Sie die Administration dieser Website.',
  'diagnosis.other.explanation': 'Ein Fehler, den die Anwendung nicht einordnen kann; die folgenden Zeilen helfen bei einer Fehlermeldung.',
  'detail.request': 'Anfrage: {$method} {$url}',
  'detail.status': 'HTTP-Status: {$status}',
  'detail.content-type': 'Inhaltstyp: {$type}',
  'detail.error': 'Fehler: {$kind}, {$message}',
  'detail.address': 'Die Adresse oben kann Ihren Benutzernamen enthalten: Entfernen Sie ihn, bevor Sie diese Zeilen weitergeben.',

  'collections.heading': 'Ihre Kalender und Adressbücher',
  'collections.address-books': 'Adressbücher',
  'collections.calendars': 'Kalender',
  'collections.other-calendars': 'Kalender ohne Termine',
  'collections.other-calendars.hint': 'Diese Kalender enthalten nur Aufgaben oder Journaleinträge, die diese Anwendung nicht anzeigt.',
  'collections.read-only': '(nur lesbar)',
  'collections.busy-only': '(nur belegte Zeiten)',
  'collections.busy-times.refused': 'Der Server teilt nicht mehr mit, wann diese Person belegt ist. Vielleicht hat sie die Freigabe beendet.',
  'collections.busy-times.failed': 'Der Server konnte nicht mitteilen, wann diese Person belegt ist.',
  'collections.choose': 'Wählen Sie die Kalender und Adressbücher, die angezeigt werden sollen. Sie können das jederzeit ändern.',
  'collections.none': 'In diesem Konto gibt es noch keine Kalender oder Adressbücher.',
  'collections.none.advice': 'Legen Sie sie mit einer anderen Anwendung an oder fragen Sie, wer den Server betreibt.',
  'collections.none.create': 'Legen Sie unten eines an.',
  'collections.empty.addressbook': 'Noch kein Adressbuch.',
  'collections.empty.calendar': 'Noch kein Kalender.',
  'collections.new.addressbook': 'Neues Adressbuch…',
  'collections.new.calendar': 'Neuer Kalender…',
  'collections.edit.label.addressbook': 'Adressbuch {$name} bearbeiten',
  'collections.edit.label.calendar': 'Kalender {$name} bearbeiten',
  'collections.dialog.new.addressbook': 'Neues Adressbuch',
  'collections.dialog.new.calendar': 'Neuer Kalender',
  'collections.dialog.edit.addressbook': 'Adressbuch {$name} bearbeiten',
  'collections.dialog.edit.calendar': 'Kalender {$name} bearbeiten',
  'collections.name': 'Name',
  'collections.name.taken.addressbook': 'Ein anderes Adressbuch hat bereits diesen Namen.',
  'collections.name.taken.calendar': 'Ein anderer Kalender hat bereits diesen Namen.',
  'collections.color': 'Farbe',
  'collections.no-color': 'Keine Farbe',
  'collections.create': 'Anlegen',
  'collections.save': 'Speichern',
  'collections.cancel': 'Abbrechen',
  'collections.delete.addressbook': 'Dieses Adressbuch löschen…',
  'collections.delete.calendar': 'Diesen Kalender löschen…',
  'collections.delete.question.addressbook': `.input {$count :number}
.match $count
0 {{Adressbuch {$name} löschen? Es enthält keine Kontakte.}}
one {{Adressbuch {$name} und seinen Kontakt löschen?}}
* {{Adressbuch {$name} und seine {$count} Kontakte löschen?}}`,
  'collections.delete.question.calendar': `.input {$count :number}
.match $count
0 {{Kalender {$name} löschen? Er enthält keine Termine.}}
one {{Kalender {$name} und seinen Termin löschen?}}
* {{Kalender {$name} und seine {$count} Termine löschen?}}`,
  'collections.delete.unseen': 'Außerdem enthalten, von dieser Anwendung aber nicht angezeigt:',
  'collections.delete.unseen.none': 'Aufgaben oder Journaleinträge sind nicht enthalten.',
  'collections.delete.unseen.tasks': `.input {$count :number}
.match $count
one {{{$count} Aufgabe}}
* {{{$count} Aufgaben}}`,
  'collections.delete.unseen.journals': `.input {$count :number}
.match $count
one {{{$count} Journaleintrag}}
* {{{$count} Journaleinträge}}`,
  'collections.delete.unseen.confirm': 'Auch diese löschen',
  'collections.delete.scheduling.yes':
    'Haben Termine weitere Teilnehmende, benachrichtigt der Server sie von sich aus: Eingeladene darüber, dass der Termin abgesagt ist; Einladende darüber, dass die Einladung abgelehnt ist.',
  'collections.delete.scheduling.maybe':
    'Haben Termine weitere Teilnehmende, benachrichtigt der Server sie möglicherweise von sich aus: Eingeladene darüber, dass der Termin abgesagt ist; Einladende darüber, dass die Einladung abgelehnt ist.',
  'collections.delete.warning': 'Gelöscht wird auf dem Server, für alle Geräte und Programme, die darauf zugreifen. Das lässt sich nicht rückgängig machen.',
  'collections.delete.changed.addressbook': 'Das Adressbuch hat sich inzwischen geändert, daher wurde nichts gelöscht.',
  'collections.delete.changed.calendar': 'Der Kalender hat sich inzwischen geändert, daher wurde nichts gelöscht.',
  'collections.delete.confirm.addressbook': 'Adressbuch löschen',
  'collections.delete.confirm.calendar': 'Kalender löschen',
  'collections.delete.keep': 'Behalten',
  'collections.working': 'In Arbeit…',
  'collections.error': 'Es wurde nichts geändert.',
  'collections.created.addressbook': 'Das Adressbuch {$name} wurde angelegt.',
  'collections.created.calendar': 'Der Kalender {$name} wurde angelegt.',
  'collections.updated.addressbook': 'Das Adressbuch {$name} wurde gespeichert.',
  'collections.updated.calendar': 'Der Kalender {$name} wurde gespeichert.',
  'collections.color-refused.addressbook': 'Der Server speichert keine Farben für Adressbücher, daher hat dieses keine.',
  'collections.color-refused.calendar': 'Der Server speichert keine Farben für Kalender, daher hat dieser keine.',
  'collections.deleted.addressbook': 'Das Adressbuch {$name} wurde gelöscht.',
  'collections.deleted.calendar': 'Der Kalender {$name} wurde gelöscht.',
  'collections.delete.conflict': 'Der Server löscht {$name} nicht, vielleicht weil andere Personen Zugriff darauf haben. Beenden Sie zuerst die Freigabe.',
  'collections.import': 'Importieren…',
  'collections.import.hint': 'Termine oder Kontakte aus einer Datei zu einem Kalender oder einem Adressbuch hinzufügen',
  'collections.export': 'Exportieren…',
  'collections.export.hint': 'Einen ganzen Kalender oder ein ganzes Adressbuch in einer Datei speichern',

  'import.heading': 'Aus einer Datei importieren',
  'import.heading.named': '{$name} importieren',
  'import.drop': 'Datei hier ablegen, um sie zu importieren',
  'import.drop.several': 'Nur eine Datei auf einmal',
  'import.intro': 'Termine aus einer .ics-Datei oder Kontakte aus einer .vcf-Datei. Sie sehen den Inhalt, bevor etwas geschrieben wird.',
  'import.file': 'Datei',
  'import.cancel': 'Abbrechen',
  'import.close': 'Schließen',
  'import.other-file': 'Andere Datei wählen',
  'import.reading': '{$name} wird gelesen…',
  'import.error.nothing': 'Diese Datei enthält weder Termine noch Kontakte: {$name}.',
  'import.error.too-large': 'Hier können Dateien bis {$megabytes :number} MB importiert werden, und {$name} ist größer.',
  'import.error.too-many': 'Es können höchstens {$items :number} Termine oder Kontakte auf einmal importiert werden, und {$name} enthält mehr.',
  'import.error.failed': 'Diese Datei konnte nicht gelesen werden: {$name}.',
  'import.error.encoding':
    'Speichern Sie {$name} erneut als UTF-8, mit dem Programm, aus dem die Datei stammt, oder mit einem Texteditor, und importieren Sie sie dann.',
  'import.encoding':
    'Die Datei gibt nicht an, wie ihre Buchstaben kodiert sind, und verwendet nicht UTF-8, wie sie sollte. Gelesen wie die meisten westeuropäischen Dateien (Windows-1252), lautet sie:',
  'import.encoding.question': 'Ist das gut lesbar?',
  'import.encoding.yes': 'Ja, fortfahren',
  'import.encoding.no': 'Nein',
  'import.count.calendar': `.input {$count :number}
.match $count
one {{Die Datei enthält {$count} Termin.}}
* {{Die Datei enthält {$count} Termine.}}`,
  'import.count.addressbook': `.input {$count :number}
.match $count
one {{Die Datei enthält {$count} Kontakt.}}
* {{Die Datei enthält {$count} Kontakte.}}`,
  'import.target': 'Importieren in',
  'import.no-target.calendar':
    'In keinen der angezeigten Kalender kann geschrieben werden. Zeigen Sie einen an oder legen Sie einen an und importieren Sie dann die Datei.',
  'import.no-target.addressbook':
    'In keines der angezeigten Adressbücher kann geschrieben werden. Zeigen Sie eines an oder legen Sie eines an und importieren Sie dann die Datei.',
  'import.comparing': 'Vergleich mit {$name}…',
  'import.compare.failed': 'Die Datei konnte nicht mit {$name} verglichen werden, daher kann dort nichts importiert werden.',
  'import.new': `.input {$count :number}
.match $count
one {{{$count} ist neu.}}
* {{{$count} sind neu.}}`,
  'import.same': `.input {$count :number}
.match $count
one {{{$count} ist bereits vorhanden und gleich.}}
* {{{$count} sind bereits vorhanden und gleich.}}`,
  'import.differing': `.input {$count :number}
.match $count
one {{{$count} ist bereits vorhanden und weicht ab.}}
* {{{$count} sind bereits vorhanden und weichen ab.}}`,
  'import.policy': 'Bei Abweichungen',
  'import.policy.skip': 'Lassen, wie es auf dem Server ist',
  'import.policy.update': 'Durch den Inhalt der Datei ersetzen',
  'import.policy.copy': 'Den Inhalt der Datei daneben als Kopie importieren',
  'import.older': `.input {$count :number}
.match $count
one {{{$count} davon ist in der Datei älter als auf dem Server.}}
* {{{$count} davon sind in der Datei älter als auf dem Server.}}`,
  'import.kept': `.input {$count :number}
.match $count
one {{{$count} davon enthält auch eine Aufgabe oder einen Journaleintrag oder ist nicht lesbar und wird nie ersetzt.}}
* {{{$count} davon enthalten auch eine Aufgabe oder einen Journaleintrag oder sind nicht lesbar und werden nie ersetzt.}}`,
  'import.notify': 'Andere Personen',
  'import.notify.attendees': `.input {$count :number}
.match $count
one {{{$count} Termin ist eine Besprechung, zu der Sie einladen.}}
* {{{$count} Termine sind Besprechungen, zu denen Sie einladen.}}`,
  'import.notify.organizer': `.input {$count :number}
.match $count
one {{{$count} Termin ist eine Einladung, die Sie beantwortet haben.}}
* {{{$count} Termine sind Einladungen, die Sie beantwortet haben.}}`,
  'import.notify.yes': 'Der Server schreibt von sich aus an andere: Er würde Ihre Gäste erneut einladen und Ihre Antworten erneut senden.',
  'import.notify.maybe': 'Der Server schreibt möglicherweise von sich aus an andere: Er würde Ihre Gäste erneut einladen und Ihre Antworten erneut senden.',
  'import.notify.option': 'Den Server an sie schreiben lassen',
  'import.notify.hint': 'Andernfalls benachrichtigt er niemanden, weder jetzt noch wenn Sie diese Termine später ändern.',
  'import.list': 'Inhalt der Datei',
  'import.list.title.calendar': 'Termin',
  'import.list.title.addressbook': 'Kontakt',
  'import.list.when': 'Wann',
  'import.list.outcome': 'Import',
  'import.outcome.new': 'Neu',
  'import.outcome.same': 'Bereits vorhanden',
  'import.outcome.skip': 'Belassen wie auf dem Server',
  'import.outcome.update': 'Ersetzt',
  'import.outcome.older': 'Durch eine ältere Fassung ersetzt',
  'import.outcome.copy': 'Kopiert',
  'import.outcome.kept': 'Nie ersetzt',
  'import.more': 'Mehr anzeigen (noch {$count :number})',
  'import.skipped': `.input {$count :number}
.match $count
one {{{$count} Eintrag der Datei wird ausgelassen}}
* {{{$count} Einträge der Datei werden ausgelassen}}`,
  'import.skipped.line': 'Zeile',
  'import.skipped.title': 'Eintrag',
  'import.skipped.reason': 'Grund',
  'import.skip.task': 'Eine Aufgabe: Nur Termine werden importiert',
  'import.skip.journal': 'Ein Journaleintrag: Nur Termine werden importiert',
  'import.skip.other': 'Weder ein Termin noch ein Kontakt',
  'import.skip.unreadable': 'Nicht lesbar',
  'import.skip.incomplete.calendar': 'Ohne Angabe des Beginns',
  'import.skip.incomplete.addressbook': 'Ohne Namen',
  'import.skip.message': 'Eine Antwort oder eine Absage, kein Termin',
  'import.skip.old-format': 'Im veralteten Format vCalendar 1.0',
  'import.skip.repeated': 'Die Datei enthält eine neuere Fassung davon',
  'import.submit.calendar': `.input {$count :number}
.match $count
0 {{Nichts zu importieren}}
one {{{$count} Termin importieren}}
* {{{$count} Termine importieren}}`,
  'import.submit.addressbook': `.input {$count :number}
.match $count
0 {{Nichts zu importieren}}
one {{{$count} Kontakt importieren}}
* {{{$count} Kontakte importieren}}`,
  'import.writing': 'Import in {$name}…',
  'common.progress': '{$done :number} von {$total :number}',
  'common.stop': 'Anhalten',
  'common.stopping': 'Wird angehalten…',
  'import.report.created.calendar': `.input {$count :number}
.match $count
0 {{Es wurde kein neuer Termin in {$name} importiert.}}
one {{{$count} neuer Termin wurde in {$name} importiert.}}
* {{{$count} neue Termine wurden in {$name} importiert.}}`,
  'import.report.created.addressbook': `.input {$count :number}
.match $count
0 {{Es wurde kein neuer Kontakt in {$name} importiert.}}
one {{{$count} neuer Kontakt wurde in {$name} importiert.}}
* {{{$count} neue Kontakte wurden in {$name} importiert.}}`,
  'import.report.updated': `.input {$count :number}
.match $count
one {{{$count} wurde ersetzt.}}
* {{{$count} wurden ersetzt.}}`,
  'import.report.failed': `.input {$count :number}
.match $count
one {{{$count} konnte nicht importiert werden.}}
* {{{$count} konnten nicht importiert werden.}}`,
  'import.report.left': `.input {$count :number}
.match $count
one {{{$count} wurde nicht versucht. Importieren Sie dieselbe Datei erneut, um fortzufahren: Bereits Vorhandenes wird erkannt.}}
* {{{$count} wurden nicht versucht. Importieren Sie dieselbe Datei erneut, um fortzufahren: Bereits Vorhandenes wird erkannt.}}`,
  'import.ended.aborted': 'Sie haben den Import angehalten.',
  'import.ended.busy': 'Der Server nimmt im Moment nichts mehr an.',
  'import.ended.full': 'Der Server hat für dieses Konto keinen Platz mehr.',
  'import.failure.answer': 'Antwort',
  'import.failure.changed': 'Wurde inzwischen auf dem Server geändert und bleibt dort, wie es ist',
  'import.failure.too-large': 'Größer, als der Server zulässt',
  'import.failure.refused': 'Vom Server abgelehnt',
  'import.failure.failed': 'Fehler des Servers',

  'export.heading': 'In eine Datei exportieren',
  'export.intro': 'Aus einem Kalender wird eine .ics-Datei, aus einem Adressbuch eine .vcf-Datei, mit dem gesamten Inhalt.',
  'export.which': 'Kalender oder Adressbuch',
  'export.save': 'Datei speichern',
  'export.cancel': 'Abbrechen',
  'export.empty': 'In {$name} gibt es nichts zu exportieren.',
  'export.unreadable': 'Es wurde nichts exportiert: Der Inhalt auf dem Server ist nicht lesbar.',
  'export.done': 'Nach {$file} exportiert.',
  'export.left': `.input {$count :number}
.match $count
one {{Nach {$file} exportiert, ohne {$count} nicht lesbaren Eintrag.}}
* {{Nach {$file} exportiert, ohne {$count} nicht lesbare Einträge.}}`,

  'preferences.heading': 'Einstellungen',
  'preferences.language': 'Sprache',
  'preferences.language.default': 'Standard ({$language})',
  'preferences.refresh': 'Kalender und Kontakte aktualisieren',
  'preferences.refresh.every': `.input {$minutes :number}
.match $minutes
1 {{Jede Minute}}
60 {{Jede Stunde}}
* {{Alle {$minutes} Minuten}}`,
  'preferences.refresh.never': 'Nur auf meinen Wunsch',
  'preferences.shortcuts': 'Einzelne Tasten als Tastenkürzel',
  'preferences.shortcuts.hint': 'Schalten Sie sie aus, wenn Sie dem Computer diktieren oder oft versehentlich eine Taste drücken. Ihre Liste steht im Menü Ihres Kontos.',
  'preferences.reminders': 'Erinnerungen an Termine',
  'preferences.reminders.page': 'Auf dieser Seite',
  'preferences.reminders.system': 'Auf dieser Seite und als Benachrichtigungen des Systems',
  'preferences.reminders.none': 'Keine',
  'preferences.reminders.hint': 'Erinnerungen werden angezeigt, solange diese Anwendung geöffnet ist.',
  'preferences.reminders.ask': 'Dieser Browser fragt Sie um Erlaubnis, bevor er Benachrichtigungen anzeigt.',
  'preferences.reminders.allow': 'Benachrichtigungen erlauben…',
  'preferences.reminders.denied':
    'Dieser Browser erlaubt dieser Website keine Benachrichtigungen: Erinnerungen erscheinen nur auf dieser Seite. In seinen Einstellungen lässt sich das vielleicht ändern.',
  'preferences.reminders.unsupported': 'Dieser Browser kann für diese Website keine Benachrichtigungen anzeigen: Erinnerungen erscheinen nur auf dieser Seite.',
  'preferences.address': 'Ihre E-Mail-Adresse',
  'preferences.address.hint': 'Einladungen zu Ihren Terminen nennen sie als Ihre. Ihr Server gibt sie nicht an; sie wird mit Ihren Einstellungen gespeichert.',
  'preferences.address.invalid': 'Das ist keine E-Mail-Adresse: Sie wird nicht gespeichert.',
  'preferences.kept.server':
    'Ihr Server speichert diese Einstellungen, die Anzeigeoptionen des Kalenders und der Kontakte und die Auswahl der angezeigten Sammlungen: Sie finden sie in jedem Browser wieder, in dem Sie sich anmelden.',
  'preferences.kept.pending':
    'Die letzten Änderungen konnten noch nicht auf Ihren Server geschrieben werden. Dieser Browser bewahrt sie auf und schreibt sie später dorthin.',
  'preferences.kept.browser': 'Ihr Server speichert keine Einstellungen. Sie bleiben in diesem Browser und gehen mit dessen Daten verloren.',
  'preferences.close': 'Schließen',
  'shortcuts.heading': 'Tastenkürzel',
  'shortcuts.key': 'Taste',
  'shortcuts.key.delete': 'Entf',
  'shortcuts.key.ctrl': 'Strg',
  'shortcuts.key.enter': 'Eingabe',
  'shortcuts.key.escape': 'Esc',
  'shortcuts.next': 'Nächster Kontakt',
  'shortcuts.previous': 'Vorheriger Kontakt',
  'shortcuts.on': 'Eine einzelne Taste tut, was die Schaltfläche dieses Namens tut, solange Sie nicht in einem Feld oder Formular schreiben. In den Einstellungen lassen sich diese Tastenkürzel ausschalten.',
  'shortcuts.off': 'Diese Tastenkürzel sind ausgeschaltet. In den Einstellungen lassen sie sich einschalten.',
  'shortcuts.tip': '{$label} ({$key})',
  'shortcuts.tip.key': 'Tastenkürzel: {$key}',

  'reminders.heading': 'Erinnerungen',
  'reminders.news': 'Erinnerung: {$title}, {$when}',
  'reminders.now': 'jetzt',
  'reminders.show': 'Anzeigen',
  'reminders.show.label': '{$title} anzeigen',
  'reminders.dismiss': 'Verwerfen',
  'reminders.dismiss.label': 'Erinnerung an {$title} verwerfen',
  'reminders.dismiss.all': 'Alle verwerfen',

  'sync.refresh': 'Aktualisieren',
  'sync.refresh.hint': 'Den Server nach Änderungen fragen',
  'sync.progress': 'Wird aktualisiert…',
  'sync.failed': 'Die letzte Aktualisierung ist fehlgeschlagen.',
  'sync.failed.some': 'Nicht aktualisiert: {$names}. Alles andere ist auf dem neuesten Stand.',
  'sync.offline': 'Dieser Browser ist offline.',
  'sync.offline.advice': 'Sie können lesen, was er gespeichert hat. Änderungen lassen sich erst speichern, wenn die Verbindung wieder besteht.',
  'sync.as-of': 'Was Sie sehen, ist auf dem Stand von {$time}.',

  'calendar.label': 'Termine',
  'calendar.side': 'Datum und Kalender',
  'calendar.picker': 'Datum wählen',
  'calendar.untitled': 'Ohne Titel',
  'calendar.all-day': 'Ganztägig',
  'calendar.timed': 'Nach Uhrzeit',
  'calendar.time': 'Uhrzeit',
  'calendar.empty': 'Keine Termine an diesen Tagen.',
  'calendar.previous-month': 'Vorheriger Monat',
  'calendar.next-month': 'Nächster Monat',
  'calendar.more': '{$count :number} weitere',
  'calendar.count': `.input {$count :number}
.match $count
one {{{$count} Termin}}
* {{{$count} Termine}}`,
  'calendar.place.keys': 'Alt und die Pfeiltasten verschieben ihn; Alt, Umschalt und die Pfeiltasten ändern sein Ende',
  'calendar.place.confirm': 'Eingabetaste zum Bestätigen, Escape zum Abbrechen',
  'calendar.place.cancelled': 'Nicht verschoben',
  'calendar.place.fixed': 'Dieser Termin kann nicht verschoben werden',
  'calendar.earlier': 'Früher',
  'calendar.later': 'Später',
  'calendar.today': 'Heute',
  'calendar.move': 'Zeitraum',
  'calendar.view': 'Ansicht',
  'calendar.view.month': 'Monat',
  'calendar.view.weeks': 'Wochen',
  'calendar.view.week': 'Woche',
  'calendar.view.day': 'Tag',
  'calendar.view.agenda': 'Agenda',
  'calendar.loading': 'Termine werden geladen…',
  'calendar.search': 'Termine suchen',
  'calendar.search.found': `.input {$count :number}
.match $count
0 {{Kein Termin gefunden}}
one {{{$count} Termin gefunden}}
* {{{$count} Termine gefunden}}`,
  'calendar.search.none': 'Kein Termin der angezeigten Kalender enthält alle diese Wörter.',
  'calendar.search.coming': 'Bevorstehend',
  'calendar.search.past': 'Vergangen',
  'calendar.search.more': 'Mehr anzeigen (noch {$count :number})',
  'calendar.search.back': 'Zurück zum Kalender',
  'calendar.search.export': 'Diese Termine exportieren',
  'calendar.search.export.hint': 'Die gefundenen Termine in einer Datei speichern',
  'calendar.search.show': 'Im Kalender anzeigen',
  'calendar.unreadable': `.input {$count :number}
.match $count
one {{{$count} Termin in {$name} ist nicht lesbar und wird nicht angezeigt.}}
* {{{$count} Termine in {$name} sind nicht lesbar und werden nicht angezeigt.}}`,
  'calendar.zone': 'Uhrzeiten in {$zone}',
  'calendar.options': 'Anzeigeoptionen',
  'calendar.option.zone': 'Zeitzone',
  'calendar.option.zone.default': 'Standard ({$zone})',
  'calendar.option.weeks': 'Wochen in der Ansicht mehrerer Wochen',
  'calendar.option.first-day': 'Die Woche beginnt am',
  'calendar.option.as-region': 'Wie in Ihrer Region ({$value})',
  'calendar.option.weekend': 'Wochenende',
  'calendar.option.hours': 'Arbeitszeit',
  'calendar.option.hours.from': 'Von',
  'calendar.option.hours.to': 'Bis',
  'calendar.option.clock': 'Uhr',
  'calendar.option.background': 'Kalender im Hintergrund',
  'calendar.option.background.hint': 'Die Termine dieser Kalender sind blasser, weichen an vollen Tagen zurück und haben keine Erinnerungen.',
  'calendar.option.clock.h12': '12 Stunden',
  'calendar.option.clock.h23': '24 Stunden',
  'calendar.note.repeats': 'wiederholt sich',
  'calendar.note.tentative': 'unter Vorbehalt',
  'calendar.note.cancelled': 'abgesagt',
  'calendar.note.declined': 'von Ihnen abgesagt',
  'calendar.note.perhaps': 'Teilnahme offen',
  'calendar.note.unanswered': 'wartet auf Ihre Antwort',
  'calendar.note.free': 'belegt Ihre Zeit nicht',
  'calendar.birthdays': 'Geburtstage',
  'calendar.birthday': '{$name} ({$age :number})',
  'calendar.issue.unknown-zone': 'Seine Zeitzone ist unbekannt: Die angezeigte Uhrzeit kann falsch sein.',
  'calendar.issue.rule': 'Seine Wiederholung war nicht lesbar: Nur sein erstes Datum wird angezeigt.',
  'calendar.issue.incomplete': 'Er wiederholt sich zu oft: Einige seiner Daten werden nicht angezeigt.',
  'calendar.issue.end': 'Sein Ende war nicht lesbar: Nur sein Beginn wird angezeigt.',
  'calendar.issue.same-uid': 'Weitere Termine mit derselben Kennung werden nicht angezeigt.',

  'event-view.loading': 'Wird geladen…',
  'event-view.missing': 'Dieser Termin wurde geändert oder gelöscht. Schließen Sie dieses Fenster, um den aktuellen Kalender zu sehen.',
  'event-view.close': 'Schließen',
  'event-view.when': 'Wann',
  'event-view.own-zone': 'Eingetragen in der Zeitzone {$zone}',
  'event-view.repeats': 'Wiederholung',
  'event-view.calendar': 'Kalender',
  'event-view.status': 'Status',
  'event-view.location': 'Ort',
  'event-view.conference': 'Videokonferenz',
  'event-view.url': 'Web',
  'event-view.organizer': 'Organisation',
  'event-view.attendees': 'Teilnehmende',
  'event-view.attendee': '{$name}: {$answer}',
  'event-view.attendee.optional': '{$name} (optional): {$answer}',
  'event-view.add-contact': '{$name} zu den Kontakten hinzufügen',
  'event-view.attendee.unreached': 'Der Server konnte die Einladung nicht zustellen.',
  'event-view.unsent': 'Ihr Server schreibt niemandem: Die eingeladenen Personen erfahren von diesem Termin und seinen Änderungen durch Sie. Hängen Sie die Einladung an eine Nachricht an: Wer sie erhält, öffnet die angehängte Datei, um den Termin in einen Kalender zu übernehmen.',
  'event-view.unsent.save': 'Einladung speichern',
  'event-view.unsent.write': 'An alle schreiben',
  'event-view.answer.accepted': 'zugesagt',
  'event-view.answer.declined': 'abgelehnt',
  'event-view.answer.tentative': 'vielleicht',
  'event-view.answer.delegated': 'an jemand anderen delegiert',
  'event-view.answer.none': 'noch keine Antwort',
  'event-view.alarms': 'Erinnerungen',
  'event-view.description': 'Beschreibung',
  'event-view.attachments': 'Anhänge',
  'event-view.attachment.inside': '{$name}, im Termin enthalten',
  'event-view.attachment.unnamed': 'Eine im Termin enthaltene Datei',
  'event-view.categories': 'Kategorien',
  'event-view.private': 'Als privat gekennzeichnet',
  'event-view.confidential': 'Als vertraulich gekennzeichnet',

  'event.new': 'Neuer Termin',
  'event.edit': 'Bearbeiten',
  'event.duplicate': 'Duplizieren',
  'event.move': 'Verschieben nach…',
  'event.move.hint': 'Diesen Termin in einen anderen Kalender verschieben',
  'event.delete': 'Löschen',
  'event.export': 'Exportieren',
  'event.export.hint': 'Diesen Termin in einer Datei speichern',
  'event.actions': 'Was mit diesem Termin geschehen soll',
  'event.card.back': 'Zurück zum Termin',
  'event.card.open': 'In Kontakte öffnen',
  'event.back': 'Zurück',
  'event.scope.this': 'Nur diesen Termin der Serie',
  'event.scope.following': 'Diesen und alle folgenden',
  'event.scope.all': 'Die ganze Serie',
  'event.edit.question': '{$name} wiederholt sich. Was möchten Sie bearbeiten?',
  'event.duplicate.question': '{$name} wiederholt sich. Was möchten Sie duplizieren?',
  'event.duplicate.this': 'Nur diesen Termin der Serie',
  'event.duplicate.all': 'Die ganze Serie',
  'event.delete.question': '{$name} aus {$calendar} löschen? Gelöscht wird auf dem Server, für alle Geräte und Programme, die diesen Kalender verwenden.',
  'event.delete.which': 'Was gelöscht werden soll',
  'event.delete.confirm': 'Löschen',
  'event.delete.cancel': 'Behalten',
  'event.delete.reply': 'Absage an die Organisation senden: {$people}',
  'event.delete.changed':
    'Dieser Termin wurde inzwischen anderswo geändert, daher wurde nichts gelöscht. Prüfen Sie ihn und löschen Sie ihn dann erneut, wenn Sie es noch möchten.',
  'event.deleted': '{$name} wurde gelöscht.',
  'event.deleted.this': 'Ein Termin der Serie {$name} wurde gelöscht.',
  'event.deleted.following': '{$name} wurde ab diesem Termin gelöscht.',
  'event.move.question':
    '{$name} aus {$calendar} in einen anderen Kalender verschieben. Verschoben wird auf dem Server, für alle Geräte und Programme, die diese Kalender verwenden.',
  'event.move.all': 'Er wiederholt sich: Die ganze Serie wird verschoben.',
  'event.move.target': 'Kalender',
  'event.move.confirm': 'Verschieben',
  'event.move.cancel': 'Hier lassen',
  'event.move.changed':
    'Dieser Termin wurde inzwischen anderswo geändert, daher wurde nichts verschoben. Prüfen Sie ihn und verschieben Sie ihn dann erneut, wenn Sie es noch möchten.',
  'event.move.gone': 'Dieser Termin wurde inzwischen anderswo gelöscht: Es gab nichts zu verschieben.',
  'event.move.copied': '{$name} wurde nach {$target} kopiert, konnte aber nicht aus {$calendar} entfernt werden: Der Termin steht jetzt in beiden Kalendern.',
  'event.move.refused': '{$target} hat diesen Termin abgelehnt, vielleicht weil er dort bereits steht. Es wurde nichts verschoben.',
  'event.moved': '{$name} wurde nach {$calendar} verschoben.',
  'event.moved.hidden': '{$name} wurde nach {$calendar} verschoben; dieser Kalender wird nicht angezeigt.',
  'event.place.question': '{$name} auf {$when} ändern?',
  'event.place.repeats': 'Er wiederholt sich. Die anderen Termine der Serie, die Sie wählen, ändern sich um ebenso viel wie dieser.',
  'event.place.drops': `.input {$count :number}
.match $count
one {{Löscht {$count} einzeln geänderten Termin der Serie: Er hat in der neuen Wiederholung keinen Platz.}}
* {{Löscht {$count} einzeln geänderte Termine der Serie: Sie haben in der neuen Wiederholung keinen Platz.}}`,
  'event.place.partial':
    'Die Termine ab diesem wurden geändert, aber der Server hat nicht mitgeteilt, ob er die bisherige Serie davor beendet hat: Einige sind möglicherweise doppelt vorhanden. Ändern Sie sie erneut, um den Vorgang abzuschließen.',
  'event.place.confirm': 'Ändern',
  'event.place.cancel': 'Lassen, wie er war',
  'event.place.busy': 'Die letzte Änderung wird noch gespeichert. Versuchen Sie es gleich noch einmal.',
  'event.place.organizer': 'Nur wer {$name} organisiert, kann den Zeitpunkt ändern.',
  'event.place.changed':
    'Dieser Termin wurde inzwischen anderswo geändert, daher wurde er belassen, wie er jetzt ist. Prüfen Sie ihn und ändern Sie ihn dann erneut, wenn Sie es noch möchten.',
  'event.placed': 'Neuer Zeitpunkt für {$name}: {$when}.',
  'event.placed.this': 'Neuer Zeitpunkt für diesen Termin der Serie {$name}: {$when}.',
  'event.placed.following': '{$name} wurde ab diesem Termin geändert. Sein neuer Zeitpunkt: {$when}.',
  'event.placed.all': 'Die ganze Serie {$name} wurde geändert. Neuer Zeitpunkt dieses Termins: {$when}.',
  'event.created': 'Der Termin wurde in {$calendar} angelegt.',
  'event.created.hidden': 'Der Termin wurde in {$calendar} angelegt; dieser Kalender wird nicht angezeigt.',
  'event.saved': 'Der Termin wurde gespeichert.',
  'event.saved.merged': 'Der Termin wurde gespeichert, zusammen mit den Änderungen, die inzwischen anderswo vorgenommen wurden.',
  'event.saved.stale':
    'Der Termin wurde gespeichert, konnte aber noch nicht erneut vom Server gelesen werden: Die nächste Aktualisierung zeigt ihn, wie er dort ist.',
  'event.refused.missing': 'Dieser Termin wurde geändert oder gelöscht. Der Kalender zeigt ihn, wie er jetzt ist.',
  'event.refused.read-only': 'Dieser Kalender ist nur lesbar.',
  'event.refused.stale': 'Dieser Termin wird gerade erneut vom Server gelesen. Versuchen Sie es gleich noch einmal.',
  'event.refused.unreadable': 'Dieser Termin ist nicht lesbar und kann daher nicht geändert werden.',
  'event.refused.foreign':
    'Dieser Termin ist zusammen mit etwas anderem gespeichert, etwa einer Aufgabe, die diese Anwendung nicht schreiben darf. Er kann hier nicht geändert werden.',

  'scheduling.asking': 'Der Server wird gefragt, ob er andere über diese Änderung benachrichtigt…',
  'scheduling.organizer.yes': 'Der Server benachrichtigt die Eingeladenen von sich aus: {$people}.',
  'scheduling.organizer.maybe': 'Der Server benachrichtigt die Eingeladenen möglicherweise von sich aus: {$people}.',
  'scheduling.organizer.no': 'Der Server benachrichtigt niemanden. Diese Personen erfahren von der Änderung nur, wenn Sie es ihnen sagen: {$people}.',
  'scheduling.attendee.yes': 'Der Server sendet Ihre Antwort an die Organisation: {$people}.',
  'scheduling.attendee.maybe': 'Der Server sendet Ihre Antwort möglicherweise an die Organisation: {$people}.',
  'scheduling.attendee.no': 'Der Server benachrichtigt niemanden. Die Organisation erfährt von Ihrer Antwort nur, wenn Sie es ihr sagen: {$people}.',

  'event-editor.heading.new': 'Neuer Termin',
  'event-editor.heading.edit': '{$name} bearbeiten',
  'event-editor.heading.copy': 'Kopie von {$name}',
  'event-editor.scope.this': 'Nur der Termin vom {$date}',
  'event-editor.scope.following': 'Der Termin vom {$date} und alle folgenden',
  'event-editor.scope.all': 'Die ganze Serie',
  'event-editor.copy.invites-nobody': 'Mit der Kopie wird niemand eingeladen.',
  'event-editor.calendar': 'Kalender',
  'event-editor.title': 'Titel',
  'event-editor.answer': 'Ihre Antwort',
  'event-editor.answer.hint': 'Sie wurden eingeladen: Die anderen Felder sind Sache der Organisation.',
  'event-editor.start-date': 'Datum des Beginns',
  'event-editor.start-time': 'Uhrzeit des Beginns',
  'event-editor.end-date': 'Datum des Endes',
  'event-editor.end-time': 'Uhrzeit des Endes',
  'event-editor.first-day': 'Erster Tag',
  'event-editor.last-day': 'Letzter Tag',
  'event-editor.zone': 'Zeitzone',
  'event-editor.zone.end': 'Zeitzone des Endes',
  'event-editor.zone.floating': 'Keine: überall dieselbe Uhrzeit',
  'event-editor.zone.apart': 'Er endet in einer anderen Zeitzone',
  'event-editor.zone.here': 'In {$zone}: {$when}',
  'event-editor.clashes': `.input {$others :number}
.match $others
0 {{Gleichzeitig: {$events}}}
one {{Gleichzeitig: {$events} und ein weiterer Termin}}
* {{Gleichzeitig: {$events} und {$others} weitere Termine}}`,
  'event-view.busy-only': 'Dieser Kalender gibt nur frei, wann sein Eigentümer beschäftigt ist, nicht womit.',
  'availability.open': 'Freie Zeiten…',
  'availability.open.hint': 'Ihre freien Zeiten als Text auflisten, den Sie in eine Nachricht einfügen können',
  'availability.heading': 'Meine freien Zeiten',
  'availability.hint': 'Was diese Kalender frei lassen: {$calendars}. Der Text nennt keinen Termin.',
  'availability.no-calendar': 'Keiner Ihrer Kalender wird angezeigt: Freie Zeiten sind nicht zu erkennen.',
  'availability.days': 'Anzahl der Tage',
  'availability.weekends': 'Auch am Wochenende',
  'availability.least': 'Dauer mindestens',
  'availability.text': 'Text zum Kopieren',
  'availability.line': '{$day}: {$times}',
  'availability.line.none': '{$day}: nicht verfügbar',
  'availability.zone': '(Zeitzone: {$zone})',
  'availability.copy': 'Kopieren',
  'availability.copied': 'Der Text ist kopiert.',
  'availability.selected': 'Der Browser hat das Kopieren nicht erlaubt. Der Text ist ausgewählt: Kopieren Sie ihn mit der Tastatur.',
  'event-editor.repeat': 'Wiederholung',
  'event-editor.repeat.frequency': 'Wiederholt sich',
  'event-editor.repeat.none': 'Wiederholt sich nicht',
  'event-editor.repeat.DAILY': 'Nach Tagen',
  'event-editor.repeat.WEEKLY': 'Nach Wochen',
  'event-editor.repeat.MONTHLY': 'Nach Monaten',
  'event-editor.repeat.YEARLY': 'Nach Jahren',
  'event-editor.repeat.custom': 'Nach einer besonderen Regel',
  'event-editor.repeat.custom.kept':
    'Dieses Formular bietet die Regel, nach der sich dieser Termin wiederholt, nicht an. Sie bleibt erhalten, solange Sie keine andere Wiederholung wählen.',
  'event-editor.repeat.interval.DAILY': 'Alle wie viele Tage',
  'event-editor.repeat.interval.WEEKLY': 'Alle wie viele Wochen',
  'event-editor.repeat.interval.MONTHLY': 'Alle wie viele Monate',
  'event-editor.repeat.interval.YEARLY': 'Alle wie viele Jahre',
  'event-editor.repeat.weekdays': 'An diesen Tagen',
  'event-editor.repeat.on': 'Am',
  'event-editor.repeat.on.day': 'Tag {$day :number} des Monats',
  'event-editor.repeat.on.date': 'Am selben Datum',
  'event-editor.repeat.on.weekday': `.input {$ordinal :number}
.match $ordinal
1 {{Erster {$weekday} des Monats}}
2 {{Zweiter {$weekday} des Monats}}
3 {{Dritter {$weekday} des Monats}}
* {{Vierter {$weekday} des Monats}}`,
  'event-editor.repeat.on.last-weekday': 'Letzter {$weekday} des Monats',
  'event-editor.repeat.on.last-day': 'Letzter Tag des Monats',
  'event-editor.repeat.end': 'Endet',
  'event-editor.repeat.end.never': 'Nie',
  'event-editor.repeat.end.until': 'An einem Datum',
  'event-editor.repeat.end.count': 'Nach einer Anzahl von Malen',
  'event-editor.repeat.until': 'Bis',
  'event-editor.repeat.count': 'Anzahl der Male',
  'event-editor.alarm': 'Erinnerung {$position :number}',
  'event-editor.alarm.amount': 'Wie lange',
  'event-editor.alarm.unit': 'Einheit',
  'event-editor.alarm.relation': 'Wann',
  'event-editor.alarm.unit.minutes': 'Minuten',
  'event-editor.alarm.unit.hours': 'Stunden',
  'event-editor.alarm.unit.days': 'Tage',
  'event-editor.alarm.unit.weeks': 'Wochen',
  'event-editor.alarm.relation.before-start': 'vor Beginn',
  'event-editor.alarm.relation.after-start': 'nach Beginn',
  'event-editor.alarm.relation.before-end': 'vor Ende',
  'event-editor.alarm.relation.after-end': 'nach Ende',
  'event-editor.alarm.add': 'Erinnerung hinzufügen',
  'event-editor.alarm.remove': 'Erinnerung {$position :number} entfernen',
  'event-editor.conference': 'Link zu einer Online-Besprechung',
  'event-editor.url': 'Webadresse',
  'event-editor.more': 'Weitere Felder',
  'event-editor.category': 'Neue Kategorie',
  'event-editor.category.add': 'Hinzufügen',
  'event-editor.category.remove': 'Kategorie {$name} entfernen',
  'event-editor.person': 'Einladen',
  'event-editor.person.hint': 'Ein Name oder eine Gruppe aus Ihren Kontakten oder eine E-Mail-Adresse.',
  'event-editor.person.add': 'Hinzufügen',
  'event-editor.person.remove': '{$name} entfernen',
  'event-editor.person.role': 'Teilnahme',
  'event-editor.person.answer': 'Antwort',
  'event-editor.person.group': `.input {$count :number}
.match $count
one {{Gruppe, {$count} Person}}
* {{Gruppe, {$count} Personen}}`,
  'event-editor.person.found': `.input {$count :number}
.match $count
0 {{Niemand gefunden. Wer nicht in Ihren Kontakten steht, kann über die vollständige E-Mail-Adresse eingeladen werden.}}
one {{{$count} gefunden.}}
* {{{$count} gefunden.}}`,
  'event-editor.person.found.first': '{$count} gefunden; hier sind die ersten {$shown}. Mehr Buchstaben finden die anderen.',
  'event-editor.person.unknown': 'Diesen Namen gibt es in Ihren Kontakten nicht, und eine E-Mail-Adresse ist es nicht.',
  'event-editor.person.as': 'Sie laden als {$address} ein.',
  'event-editor.person.again': 'Der Termin findet zu einer anderen Zeit statt: Die Antworten galten der früheren, und die Personen werden erneut gefragt.',
  'event-editor.person.busy': 'Zu dieser Zeit beschäftigt: {$people}.',
  'event-editor.person.free': 'Zu dieser Zeit frei: {$people}.',
  'event-editor.person.not-yours': '{$name} organisiert diesen Termin und lädt allein dazu ein. Falls Sie das sind, geben Sie in den Einstellungen Ihre E-Mail-Adresse an.',
  'event-editor.own-address.missing': 'Einladungen brauchen eine E-Mail-Adresse von Ihnen, an die geantwortet wird.',
  'event-editor.role.required': 'nötig',
  'event-editor.role.optional': 'freigestellt',
  'event-editor.role.chair': 'leitet',
  'event-editor.role.informed': 'zur Kenntnis',
  'event-editor.busy': 'Mich anzeigen als',
  'event-editor.busy.busy': 'Beschäftigt',
  'event-editor.busy.free': 'Verfügbar',
  'event-editor.status.none': 'Keine Angabe',
  'event-editor.status.CONFIRMED': 'Bestätigt',
  'event-editor.status.TENTATIVE': 'Unter Vorbehalt',
  'event-editor.status.CANCELLED': 'Abgesagt',
  'event-editor.privacy': 'Vertraulichkeit',
  'event-editor.privacy.PUBLIC': 'Öffentlich',
  'event-editor.privacy.PRIVATE': 'Privat',
  'event-editor.privacy.CONFIDENTIAL': 'Vertraulich',
  'event-editor.color': 'Farbe',
  'event-editor.color.none': 'Die des Kalenders',
  'event-editor.color.crimson': 'Karmesinrot',
  'event-editor.color.orange': 'Orange',
  'event-editor.color.gold': 'Gold',
  'event-editor.color.green': 'Grün',
  'event-editor.color.teal': 'Blaugrün',
  'event-editor.color.skyblue': 'Himmelblau',
  'event-editor.color.royalblue': 'Königsblau',
  'event-editor.color.navy': 'Marineblau',
  'event-editor.color.purple': 'Violett',
  'event-editor.color.hotpink': 'Pink',
  'event-editor.color.sienna': 'Braun',
  'event-editor.color.gray': 'Grau',
  'event-editor.problem.date': 'Geben Sie ein vollständiges Datum ein.',
  'event-editor.problem.time': 'Geben Sie eine vollständige Uhrzeit ein.',
  'event-editor.problem.number': 'Geben Sie eine ganze Zahl bis 9999 ein.',
  'event-editor.problem.end': 'Der Termin endet, bevor er beginnt.',
  'event-editor.problem.until': 'Die Wiederholung endet, bevor der Termin beginnt.',
  'event-editor.error': 'Der Termin wurde nicht gespeichert.',
  'event-editor.error.too-large': 'Der Termin wurde nicht gespeichert: Er ist größer, als dieser Kalender zulässt.',
  'event-editor.error.changing': 'Der Termin wurde nicht gespeichert: Er ändert sich auf dem Server ständig. Versuchen Sie es gleich noch einmal.',
  'event-editor.error.forbidden': 'Der Termin wurde nicht gespeichert: Dieses Konto darf diesen Kalender oder diesen Termin nicht ändern.',
  'event-editor.error.unauthorized': 'Der Termin wurde nicht gespeichert. Melden Sie sich erneut an und speichern Sie dann: Ihre Änderungen bleiben erhalten.',
  'event-editor.error.partial':
    'Die Termine ab diesem wurden gespeichert, aber der Server hat nicht mitgeteilt, ob er die bisherige Serie davor beendet hat: Einige sind möglicherweise doppelt vorhanden. Speichern Sie erneut, um den Vorgang abzuschließen.',
  'event-editor.discard.question': 'Ihre Änderungen an diesem Termin verwerfen?',
  'event-editor.conflict.heading': 'Dieser Termin wurde anderswo geändert',
  'event-editor.conflict.nothing': 'nichts',
  'event-editor.deleted.heading': 'Dieser Termin wurde anderswo gelöscht',
  'event-editor.gone.heading': 'Diesen Termin der Serie gibt es nicht mehr',
  'event-editor.gone.explanation':
    'Während Sie ihn bearbeitet haben, wurde er anderswo gelöscht oder seine Wiederholung geändert. Behalten Sie Ihre Fassung als eigenen Termin oder verwerfen Sie sie.',
  'event-editor.gone.keep': 'Als neuen Termin behalten',
  'event-editor.drops.heading': 'Einige Termine der Serie würden verloren gehen',
  'event-editor.drops.explanation': `.input {$count :number}
.match $count
one {{{$count} Termin der Serie wurde einzeln geändert und passt nicht in die neue Wiederholung. Beim Speichern wird er gelöscht.}}
* {{{$count} Termine der Serie wurden einzeln geändert und passen nicht in die neue Wiederholung. Beim Speichern werden sie gelöscht.}}`,
  'event-editor.drops.confirm': 'Trotzdem speichern',

  'alarm.at-start': 'Bei Beginn',
  'alarm.before-start': '{$duration} vor Beginn',
  'alarm.after-start': '{$duration} nach Beginn',
  'alarm.at-end': 'Am Ende',
  'alarm.before-end': '{$duration} vor Ende',
  'alarm.after-end': '{$duration} nach Ende',

  'recurrence.daily': `.input {$interval :number}
.match $interval
1 {{Jeden Tag}}
* {{Alle {$interval} Tage}}`,
  'recurrence.weekly': `.input {$interval :number}
.match $interval
1 {{Jede Woche}}
* {{Alle {$interval} Wochen}}`,
  'recurrence.weekly-on': `.input {$interval :number}
.match $interval
1 {{Jede Woche: {$days}}}
* {{Alle {$interval} Wochen: {$days}}}`,
  'recurrence.monthly': `.input {$interval :number}
.match $interval
1 {{Jeden Monat}}
* {{Alle {$interval} Monate}}`,
  'recurrence.monthly-day': `.input {$interval :number}
.match $interval
1 {{Jeden Monat, am Tag {$day :number}}}
* {{Alle {$interval} Monate, am Tag {$day :number}}}`,
  'recurrence.monthly-last-day': `.input {$interval :number}
.match $interval
1 {{Jeden Monat, am letzten Tag}}
* {{Alle {$interval} Monate, am letzten Tag}}`,
  'recurrence.monthly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.match $interval $ordinal
1 1 {{Jeden Monat, am ersten {$weekday}}}
1 2 {{Jeden Monat, am zweiten {$weekday}}}
1 3 {{Jeden Monat, am dritten {$weekday}}}
1 4 {{Jeden Monat, am vierten {$weekday}}}
1 5 {{Jeden Monat, am fünften {$weekday}, wenn es einen gibt}}
1 -1 {{Jeden Monat, am letzten {$weekday}}}
* 1 {{Alle {$interval} Monate, am ersten {$weekday}}}
* 2 {{Alle {$interval} Monate, am zweiten {$weekday}}}
* 3 {{Alle {$interval} Monate, am dritten {$weekday}}}
* 4 {{Alle {$interval} Monate, am vierten {$weekday}}}
* 5 {{Alle {$interval} Monate, am fünften {$weekday}, wenn es einen gibt}}
* -1 {{Alle {$interval} Monate, am letzten {$weekday}}}
* * {{Alle {$interval} Monate, an einem {$weekday}}}`,
  'recurrence.yearly': `.input {$interval :number}
.match $interval
1 {{Jedes Jahr}}
* {{Alle {$interval} Jahre}}`,
  'recurrence.yearly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.match $interval $ordinal
1 1 {{Jedes Jahr, am ersten {$weekday} im {$month}}}
1 2 {{Jedes Jahr, am zweiten {$weekday} im {$month}}}
1 3 {{Jedes Jahr, am dritten {$weekday} im {$month}}}
1 4 {{Jedes Jahr, am vierten {$weekday} im {$month}}}
1 5 {{Jedes Jahr, am fünften {$weekday} im {$month}, wenn es einen gibt}}
1 -1 {{Jedes Jahr, am letzten {$weekday} im {$month}}}
* 1 {{Alle {$interval} Jahre, am ersten {$weekday} im {$month}}}
* 2 {{Alle {$interval} Jahre, am zweiten {$weekday} im {$month}}}
* 3 {{Alle {$interval} Jahre, am dritten {$weekday} im {$month}}}
* 4 {{Alle {$interval} Jahre, am vierten {$weekday} im {$month}}}
* 5 {{Alle {$interval} Jahre, am fünften {$weekday} im {$month}, wenn es einen gibt}}
* -1 {{Alle {$interval} Jahre, am letzten {$weekday} im {$month}}}
* * {{Alle {$interval} Jahre, an einem {$weekday} im {$month}}}`,
  'recurrence.other': 'Besondere Regel: Ihre Daten stehen im Kalender',
  'recurrence.until': 'Bis {$date}',
  'recurrence.times': `.input {$count :number}
.match $count
one {{{$count} Mal}}
* {{{$count} Mal}}`,

  'contacts.search': 'Kontakte suchen',
  'contacts.group': 'Gruppe',
  'contacts.group.all': 'Alle Kontakte',
  'contacts.group.hint': 'Nur die Mitglieder einer Gruppe anzeigen',
  'contacts.group.option': '{$name} ({$size :number})',
  'contacts.options': 'Anzeigeoptionen',
  'contacts.name-order': 'Namen anzeigen',
  'contacts.name-order.formatted': 'Wie im Kontakt geschrieben',
  'contacts.name-order.given-first': 'Vorname zuerst',
  'contacts.name-order.family-first': 'Nachname zuerst',
  'contacts.sort-by': 'Sortieren nach',
  'contacts.sort-by.family': 'Nachname',
  'contacts.sort-by.given': 'Vorname',
  'contacts.sort-by.display': 'Angezeigter Name',
  'contacts.group-by-company': 'Nach Unternehmen gruppieren',
  'contacts.back': 'Zurück zur Liste',
  'contacts.new': 'Neuer Kontakt',
  'contacts.new.address-book': 'Adressbuch des neuen Kontakts',
  'contacts.edit': 'Bearbeiten',
  'contacts.delete': 'Löschen',
  'contacts.export': 'Exportieren',
  'contacts.export.hint': 'Diesen Kontakt in einer Datei speichern',
  'contacts.export-list': 'Diese Kontakte exportieren',
  'contacts.export-list.hint': 'Die Kontakte dieser Liste in einer Datei speichern',
  'contacts.duplicates': 'Duplikate…',
  'contacts.duplicates.hint': 'Nach doppelt vorhandenen Kontakten suchen, um sie zusammenzuführen',
  'contacts.delete.question': '{$name} aus {$book} löschen? Gelöscht wird auf dem Server, für alle Geräte und Programme, die dieses Adressbuch verwenden.',
  'contacts.delete.confirm': 'Löschen',
  'contacts.delete.cancel': 'Behalten',
  'contacts.delete.changed':
    'Dieser Kontakt wurde inzwischen anderswo geändert, daher wurde nichts gelöscht. Prüfen Sie ihn und löschen Sie ihn dann erneut, wenn Sie es noch möchten.',
  'contacts.deleted': '{$name} wurde gelöscht.',
  'contacts.move': 'Verschieben nach…',
  'contacts.move.hint': 'Diesen Kontakt in ein anderes Adressbuch verschieben',
  'contacts.move.question':
    '{$name} aus {$book} in ein anderes Adressbuch verschieben. Verschoben wird auf dem Server, für alle Geräte und Programme, die diese Adressbücher verwenden.',
  'contacts.move.target': 'Adressbuch',
  'contacts.move.groups': `.input {$count :number}
.match $count
one {{Der Kontakt verlässt die Gruppe {$groups}, die zu {$book} gehört.}}
* {{Der Kontakt verlässt die Gruppen {$groups}, die zu {$book} gehören.}}`,
  'contacts.move.confirm': 'Verschieben',
  'contacts.move.cancel': 'Hier lassen',
  'contacts.move.changed':
    'Dieser Kontakt wurde inzwischen anderswo geändert, daher wurde nichts verschoben. Prüfen Sie ihn und verschieben Sie ihn dann erneut, wenn Sie es noch möchten.',
  'contacts.move.gone': 'Dieser Kontakt wurde inzwischen anderswo gelöscht: Es gab nichts zu verschieben.',
  'contacts.move.copied':
    '{$name} wurde nach {$target} kopiert, konnte aber nicht aus {$book} entfernt werden: Der Kontakt steht jetzt in beiden Adressbüchern.',
  'contacts.move.refused': '{$target} hat diesen Kontakt abgelehnt, vielleicht weil er dort bereits steht. Es wurde nichts verschoben.',
  'contacts.groups': 'Gruppen…',
  'contacts.groups.hint': 'Gruppen, zu denen dieser Kontakt gehört',
  'contacts.new-event.hint': 'Diesen Kontakt zu einem neuen Termin einladen',
  'contacts.groups.heading': 'Gruppen von {$name}',
  'contacts.groups.none': 'Es gibt noch keine Gruppen.',
  'contacts.groups.new': 'Neue Gruppe',
  'contacts.groups.save': 'Speichern',
  'contacts.groups.cancel': 'Abbrechen',
  'contacts.groups.saved': 'Die Gruppen von {$name} wurden gespeichert.',
  'contacts.groups.remove': 'Aus {$group} entfernen',
  'contacts.groups.removed': '{$name} wurde aus {$group} entfernt.',
  'contacts.gone': 'Dieser Kontakt wurde inzwischen anderswo gelöscht.',
  'contacts.moved': '{$name} wurde nach {$book} verschoben.',
  'contacts.moved.hidden': '{$name} wurde nach {$book} verschoben; dieses Adressbuch wird in der Liste nicht angezeigt.',
  'contacts.several': 'Mehrere Kontakte auswählen',
  'contacts.several.count': 'Ausgewählt: {$count :number}',
  'contacts.several.all': 'Alle auswählen',
  'contacts.several.end': 'Auswahl beenden',
  'contacts.several.none': 'Haken Sie Kontakte in der Liste an: Was mit ihnen möglich ist, steht dann hier.',
  'contacts.several.read-only': 'In einem schreibgeschützten Adressbuch und daher nur exportierbar: {$count :number}',
  'contacts.several.delete': 'Die ausgewählten Kontakte ({$count :number}) löschen? Sie werden auf dem Server gelöscht, für alle Geräte und Programme, die ihr Adressbuch verwenden.',
  'contacts.several.move': 'Die ausgewählten Kontakte ({$count :number}) in ein anderes Adressbuch verschieben. Sie werden auf dem Server verschoben, für alle Geräte und Programme, die diese Adressbücher verwenden.',
  'contacts.several.move.groups': 'Sie verlassen diese Gruppen, die zu ihrem jetzigen Adressbuch gehören: {$groups}',
  'contacts.several.groups': 'Gruppen der ausgewählten Kontakte ({$count :number})',
  'contacts.several.deleted': 'Gelöschte Kontakte: {$count :number}',
  'contacts.several.moved': 'Nach {$book} verschobene Kontakte: {$count :number}',
  'contacts.several.saved': 'Kontakte, deren Gruppen gespeichert wurden: {$count :number}',
  'contacts.several.left': 'Nicht erledigt und weiterhin ausgewählt:',
  'contacts.several.left.changed': 'Inzwischen anderswo geändert: {$names}',
  'contacts.several.left.missing': 'Nicht mehr vorhanden: {$names}',
  'contacts.several.left.read-only': 'In einem schreibgeschützten Adressbuch: {$names}',
  'contacts.several.left.stale': 'Werden erneut vom Server gelesen, gleich noch einmal versuchen: {$names}',
  'contacts.several.left.copied': 'Kopiert, aber nicht aus dem bisherigen Adressbuch entfernt: {$names}',
  'contacts.several.left.refused': 'Vom Server abgelehnt: {$names}',
  'contacts.several.untried': 'Nicht versucht: {$count :number}',
  'contacts.saved': 'Gespeichert.',
  'contacts.saved.merged': 'Gespeichert. Änderungen, die inzwischen anderswo vorgenommen wurden, wurden mit Ihren zusammengeführt.',
  'contacts.saved.stale': 'Gespeichert. Der Kontakt wird erneut vom Server gelesen.',
  'duplicates.question': 'Ist das dieselbe Person?',
  'duplicates.position': 'Paar {$at :number} von {$count :number}',
  'duplicates.reason.card': 'Kopien eines Kontakts',
  'duplicates.reason.name': 'Gleicher Name: {$text}',
  'duplicates.reason.email': 'Gleiche E-Mail-Adresse: {$text}',
  'duplicates.reason.phone': 'Gleiche Telefonnummer: {$text}',
  'duplicates.merge': 'Zusammenführen…',
  'duplicates.distinct': 'Nicht dieselbe Person',
  'duplicates.distinct.done': 'Dieses Paar wird nicht mehr vorgeschlagen.',
  'duplicates.previous': 'Vorheriges Paar',
  'duplicates.next': 'Nächstes Paar',
  'duplicates.none': 'Keine zwei Kontakte sehen nach derselben Person aus.',
  'duplicates.none.scope': 'Durchsucht werden nur die angezeigten Adressbücher, die Sie ändern dürfen.',
  'duplicates.set-aside': `.input {$count :number}
.match $count
one {{Ein Paar wurde beiseitegelegt, als zwei verschiedene Personen.}}
* {{{$count} Paare wurden beiseitegelegt, als verschiedene Personen.}}`,
  'duplicates.propose-again': 'Wieder vorschlagen',
  'duplicates.merge.heading': 'Zwei Kontakte zu einem zusammenführen',
  'duplicates.merge.explanation': 'Ein Kontakt bleibt, mit dem Inhalt beider. Der andere wird auf dem Server gelöscht, für alle Geräte und Programme, die sein Adressbuch verwenden.',
  'duplicates.merge.book': 'Adressbuch des Kontakts, der bleibt',
  'duplicates.merge.lost': 'Geht mit dem gelöschten Kontakt verloren, weil der andere es nicht auch noch aufnehmen kann: {$properties}.',
  'duplicates.merge.preview': 'Der Kontakt, wie er sein wird',
  'duplicates.merge.confirm': 'Zusammenführen',
  'duplicates.merge.cancel': 'Abbrechen',
  'duplicates.merged': 'Die beiden Kontakte sind jetzt einer: {$name}.',
  'duplicates.changed': 'Inzwischen wurde einer der beiden anderswo geändert oder gelöscht, daher wurde nichts zusammengeführt. Prüfen Sie die beiden und führen Sie sie dann erneut zusammen, wenn Sie das noch möchten.',
  'duplicates.both': 'Der zusammengeführte Kontakt wurde gespeichert, aber der andere konnte nicht gelöscht werden: Beide sind noch da. Führen Sie sie erneut zusammen, um es abzuschließen.',
  'duplicates.both.changed': 'Der zusammengeführte Kontakt wurde gespeichert, aber der andere wurde inzwischen anderswo geändert und daher nicht gelöscht. Prüfen Sie beide und führen Sie sie dann erneut zusammen.',

  'editor.heading.new': 'Neuer Kontakt',
  'editor.heading.edit': '{$name} bearbeiten',
  'editor.loading': 'Kontakt wird geladen…',
  'editor.refused.missing': 'Dieser Kontakt ist nicht mehr im Adressbuch.',
  'editor.refused.read-only': 'Dieses Adressbuch ist nur lesbar.',
  'editor.refused.stale': 'Dieser Kontakt wird gerade erneut vom Server gelesen. Versuchen Sie es gleich noch einmal.',
  'editor.refused.unreadable': 'Dieser Kontakt ist nicht lesbar und kann daher nicht bearbeitet werden.',
  'editor.refused.version': 'Dieser Kontakt liegt in einer vCard-Version vor, die diese Anwendung nicht bearbeitet.',
  'editor.section.name': 'Name',
  'editor.section.work': 'Beruf',
  'editor.section.photo': 'Foto',
  'editor.photo.choose': 'Foto wählen…',
  'editor.photo.replace': 'Foto ersetzen…',
  'editor.photo.remove': 'Foto entfernen',
  'editor.photo.unreadable': 'Diese Datei konnte nicht als Bild gelesen werden.',
  'editor.photo.heading': 'Bildausschnitt wählen',
  'editor.photo.frame': 'Das Foto, wie es gespeichert wird',
  'editor.photo.help':
    'Ziehen Sie das Bild oder verschieben Sie es mit den Pfeiltasten, um den Ausschnitt zu wählen. Zoomen Sie mit dem Regler oder mit den Tasten + und -.',
  'editor.photo.zoom': 'Zoom',
  'editor.photo.use': 'Dieses Foto verwenden',
  'editor.given': 'Vorname',
  'editor.additional': 'Weitere Vornamen',
  'editor.family': 'Nachname',
  'editor.prefix': 'Namenspräfix',
  'editor.suffix': 'Namenszusatz',
  'editor.formatted': 'Angezeigter Name',
  'editor.formatted.hint':
    'Folgt dem Namen oben, solange Sie ihn nicht ändern; bleibt er leer, wird er aus dem Namen, der Organisation oder der E-Mail-Adresse gebildet.',
  'editor.more-names': 'Weitere Namensfelder',
  'editor.nickname': 'Spitznamen, durch Kommas getrennt',
  'editor.phonetic-given': 'Vorname, wie ausgesprochen',
  'editor.phonetic-family': 'Nachname, wie ausgesprochen',
  'editor.organisation': 'Organisation',
  'editor.department': 'Abteilung',
  'editor.job-title': 'Berufsbezeichnung',
  'editor.role': 'Funktion',
  'editor.label': 'Bezeichnung',
  'editor.label.none': 'Ohne Bezeichnung',
  'editor.label.custom': 'Eigene Bezeichnung…',
  'editor.label.custom-text': 'Eigene Bezeichnung',
  'editor.preferred': 'Bevorzugt',
  'editor.remove': 'Entfernen',
  'editor.remove.label': 'Entfernen: {$what} {$position :number}',
  'editor.value.phone': 'Nummer',
  'editor.value.email': 'E-Mail-Adresse',
  'editor.value.url': 'Webadresse',
  'editor.value.messaging': 'Messenger-Adresse',
  'editor.value.related': 'Name',
  'editor.date.day': 'Tag',
  'editor.date.month': 'Monat',
  'editor.date.year': 'Jahr, falls bekannt',
  'editor.date.as-written': 'Eingetragen als "{$value}".',
  'editor.date.incomplete': 'Geben Sie einen Tag und einen Monat an. Das Jahr hat vier Ziffern oder bleibt leer.',
  'editor.date.impossible': 'Diesen Tag hat der Monat nicht.',
  'editor.value.note': 'Notiz',
  'editor.street': 'Straße',
  'editor.locality': 'Ort',
  'editor.region': 'Region',
  'editor.postal-code': 'Postleitzahl',
  'editor.country': 'Land',
  'editor.categories': 'Kategorien, durch Kommas getrennt',
  'editor.add.phone': 'Telefonnummer hinzufügen',
  'editor.add.email': 'E-Mail-Adresse hinzufügen',
  'editor.add.address': 'Adresse hinzufügen',
  'editor.add.url': 'Webadresse hinzufügen',
  'editor.add.messaging': 'Messenger-Adresse hinzufügen',
  'editor.add.related': 'Verbundene Person hinzufügen',
  'editor.add.date': 'Datum hinzufügen',
  'editor.save': 'Speichern',
  'editor.cancel': 'Abbrechen',
  'editor.saving': 'Wird gespeichert…',
  'editor.error': 'Der Kontakt wurde nicht gespeichert.',
  'editor.error.too-large': 'Der Kontakt ist größer, als dieses Adressbuch zulässt.',
  'editor.error.changing': 'Der Kontakt ändert sich auf dem Server ständig. Versuchen Sie es gleich noch einmal.',
  'editor.error.forbidden': 'Dieses Konto darf dieses Adressbuch nicht ändern.',
  'editor.error.unauthorized': 'Melden Sie sich erneut an und speichern Sie dann: Ihre Änderungen bleiben erhalten.',
  'editor.discard.question': 'Ihre Änderungen an diesem Kontakt verwerfen?',
  'editor.discard.confirm': 'Änderungen verwerfen',
  'editor.discard.keep': 'Weiter bearbeiten',

  'conflict.heading': 'Dieser Kontakt wurde anderswo geändert',
  'conflict.explanation': 'Diese Felder wurden seit Beginn Ihrer Bearbeitung sowohl hier als auch anderswo geändert. Wählen Sie für jedes, was bleiben soll.',
  'conflict.again': 'Diese Felder wurden anderswo noch einmal geändert, während Sie gewählt haben. Es wurde noch nichts gespeichert: Wählen Sie erneut.',
  'conflict.kept': `.input {$count :number}
.match $count
0 {{Die anderswo vorgenommenen Änderungen an anderen Feldern bleiben erhalten.}}
one {{Ihre andere Änderung und die anderswo vorgenommenen Änderungen an anderen Feldern bleiben erhalten.}}
* {{Ihre {$count} anderen Änderungen und die anderswo vorgenommenen Änderungen an anderen Feldern bleiben erhalten.}}`,
  'conflict.field': '{$field}',
  'conflict.mine': 'Hier: {$value}',
  'conflict.theirs': 'Anderswo: {$value}',
  'conflict.both': 'Beide behalten',
  'conflict.removed': 'entfernt',
  'conflict.photo': 'ein Foto',
  'conflict.save': 'Mit dieser Auswahl speichern',
  'conflict.cancel': 'Zurück zur Bearbeitung',
  'conflict.recreate.heading': 'Dieser Kontakt wurde anderswo gelöscht',
  'conflict.recreate.explanation':
    'Er wurde gelöscht, während Sie ihn bearbeitet haben. Legen Sie ihn mit Ihren Änderungen neu an oder verwerfen Sie sie.',
  'conflict.recreate': 'Neu anlegen',
  'conflict.discard': 'Meine Änderungen verwerfen',

  'contact-list.label': 'Kontakte',
  'contact-list.loading': 'Kontakte werden geladen…',
  'contact-list.count': `.input {$count :number}
.match $count
one {{{$count} Kontakt}}
* {{{$count} Kontakte}}`,
  'contact-list.filtered': `.input {$total :number}
.match $total
one {{{$count :number} von {$total} Kontakt}}
* {{{$count :number} von {$total} Kontakten}}`,
  'contact-list.none': 'Keine Kontakte in den angezeigten Adressbüchern.',
  'contact-list.no-match': 'Kein passender Kontakt.',
  'contact-list.no-name': 'Ohne Namen',
  'contact-list.unreadable': 'Nicht lesbarer Kontakt',
  'contact-list.no-company': 'Ohne Unternehmen',
  'contact-list.address-book': 'In {$name}',

  'contact-view.empty': 'Wählen Sie einen Kontakt, um ihn hier zu sehen.',
  'contact-view.loading': 'Wird geladen…',
  'contact-view.missing': 'Dieser Kontakt ist nicht mehr in den angezeigten Adressbüchern.',
  'contact-view.unreadable': 'Dieser Kontakt ist nicht lesbar: Seine Daten sind keine gültige vCard.',
  'contact-view.photo': 'Foto von {$name}',
  'contact-view.photo.external': 'Foto liegt anderswo, nicht geladen: {$url}',
  'contact-view.photo.unsupported': 'Foto in einem Format, das diese Anwendung nicht anzeigt.',
  'contact-view.address-book': 'Adressbuch: {$name}',
  'contact-view.company': 'Unternehmen',
  'contact-view.phonetic': 'Ausgesprochen {$name}',
  'contact-view.nicknames': 'Auch bekannt als {$names}',
  'contact-view.preferred': 'bevorzugt',
  'contact-view.binary': 'Daten nicht angezeigt',
  'contact-view.map': 'Karte',
  'contact-view.map.label': 'Karte von {$place}',
  'contact-view.gender': 'Geschlecht',
  'contact-view.gender.M': 'Männlich',
  'contact-view.gender.F': 'Weiblich',
  'contact-view.gender.O': 'Andere',
  'contact-view.gender.N': 'Keines oder nicht zutreffend',
  'contact-view.gender.U': 'Unbekannt',
  'contact-view.section.phone': 'Telefon',
  'contact-view.section.email': 'E-Mail',
  'contact-view.section.address': 'Adressen',
  'contact-view.section.url': 'Web',
  'contact-view.section.messaging': 'Messenger',
  'contact-view.section.related': 'Verbundene Personen',
  'contact-view.section.date': 'Daten',
  'contact-view.section.geo': 'Standort',
  'contact-view.section.note': 'Notizen',
  'contact-view.section.other': 'Weiteres',
  'contact-view.section.categories': 'Kategorien',
  'contact-view.section.groups': 'Gruppen',
  'contact-view.section.events': 'Termine',
  'contact-view.events.limit': 'In den angezeigten Kalendern',
  'contact-view.events.none': 'Kein Termin mit dieser Person in den angezeigten Kalendern.',
  'contact-view.events.all': 'Alle Termine',

  'label.home': 'privat',
  'label.work': 'Arbeit',
  'label.mobile': 'mobil',
  'label.iphone': 'iPhone',
  'label.main': 'Hauptnummer',
  'label.fax': 'Fax',
  'label.home-fax': 'Fax (privat)',
  'label.work-fax': 'Fax (Arbeit)',
  'label.other-fax': 'Fax (sonstiges)',
  'label.pager': 'Pager',
  'label.voice': 'Sprache',
  'label.text': 'Textnachrichten',
  'label.textphone': 'Schreibtelefon',
  'label.video': 'Video',
  'label.car': 'Auto',
  'label.other': 'sonstiges',
  'label.homepage': 'Homepage',
  'label.blog': 'Blog',
  'label.social': 'Profil in sozialen Medien',
  'label.key': 'öffentlicher Schlüssel',
  'label.source': 'Quelle dieser Karte',
  'label.free-busy': 'Verfügbarkeit',
  'label.calendar': 'Kalender',
  'label.calendar-request': 'Terminanfragen',
  'label.directory': 'Verzeichnis',
  'label.contact': 'Kontaktseite',
  'label.school': 'Schule',
  'label.spouse': 'Ehepartner/in',
  'label.partner': 'Partner/in',
  'label.child': 'Kind',
  'label.parent': 'Elternteil',
  'label.father': 'Vater',
  'label.mother': 'Mutter',
  'label.sibling': 'Geschwister',
  'label.brother': 'Bruder',
  'label.sister': 'Schwester',
  'label.kin': 'Verwandte/r',
  'label.friend': 'Freund/in',
  'label.acquaintance': 'Bekannte/r',
  'label.colleague': 'Kollege/Kollegin',
  'label.neighbour': 'Nachbar/in',
  'label.assistant': 'Assistent/in',
  'label.manager': 'Vorgesetzte/r',
  'label.emergency': 'Notfallkontakt',
  'label.agent': 'Vertreter/in',
  'label.birthday': 'Geburtstag',
  'label.anniversary': 'Hochzeitstag',
  'label.death': 'Todestag',

  'property.tel': 'Telefon',
  'property.email': 'E-Mail',
  'property.adr': 'Adresse',
  'property.url': 'Webseite',
  'property.impp': 'Messenger',
  'property.note': 'Notiz',
  'property.fn': 'Name',
  'property.n': 'Name',
  'property.org': 'Organisation',
  'property.label': 'Adressetikett',
  'property.lang': 'Sprache',
  'property.tz': 'Zeitzone',
  'property.geo': 'Position',
  'property.kind': 'Art',
  'property.birthplace': 'Geburtsort',
  'property.deathplace': 'Sterbeort',
  'property.expertise': 'Fachgebiet',
  'property.hobby': 'Hobby',
  'property.interest': 'Interesse',
  'property.mailer': 'E-Mail-Programm',
  'property.sound': 'Ton',
  'property.key': 'öffentlicher Schlüssel',
  'property.maiden-name': 'Geburtsname',
  'property.date': 'Datum',
  'property.related': 'verbundene Person',

  'browser.outdated': 'Dieser Browser ist zu alt, daher kann die Anwendung nicht starten.',
  'browser.outdated.advice': 'Bitte aktualisieren Sie ihn. Die Anwendung braucht Firefox {$firefox}, Chrome oder Edge {$chromium}, Safari {$safari} oder eine neuere Version.',
  'browser.missing': 'Diesem Browser fehlt:',
  'config.failed': 'Diese Website ist nicht richtig eingerichtet, daher kann die Anwendung nicht starten.',
  'config.failed.advice': 'Bitte informieren Sie die Administration dieser Website; die folgenden Einzelheiten helfen ihr.',
  'config.unreachable': 'Die Konfigurationsdatei {$url} konnte nicht geladen werden: Die Anfrage ist fehlgeschlagen.',
  'config.status': 'Die Konfigurationsdatei {$url} konnte nicht geladen werden: Der Server antwortete mit dem HTTP-Status {$status}.',
  'config.not-json': 'Die Konfigurationsdatei {$url} ist kein gültiges JSON.',
  'config.invalid': 'Die Konfigurationsdatei {$url} enthält Fehler:',
  'config.problem.missing': '{$path}: Diese Einstellung ist erforderlich.',
  'config.problem.unknown': '{$path}: unbekannte Einstellung; prüfen Sie die Schreibweise.',
  'config.problem.not-object': '{$path}: Objekt erwartet.',
  'config.problem.not-string': '{$path}: Zeichenkette erwartet.',
  'config.problem.empty': '{$path}: darf nicht leer sein.',
  'config.problem.not-url': '{$path}: keine gültige URL.',
  'config.problem.not-http-url': '{$path}: muss eine http- oder https-URL sein.',
  'config.problem.insecure': '{$path}: muss https verwenden; einfaches http ist nur für localhost zulässig.',
  'config.problem.credentials': '{$path}: darf weder Benutzernamen noch Passwort enthalten.',
  'config.problem.mode': '{$path}: "pinned" oder "open" erwartet.',
  'config.problem.servers': '{$path}: "any" oder eine Liste der zulässigen Server erwartet.',
  'config.problem.not-origin': '{$path}: Adresse eines Servers ohne Pfad erwartet, etwa https://dav.example.org.',
  'config.problem.locale': '{$path}: kein gültiges Sprachkennzeichen.',
  'config.problem.time-zone': '{$path}: keine Zeitzone, die dieser Browser kennt.',
  'config.problem.map-address': '{$path}: muss eine absolute http- oder https-URL sein, die den Platzhalter query enthält.',
  'config.problem.map-coordinates': '{$path}: muss eine absolute http- oder https-URL sein, die die Platzhalter latitude und longitude enthält.',
  'config.problem.not-count': '{$path}: muss eine ganze Zahl ab 1 sein.',
};
