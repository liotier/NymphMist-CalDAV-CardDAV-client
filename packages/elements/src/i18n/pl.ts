// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Translation } from './languages.js';

/**
 * The Polish catalogue. Buttons give commands in the imperative, as Polish
 * programs do; what was done is said impersonally ("zapisano"), so that no
 * sentence supposes the gender of the reader or of a guest. A name that comes
 * from elsewhere is never declined, and weekdays stand in the nominative, as
 * `Intl` gives them. No space before a mark (R-UX-24).
 *
 * It is complete: a message that the English catalogue gains and that this
 * one lacks does not compile. Loaded on demand (ADR 0015).
 */
export const pl: Translation = {
  'common.details': 'Szczegóły',
  'common.working': 'Trwa praca…',
  'common.undo': 'Cofnij',
  'common.undone': 'Zmiana została cofnięta.',
  'common.undo.changed': 'W międzyczasie wprowadzono gdzie indziej inną zmianę, więc niczego nie cofnięto.',
  'common.undo.partly': 'Nie wszystko zostało cofnięte: część danych zmieniono w międzyczasie gdzie indziej i tę część pozostawiono bez zmian.',

  'source-link.label': 'Kod źródłowy',
  'accessibility-link.label': 'Dostępność',

  'shell.signed-in-as': 'Zalogowano jako {$user}',
  'shell.signed-in-as-on': 'Zalogowano jako {$user} na serwerze {$server}',
  'shell.sign-out': 'Wyloguj się',
  'shell.sections': 'Sekcje',
  'shell.section.calendar': 'Kalendarz',
  'shell.section.contacts': 'Kontakty',
  'shell.preferences': 'Preferencje…',
  'shell.shortcuts': 'Skróty klawiszowe…',
  'shell.forget': 'Zapomnij dane w tej przeglądarce',
  'shell.forget.hint':
    'Usuwa kalendarze i kontakty przechowywane w tej przeglądarce i wylogowuje wszystkie karty tej aplikacji. Zalecane na wspólnym komputerze.',
  'shell.forget.done': 'Dane przechowywane w tej przeglądarce zostały usunięte.',
  'shell.forget.failed': 'Nie udało się usunąć danych przechowywanych w tej przeglądarce.',
  'shell.failed': 'Aplikacja nie mogła się uruchomić.',
  'shell.failed.advice': 'Wczytaj stronę ponownie; jeśli problem się powtarza, powiadom administratora tej witryny.',

  'sign-in.heading': 'Logowanie',
  'sign-in.username': 'Nazwa użytkownika',
  'sign-in.password': 'Hasło',
  'sign-in.advanced': 'Zaawansowane',
  'sign-in.start-url': 'Adres konta lub kolekcji',
  'sign-in.start-url.hint': 'Potrzebny tylko wtedy, gdy nie znaleziono usługi: adres otrzymany od administratora, na przykład /dav/alice/.',
  'sign-in.submit': 'Zaloguj się',
  'sign-in.progress': 'Logowanie…',
  'sign-in.colon': 'Nazwa użytkownika nie może zawierać dwukropka (:).',
  'sign-in.start-url.invalid': 'Ten adres nie znajduje się na serwerze tej aplikacji, {$origin}.',
  'sign-in.server': 'Serwer lub adres e-mail',
  'sign-in.server.hint': 'Na przykład dav.example.org. Nazwa użytkownika i hasło są wysyłane tylko do tego serwera.',
  'sign-in.server.hint.listed': 'Jeden z: {$servers}. Nazwa użytkownika i hasło są wysyłane tylko do tego serwera.',
  'sign-in.server.invalid': 'To nie jest ani adres serwera, ani adres e-mail.',
  'sign-in.server.insecure': 'Adres musi zaczynać się od https: hasło nigdy nie jest wysyłane bez szyfrowania.',
  'sign-in.server.not-allowed': 'Tej aplikacji nie wolno używać z tym serwerem.',
  'sign-in.server.moved':
    'Ten serwer podaje, że jego kalendarze i kontakty znajdują się na innym, {$server}. Nazwa użytkownika i hasło nie zostały tam wysłane.',
  'sign-in.server.moved.advice': 'Kontynuuj tylko wtedy, gdy znasz ten serwer.',
  'sign-in.server.moved.continue': 'Kontynuuj z {$server}',

  'reauth.heading': 'Ponowne logowanie',
  'reauth.explanation': 'Serwer nie przyjmuje już tego hasła. Wpisz je ponownie, aby kontynuować; nic z tego ekranu nie zostanie utracone.',
  'reauth.submit': 'Kontynuuj',
  'reauth.progress': 'Sprawdzanie…',

  'diagnosis.unauthorized': 'Nieprawidłowa nazwa użytkownika lub hasło.',
  'diagnosis.unauthorized.advice': 'Sprawdź je i spróbuj ponownie.',
  'diagnosis.forbidden': 'To konto nie ma prawa korzystać z tego serwera.',
  'diagnosis.forbidden.advice': 'Poproś administratora serwera o przyznanie dostępu.',
  'diagnosis.forbidden.explanation': 'Serwer odpowiedział 403 Forbidden: sprawdź uprawnienia konta na serwerze.',
  'diagnosis.cors': 'Serwer jest osiągalny, ale odrzuca żądania tej aplikacji.',
  'diagnosis.cors.advice': 'Powiadom administratora tej witryny.',
  'diagnosis.cors.advice.open': 'Administrator tamtego serwera musi na to zezwolić.',
  'diagnosis.cors.explanation':
    'Przeglądarka zablokowała odpowiedź: serwer DAV musi wysyłać nagłówki CORS, które dopuszczają pochodzenie tej aplikacji (specyfikacja, punkt 8.3).',
  'diagnosis.network': 'Nie można połączyć się z serwerem.',
  'diagnosis.network.advice': 'Sprawdź połączenie sieciowe i spróbuj ponownie.',
  'diagnosis.network.advice.open': 'Sprawdź adres i połączenie sieciowe, a potem spróbuj ponownie.',
  'diagnosis.network.explanation': 'Problem z siecią, DNS lub certyfikatem: przeglądarki ich nie rozróżniają.',
  'diagnosis.timeout': 'Serwer nie odpowiedział na czas.',
  'diagnosis.timeout.advice': 'Spróbuj ponownie za chwilę.',
  'diagnosis.timeout.explanation': 'Żądanie przerwano po upływie limitu czasu.',
  'diagnosis.no-service': 'Pod tym adresem nie znaleziono usługi kalendarza ani kontaktów.',
  'diagnosis.no-service.advice': 'Powiadom administratora tej witryny lub podaj adres konta w sekcji „Zaawansowane”.',
  'diagnosis.no-service.advice.open': 'Sprawdź adres lub wpisz pełny adres konta, tak jak podaje go administrator tamtego serwera.',
  'diagnosis.no-service.explanation': 'Nie znaleziono zasobu principal: serwer odpowiedział 404 lub 405 albo multistatusem bez current-user-principal.',
  'diagnosis.unexpected': 'Serwer odpowiedział w nieoczekiwany sposób.',
  'diagnosis.unexpected.advice': 'Powiadom administratora tej witryny.',
  'diagnosis.unexpected.explanation': 'Odpowiedź nie jest dokumentem XML albo nie jest multistatusem, którego wymaga WebDAV.',
  'diagnosis.server-error': 'Na serwerze wystąpił błąd podczas odpowiadania.',
  'diagnosis.server-error.advice': 'Spróbuj ponownie później; jeśli problem się powtarza, powiadom administratora tej witryny.',
  'diagnosis.server-error.explanation': 'Serwer odpowiedział stanem 5xx.',
  'diagnosis.refused': 'Ten adres jest niedozwolony.',
  'diagnosis.refused.advice': 'Żądania mogą trafiać tylko do serwera tej aplikacji, przez HTTPS.',
  'diagnosis.refused.explanation': 'Żądanie odrzucono przed wysłaniem.',
  'diagnosis.moved': 'Serwer odsyła tę aplikację pod inny adres.',
  'diagnosis.moved.advice': 'Powiadom administratora tej witryny.',
  'diagnosis.moved.explanation':
    'Żądanie przekierowano do innego pochodzenia, dokąd dane logowania nie są przekazywane: baza DAV musi być adresem, który odpowiada.',
  'diagnosis.policy': 'Ta aplikacja nie jest skonfigurowana do łączenia się z tym serwerem.',
  'diagnosis.policy.advice': 'Powiadom administratora tej witryny.',
  'diagnosis.policy.explanation':
    'Przeglądarka zablokowała żądanie: dyrektywa connect-src w nagłówku Content-Security-Policy tej witryny musi wymieniać pochodzenie serwera DAV (specyfikacja, punkt 8.3).',
  'diagnosis.storage': 'Ta przeglądarka nie mogła użyć danych, które przechowuje dla tej aplikacji.',
  'diagnosis.storage.advice': 'Wczytaj stronę ponownie; jeśli problem się powtarza, zwolnij miejsce na tym urządzeniu.',
  'diagnosis.storage.explanation': 'Lokalna baza danych (IndexedDB) nie działa: jest pełna, została usunięta albo nie jest tu dozwolona.',
  'diagnosis.not-loaded': 'Nie udało się pobrać tej części aplikacji.',
  'diagnosis.not-loaded.advice': 'Wczytaj stronę ponownie i spróbuj jeszcze raz.',
  'diagnosis.not-loaded.explanation': 'Jeden z plików nie dotarł: zawiodła sieć albo witrynę zaktualizowano po otwarciu tej strony.',
  'diagnosis.signed-out': 'Twoja sesja jest zakończona.',
  'diagnosis.signed-out.advice': 'Zaloguj się i spróbuj ponownie.',
  'diagnosis.other': 'Wystąpił nieoczekiwany błąd.',
  'diagnosis.other.advice': 'Spróbuj ponownie; jeśli problem się powtarza, powiadom administratora tej witryny.',
  'diagnosis.other.explanation': 'Błąd, którego aplikacja nie rozpoznaje; poniższe wiersze pomogą w zgłoszeniu.',

  'detail.request': 'Żądanie: {$method} {$url}',
  'detail.status': 'Stan HTTP: {$status}',
  'detail.content-type': 'Typ zawartości: {$type}',
  'detail.error': 'Błąd: {$kind}, {$message}',
  'detail.address': 'Adres powyżej może zawierać twoją nazwę użytkownika: usuń ją, zanim przekażesz te wiersze dalej.',

  'collections.heading': 'Twoje kalendarze i książki adresowe',
  'collections.address-books': 'Książki adresowe',
  'collections.calendars': 'Kalendarze',
  'collections.other-calendars': 'Kalendarze bez wydarzeń',
  'collections.other-calendars.hint': 'Te kalendarze zawierają tylko zadania lub wpisy dziennika, których ta aplikacja nie wyświetla.',
  'collections.read-only': '(tylko do odczytu)',
  'collections.busy-only': '(tylko czas zajęty)',
  'collections.busy-times.refused': 'Serwer nie podaje już, kiedy ta osoba jest zajęta. Być może nie jest to już udostępniane.',
  'collections.busy-times.failed': 'Serwer nie mógł podać, kiedy ta osoba jest zajęta.',
  'collections.choose': 'Wybierz kalendarze i książki adresowe do wyświetlenia. Możesz to zmienić w każdej chwili.',
  'collections.none': 'Na tym koncie nie ma jeszcze kalendarzy ani książek adresowych.',
  'collections.none.advice': 'Utwórz je w innej aplikacji albo zapytaj osobę, która prowadzi serwer.',
  'collections.none.create': 'Utwórz je poniżej.',
  'collections.empty.addressbook': 'Nie ma jeszcze książki adresowej.',
  'collections.empty.calendar': 'Nie ma jeszcze kalendarza.',
  'collections.new.addressbook': 'Nowa książka adresowa…',
  'collections.new.calendar': 'Nowy kalendarz…',
  'collections.edit.label.addressbook': 'Edytuj książkę adresową {$name}',
  'collections.edit.label.calendar': 'Edytuj kalendarz {$name}',
  'collections.dialog.new.addressbook': 'Nowa książka adresowa',
  'collections.dialog.new.calendar': 'Nowy kalendarz',
  'collections.dialog.edit.addressbook': 'Edycja książki adresowej {$name}',
  'collections.dialog.edit.calendar': 'Edycja kalendarza {$name}',
  'collections.name': 'Nazwa',
  'collections.name.taken.addressbook': 'Inna książka adresowa ma już tę nazwę.',
  'collections.name.taken.calendar': 'Inny kalendarz ma już tę nazwę.',
  'collections.color': 'Kolor',
  'collections.no-color': 'Bez koloru',
  'collections.create': 'Utwórz',
  'collections.save': 'Zapisz',
  'collections.cancel': 'Anuluj',
  'collections.delete.addressbook': 'Usuń tę książkę adresową…',
  'collections.delete.calendar': 'Usuń ten kalendarz…',
  'collections.delete.question.addressbook': `.input {$count :number}
.match $count
0 {{Usunąć książkę adresową {$name}? Nie zawiera kontaktów.}}
one {{Usunąć książkę adresową {$name} i jej kontakt?}}
few {{Usunąć książkę adresową {$name} i jej {$count} kontakty?}}
* {{Usunąć książkę adresową {$name} i jej {$count} kontaktów?}}`,
  'collections.delete.question.calendar': `.input {$count :number}
.match $count
0 {{Usunąć kalendarz {$name}? Nie zawiera wydarzeń.}}
one {{Usunąć kalendarz {$name} i jego wydarzenie?}}
few {{Usunąć kalendarz {$name} i jego {$count} wydarzenia?}}
* {{Usunąć kalendarz {$name} i jego {$count} wydarzeń?}}`,
  'collections.delete.unseen': 'Zawiera też to, czego ta aplikacja nie wyświetla:',
  'collections.delete.unseen.none': 'Nie zawiera zadań ani wpisów dziennika.',
  'collections.delete.unseen.tasks': `.input {$count :number}
.match $count
one {{{$count} zadanie}}
few {{{$count} zadania}}
* {{{$count} zadań}}`,
  'collections.delete.unseen.journals': `.input {$count :number}
.match $count
one {{{$count} wpis dziennika}}
few {{{$count} wpisy dziennika}}
* {{{$count} wpisów dziennika}}`,
  'collections.delete.unseen.confirm': 'Usuń je również',
  'collections.delete.scheduling.yes':
    'Jeśli wydarzenia mają innych uczestników, serwer sam ich powiadamia: zaproszonych, że wydarzenie jest odwołane; zapraszających, że zaproszenie jest odrzucone.',
  'collections.delete.scheduling.maybe':
    'Jeśli wydarzenia mają innych uczestników, serwer może sam ich powiadomić: zaproszonych, że wydarzenie jest odwołane; zapraszających, że zaproszenie jest odrzucone.',
  'collections.delete.warning': 'Usunięcie następuje na serwerze, dla wszystkich urządzeń i programów, które z niego korzystają. Tego nie można cofnąć.',
  'collections.delete.changed.addressbook': 'Książka adresowa zmieniła się w międzyczasie, więc niczego nie usunięto.',
  'collections.delete.changed.calendar': 'Kalendarz zmienił się w międzyczasie, więc niczego nie usunięto.',
  'collections.delete.confirm.addressbook': 'Usuń książkę adresową',
  'collections.delete.confirm.calendar': 'Usuń kalendarz',
  'collections.delete.keep': 'Zachowaj',
  'collections.working': 'Trwa praca…',
  'collections.error': 'Niczego nie zmieniono.',
  'collections.created.addressbook': 'Utworzono książkę adresową {$name}.',
  'collections.created.calendar': 'Utworzono kalendarz {$name}.',
  'collections.updated.addressbook': 'Zapisano książkę adresową {$name}.',
  'collections.updated.calendar': 'Zapisano kalendarz {$name}.',
  'collections.color-refused.addressbook': 'Serwer nie przechowuje kolorów książek adresowych, więc ta pozostaje bez koloru.',
  'collections.color-refused.calendar': 'Serwer nie przechowuje kolorów kalendarzy, więc ten pozostaje bez koloru.',
  'collections.deleted.addressbook': 'Usunięto książkę adresową {$name}.',
  'collections.deleted.calendar': 'Usunięto kalendarz {$name}.',
  'collections.delete.conflict': 'Serwer odmawia usunięcia {$name}, być może dlatego, że inni mają do tego dostęp. Najpierw zakończ udostępnianie.',
  'collections.import': 'Importuj…',
  'collections.import.hint': 'Dodaj wydarzenia lub kontakty z pliku do kalendarza lub książki adresowej',
  'collections.export': 'Eksportuj…',
  'collections.export.hint': 'Zapisz cały kalendarz lub całą książkę adresową w pliku',

  'import.heading': 'Import z pliku',
  'import.heading.named': 'Import z {$name}',
  'import.drop': 'Upuść plik, aby go zaimportować',
  'import.drop.several': 'Jeden plik naraz',
  'import.intro': 'Wydarzenia z pliku .ics lub kontakty z pliku .vcf. Zanim cokolwiek zostanie zapisane, zobaczysz, co plik zawiera.',
  'import.file': 'Plik',
  'import.cancel': 'Anuluj',
  'import.close': 'Zamknij',
  'import.other-file': 'Wybierz inny plik',
  'import.reading': 'Odczytywanie {$name}…',
  'import.error.nothing': 'Ten plik nie zawiera wydarzeń ani kontaktów: {$name}.',
  'import.error.too-large': 'Największy plik, jaki można tu zaimportować, ma {$megabytes :number} MB, a {$name} jest większy.',
  'import.error.too-many': 'Jednorazowo można zaimportować najwyżej {$items :number} wydarzeń lub kontaktów, a {$name} zawiera ich więcej.',
  'import.error.failed': 'Nie udało się odczytać tego pliku: {$name}.',
  'import.error.encoding': 'Zapisz {$name} ponownie w UTF-8, w programie, z którego pochodzi, lub w edytorze tekstu, a potem go zaimportuj.',
  'import.encoding':
    'Plik nie podaje, jak zakodowano jego litery, i nie jest zapisany w UTF-8, jak powinien. Odczytany tak jak większość plików zachodnioeuropejskich (Windows-1252), brzmi:',
  'import.encoding.question': 'Czy to jest czytelne?',
  'import.encoding.yes': 'Tak, dalej',
  'import.encoding.no': 'Nie',
  'import.count.calendar': `.input {$count :number}
.match $count
one {{Plik zawiera {$count} wydarzenie.}}
few {{Plik zawiera {$count} wydarzenia.}}
* {{Plik zawiera {$count} wydarzeń.}}`,
  'import.count.addressbook': `.input {$count :number}
.match $count
one {{Plik zawiera {$count} kontakt.}}
few {{Plik zawiera {$count} kontakty.}}
* {{Plik zawiera {$count} kontaktów.}}`,
  'import.target': 'Importuj do',
  'import.no-target.calendar': 'W żadnym z wyświetlanych kalendarzy nie można zapisywać. Wyświetl lub utwórz taki kalendarz, a potem zaimportuj plik.',
  'import.no-target.addressbook': 'W żadnej z wyświetlanych książek adresowych nie można zapisywać. Wyświetl lub utwórz taką książkę, a potem zaimportuj plik.',
  'import.comparing': 'Porównywanie z {$name}…',
  'import.compare.failed': 'Nie udało się porównać pliku z {$name}, więc niczego nie można tam zaimportować.',
  'import.new': `.input {$count :number}
.match $count
one {{Nowe: {$count}.}}
few {{Nowe: {$count}.}}
* {{Nowe: {$count}.}}`,
  'import.same': `.input {$count :number}
.match $count
one {{Już istniejące, o tej samej treści: {$count}.}}
few {{Już istniejące, o tej samej treści: {$count}.}}
* {{Już istniejące, o tej samej treści: {$count}.}}`,
  'import.differing': `.input {$count :number}
.match $count
one {{Już istniejące, o innej treści: {$count}.}}
few {{Już istniejące, o innej treści: {$count}.}}
* {{Już istniejące, o innej treści: {$count}.}}`,
  'import.policy': 'Te, które się różnią',
  'import.policy.skip': 'Pozostaw takie, jakie są na serwerze',
  'import.policy.update': 'Zastąp tymi z pliku',
  'import.policy.copy': 'Zaimportuj te z pliku obok, jako kopie',
  'import.older': `.input {$count :number}
.match $count
one {{Z nich starsze w pliku niż na serwerze: {$count}.}}
few {{Z nich starsze w pliku niż na serwerze: {$count}.}}
* {{Z nich starsze w pliku niż na serwerze: {$count}.}}`,
  'import.kept': `.input {$count :number}
.match $count
one {{Z nich zawierające także zadanie lub wpis dziennika albo nieczytelne, nigdy niezastępowane: {$count}.}}
few {{Z nich zawierające także zadanie lub wpis dziennika albo nieczytelne, nigdy niezastępowane: {$count}.}}
* {{Z nich zawierające także zadanie lub wpis dziennika albo nieczytelne, nigdy niezastępowane: {$count}.}}`,
  'import.notify': 'Inne osoby',
  'import.notify.attendees': `.input {$count :number}
.match $count
one {{{$count} wydarzenie to twoje spotkanie.}}
few {{{$count} wydarzenia to twoje spotkania.}}
* {{{$count} wydarzeń to twoje spotkania.}}`,
  'import.notify.organizer': `.input {$count :number}
.match $count
one {{{$count} wydarzenie to zaproszenie, na które udzielono już odpowiedzi.}}
few {{{$count} wydarzenia to zaproszenia, na które udzielono już odpowiedzi.}}
* {{{$count} wydarzeń to zaproszenia, na które udzielono już odpowiedzi.}}`,
  'import.notify.yes': 'Serwer sam pisze do ludzi: ponownie zaprosiłby twoich gości i ponownie wysłałby twoje odpowiedzi.',
  'import.notify.maybe': 'Serwer może sam pisać do ludzi: ponownie zaprosiłby twoich gości i ponownie wysłałby twoje odpowiedzi.',
  'import.notify.option': 'Pozwól serwerowi do nich napisać',
  'import.notify.hint': 'W przeciwnym razie nikt nie zostanie powiadomiony, ani teraz, ani przy późniejszych zmianach tych wydarzeń.',
  'import.list': 'Zawartość pliku',
  'import.list.title.calendar': 'Wydarzenie',
  'import.list.title.addressbook': 'Kontakt',
  'import.list.when': 'Kiedy',
  'import.list.outcome': 'Import',
  'import.outcome.new': 'Nowe',
  'import.outcome.same': 'Już istnieje',
  'import.outcome.skip': 'Pozostaje jak na serwerze',
  'import.outcome.update': 'Zastąpienie',
  'import.outcome.older': 'Zastąpienie starszą wersją',
  'import.outcome.copy': 'Kopia',
  'import.outcome.kept': 'Nigdy niezastępowane',
  'import.more': 'Pokaż więcej (pozostało {$count :number})',
  'import.skipped': `.input {$count :number}
.match $count
one {{Pominięto {$count} element pliku}}
few {{Pominięto {$count} elementy pliku}}
* {{Pominięto {$count} elementów pliku}}`,
  'import.skipped.line': 'Wiersz',
  'import.skipped.title': 'Element',
  'import.skipped.reason': 'Powód',
  'import.skip.task': 'Zadanie: importowane są tylko wydarzenia',
  'import.skip.journal': 'Wpis dziennika: importowane są tylko wydarzenia',
  'import.skip.other': 'Ani wydarzenie, ani kontakt',
  'import.skip.unreadable': 'Nie można go odczytać',
  'import.skip.incomplete.calendar': 'Brak informacji, kiedy się zaczyna',
  'import.skip.incomplete.addressbook': 'Nie wymienia nikogo z nazwy',
  'import.skip.message': 'Odpowiedź lub odwołanie, a nie wydarzenie',
  'import.skip.old-format': 'Zapisany w vCalendar 1.0, przestarzałym formacie',
  'import.skip.repeated': 'Plik zawiera nowszą wersję tego elementu',
  'import.submit.calendar': `.input {$count :number}
.match $count
0 {{Nie ma czego importować}}
one {{Importuj {$count} wydarzenie}}
few {{Importuj {$count} wydarzenia}}
* {{Importuj {$count} wydarzeń}}`,
  'import.submit.addressbook': `.input {$count :number}
.match $count
0 {{Nie ma czego importować}}
one {{Importuj {$count} kontakt}}
few {{Importuj {$count} kontakty}}
* {{Importuj {$count} kontaktów}}`,
  'import.writing': 'Importowanie do {$name}…',
  'common.progress': '{$done :number} z {$total :number}',
  'common.stop': 'Zatrzymaj',
  'common.stopping': 'Zatrzymywanie…',
  'import.report.created.calendar': `.input {$count :number}
.match $count
0 {{Do {$name} nie zaimportowano żadnego nowego wydarzenia.}}
one {{Do {$name} zaimportowano {$count} nowe wydarzenie.}}
few {{Do {$name} zaimportowano {$count} nowe wydarzenia.}}
* {{Do {$name} zaimportowano {$count} nowych wydarzeń.}}`,
  'import.report.created.addressbook': `.input {$count :number}
.match $count
0 {{Do {$name} nie zaimportowano żadnego nowego kontaktu.}}
one {{Do {$name} zaimportowano {$count} nowy kontakt.}}
few {{Do {$name} zaimportowano {$count} nowe kontakty.}}
* {{Do {$name} zaimportowano {$count} nowych kontaktów.}}`,
  'import.report.updated': `.input {$count :number}
.match $count
one {{Zastąpiono: {$count}.}}
few {{Zastąpiono: {$count}.}}
* {{Zastąpiono: {$count}.}}`,
  'import.report.failed': `.input {$count :number}
.match $count
one {{Nie udało się zaimportować: {$count}.}}
few {{Nie udało się zaimportować: {$count}.}}
* {{Nie udało się zaimportować: {$count}.}}`,
  'import.report.left': `.input {$count :number}
.match $count
one {{Nie próbowano: {$count}. Aby kontynuować, zaimportuj ten sam plik ponownie: to, co już istnieje, zostanie rozpoznane.}}
few {{Nie próbowano: {$count}. Aby kontynuować, zaimportuj ten sam plik ponownie: to, co już istnieje, zostanie rozpoznane.}}
* {{Nie próbowano: {$count}. Aby kontynuować, zaimportuj ten sam plik ponownie: to, co już istnieje, zostanie rozpoznane.}}`,
  'import.ended.aborted': 'Import został zatrzymany na twoje żądanie.',
  'import.ended.busy': 'Serwer na razie niczego więcej nie przyjmuje.',
  'import.ended.full': 'Na serwerze nie ma już miejsca dla tego konta.',
  'import.failure.answer': 'Odpowiedź',
  'import.failure.changed': 'Zmienił się w międzyczasie na serwerze i pozostaje taki, jaki tam jest',
  'import.failure.too-large': 'Jest większy, niż serwer przyjmuje',
  'import.failure.refused': 'Serwer go odrzucił',
  'import.failure.failed': 'Na serwerze wystąpił błąd',

  'export.heading': 'Eksport do pliku',
  'export.intro': 'Kalendarz staje się jednym plikiem .ics, a książka adresowa jednym plikiem .vcf, z całą swoją zawartością.',
  'export.which': 'Kalendarz lub książka adresowa',
  'export.save': 'Zapisz plik',
  'export.cancel': 'Anuluj',
  'export.empty': 'W {$name} nie ma niczego do wyeksportowania.',
  'export.unreadable': 'Niczego nie wyeksportowano: nie można odczytać tego, co jest na serwerze.',
  'export.done': 'Wyeksportowano do {$file}.',
  'export.left': `.input {$count :number}
.match $count
one {{Wyeksportowano do {$file}, bez {$count} elementu, którego nie można odczytać.}}
few {{Wyeksportowano do {$file}, bez {$count} elementów, których nie można odczytać.}}
* {{Wyeksportowano do {$file}, bez {$count} elementów, których nie można odczytać.}}`,

  'preferences.heading': 'Preferencje',
  'preferences.language': 'Język',
  'preferences.language.default': 'Domyślnie ({$language})',
  'preferences.refresh': 'Odświeżaj kalendarze i kontakty',
  'preferences.refresh.every': `.input {$minutes :number}
.match $minutes
1 {{Co minutę}}
60 {{Co godzinę}}
one {{Co {$minutes} minutę}}
few {{Co {$minutes} minuty}}
* {{Co {$minutes} minut}}`,
  'preferences.refresh.never': 'Tylko na żądanie',
  'preferences.shortcuts': 'Pojedyncze klawisze jako skróty',
  'preferences.shortcuts.hint': 'Wyłącz je, jeśli dyktujesz komputerowi lub często naciskasz klawisz przez pomyłkę. Ich lista jest w menu Twojego konta.',
  'preferences.reminders': 'Przypomnienia o wydarzeniach',
  'preferences.reminders.page': 'Na tej stronie',
  'preferences.reminders.system': 'Na tej stronie i jako powiadomienia systemowe',
  'preferences.reminders.none': 'Brak',
  'preferences.reminders.hint': 'Przypomnienia są wyświetlane, dopóki ta aplikacja jest otwarta.',
  'preferences.reminders.ask': 'Ta przeglądarka poprosi o zgodę, zanim wyświetli powiadomienia.',
  'preferences.reminders.allow': 'Zezwól na powiadomienia…',
  'preferences.reminders.denied':
    'Ta przeglądarka nie pozwala tej witrynie wyświetlać powiadomień: przypomnienia pojawiają się tylko na tej stronie. Być może da się to zmienić w jej ustawieniach.',
  'preferences.reminders.unsupported': 'Ta przeglądarka nie może wyświetlać powiadomień tej witryny: przypomnienia pojawiają się tylko na tej stronie.',
  'preferences.address': 'Twój adres e-mail',
  'preferences.address.hint': 'To nim oznaczają cię zaproszenia na twoje wydarzenia. Twój serwer go nie podaje; jest przechowywany z preferencjami.',
  'preferences.address.invalid': 'To nie jest adres e-mail: nie zostanie zachowany.',
  'preferences.kept.server':
    'Twój serwer przechowuje te preferencje, opcje wyświetlania kalendarza i kontaktów oraz wybór tego, co jest wyświetlane: towarzyszą ci w każdej przeglądarce, w której się logujesz.',
  'preferences.kept.pending': 'Ostatnich zmian nie udało się jeszcze zapisać na serwerze. Ta przeglądarka je przechowuje i zapisze je tam później.',
  'preferences.kept.browser': 'Twój serwer nie przechowuje preferencji. Pozostają w tej przeglądarce i giną razem z jej danymi.',
  'preferences.close': 'Zamknij',
  'shortcuts.heading': 'Skróty klawiszowe',
  'shortcuts.key': 'Klawisz',
  'shortcuts.key.delete': 'Delete',
  'shortcuts.key.ctrl': 'Ctrl',
  'shortcuts.key.enter': 'Enter',
  'shortcuts.key.escape': 'Esc',
  'shortcuts.next': 'Następny kontakt',
  'shortcuts.previous': 'Poprzedni kontakt',
  'shortcuts.on': 'Jeden klawisz robi to, co przycisk o tej nazwie, o ile nie piszesz w polu lub formularzu. Skróty można wyłączyć w preferencjach.',
  'shortcuts.off': 'Te skróty są wyłączone. Można je włączyć w preferencjach.',
  'shortcuts.tip': '{$label} ({$key})',
  'shortcuts.tip.key': 'Skrót: {$key}',

  'reminders.heading': 'Przypomnienia',
  'reminders.news': 'Przypomnienie: {$title}, {$when}',
  'reminders.now': 'teraz',
  'reminders.show': 'Pokaż',
  'reminders.show.label': 'Pokaż {$title}',
  'reminders.dismiss': 'Odrzuć',
  'reminders.dismiss.label': 'Odrzuć przypomnienie: {$title}',
  'reminders.dismiss.all': 'Odrzuć wszystkie',

  'sync.refresh': 'Odśwież',
  'sync.refresh.hint': 'Zapytaj serwer, co się zmieniło',
  'sync.progress': 'Odświeżanie…',
  'sync.failed': 'Ostatnie odświeżanie nie powiodło się.',
  'sync.failed.some': 'Nie odświeżono: {$names}. Reszta jest aktualna.',
  'sync.offline': 'Ta przeglądarka jest offline.',
  'sync.offline.advice': 'Możesz czytać to, co przechowuje. Zmian nie można zapisać, dopóki nie wróci połączenie.',
  'sync.as-of': 'Wyświetlane dane pochodzą z: {$time}.',

  'calendar.label': 'Wydarzenia',
  'calendar.side': 'Data i kalendarze',
  'calendar.picker': 'Wybierz datę',
  'calendar.untitled': 'Bez tytułu',
  'calendar.all-day': 'Cały dzień',
  'calendar.timed': 'O określonej porze',
  'calendar.time': 'Godzina',
  'calendar.empty': 'Brak wydarzeń w tych dniach.',
  'calendar.previous-month': 'Poprzedni miesiąc',
  'calendar.next-month': 'Następny miesiąc',
  'calendar.more': 'Jeszcze {$count :number}',
  'calendar.count': `.input {$count :number}
.match $count
one {{{$count} wydarzenie}}
few {{{$count} wydarzenia}}
* {{{$count} wydarzeń}}`,
  'calendar.place.keys': 'Alt i klawisze strzałek przesuwają je; Alt, Shift i klawisze strzałek zmieniają jego koniec',
  'calendar.place.confirm': 'Enter zatwierdza, Escape anuluje',
  'calendar.place.cancelled': 'Nie przeniesiono',
  'calendar.place.fixed': 'Tego wydarzenia nie można przenieść',
  'calendar.earlier': 'Wcześniej',
  'calendar.later': 'Później',
  'calendar.today': 'Dzisiaj',
  'calendar.move': 'Daty',
  'calendar.view': 'Widok',
  'calendar.view.month': 'Miesiąc',
  'calendar.view.weeks': 'Tygodnie',
  'calendar.view.week': 'Tydzień',
  'calendar.view.day': 'Dzień',
  'calendar.view.agenda': 'Lista',
  'calendar.loading': 'Wczytywanie wydarzeń…',
  'calendar.search': 'Szukaj wydarzeń',
  'calendar.search.found': `.input {$count :number}
.match $count
0 {{Nie znaleziono wydarzeń}}
one {{Znaleziono {$count} wydarzenie}}
few {{Znaleziono {$count} wydarzenia}}
* {{Znaleziono {$count} wydarzeń}}`,
  'calendar.search.none': 'Żadne wydarzenie w wyświetlanych kalendarzach nie zawiera wszystkich tych słów.',
  'calendar.search.coming': 'Nadchodzące',
  'calendar.search.past': 'Minione',
  'calendar.search.more': 'Pokaż więcej (pozostało {$count :number})',
  'calendar.search.back': 'Wróć do kalendarza',
  'calendar.search.export': 'Eksportuj te wydarzenia',
  'calendar.search.export.hint': 'Zapisz znalezione wydarzenia w pliku',
  'calendar.search.show': 'Pokaż w kalendarzu',
  'calendar.unreadable': `.input {$count :number}
.match $count
one {{{$count} wydarzenia w {$name} nie można odczytać i nie jest ono wyświetlane.}}
few {{{$count} wydarzeń w {$name} nie można odczytać i nie są one wyświetlane.}}
* {{{$count} wydarzeń w {$name} nie można odczytać i nie są one wyświetlane.}}`,
  'calendar.zone': 'Strefa czasowa: {$zone}',
  'calendar.options': 'Opcje wyświetlania',
  'calendar.option.zone': 'Strefa czasowa',
  'calendar.option.zone.default': 'Domyślna ({$zone})',
  'calendar.option.weeks': 'Liczba tygodni w widoku kilku tygodni',
  'calendar.option.first-day': 'Pierwszy dzień tygodnia',
  'calendar.option.as-region': 'Jak w twoim regionie ({$value})',
  'calendar.option.weekend': 'Weekend',
  'calendar.option.hours': 'Godziny pracy',
  'calendar.option.hours.from': 'Od',
  'calendar.option.hours.to': 'Do',
  'calendar.option.clock': 'Zegar',
  'calendar.option.background': 'Kalendarze w tle',
  'calendar.option.background.hint': 'Ich wydarzenia są bledsze, ustępują miejsca, gdy dzień jest pełny, i nie mają przypomnień.',
  'calendar.option.clock.h12': '12-godzinny',
  'calendar.option.clock.h23': '24-godzinny',
  'calendar.note.repeats': 'powtarza się',
  'calendar.note.tentative': 'niepotwierdzone',
  'calendar.note.cancelled': 'odwołane',
  'calendar.note.declined': 'odrzucone przez ciebie',
  'calendar.note.perhaps': 'twój udział niepewny',
  'calendar.note.unanswered': 'czeka na twoją odpowiedź',
  'calendar.note.free': 'nie oznacza cię jako osoby zajętej',
  'calendar.birthdays': 'Urodziny',
  'calendar.birthday': '{$name} ({$age :number})',
  'calendar.issue.unknown-zone': 'Jego strefa czasowa jest nieznana: wyświetlana godzina może być błędna.',
  'calendar.issue.rule': 'Nie udało się odczytać jego powtarzania: wyświetlana jest tylko pierwsza data.',
  'calendar.issue.incomplete': 'Powtarza się zbyt często: niektóre daty nie są wyświetlane.',
  'calendar.issue.end': 'Nie udało się odczytać jego końca: wyświetlany jest tylko początek.',
  'calendar.issue.same-uid': 'Inne wydarzenia o tym samym identyfikatorze nie są wyświetlane.',

  'event-view.loading': 'Wczytywanie…',
  'event-view.missing': 'To wydarzenie zmieniło się lub zostało usunięte. Zamknij to okno, aby zobaczyć kalendarz w obecnym stanie.',
  'event-view.close': 'Zamknij',
  'event-view.when': 'Kiedy',
  'event-view.own-zone': 'Wprowadzone w strefie czasowej {$zone}',
  'event-view.repeats': 'Powtarzanie',
  'event-view.calendar': 'Kalendarz',
  'event-view.status': 'Stan',
  'event-view.location': 'Miejsce',
  'event-view.conference': 'Konferencja',
  'event-view.url': 'Strona internetowa',
  'event-view.organizer': 'Organizator',
  'event-view.attendees': 'Uczestnicy',
  'event-view.attendee': '{$name}: {$answer}',
  'event-view.attendee.optional': '{$name} (opcjonalnie): {$answer}',
  'event-view.add-contact': 'Dodaj do kontaktów: {$name}',
  'event-view.attendee.unreached': 'Serwer nie mógł dostarczyć zaproszenia.',
  'event-view.unsent':
    'Twój serwer do nikogo nie pisze: zaproszeni dowiadują się o tym wydarzeniu i o jego zmianach od ciebie. Dołącz zaproszenie do wiadomości: odbiorca otwiera załączony plik, aby dodać wydarzenie do kalendarza.',
  'event-view.unsent.save': 'Zapisz zaproszenie',
  'event-view.unsent.write': 'Napisz do nich',
  'event-view.answer.accepted': 'zaakceptowano',
  'event-view.answer.declined': 'odrzucono',
  'event-view.answer.tentative': 'być może',
  'event-view.answer.delegated': 'przekazano komuś innemu',
  'event-view.answer.none': 'brak odpowiedzi',
  'event-view.alarms': 'Przypomnienia',
  'event-view.description': 'Opis',
  'event-view.attachments': 'Załączniki',
  'event-view.attachment.inside': '{$name}, wewnątrz wydarzenia',
  'event-view.attachment.unnamed': 'Plik wewnątrz wydarzenia',
  'event-view.categories': 'Kategorie',
  'event-view.private': 'Oznaczone jako prywatne',
  'event-view.confidential': 'Oznaczone jako poufne',

  'event.new': 'Nowe wydarzenie',
  'event.edit': 'Edytuj',
  'event.duplicate': 'Duplikuj',
  'event.move': 'Przenieś do…',
  'event.move.hint': 'Przenieś to wydarzenie do innego kalendarza',
  'event.delete': 'Usuń',
  'event.export': 'Eksportuj',
  'event.export.hint': 'Zapisz to wydarzenie w pliku',
  'event.actions': 'Co można zrobić z tym wydarzeniem',
  'event.card.back': 'Wróć do wydarzenia',
  'event.card.open': 'Otwórz w Kontaktach',
  'event.back': 'Wstecz',
  'event.scope.this': 'Tylko to wystąpienie',
  'event.scope.following': 'To wystąpienie i następne',
  'event.scope.all': 'Wszystkie wystąpienia',
  'event.edit.question': '{$name} powtarza się. Co chcesz edytować?',
  'event.duplicate.question': '{$name} powtarza się. Co chcesz zduplikować?',
  'event.duplicate.this': 'Tylko to wystąpienie',
  'event.duplicate.all': 'Cała seria',
  'event.delete.question':
    'Usunąć {$name} z kalendarza {$calendar}? Usunięcie następuje na serwerze, dla wszystkich urządzeń i programów, które korzystają z tego kalendarza.',
  'event.delete.which': 'Co usunąć',
  'event.delete.confirm': 'Usuń',
  'event.delete.cancel': 'Zachowaj',
  'event.delete.reply': 'Powiadom organizatora ({$people}) o odmowie',
  'event.delete.changed': 'To wydarzenie zmieniono w międzyczasie gdzie indziej, więc niczego nie usunięto. Sprawdź je, a potem usuń ponownie, jeśli nadal tego chcesz.',
  'event.deleted': 'Usunięto {$name}.',
  'event.deleted.this': 'Usunięto jedno wystąpienie {$name}.',
  'event.deleted.following': 'Usunięto {$name}, począwszy od tego wystąpienia.',
  'event.move.question':
    'Przenieść {$name} z kalendarza {$calendar} do innego? Przeniesienie następuje na serwerze, dla wszystkich urządzeń i programów, które korzystają z tych kalendarzy.',
  'event.move.all': 'Powtarza się: przeniesione zostaną wszystkie wystąpienia.',
  'event.move.target': 'Kalendarz',
  'event.move.confirm': 'Przenieś',
  'event.move.cancel': 'Pozostaw tutaj',
  'event.move.changed':
    'To wydarzenie zmieniono w międzyczasie gdzie indziej, więc niczego nie przeniesiono. Sprawdź je, a potem przenieś ponownie, jeśli nadal tego chcesz.',
  'event.move.gone': 'To wydarzenie usunięto w międzyczasie gdzie indziej: nie było czego przenosić.',
  'event.move.copied': 'Skopiowano {$name} do {$target}, ale nie udało się usunąć z {$calendar}: wydarzenie jest teraz w obu kalendarzach.',
  'event.move.refused': '{$target} odrzuca to wydarzenie, być może dlatego, że już je zawiera. Niczego nie przeniesiono.',
  'event.moved': 'Przeniesiono {$name} do {$calendar}.',
  'event.moved.hidden': 'Przeniesiono {$name} do kalendarza {$calendar}, który nie jest wyświetlany.',
  'event.place.question': 'Zmienić {$name} na: {$when}?',
  'event.place.repeats': 'Powtarza się. Inne wybrane wystąpienia zmienią się o tyle samo co to.',
  'event.place.drops': `.input {$count :number}
.match $count
one {{Usuwa {$count} wystąpienie, które zmieniono osobno: nie pasuje do nowego powtarzania.}}
few {{Usuwa {$count} wystąpienia, które zmieniono osobno: nie pasują do nowego powtarzania.}}
* {{Usuwa {$count} wystąpień, które zmieniono osobno: nie pasują do nowego powtarzania.}}`,
  'event.place.partial':
    'Zmieniono wystąpienia od tego począwszy, ale serwer nie potwierdził zakończenia poprzedniej serii: niektóre mogą występować podwójnie. Zmień je ponownie, aby dokończyć.',
  'event.place.confirm': 'Zmień',
  'event.place.cancel': 'Pozostaw bez zmian',
  'event.place.busy': 'Ostatnia zmiana jest jeszcze zapisywana. Spróbuj ponownie za chwilę.',
  'event.place.organizer': 'Tylko organizator może zmienić termin {$name}.',
  'event.place.changed':
    'To wydarzenie zmieniono w międzyczasie gdzie indziej, więc pozostawiono je w obecnym stanie. Sprawdź je, a potem zmień ponownie, jeśli nadal tego chcesz.',
  'event.placed': 'Nowy termin {$name}: {$when}.',
  'event.placed.this': 'Nowy termin tego wystąpienia {$name}: {$when}.',
  'event.placed.following': 'Zmieniono {$name}, począwszy od tego wystąpienia; jego nowy termin: {$when}.',
  'event.placed.all': 'Zmieniono wszystkie wystąpienia {$name}. Nowy termin tego: {$when}.',
  'event.created': 'Utworzono wydarzenie w kalendarzu {$calendar}.',
  'event.created.hidden': 'Utworzono wydarzenie w kalendarzu {$calendar}, który nie jest wyświetlany.',
  'event.saved': 'Zapisano wydarzenie.',
  'event.saved.merged': 'Zapisano wydarzenie wraz ze zmianami wprowadzonymi w międzyczasie gdzie indziej.',
  'event.saved.stale': 'Zapisano wydarzenie, ale nie udało się go jeszcze ponownie odczytać z serwera: następne odświeżenie pokaże je w tamtejszej postaci.',
  'event.refused.missing': 'To wydarzenie zmieniło się lub zostało usunięte. Kalendarz pokazuje jego obecny stan.',
  'event.refused.read-only': 'Ten kalendarz jest tylko do odczytu.',
  'event.refused.stale': 'To wydarzenie jest ponownie odczytywane z serwera. Spróbuj ponownie za chwilę.',
  'event.refused.unreadable': 'Tego wydarzenia nie można odczytać, więc nie można go zmienić.',
  'event.refused.foreign':
    'To wydarzenie jest przechowywane razem z czymś innym, na przykład zadaniem, czego tej aplikacji nie wolno zapisywać. Nie można go tu zmienić.',

  'scheduling.asking': 'Pytanie serwera, czy powiadomi inne osoby o tej zmianie…',
  'scheduling.organizer.yes': 'Serwer sam powiadamia zaproszonych: {$people}.',
  'scheduling.organizer.maybe': 'Serwer może sam powiadomić zaproszonych: {$people}.',
  'scheduling.organizer.no': 'Serwer nikogo nie powiadamia. O tej zmianie trzeba powiedzieć samodzielnie: {$people}.',
  'scheduling.attendee.yes': 'Serwer wysyła twoją odpowiedź organizatorowi: {$people}.',
  'scheduling.attendee.maybe': 'Serwer może wysłać twoją odpowiedź organizatorowi: {$people}.',
  'scheduling.attendee.no': 'Serwer nikogo nie powiadamia. O swojej odpowiedzi trzeba powiedzieć organizatorowi samodzielnie: {$people}.',

  'event-editor.heading.new': 'Nowe wydarzenie',
  'event-editor.heading.edit': 'Edycja {$name}',
  'event-editor.heading.copy': 'Kopia {$name}',
  'event-editor.scope.this': 'Tylko wystąpienie: {$date}',
  'event-editor.scope.following': 'Wystąpienie: {$date} i następne',
  'event-editor.scope.all': 'Wszystkie wystąpienia',
  'event-editor.copy.invites-nobody': 'Kopia nikogo nie zaprasza.',
  'event-editor.calendar': 'Kalendarz',
  'event-editor.title': 'Tytuł',
  'event-editor.answer': 'Twoja odpowiedź',
  'event-editor.answer.hint': 'To zaproszenie dla ciebie: pozostałe pola należą do organizatora.',
  'event-editor.start-date': 'Data rozpoczęcia',
  'event-editor.start-time': 'Godzina rozpoczęcia',
  'event-editor.end-date': 'Data zakończenia',
  'event-editor.end-time': 'Godzina zakończenia',
  'event-editor.first-day': 'Pierwszy dzień',
  'event-editor.last-day': 'Ostatni dzień',
  'event-editor.zone': 'Strefa czasowa',
  'event-editor.zone.end': 'Strefa czasowa zakończenia',
  'event-editor.zone.floating': 'Brak: wszędzie ta sama godzina',
  'event-editor.zone.apart': 'Kończy się w innej strefie czasowej',
  'event-editor.zone.here': 'W strefie {$zone}: {$when}',
  'event-editor.clashes': `.input {$others :number}
.match $others
0 {{W tym samym czasie: {$events}}}
one {{W tym samym czasie: {$events} i jeszcze jedno}}
few {{W tym samym czasie: {$events} i jeszcze {$others}}}
* {{W tym samym czasie: {$events} i jeszcze {$others}}}`,

  'event-view.busy-only': 'Ten kalendarz udostępnia, kiedy jego właściciel jest zajęty, ale nie czym.',

  'availability.open': 'Wolne terminy…',
  'availability.open.hint': 'Wypisz terminy, w których masz wolne, jako tekst do wklejenia w wiadomości',
  'availability.heading': 'Moje wolne terminy',
  'availability.hint': 'Czas, który te kalendarze pozostawiają wolny: {$calendars}. Tekst nie wymienia żadnego wydarzenia.',
  'availability.no-calendar': 'Nie jest wyświetlany żaden z twoich kalendarzy: nie wiadomo, kiedy masz wolne.',
  'availability.days': 'Liczba dni',
  'availability.weekends': 'Także weekendy',
  'availability.least': 'Trwające co najmniej',
  'availability.text': 'Tekst do skopiowania',
  'availability.line': '{$day}: {$times}',
  'availability.line.none': '{$day}: brak wolnych terminów',
  'availability.zone': '(strefa czasowa: {$zone})',
  'availability.copy': 'Kopiuj',
  'availability.copied': 'Tekst skopiowano.',
  'availability.selected': 'Przeglądarka nie pozwoliła skopiować tekstu. Jest zaznaczony: skopiuj go klawiaturą.',

  'event-editor.repeat': 'Powtarzanie',
  'event-editor.repeat.frequency': 'Powtarza się',
  'event-editor.repeat.none': 'Nie powtarza się',
  'event-editor.repeat.DAILY': 'Codziennie',
  'event-editor.repeat.WEEKLY': 'Co tydzień',
  'event-editor.repeat.MONTHLY': 'Co miesiąc',
  'event-editor.repeat.YEARLY': 'Co rok',
  'event-editor.repeat.custom': 'Według własnej reguły',
  'event-editor.repeat.custom.kept':
    'Ten formularz nie oferuje reguły, według której powtarza się to wydarzenie. Zostanie zachowana, chyba że wybierzesz inne powtarzanie.',
  'event-editor.repeat.interval.DAILY': 'Co ile dni',
  'event-editor.repeat.interval.WEEKLY': 'Co ile tygodni',
  'event-editor.repeat.interval.MONTHLY': 'Co ile miesięcy',
  'event-editor.repeat.interval.YEARLY': 'Co ile lat',
  'event-editor.repeat.weekdays': 'W te dni',
  'event-editor.repeat.on': 'Kiedy',
  'event-editor.repeat.on.day': '{$day :number}. dzień miesiąca',
  'event-editor.repeat.on.date': 'Ta sama data',
  'event-editor.repeat.on.weekday': `.input {$ordinal :number}
.input {$weekday :string}
.match $ordinal $weekday
1 środa {{Pierwsza {$weekday} miesiąca}}
1 sobota {{Pierwsza {$weekday} miesiąca}}
1 niedziela {{Pierwsza {$weekday} miesiąca}}
1 * {{Pierwszy {$weekday} miesiąca}}
2 środa {{Druga {$weekday} miesiąca}}
2 sobota {{Druga {$weekday} miesiąca}}
2 niedziela {{Druga {$weekday} miesiąca}}
2 * {{Drugi {$weekday} miesiąca}}
3 środa {{Trzecia {$weekday} miesiąca}}
3 sobota {{Trzecia {$weekday} miesiąca}}
3 niedziela {{Trzecia {$weekday} miesiąca}}
3 * {{Trzeci {$weekday} miesiąca}}
* środa {{Czwarta {$weekday} miesiąca}}
* sobota {{Czwarta {$weekday} miesiąca}}
* niedziela {{Czwarta {$weekday} miesiąca}}
* * {{Czwarty {$weekday} miesiąca}}`,
  'event-editor.repeat.on.last-weekday': `.input {$weekday :string}
.match $weekday
środa {{Ostatnia {$weekday} miesiąca}}
sobota {{Ostatnia {$weekday} miesiąca}}
niedziela {{Ostatnia {$weekday} miesiąca}}
* {{Ostatni {$weekday} miesiąca}}`,
  'event-editor.repeat.on.last-day': 'Ostatni dzień miesiąca',
  'event-editor.repeat.end': 'Koniec',
  'event-editor.repeat.end.never': 'Nigdy',
  'event-editor.repeat.end.until': 'W określonym dniu',
  'event-editor.repeat.end.count': 'Po określonej liczbie razy',
  'event-editor.repeat.until': 'Do',
  'event-editor.repeat.count': 'Liczba razy',
  'event-editor.alarm': 'Przypomnienie {$position :number}',
  'event-editor.alarm.amount': 'Ile',
  'event-editor.alarm.unit': 'Jednostka',
  'event-editor.alarm.relation': 'Kiedy',
  'event-editor.alarm.unit.minutes': 'minut',
  'event-editor.alarm.unit.hours': 'godzin',
  'event-editor.alarm.unit.days': 'dni',
  'event-editor.alarm.unit.weeks': 'tygodni',
  'event-editor.alarm.relation.before-start': 'przed rozpoczęciem',
  'event-editor.alarm.relation.after-start': 'po rozpoczęciu',
  'event-editor.alarm.relation.before-end': 'przed zakończeniem',
  'event-editor.alarm.relation.after-end': 'po zakończeniu',
  'event-editor.alarm.add': 'Dodaj przypomnienie',
  'event-editor.alarm.remove': 'Usuń przypomnienie {$position :number}',
  'event-editor.conference': 'Link do spotkania online',
  'event-editor.url': 'Adres internetowy',
  'event-editor.more': 'Więcej pól',
  'event-editor.category': 'Nowa kategoria',
  'event-editor.category.add': 'Dodaj',
  'event-editor.category.remove': 'Usuń kategorię {$name}',
  'event-editor.person': 'Zaproś',
  'event-editor.person.hint': 'Nazwa osoby lub grupy z twoich kontaktów albo adres e-mail.',
  'event-editor.person.add': 'Dodaj',
  'event-editor.person.remove': 'Usuń {$name}',
  'event-editor.person.role': 'Udział',
  'event-editor.person.answer': 'Odpowiedź',
  'event-editor.person.group': `.input {$count :number}
.match $count
one {{grupa, {$count} osoba}}
few {{grupa, {$count} osoby}}
* {{grupa, {$count} osób}}`,
  'event-editor.person.found': `.input {$count :number}
.match $count
0 {{Nikogo nie znaleziono. Osobę spoza twoich kontaktów można zaprosić, podając pełny adres e-mail.}}
one {{Znaleziono: {$count}.}}
few {{Znaleziono: {$count}.}}
* {{Znaleziono: {$count}.}}`,
  'event-editor.person.found.first': 'Znaleziono: {$count}; oto pierwsze {$shown}. Wpisz więcej, aby znaleźć pozostałe.',
  'event-editor.person.unknown': 'W twoich kontaktach nie ma nikogo o tej nazwie i nie jest to adres e-mail.',
  'event-editor.person.as': 'Zapraszasz jako {$address}.',
  'event-editor.person.again': 'Termin się zmienia: udzielone odpowiedzi dotyczyły poprzedniego i wszyscy zostaną zapytani ponownie.',
  'event-editor.person.busy': 'Zajęci w tym czasie: {$people}.',
  'event-editor.person.free': 'Wolni w tym czasie: {$people}.',
  'event-editor.person.not-yours':
    'Organizatorem tego wydarzenia jest {$name} i tylko organizator zaprasza. Jeśli to ty, podaj swój adres e-mail w preferencjach.',
  'event-editor.own-address.missing': 'Zaproszenia wymagają twojego adresu e-mail, na który przychodzą odpowiedzi.',
  'event-editor.role.required': 'konieczny',
  'event-editor.role.optional': 'opcjonalny',
  'event-editor.role.chair': 'prowadzi',
  'event-editor.role.informed': 'do wiadomości',
  'event-editor.busy': 'Pokazuj mój status jako',
  'event-editor.busy.busy': 'Czas zajęty',
  'event-editor.busy.free': 'Czas wolny',
  'event-editor.status.none': 'Nie podano',
  'event-editor.status.CONFIRMED': 'Potwierdzone',
  'event-editor.status.TENTATIVE': 'Niepotwierdzone',
  'event-editor.status.CANCELLED': 'Odwołane',
  'event-editor.privacy': 'Prywatność',
  'event-editor.privacy.PUBLIC': 'Publiczne',
  'event-editor.privacy.PRIVATE': 'Prywatne',
  'event-editor.privacy.CONFIDENTIAL': 'Poufne',
  'event-editor.color': 'Kolor',
  'event-editor.color.none': 'Taki jak kalendarza',
  'event-editor.color.crimson': 'Karmazynowy',
  'event-editor.color.orange': 'Pomarańczowy',
  'event-editor.color.gold': 'Złoty',
  'event-editor.color.green': 'Zielony',
  'event-editor.color.teal': 'Morski',
  'event-editor.color.skyblue': 'Błękitny',
  'event-editor.color.royalblue': 'Chabrowy',
  'event-editor.color.navy': 'Granatowy',
  'event-editor.color.purple': 'Fioletowy',
  'event-editor.color.hotpink': 'Różowy',
  'event-editor.color.sienna': 'Brązowy',
  'event-editor.color.gray': 'Szary',
  'event-editor.problem.date': 'Podaj pełną datę.',
  'event-editor.problem.time': 'Podaj pełną godzinę.',
  'event-editor.problem.number': 'Podaj liczbę całkowitą, najwyżej 9999.',
  'event-editor.problem.end': 'Wydarzenie kończy się, zanim się zacznie.',
  'event-editor.problem.until': 'Powtarzanie kończy się, zanim wydarzenie się zacznie.',
  'event-editor.error': 'Wydarzenia nie zapisano.',
  'event-editor.error.too-large': 'Wydarzenia nie zapisano: jest większe, niż przyjmuje ten kalendarz.',
  'event-editor.error.changing': 'Wydarzenia nie zapisano: ciągle zmienia się na serwerze. Spróbuj ponownie za chwilę.',
  'event-editor.error.forbidden': 'Wydarzenia nie zapisano: temu kontu nie wolno zmieniać tego kalendarza lub tego wydarzenia.',
  'event-editor.error.unauthorized': 'Wydarzenia nie zapisano. Zaloguj się ponownie, a potem zapisz: twoje zmiany są zachowane.',
  'event-editor.error.partial':
    'Zapisano wystąpienia od tego począwszy, ale serwer nie potwierdził zakończenia poprzedniej serii: niektóre mogą występować podwójnie. Zapisz ponownie, aby dokończyć zmianę.',
  'event-editor.discard.question': 'Odrzucić twoje zmiany w tym wydarzeniu?',
  'event-editor.conflict.heading': 'To wydarzenie zmieniono gdzie indziej',
  'event-editor.conflict.nothing': 'nic',
  'event-editor.deleted.heading': 'To wydarzenie usunięto gdzie indziej',
  'event-editor.gone.heading': 'Tego wystąpienia już nie ma',
  'event-editor.gone.explanation':
    'Podczas twojej edycji usunięto je gdzie indziej albo zmieniono powtarzanie wydarzenia. Zachowaj swoją wersję jako osobne wydarzenie albo ją odrzuć.',
  'event-editor.gone.keep': 'Zachowaj jako nowe wydarzenie',
  'event-editor.drops.heading': 'Niektóre wystąpienia zostałyby utracone',
  'event-editor.drops.explanation': `.input {$count :number}
.match $count
one {{{$count} wystąpienie zmieniono osobno i nie pasuje do nowego powtarzania. Zapisanie je usunie.}}
few {{{$count} wystąpienia zmieniono osobno i nie pasują do nowego powtarzania. Zapisanie je usunie.}}
* {{{$count} wystąpień zmieniono osobno i nie pasują do nowego powtarzania. Zapisanie je usunie.}}`,
  'event-editor.drops.confirm': 'Zapisz mimo to',

  'alarm.at-start': 'W chwili rozpoczęcia',
  'alarm.before-start': '{$duration} przed rozpoczęciem',
  'alarm.after-start': '{$duration} po rozpoczęciu',
  'alarm.at-end': 'W chwili zakończenia',
  'alarm.before-end': '{$duration} przed zakończeniem',
  'alarm.after-end': '{$duration} po zakończeniu',

  'recurrence.daily': `.input {$interval :number}
.match $interval
1 {{Codziennie}}
one {{Co {$interval} dzień}}
few {{Co {$interval} dni}}
* {{Co {$interval} dni}}`,
  'recurrence.weekly': `.input {$interval :number}
.match $interval
1 {{Co tydzień}}
one {{Co {$interval} tydzień}}
few {{Co {$interval} tygodnie}}
* {{Co {$interval} tygodni}}`,
  'recurrence.weekly-on': `.input {$interval :number}
.match $interval
1 {{Co tydzień: {$days}}}
one {{Co {$interval} tydzień: {$days}}}
few {{Co {$interval} tygodnie: {$days}}}
* {{Co {$interval} tygodni: {$days}}}`,
  'recurrence.monthly': `.input {$interval :number}
.match $interval
1 {{Co miesiąc}}
one {{Co {$interval} miesiąc}}
few {{Co {$interval} miesiące}}
* {{Co {$interval} miesięcy}}`,
  'recurrence.monthly-day': `.input {$interval :number}
.match $interval
1 {{Co miesiąc, {$day :number}. dnia}}
one {{Co {$interval} miesiąc, {$day :number}. dnia}}
few {{Co {$interval} miesiące, {$day :number}. dnia}}
* {{Co {$interval} miesięcy, {$day :number}. dnia}}`,
  'recurrence.monthly-last-day': `.input {$interval :number}
.match $interval
1 {{Co miesiąc, ostatniego dnia}}
one {{Co {$interval} miesiąc, ostatniego dnia}}
few {{Co {$interval} miesiące, ostatniego dnia}}
* {{Co {$interval} miesięcy, ostatniego dnia}}`,
  'recurrence.monthly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.input {$weekday :string}
.match $interval $ordinal $weekday
1 1 środa {{Co miesiąc: pierwsza {$weekday}}}
1 1 sobota {{Co miesiąc: pierwsza {$weekday}}}
1 1 niedziela {{Co miesiąc: pierwsza {$weekday}}}
1 1 * {{Co miesiąc: pierwszy {$weekday}}}
1 2 środa {{Co miesiąc: druga {$weekday}}}
1 2 sobota {{Co miesiąc: druga {$weekday}}}
1 2 niedziela {{Co miesiąc: druga {$weekday}}}
1 2 * {{Co miesiąc: drugi {$weekday}}}
1 3 środa {{Co miesiąc: trzecia {$weekday}}}
1 3 sobota {{Co miesiąc: trzecia {$weekday}}}
1 3 niedziela {{Co miesiąc: trzecia {$weekday}}}
1 3 * {{Co miesiąc: trzeci {$weekday}}}
1 4 środa {{Co miesiąc: czwarta {$weekday}}}
1 4 sobota {{Co miesiąc: czwarta {$weekday}}}
1 4 niedziela {{Co miesiąc: czwarta {$weekday}}}
1 4 * {{Co miesiąc: czwarty {$weekday}}}
1 5 środa {{Co miesiąc: piąta {$weekday}, jeśli występuje}}
1 5 sobota {{Co miesiąc: piąta {$weekday}, jeśli występuje}}
1 5 niedziela {{Co miesiąc: piąta {$weekday}, jeśli występuje}}
1 5 * {{Co miesiąc: piąty {$weekday}, jeśli występuje}}
1 -1 środa {{Co miesiąc: ostatnia {$weekday}}}
1 -1 sobota {{Co miesiąc: ostatnia {$weekday}}}
1 -1 niedziela {{Co miesiąc: ostatnia {$weekday}}}
1 -1 * {{Co miesiąc: ostatni {$weekday}}}
few 1 środa {{Co {$interval} miesiące: pierwsza {$weekday}}}
few 1 sobota {{Co {$interval} miesiące: pierwsza {$weekday}}}
few 1 niedziela {{Co {$interval} miesiące: pierwsza {$weekday}}}
few 1 * {{Co {$interval} miesiące: pierwszy {$weekday}}}
few 2 środa {{Co {$interval} miesiące: druga {$weekday}}}
few 2 sobota {{Co {$interval} miesiące: druga {$weekday}}}
few 2 niedziela {{Co {$interval} miesiące: druga {$weekday}}}
few 2 * {{Co {$interval} miesiące: drugi {$weekday}}}
few 3 środa {{Co {$interval} miesiące: trzecia {$weekday}}}
few 3 sobota {{Co {$interval} miesiące: trzecia {$weekday}}}
few 3 niedziela {{Co {$interval} miesiące: trzecia {$weekday}}}
few 3 * {{Co {$interval} miesiące: trzeci {$weekday}}}
few 4 środa {{Co {$interval} miesiące: czwarta {$weekday}}}
few 4 sobota {{Co {$interval} miesiące: czwarta {$weekday}}}
few 4 niedziela {{Co {$interval} miesiące: czwarta {$weekday}}}
few 4 * {{Co {$interval} miesiące: czwarty {$weekday}}}
few 5 środa {{Co {$interval} miesiące: piąta {$weekday}, jeśli występuje}}
few 5 sobota {{Co {$interval} miesiące: piąta {$weekday}, jeśli występuje}}
few 5 niedziela {{Co {$interval} miesiące: piąta {$weekday}, jeśli występuje}}
few 5 * {{Co {$interval} miesiące: piąty {$weekday}, jeśli występuje}}
few -1 środa {{Co {$interval} miesiące: ostatnia {$weekday}}}
few -1 sobota {{Co {$interval} miesiące: ostatnia {$weekday}}}
few -1 niedziela {{Co {$interval} miesiące: ostatnia {$weekday}}}
few -1 * {{Co {$interval} miesiące: ostatni {$weekday}}}
few * * {{Co {$interval} miesiące: {$weekday}}}
* 1 środa {{Co {$interval} miesięcy: pierwsza {$weekday}}}
* 1 sobota {{Co {$interval} miesięcy: pierwsza {$weekday}}}
* 1 niedziela {{Co {$interval} miesięcy: pierwsza {$weekday}}}
* 1 * {{Co {$interval} miesięcy: pierwszy {$weekday}}}
* 2 środa {{Co {$interval} miesięcy: druga {$weekday}}}
* 2 sobota {{Co {$interval} miesięcy: druga {$weekday}}}
* 2 niedziela {{Co {$interval} miesięcy: druga {$weekday}}}
* 2 * {{Co {$interval} miesięcy: drugi {$weekday}}}
* 3 środa {{Co {$interval} miesięcy: trzecia {$weekday}}}
* 3 sobota {{Co {$interval} miesięcy: trzecia {$weekday}}}
* 3 niedziela {{Co {$interval} miesięcy: trzecia {$weekday}}}
* 3 * {{Co {$interval} miesięcy: trzeci {$weekday}}}
* 4 środa {{Co {$interval} miesięcy: czwarta {$weekday}}}
* 4 sobota {{Co {$interval} miesięcy: czwarta {$weekday}}}
* 4 niedziela {{Co {$interval} miesięcy: czwarta {$weekday}}}
* 4 * {{Co {$interval} miesięcy: czwarty {$weekday}}}
* 5 środa {{Co {$interval} miesięcy: piąta {$weekday}, jeśli występuje}}
* 5 sobota {{Co {$interval} miesięcy: piąta {$weekday}, jeśli występuje}}
* 5 niedziela {{Co {$interval} miesięcy: piąta {$weekday}, jeśli występuje}}
* 5 * {{Co {$interval} miesięcy: piąty {$weekday}, jeśli występuje}}
* -1 środa {{Co {$interval} miesięcy: ostatnia {$weekday}}}
* -1 sobota {{Co {$interval} miesięcy: ostatnia {$weekday}}}
* -1 niedziela {{Co {$interval} miesięcy: ostatnia {$weekday}}}
* -1 * {{Co {$interval} miesięcy: ostatni {$weekday}}}
* * * {{Co {$interval} miesięcy: {$weekday}}}`,
  'recurrence.yearly': `.input {$interval :number}
.match $interval
1 {{Co rok}}
one {{Co {$interval} rok}}
few {{Co {$interval} lata}}
* {{Co {$interval} lat}}`,
  'recurrence.yearly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.input {$weekday :string}
.match $interval $ordinal $weekday
1 1 środa {{Co rok, {$month}: pierwsza {$weekday}}}
1 1 sobota {{Co rok, {$month}: pierwsza {$weekday}}}
1 1 niedziela {{Co rok, {$month}: pierwsza {$weekday}}}
1 1 * {{Co rok, {$month}: pierwszy {$weekday}}}
1 2 środa {{Co rok, {$month}: druga {$weekday}}}
1 2 sobota {{Co rok, {$month}: druga {$weekday}}}
1 2 niedziela {{Co rok, {$month}: druga {$weekday}}}
1 2 * {{Co rok, {$month}: drugi {$weekday}}}
1 3 środa {{Co rok, {$month}: trzecia {$weekday}}}
1 3 sobota {{Co rok, {$month}: trzecia {$weekday}}}
1 3 niedziela {{Co rok, {$month}: trzecia {$weekday}}}
1 3 * {{Co rok, {$month}: trzeci {$weekday}}}
1 4 środa {{Co rok, {$month}: czwarta {$weekday}}}
1 4 sobota {{Co rok, {$month}: czwarta {$weekday}}}
1 4 niedziela {{Co rok, {$month}: czwarta {$weekday}}}
1 4 * {{Co rok, {$month}: czwarty {$weekday}}}
1 5 środa {{Co rok, {$month}: piąta {$weekday}, jeśli występuje}}
1 5 sobota {{Co rok, {$month}: piąta {$weekday}, jeśli występuje}}
1 5 niedziela {{Co rok, {$month}: piąta {$weekday}, jeśli występuje}}
1 5 * {{Co rok, {$month}: piąty {$weekday}, jeśli występuje}}
1 -1 środa {{Co rok, {$month}: ostatnia {$weekday}}}
1 -1 sobota {{Co rok, {$month}: ostatnia {$weekday}}}
1 -1 niedziela {{Co rok, {$month}: ostatnia {$weekday}}}
1 -1 * {{Co rok, {$month}: ostatni {$weekday}}}
few 1 środa {{Co {$interval} lata, {$month}: pierwsza {$weekday}}}
few 1 sobota {{Co {$interval} lata, {$month}: pierwsza {$weekday}}}
few 1 niedziela {{Co {$interval} lata, {$month}: pierwsza {$weekday}}}
few 1 * {{Co {$interval} lata, {$month}: pierwszy {$weekday}}}
few 2 środa {{Co {$interval} lata, {$month}: druga {$weekday}}}
few 2 sobota {{Co {$interval} lata, {$month}: druga {$weekday}}}
few 2 niedziela {{Co {$interval} lata, {$month}: druga {$weekday}}}
few 2 * {{Co {$interval} lata, {$month}: drugi {$weekday}}}
few 3 środa {{Co {$interval} lata, {$month}: trzecia {$weekday}}}
few 3 sobota {{Co {$interval} lata, {$month}: trzecia {$weekday}}}
few 3 niedziela {{Co {$interval} lata, {$month}: trzecia {$weekday}}}
few 3 * {{Co {$interval} lata, {$month}: trzeci {$weekday}}}
few 4 środa {{Co {$interval} lata, {$month}: czwarta {$weekday}}}
few 4 sobota {{Co {$interval} lata, {$month}: czwarta {$weekday}}}
few 4 niedziela {{Co {$interval} lata, {$month}: czwarta {$weekday}}}
few 4 * {{Co {$interval} lata, {$month}: czwarty {$weekday}}}
few 5 środa {{Co {$interval} lata, {$month}: piąta {$weekday}, jeśli występuje}}
few 5 sobota {{Co {$interval} lata, {$month}: piąta {$weekday}, jeśli występuje}}
few 5 niedziela {{Co {$interval} lata, {$month}: piąta {$weekday}, jeśli występuje}}
few 5 * {{Co {$interval} lata, {$month}: piąty {$weekday}, jeśli występuje}}
few -1 środa {{Co {$interval} lata, {$month}: ostatnia {$weekday}}}
few -1 sobota {{Co {$interval} lata, {$month}: ostatnia {$weekday}}}
few -1 niedziela {{Co {$interval} lata, {$month}: ostatnia {$weekday}}}
few -1 * {{Co {$interval} lata, {$month}: ostatni {$weekday}}}
few * * {{Co {$interval} lata, {$month}: {$weekday}}}
* 1 środa {{Co {$interval} lat, {$month}: pierwsza {$weekday}}}
* 1 sobota {{Co {$interval} lat, {$month}: pierwsza {$weekday}}}
* 1 niedziela {{Co {$interval} lat, {$month}: pierwsza {$weekday}}}
* 1 * {{Co {$interval} lat, {$month}: pierwszy {$weekday}}}
* 2 środa {{Co {$interval} lat, {$month}: druga {$weekday}}}
* 2 sobota {{Co {$interval} lat, {$month}: druga {$weekday}}}
* 2 niedziela {{Co {$interval} lat, {$month}: druga {$weekday}}}
* 2 * {{Co {$interval} lat, {$month}: drugi {$weekday}}}
* 3 środa {{Co {$interval} lat, {$month}: trzecia {$weekday}}}
* 3 sobota {{Co {$interval} lat, {$month}: trzecia {$weekday}}}
* 3 niedziela {{Co {$interval} lat, {$month}: trzecia {$weekday}}}
* 3 * {{Co {$interval} lat, {$month}: trzeci {$weekday}}}
* 4 środa {{Co {$interval} lat, {$month}: czwarta {$weekday}}}
* 4 sobota {{Co {$interval} lat, {$month}: czwarta {$weekday}}}
* 4 niedziela {{Co {$interval} lat, {$month}: czwarta {$weekday}}}
* 4 * {{Co {$interval} lat, {$month}: czwarty {$weekday}}}
* 5 środa {{Co {$interval} lat, {$month}: piąta {$weekday}, jeśli występuje}}
* 5 sobota {{Co {$interval} lat, {$month}: piąta {$weekday}, jeśli występuje}}
* 5 niedziela {{Co {$interval} lat, {$month}: piąta {$weekday}, jeśli występuje}}
* 5 * {{Co {$interval} lat, {$month}: piąty {$weekday}, jeśli występuje}}
* -1 środa {{Co {$interval} lat, {$month}: ostatnia {$weekday}}}
* -1 sobota {{Co {$interval} lat, {$month}: ostatnia {$weekday}}}
* -1 niedziela {{Co {$interval} lat, {$month}: ostatnia {$weekday}}}
* -1 * {{Co {$interval} lat, {$month}: ostatni {$weekday}}}
* * * {{Co {$interval} lat, {$month}: {$weekday}}}`,
  'recurrence.other': 'Własna reguła: daty są w kalendarzu',
  'recurrence.until': 'Do {$date}',
  'recurrence.times': `.input {$count :number}
.match $count
one {{{$count} raz}}
few {{{$count} razy}}
* {{{$count} razy}}`,

  'contacts.search': 'Szukaj kontaktów',
  'contacts.group': 'Grupa',
  'contacts.group.all': 'Wszystkie kontakty',
  'contacts.group.hint': 'Pokaż tylko członków jednej grupy',
  'contacts.group.option': '{$name} ({$size :number})',
  'contacts.options': 'Opcje wyświetlania',
  'contacts.name-order': 'Wyświetlanie nazw',
  'contacts.name-order.formatted': 'Jak zapisano w kontakcie',
  'contacts.name-order.given-first': 'Najpierw imię',
  'contacts.name-order.family-first': 'Najpierw nazwisko',
  'contacts.sort-by': 'Sortuj według',
  'contacts.sort-by.family': 'Nazwisko',
  'contacts.sort-by.given': 'Imię',
  'contacts.sort-by.display': 'Wyświetlana nazwa',
  'contacts.group-by-company': 'Grupuj według firmy',
  'contacts.back': 'Wróć do listy',
  'contacts.new': 'Nowy kontakt',
  'contacts.new.address-book': 'Książka adresowa nowego kontaktu',
  'contacts.edit': 'Edytuj',
  'contacts.delete': 'Usuń',
  'contacts.export': 'Eksportuj',
  'contacts.export.hint': 'Zapisz ten kontakt w pliku',
  'contacts.export-list': 'Eksportuj te kontakty',
  'contacts.export-list.hint': 'Zapisz kontakty z tej listy w pliku',
  'contacts.duplicates': 'Duplikaty…',
  'contacts.duplicates.hint': 'Znajdź kontakty występujące podwójnie, aby je scalić',
  'contacts.delete.question':
    'Usunąć {$name} z książki {$book}? Kontakt zostanie usunięty na serwerze, dla wszystkich urządzeń i programów, które korzystają z tej książki adresowej.',
  'contacts.delete.confirm': 'Usuń',
  'contacts.delete.cancel': 'Zachowaj',
  'contacts.delete.changed': 'Ten kontakt zmieniono w międzyczasie gdzie indziej, więc niczego nie usunięto. Sprawdź go, a potem usuń ponownie, jeśli nadal tego chcesz.',
  'contacts.deleted': 'Usunięto {$name}.',
  'contacts.move': 'Przenieś do…',
  'contacts.move.hint': 'Przenieś ten kontakt do innej książki adresowej',
  'contacts.move.question':
    'Przenieść {$name} z książki {$book} do innej? Przeniesienie następuje na serwerze, dla wszystkich urządzeń i programów, które korzystają z tych książek adresowych.',
  'contacts.move.target': 'Książka adresowa',
  'contacts.move.groups': `.input {$count :number}
.match $count
one {{Kontakt opuszcza grupę {$groups}, która należy do {$book}.}}
few {{Kontakt opuszcza grupy {$groups}, które należą do {$book}.}}
* {{Kontakt opuszcza grupy {$groups}, które należą do {$book}.}}`,
  'contacts.move.confirm': 'Przenieś',
  'contacts.move.cancel': 'Pozostaw tutaj',
  'contacts.move.changed':
    'Ten kontakt zmieniono w międzyczasie gdzie indziej, więc niczego nie przeniesiono. Sprawdź go, a potem przenieś ponownie, jeśli nadal tego chcesz.',
  'contacts.move.gone': 'Ten kontakt usunięto w międzyczasie gdzie indziej: nie było czego przenosić.',
  'contacts.move.copied': 'Skopiowano {$name} do {$target}, ale nie udało się usunąć z {$book}: kontakt jest teraz w obu książkach adresowych.',
  'contacts.move.refused': '{$target} odrzuca ten kontakt, być może dlatego, że już go zawiera. Niczego nie przeniesiono.',
  'contacts.groups': 'Grupy…',
  'contacts.groups.hint': 'Grupy, do których należy ten kontakt',
  'contacts.new-event.hint': 'Zaproś ten kontakt na nowe wydarzenie',
  'contacts.groups.heading': 'Grupy: {$name}',
  'contacts.groups.none': 'Nie ma jeszcze grup.',
  'contacts.groups.new': 'Nowa grupa',
  'contacts.groups.save': 'Zapisz',
  'contacts.groups.cancel': 'Anuluj',
  'contacts.groups.saved': 'Zapisano grupy kontaktu {$name}.',
  'contacts.groups.remove': 'Usuń z grupy {$group}',
  'contacts.groups.removed': 'Usunięto {$name} z grupy {$group}.',
  'contacts.gone': 'Ten kontakt usunięto w międzyczasie gdzie indziej.',
  'contacts.moved': 'Przeniesiono {$name} do {$book}.',
  'contacts.moved.hidden': 'Przeniesiono {$name} do książki {$book}, która nie jest wyświetlana na liście.',
  'contacts.several': 'Zaznacz kilka kontaktów',
  'contacts.several.count': 'Zaznaczono: {$count :number}',
  'contacts.several.all': 'Zaznacz wszystkie',
  'contacts.several.end': 'Zakończ zaznaczanie',
  'contacts.several.none': 'Zaznacz kontakty na liście: wtedy pojawi się tutaj to, co można z nimi zrobić.',
  'contacts.several.read-only': 'W książce adresowej tylko do odczytu, więc można je jedynie wyeksportować: {$count :number}',
  'contacts.several.delete': 'Usunąć zaznaczone kontakty ({$count :number})? Zostaną usunięte na serwerze, dla wszystkich urządzeń i programów, które używają ich książki adresowej.',
  'contacts.several.move': 'Przenieś zaznaczone kontakty ({$count :number}) do innej książki adresowej. Zostaną przeniesione na serwerze, dla wszystkich urządzeń i programów, które używają tych książek adresowych.',
  'contacts.several.move.groups': 'Opuszczą te grupy, które należą do ich obecnej książki adresowej: {$groups}',
  'contacts.several.groups': 'Grupy zaznaczonych kontaktów ({$count :number})',
  'contacts.several.deleted': 'Usunięte kontakty: {$count :number}',
  'contacts.several.moved': 'Kontakty przeniesione do {$book}: {$count :number}',
  'contacts.several.saved': 'Kontakty, których grupy zapisano: {$count :number}',
  'contacts.several.left': 'Nie wykonano, nadal zaznaczone:',
  'contacts.several.left.changed': 'Zmienione w międzyczasie gdzie indziej: {$names}',
  'contacts.several.left.missing': 'Już nie istnieją: {$names}',
  'contacts.several.left.read-only': 'W książce adresowej tylko do odczytu: {$names}',
  'contacts.several.left.stale': 'Ponownie odczytywane z serwera, spróbuj za chwilę: {$names}',
  'contacts.several.left.copied': 'Skopiowane, ale nie usunięte z poprzedniej książki adresowej: {$names}',
  'contacts.several.left.refused': 'Odrzucone przez serwer: {$names}',
  'contacts.several.untried': 'Nie podjęto próby: {$count :number}',
  'contacts.saved': 'Zapisano.',
  'contacts.saved.merged': 'Zapisano. Zmiany wprowadzone w międzyczasie gdzie indziej scalono z twoimi.',
  'contacts.saved.stale': 'Zapisano. Kontakt zostanie ponownie odczytany z serwera.',

  'duplicates.question': 'Czy to ta sama osoba?',
  'duplicates.position': 'Para {$at :number} z {$count :number}',
  'duplicates.reason.card': 'Kopie jednego kontaktu',
  'duplicates.reason.name': 'Ta sama nazwa: {$text}',
  'duplicates.reason.email': 'Ten sam adres e-mail: {$text}',
  'duplicates.reason.phone': 'Ten sam numer telefonu: {$text}',
  'duplicates.merge': 'Scal…',
  'duplicates.distinct': 'To nie ta sama osoba',
  'duplicates.distinct.done': 'Ta para nie będzie więcej proponowana.',
  'duplicates.previous': 'Poprzednia para',
  'duplicates.next': 'Następna para',
  'duplicates.none': 'Żadne dwa kontakty nie wyglądają na tę samą osobę.',
  'duplicates.none.scope': 'Przeszukiwane są tylko wyświetlane książki adresowe, które możesz zmieniać.',
  'duplicates.set-aside': `.input {$count :number}
.match $count
one {{Jedną parę odłożono jako dwie różne osoby.}}
few {{{$count} pary odłożono jako różne osoby.}}
* {{{$count} par odłożono jako różne osoby.}}`,
  'duplicates.propose-again': 'Proponuj ponownie',
  'duplicates.merge.heading': 'Scalanie dwóch kontaktów w jeden',
  'duplicates.merge.explanation':
    'Pozostaje jeden kontakt z zawartością obu. Drugi zostanie usunięty na serwerze, dla wszystkich urządzeń i programów, które korzystają z jego książki adresowej.',
  'duplicates.merge.book': 'Książka adresowa zachowanego kontaktu',
  'duplicates.merge.lost': 'Zginie z usuniętym kontaktem, ponieważ zachowany nie może tego pomieścić: {$properties}.',
  'duplicates.merge.preview': 'Kontakt po scaleniu',
  'duplicates.merge.confirm': 'Scal',
  'duplicates.merge.cancel': 'Anuluj',
  'duplicates.merged': 'Oba kontakty są teraz jednym: {$name}.',
  'duplicates.changed':
    'Jeden z dwóch kontaktów zmieniono lub usunięto w międzyczasie gdzie indziej, więc niczego nie scalono. Sprawdź je, a potem scal ponownie, jeśli nadal tego chcesz.',
  'duplicates.both': 'Scalony kontakt zapisano, ale drugiego nie udało się usunąć: istnieją oba. Scal je ponownie, aby dokończyć.',
  'duplicates.both.changed': 'Scalony kontakt zapisano, ale drugi zmieniono w międzyczasie gdzie indziej, więc go nie usunięto. Sprawdź oba, a potem scal je ponownie.',

  'editor.heading.new': 'Nowy kontakt',
  'editor.heading.edit': 'Edycja {$name}',
  'editor.loading': 'Wczytywanie kontaktu…',
  'editor.refused.missing': 'Tego kontaktu nie ma już w książce adresowej.',
  'editor.refused.read-only': 'Ta książka adresowa jest tylko do odczytu.',
  'editor.refused.stale': 'Ten kontakt jest ponownie odczytywany z serwera. Spróbuj ponownie za chwilę.',
  'editor.refused.unreadable': 'Tego kontaktu nie można odczytać, więc nie można go edytować.',
  'editor.refused.version': 'Ten kontakt jest zapisany w wersji vCard, której ta aplikacja nie edytuje.',
  'editor.section.name': 'Nazwa',
  'editor.section.work': 'Praca',
  'editor.section.photo': 'Zdjęcie',
  'editor.photo.choose': 'Wybierz zdjęcie…',
  'editor.photo.replace': 'Zastąp zdjęcie…',
  'editor.photo.remove': 'Usuń zdjęcie',
  'editor.photo.unreadable': 'Tego pliku nie udało się odczytać jako obrazu.',
  'editor.photo.heading': 'Kadrowanie zdjęcia',
  'editor.photo.frame': 'Zdjęcie w postaci, w jakiej zostanie zapisane',
  'editor.photo.help': 'Aby wykadrować, przeciągnij obraz lub przesuń go klawiszami strzałek. Powiększaj suwakiem albo klawiszami + i -.',
  'editor.photo.zoom': 'Powiększenie',
  'editor.photo.use': 'Użyj tego zdjęcia',
  'editor.given': 'Imię',
  'editor.additional': 'Drugie imiona',
  'editor.family': 'Nazwisko',
  'editor.prefix': 'Przedrostek',
  'editor.suffix': 'Przyrostek',
  'editor.formatted': 'Wyświetlana nazwa',
  'editor.formatted.hint': 'Powtarza nazwę powyżej, chyba że ją zmienisz; puste pole wypełnia nazwa, organizacja lub adres e-mail.',
  'editor.more-names': 'Więcej pól nazwy',
  'editor.nickname': 'Pseudonimy, oddzielone przecinkami',
  'editor.phonetic-given': 'Imię w wymowie',
  'editor.phonetic-family': 'Nazwisko w wymowie',
  'editor.organisation': 'Organizacja',
  'editor.department': 'Dział',
  'editor.job-title': 'Stanowisko',
  'editor.role': 'Rola',
  'editor.label': 'Etykieta',
  'editor.label.none': 'Bez etykiety',
  'editor.label.custom': 'Własna etykieta…',
  'editor.label.custom-text': 'Własna etykieta',
  'editor.preferred': 'Preferowany',
  'editor.remove': 'Usuń',
  'editor.remove.label': 'Usuń: {$what} {$position :number}',
  'editor.value.phone': 'Numer',
  'editor.value.email': 'Adres e-mail',
  'editor.value.url': 'Adres internetowy',
  'editor.value.messaging': 'Adres komunikatora',
  'editor.value.related': 'Nazwa',
  'editor.date.day': 'Dzień',
  'editor.date.month': 'Miesiąc',
  'editor.date.year': 'Rok, jeśli znany',
  'editor.date.as-written': 'Zapisano jako „{$value}”.',
  'editor.date.incomplete': 'Podaj dzień i miesiąc. Rok ma cztery cyfry lub pozostaje pusty.',
  'editor.date.impossible': 'Ten miesiąc nie ma takiego dnia.',
  'editor.value.note': 'Notatka',
  'editor.street': 'Ulica',
  'editor.locality': 'Miejscowość',
  'editor.region': 'Region',
  'editor.postal-code': 'Kod pocztowy',
  'editor.country': 'Kraj',
  'editor.categories': 'Kategorie, oddzielone przecinkami',
  'editor.add.phone': 'Dodaj numer telefonu',
  'editor.add.email': 'Dodaj adres e-mail',
  'editor.add.address': 'Dodaj adres',
  'editor.add.url': 'Dodaj adres internetowy',
  'editor.add.messaging': 'Dodaj adres komunikatora',
  'editor.add.related': 'Dodaj powiązaną osobę',
  'editor.add.date': 'Dodaj datę',
  'editor.save': 'Zapisz',
  'editor.cancel': 'Anuluj',
  'editor.saving': 'Zapisywanie…',
  'editor.error': 'Kontaktu nie zapisano.',
  'editor.error.too-large': 'Kontakt jest większy, niż przyjmuje ta książka adresowa.',
  'editor.error.changing': 'Kontakt ciągle zmienia się na serwerze. Spróbuj ponownie za chwilę.',
  'editor.error.forbidden': 'Temu kontu nie wolno zmieniać tej książki adresowej.',
  'editor.error.unauthorized': 'Zaloguj się ponownie, a potem zapisz: twoje zmiany są zachowane.',
  'editor.discard.question': 'Odrzucić twoje zmiany w tym kontakcie?',
  'editor.discard.confirm': 'Odrzuć zmiany',
  'editor.discard.keep': 'Kontynuuj edycję',

  'conflict.heading': 'Ten kontakt zmieniono gdzie indziej',
  'conflict.explanation': 'Od początku twojej edycji te pola zmieniono i tutaj, i gdzie indziej. Dla każdego wybierz, co zachować.',
  'conflict.again': 'Podczas twojego wyboru te pola zmieniono gdzie indziej jeszcze raz. Niczego jeszcze nie zapisano: wybierz ponownie.',
  'conflict.kept': `.input {$count :number}
.match $count
0 {{Zmiany wprowadzone gdzie indziej w innych polach są zachowywane.}}
one {{Twoja druga zmiana i zmiany wprowadzone gdzie indziej w innych polach są zachowywane.}}
few {{{$count} twoje inne zmiany i zmiany wprowadzone gdzie indziej w innych polach są zachowywane.}}
* {{{$count} twoich innych zmian i zmiany wprowadzone gdzie indziej w innych polach są zachowywane.}}`,
  'conflict.field': '{$field}',
  'conflict.mine': 'Twoja wersja: {$value}',
  'conflict.theirs': 'Gdzie indziej: {$value}',
  'conflict.both': 'Zachowaj obie',
  'conflict.removed': 'usunięto',
  'conflict.photo': 'zdjęcie',
  'conflict.save': 'Zapisz z tymi wyborami',
  'conflict.cancel': 'Wróć do edycji',
  'conflict.recreate.heading': 'Ten kontakt usunięto gdzie indziej',
  'conflict.recreate.explanation': 'Usunięto go podczas twojej edycji. Utwórz go ponownie z twoimi zmianami albo je odrzuć.',
  'conflict.recreate': 'Utwórz ponownie',
  'conflict.discard': 'Odrzuć moje zmiany',

  'contact-list.label': 'Kontakty',
  'contact-list.loading': 'Wczytywanie kontaktów…',
  'contact-list.count': `.input {$count :number}
.match $count
one {{{$count} kontakt}}
few {{{$count} kontakty}}
* {{{$count} kontaktów}}`,
  'contact-list.filtered': `.input {$total :number}
.match $total
one {{{$count :number} z {$total} kontaktu}}
few {{{$count :number} z {$total} kontaktów}}
* {{{$count :number} z {$total} kontaktów}}`,
  'contact-list.none': 'Brak kontaktów w wyświetlanych książkach adresowych.',
  'contact-list.no-match': 'Brak pasujących kontaktów.',
  'contact-list.no-name': 'Bez nazwy',
  'contact-list.unreadable': 'Nieczytelny kontakt',
  'contact-list.no-company': 'Bez firmy',
  'contact-list.address-book': 'W {$name}',

  'contact-view.empty': 'Wybierz kontakt, aby zobaczyć go tutaj.',
  'contact-view.loading': 'Wczytywanie…',
  'contact-view.missing': 'Tego kontaktu nie ma już w wyświetlanych książkach adresowych.',
  'contact-view.unreadable': 'Tego kontaktu nie można odczytać: jego dane nie są prawidłową wizytówką vCard.',
  'contact-view.photo': 'Zdjęcie: {$name}',
  'contact-view.photo.external': 'Zdjęcie przechowywane gdzie indziej, niewczytane: {$url}',
  'contact-view.photo.unsupported': 'Zdjęcie w formacie, którego ta aplikacja nie wyświetla.',
  'contact-view.address-book': 'Książka adresowa: {$name}',
  'contact-view.company': 'Firma',
  'contact-view.phonetic': 'Wymowa: {$name}',
  'contact-view.nicknames': 'Znane także jako {$names}',
  'contact-view.preferred': 'preferowany',
  'contact-view.binary': 'Dane niewyświetlane',
  'contact-view.map': 'Mapa',
  'contact-view.map.label': 'Mapa: {$place}',
  'contact-view.gender': 'Płeć',
  'contact-view.gender.M': 'Mężczyzna',
  'contact-view.gender.F': 'Kobieta',
  'contact-view.gender.O': 'Inna',
  'contact-view.gender.N': 'Brak lub nie dotyczy',
  'contact-view.gender.U': 'Nieznana',
  'contact-view.section.phone': 'Telefon',
  'contact-view.section.email': 'E-mail',
  'contact-view.section.address': 'Adresy',
  'contact-view.section.url': 'Strony internetowe',
  'contact-view.section.messaging': 'Komunikatory',
  'contact-view.section.related': 'Powiązane osoby',
  'contact-view.section.date': 'Daty',
  'contact-view.section.geo': 'Położenie',
  'contact-view.section.note': 'Notatki',
  'contact-view.section.other': 'Inne',
  'contact-view.section.categories': 'Kategorie',
  'contact-view.section.groups': 'Grupy',
  'contact-view.section.events': 'Wydarzenia',
  'contact-view.events.limit': 'W wyświetlanych kalendarzach',
  'contact-view.events.none': 'Brak wydarzeń z tą osobą w wyświetlanych kalendarzach.',
  'contact-view.events.all': 'Wszystkie wydarzenia',

  'label.home': 'dom',
  'label.work': 'praca',
  'label.mobile': 'komórka',
  'label.iphone': 'iPhone',
  'label.main': 'główny',
  'label.fax': 'faks',
  'label.home-fax': 'faks domowy',
  'label.work-fax': 'faks służbowy',
  'label.other-fax': 'inny faks',
  'label.pager': 'pager',
  'label.voice': 'głos',
  'label.text': 'SMS-y',
  'label.textphone': 'telefon tekstowy',
  'label.video': 'wideo',
  'label.car': 'samochód',
  'label.other': 'inne',
  'label.homepage': 'strona domowa',
  'label.blog': 'blog',
  'label.social': 'profil społecznościowy',
  'label.key': 'klucz publiczny',
  'label.source': 'źródło tej wizytówki',
  'label.free-busy': 'czas wolny lub zajęty',
  'label.calendar': 'kalendarz',
  'label.calendar-request': 'prośby o spotkanie',
  'label.directory': 'katalog',
  'label.contact': 'strona kontaktowa',
  'label.school': 'szkoła',
  'label.spouse': 'współmałżonek',
  'label.partner': 'partner lub partnerka',
  'label.child': 'dziecko',
  'label.parent': 'rodzic',
  'label.father': 'ojciec',
  'label.mother': 'matka',
  'label.sibling': 'rodzeństwo',
  'label.brother': 'brat',
  'label.sister': 'siostra',
  'label.kin': 'krewny lub krewna',
  'label.friend': 'przyjaciel lub przyjaciółka',
  'label.acquaintance': 'znajomy lub znajoma',
  'label.colleague': 'współpracownik',
  'label.neighbour': 'sąsiad lub sąsiadka',
  'label.assistant': 'asystent lub asystentka',
  'label.manager': 'przełożony lub przełożona',
  'label.emergency': 'kontakt w nagłych wypadkach',
  'label.agent': 'pełnomocnik',
  'label.birthday': 'urodziny',
  'label.anniversary': 'rocznica',
  'label.death': 'data śmierci',

  'property.tel': 'telefon',
  'property.email': 'e-mail',
  'property.adr': 'adres',
  'property.url': 'strona internetowa',
  'property.impp': 'komunikator',
  'property.note': 'notatka',
  'property.fn': 'nazwa',
  'property.n': 'nazwa',
  'property.org': 'organizacja',
  'property.label': 'etykieta adresowa',
  'property.lang': 'język',
  'property.tz': 'strefa czasowa',
  'property.geo': 'położenie',
  'property.kind': 'rodzaj',
  'property.birthplace': 'miejsce urodzenia',
  'property.deathplace': 'miejsce śmierci',
  'property.expertise': 'specjalizacja',
  'property.hobby': 'hobby',
  'property.interest': 'zainteresowanie',
  'property.mailer': 'program pocztowy',
  'property.sound': 'dźwięk',
  'property.key': 'klucz publiczny',
  'property.maiden-name': 'nazwisko rodowe',
  'property.date': 'data',
  'property.related': 'powiązanie',

  'browser.outdated': 'Ta przeglądarka jest zbyt stara, więc aplikacja nie może się uruchomić.',
  'browser.outdated.advice': 'Zaktualizuj ją. Aplikacja wymaga przeglądarki Firefox {$firefox}, Chrome lub Edge {$chromium}, Safari {$safari} albo nowszej wersji.',
  'browser.missing': 'Tej przeglądarce brakuje:',
  'config.failed': 'Ta witryna nie jest poprawnie skonfigurowana, więc aplikacja nie może się uruchomić.',
  'config.failed.advice': 'Powiadom administratora tej witryny; poniższe szczegóły będą pomocne.',
  'config.unreachable': 'Nie udało się wczytać pliku konfiguracji {$url}: żądanie nie powiodło się.',
  'config.status': 'Nie udało się wczytać pliku konfiguracji {$url}: serwer odpowiedział stanem HTTP {$status}.',
  'config.not-json': 'Plik konfiguracji {$url} nie jest prawidłowym plikiem JSON.',
  'config.invalid': 'Plik konfiguracji {$url} zawiera błędy:',
  'config.problem.missing': '{$path}: to ustawienie jest wymagane.',
  'config.problem.unknown': '{$path}: nieznane ustawienie; sprawdź pisownię.',
  'config.problem.not-object': '{$path}: oczekiwano obiektu.',
  'config.problem.not-string': '{$path}: oczekiwano ciągu znaków.',
  'config.problem.empty': '{$path}: nie może być puste.',
  'config.problem.not-url': '{$path}: nieprawidłowy URL.',
  'config.problem.not-http-url': '{$path}: musi być adresem URL http lub https.',
  'config.problem.insecure': '{$path}: musi używać https; zwykłe http jest dozwolone tylko dla localhost.',
  'config.problem.credentials': '{$path}: nie może zawierać nazwy użytkownika ani hasła.',
  'config.problem.mode': '{$path}: oczekiwano "pinned" lub "open".',
  'config.problem.servers': '{$path}: oczekiwano "any" lub listy dozwolonych serwerów.',
  'config.problem.not-origin': '{$path}: oczekiwano adresu serwera bez ścieżki, na przykład https://dav.example.org.',
  'config.problem.locale': '{$path}: nieprawidłowy znacznik języka.',
  'config.problem.time-zone': '{$path}: strefa czasowa nieznana tej przeglądarce.',
  'config.problem.map-address': '{$path}: musi być bezwzględnym adresem URL http lub https zawierającym symbol zastępczy query.',
  'config.problem.map-coordinates': '{$path}: musi być bezwzględnym adresem URL http lub https zawierającym symbole zastępcze latitude i longitude.',
  'config.problem.not-count': '{$path}: musi być liczbą całkowitą, nie mniejszą niż 1.',
};
