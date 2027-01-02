// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Translation } from './languages.js';

/**
 * The Ukrainian catalogue. It addresses the reader as "ви", whose past tense
 * has no gender, and says what was done impersonally ("збережено"). The
 * category "one" also covers 21, 31 and so on: a wording without its number
 * is for exactly 1. A name that comes from elsewhere is never declined, and
 * weekdays stand in the nominative, as `Intl` gives them. No space before a
 * mark (R-UX-24).
 *
 * It is complete: a message that the English catalogue gains and that this
 * one lacks does not compile. Loaded on demand (ADR 0015).
 */
export const uk: Translation = {
  'common.details': 'Подробиці',
  'common.working': 'Виконується…',
  'common.undo': 'Скасувати зміну',
  'common.undone': 'Зміну скасовано.',
  'common.undo.changed': 'Тим часом деінде внесено іншу зміну, тож нічого не скасовано.',
  'common.undo.partly': 'Скасовано не все: частину тим часом змінено деінде, і її залишено як є.',

  'source-link.label': 'Початковий код',
  'accessibility-link.label': 'Доступність',

  'shell.signed-in-as': 'Ви ввійшли як {$user}',
  'shell.signed-in-as-on': 'Ви ввійшли як {$user} на {$server}',
  'shell.sign-out': 'Вийти',
  'shell.sections': 'Розділи',
  'shell.section.calendar': 'Календар',
  'shell.section.contacts': 'Контакти',
  'shell.preferences': 'Налаштування…',
  'shell.shortcuts': 'Комбінації клавіш…',
  'shell.forget': 'Забути дані в цьому браузері',
  'shell.forget.hint':
    'Стирає календарі та контакти, що зберігаються в цьому браузері, і виконує вихід в усіх вкладках цієї програми. Радимо робити це на спільному комп’ютері.',
  'shell.forget.done': 'Дані, що зберігалися в цьому браузері, стерто.',
  'shell.forget.failed': 'Не вдалося стерти дані, що зберігаються в цьому браузері.',
  'shell.failed': 'Програма не змогла запуститися.',
  'shell.failed.advice': 'Перезавантажте сторінку; якщо проблема не зникне, повідомте адміністратора цього сайту.',

  'sign-in.heading': 'Вхід',
  'sign-in.username': 'Ім’я користувача',
  'sign-in.password': 'Пароль',
  'sign-in.advanced': 'Додатково',
  'sign-in.start-url': 'Адреса вашого облікового запису або колекції',
  'sign-in.start-url.hint': 'Потрібна лише тоді, коли службу не знайдено: адреса, яку дав вам адміністратор, наприклад /dav/alice/.',
  'sign-in.submit': 'Увійти',
  'sign-in.progress': 'Виконується вхід…',
  'sign-in.colon': 'Ім’я користувача не може містити двокрапку (:).',
  'sign-in.start-url.invalid': 'Цієї адреси немає на сервері цієї програми, {$origin}.',
  'sign-in.server': 'Сервер або адреса електронної пошти',
  'sign-in.server.hint': 'Наприклад, dav.example.org. Ваше ім’я користувача та пароль надсилаються лише на цей сервер.',
  'sign-in.server.hint.listed': 'Один із: {$servers}. Ваше ім’я користувача та пароль надсилаються лише на цей сервер.',
  'sign-in.server.invalid': 'Це не адреса сервера і не адреса електронної пошти.',
  'sign-in.server.insecure': 'Адреса має починатися з https: пароль ніколи не надсилається без шифрування.',
  'sign-in.server.not-allowed': 'Цю програму не можна використовувати з цим сервером.',
  'sign-in.server.moved':
    'Цей сервер повідомляє, що його календарі та контакти розміщено на іншому, {$server}. Ваше ім’я користувача та пароль туди не надіслано.',
  'sign-in.server.moved.advice': 'Продовжуйте, лише якщо знаєте той сервер.',
  'sign-in.server.moved.continue': 'Продовжити з {$server}',

  'reauth.heading': 'Увійти знову',
  'reauth.explanation': 'Сервер більше не приймає ваш пароль. Щоб продовжити, введіть його ще раз; нічого на цьому екрані не втрачено.',
  'reauth.submit': 'Продовжити',
  'reauth.progress': 'Перевірка…',

  'diagnosis.unauthorized': 'Неправильне ім’я користувача або пароль.',
  'diagnosis.unauthorized.advice': 'Перевірте їх і спробуйте ще раз.',
  'diagnosis.forbidden': 'Цьому обліковому запису не дозволено користуватися цим сервером.',
  'diagnosis.forbidden.advice': 'Попросіть адміністратора сервера надати доступ.',
  'diagnosis.forbidden.explanation': 'Сервер відповів 403 Forbidden: перевірте права облікового запису на сервері.',
  'diagnosis.cors': 'Сервер доступний, але відхиляє запити цієї програми.',
  'diagnosis.cors.advice': 'Повідомте адміністратора цього сайту.',
  'diagnosis.cors.advice.open': 'Це має дозволити адміністратор того сервера.',
  'diagnosis.cors.explanation':
    'Браузер заблокував відповідь: сервер DAV має надсилати заголовки CORS, які дозволяють походження цієї програми (специфікація, розділ 8.3).',
  'diagnosis.network': 'Не вдається з’єднатися із сервером.',
  'diagnosis.network.advice': 'Перевірте з’єднання з мережею та спробуйте ще раз.',
  'diagnosis.network.advice.open': 'Перевірте адресу та з’єднання з мережею і спробуйте ще раз.',
  'diagnosis.network.explanation': 'Проблема з мережею, DNS або сертифікатом: браузери їх не розрізняють.',
  'diagnosis.timeout': 'Сервер не відповів вчасно.',
  'diagnosis.timeout.advice': 'Спробуйте ще раз за мить.',
  'diagnosis.timeout.explanation': 'Запит припинено після вичерпання часу очікування.',
  'diagnosis.no-service': 'За цією адресою не знайдено служби календарів або контактів.',
  'diagnosis.no-service.advice': 'Повідомте адміністратора цього сайту або вкажіть адресу свого облікового запису в розділі «Додатково».',
  'diagnosis.no-service.advice.open': 'Перевірте адресу або введіть повну адресу свого облікового запису так, як її подає адміністратор того сервера.',
  'diagnosis.no-service.explanation': 'Principal не знайдено: сервер відповів 404 або 405 чи multistatus без current-user-principal.',
  'diagnosis.unexpected': 'Сервер дав неочікувану відповідь.',
  'diagnosis.unexpected.advice': 'Повідомте адміністратора цього сайту.',
  'diagnosis.unexpected.explanation': 'Відповідь не є XML або не є multistatus, якого вимагає WebDAV.',
  'diagnosis.server-error': 'Під час відповіді на сервері сталася помилка.',
  'diagnosis.server-error.advice': 'Спробуйте пізніше; якщо проблема не зникне, повідомте адміністратора цього сайту.',
  'diagnosis.server-error.explanation': 'Сервер відповів станом 5xx.',
  'diagnosis.refused': 'Ця адреса не дозволена.',
  'diagnosis.refused.advice': 'Запити можуть надходити лише на сервер цієї програми, через HTTPS.',
  'diagnosis.refused.explanation': 'Запит відхилено ще до надсилання.',
  'diagnosis.moved': 'Сервер спрямовує цю програму за іншою адресою.',
  'diagnosis.moved.advice': 'Повідомте адміністратора цього сайту.',
  'diagnosis.moved.explanation': 'Запит переспрямовано на інше походження, куди облікові дані не передаються: основою DAV має бути адреса, яка відповідає.',
  'diagnosis.policy': 'Цю програму не налаштовано на роботу з цим сервером.',
  'diagnosis.policy.advice': 'Повідомте адміністратора цього сайту.',
  'diagnosis.policy.explanation':
    'Браузер заблокував запит: директива connect-src у заголовку Content-Security-Policy цього сайту має називати походження сервера DAV (специфікація, розділ 8.3).',
  'diagnosis.storage': 'Цей браузер не зміг скористатися даними, які він зберігає для цієї програми.',
  'diagnosis.storage.advice': 'Перезавантажте сторінку; якщо проблема не зникне, звільніть місце на цьому пристрої.',
  'diagnosis.storage.explanation': 'Локальна база даних (IndexedDB) недоступна: вона заповнена, її стерто або вона тут не дозволена.',
  'diagnosis.not-loaded': 'Не вдалося отримати цю частину програми.',
  'diagnosis.not-loaded.advice': 'Перезавантажте сторінку та спробуйте ще раз.',
  'diagnosis.not-loaded.explanation': 'Один із файлів не надійшов: підвела мережа або сайт оновлено після відкриття цієї сторінки.',
  'diagnosis.signed-out': 'Ваш сеанс завершено.',
  'diagnosis.signed-out.advice': 'Увійдіть і спробуйте ще раз.',
  'diagnosis.other': 'Сталася неочікувана помилка.',
  'diagnosis.other.advice': 'Спробуйте ще раз; якщо проблема не зникне, повідомте адміністратора цього сайту.',
  'diagnosis.other.explanation': 'Помилка, яку програма не може класифікувати; рядки нижче допоможуть у повідомленні про неї.',

  'detail.request': 'Запит: {$method} {$url}',
  'detail.status': 'Стан HTTP: {$status}',
  'detail.content-type': 'Тип вмісту: {$type}',
  'detail.error': 'Помилка: {$kind}, {$message}',
  'detail.address': 'Адреса вище може містити ваше ім’я користувача: приберіть його, перш ніж передавати ці рядки.',

  'collections.heading': 'Ваші календарі та адресні книги',
  'collections.address-books': 'Адресні книги',
  'collections.calendars': 'Календарі',
  'collections.other-calendars': 'Календарі без подій',
  'collections.other-calendars.hint': 'Ці календарі містять лише завдання або записи журналу, яких ця програма не показує.',
  'collections.read-only': '(лише читання)',
  'collections.busy-only': '(лише зайнятий час)',
  'collections.busy-times.refused': 'Сервер більше не повідомляє, коли ця людина зайнята. Можливо, доступ до цього припинено.',
  'collections.busy-times.failed': 'Сервер не зміг повідомити, коли ця людина зайнята.',
  'collections.choose': 'Виберіть календарі та адресні книги, які слід показувати. Це можна змінити будь-коли.',
  'collections.none': 'У цьому обліковому записі ще немає календарів або адресних книг.',
  'collections.none.advice': 'Створіть їх в іншій програмі або запитайте того, хто керує сервером.',
  'collections.none.create': 'Створіть їх нижче.',
  'collections.empty.addressbook': 'Адресної книги ще немає.',
  'collections.empty.calendar': 'Календаря ще немає.',
  'collections.new.addressbook': 'Нова адресна книга…',
  'collections.new.calendar': 'Новий календар…',
  'collections.edit.label.addressbook': 'Редагувати адресну книгу {$name}',
  'collections.edit.label.calendar': 'Редагувати календар {$name}',
  'collections.dialog.new.addressbook': 'Нова адресна книга',
  'collections.dialog.new.calendar': 'Новий календар',
  'collections.dialog.edit.addressbook': 'Редагувати адресну книгу {$name}',
  'collections.dialog.edit.calendar': 'Редагувати календар {$name}',
  'collections.name': 'Назва',
  'collections.name.taken.addressbook': 'Інша адресна книга вже має цю назву.',
  'collections.name.taken.calendar': 'Інший календар уже має цю назву.',
  'collections.color': 'Колір',
  'collections.no-color': 'Без кольору',
  'collections.create': 'Створити',
  'collections.save': 'Зберегти',
  'collections.cancel': 'Скасувати',
  'collections.delete.addressbook': 'Видалити цю адресну книгу…',
  'collections.delete.calendar': 'Видалити цей календар…',
  'collections.delete.question.addressbook': `.input {$count :number}
.match $count
0 {{Видалити адресну книгу {$name}? У ній немає контактів.}}
1 {{Видалити адресну книгу {$name} та її контакт?}}
one {{Видалити адресну книгу {$name} та її {$count} контакт?}}
few {{Видалити адресну книгу {$name} та її {$count} контакти?}}
* {{Видалити адресну книгу {$name} та її {$count} контактів?}}`,
  'collections.delete.question.calendar': `.input {$count :number}
.match $count
0 {{Видалити календар {$name}? У ньому немає подій.}}
1 {{Видалити календар {$name} та його подію?}}
one {{Видалити календар {$name} та його {$count} подію?}}
few {{Видалити календар {$name} та його {$count} події?}}
* {{Видалити календар {$name} та його {$count} подій?}}`,
  'collections.delete.unseen': 'Тут є також те, чого ця програма не показує:',
  'collections.delete.unseen.none': 'Завдань і записів журналу тут немає.',
  'collections.delete.unseen.tasks': `.input {$count :number}
.match $count
one {{{$count} завдання}}
few {{{$count} завдання}}
* {{{$count} завдань}}`,
  'collections.delete.unseen.journals': `.input {$count :number}
.match $count
one {{{$count} запис журналу}}
few {{{$count} записи журналу}}
* {{{$count} записів журналу}}`,
  'collections.delete.unseen.confirm': 'Видалити також їх',
  'collections.delete.scheduling.yes':
    'Якщо подія має інших учасників, сервер сам їх повідомляє: запрошених про те, що подію скасовано; того, хто запросив, про те, що запрошення відхилено.',
  'collections.delete.scheduling.maybe':
    'Якщо подія має інших учасників, сервер може сам їх повідомити: запрошених про те, що подію скасовано; того, хто запросив, про те, що запрошення відхилено.',
  'collections.delete.warning': 'Видалення відбувається на сервері, для всіх пристроїв і програм, які цим користуються. Його не можна скасувати.',
  'collections.delete.changed.addressbook': 'Адресна книга тим часом змінилася, тож нічого не видалено.',
  'collections.delete.changed.calendar': 'Календар тим часом змінився, тож нічого не видалено.',
  'collections.delete.confirm.addressbook': 'Видалити адресну книгу',
  'collections.delete.confirm.calendar': 'Видалити календар',
  'collections.delete.keep': 'Залишити',
  'collections.working': 'Виконується…',
  'collections.error': 'Нічого не змінено.',
  'collections.created.addressbook': 'Адресну книгу {$name} створено.',
  'collections.created.calendar': 'Календар {$name} створено.',
  'collections.updated.addressbook': 'Адресну книгу {$name} збережено.',
  'collections.updated.calendar': 'Календар {$name} збережено.',
  'collections.color-refused.addressbook': 'Сервер не зберігає кольорів адресних книг, тож її залишено без кольору.',
  'collections.color-refused.calendar': 'Сервер не зберігає кольорів календарів, тож його залишено без кольору.',
  'collections.deleted.addressbook': 'Адресну книгу {$name} видалено.',
  'collections.deleted.calendar': 'Календар {$name} видалено.',
  'collections.delete.conflict': 'Сервер відмовляється видалити {$name}, можливо, тому, що до цього мають доступ інші. Спершу припиніть спільний доступ.',
  'collections.import': 'Імпортувати…',
  'collections.import.hint': 'Додати події або контакти з файлу до календаря чи адресної книги',
  'collections.export': 'Експортувати…',
  'collections.export.hint': 'Зберегти весь календар або всю адресну книгу у файл',

  'import.heading': 'Імпорт із файлу',
  'import.heading.named': 'Імпорт із {$name}',
  'import.drop': 'Відпустіть файл, щоб імпортувати його',
  'import.drop.several': 'По одному файлу за раз',
  'import.intro': 'Події з файлу .ics або контакти з файлу .vcf. Ви побачите його вміст, перш ніж щось буде записано.',
  'import.file': 'Файл',
  'import.cancel': 'Скасувати',
  'import.close': 'Закрити',
  'import.other-file': 'Вибрати інший файл',
  'import.reading': 'Читання {$name}…',
  'import.error.nothing': 'У цьому файлі немає ні подій, ні контактів: {$name}.',
  'import.error.too-large': 'Найбільший файл, який можна тут імпортувати, має {$megabytes :number} МБ, а {$name} більший.',
  'import.error.too-many': 'За раз можна імпортувати щонайбільше {$items :number} подій або контактів, а {$name} містить більше.',
  'import.error.failed': 'Не вдалося прочитати цей файл: {$name}.',
  'import.error.encoding': 'Збережіть {$name} ще раз у UTF-8 у програмі, з якої він походить, або в текстовому редакторі, а тоді імпортуйте його.',
  'import.encoding':
    'Файл не вказує, як закодовано його літери, і він не в UTF-8, як мав би бути. Прочитаний так, як більшість західноєвропейських файлів (Windows-1252), він каже:',
  'import.encoding.question': 'Чи це читається правильно?',
  'import.encoding.yes': 'Так, далі',
  'import.encoding.no': 'Ні',
  'import.count.calendar': `.input {$count :number}
.match $count
one {{Файл містить {$count} подію.}}
few {{Файл містить {$count} події.}}
* {{Файл містить {$count} подій.}}`,
  'import.count.addressbook': `.input {$count :number}
.match $count
one {{Файл містить {$count} контакт.}}
few {{Файл містить {$count} контакти.}}
* {{Файл містить {$count} контактів.}}`,
  'import.target': 'Імпортувати до',
  'import.no-target.calendar': 'До жодного з показаних календарів не можна записувати. Покажіть або створіть такий календар, а тоді імпортуйте файл.',
  'import.no-target.addressbook': 'До жодної з показаних адресних книг не можна записувати. Покажіть або створіть таку книгу, а тоді імпортуйте файл.',
  'import.comparing': 'Порівняння з {$name}…',
  'import.compare.failed': 'Не вдалося порівняти файл із {$name}, тож туди нічого не можна імпортувати.',
  'import.new': `.input {$count :number}
.match $count
one {{Нових: {$count}.}}
few {{Нових: {$count}.}}
* {{Нових: {$count}.}}`,
  'import.same': `.input {$count :number}
.match $count
one {{Уже є, з тим самим вмістом: {$count}.}}
few {{Уже є, з тим самим вмістом: {$count}.}}
* {{Уже є, з тим самим вмістом: {$count}.}}`,
  'import.differing': `.input {$count :number}
.match $count
one {{Уже є, з іншим вмістом: {$count}.}}
few {{Уже є, з іншим вмістом: {$count}.}}
* {{Уже є, з іншим вмістом: {$count}.}}`,
  'import.policy': 'Ті, що відрізняються',
  'import.policy.skip': 'Залишити такими, як на сервері',
  'import.policy.update': 'Замінити тими, що у файлі',
  'import.policy.copy': 'Імпортувати ті, що у файлі, поруч як копії',
  'import.older': `.input {$count :number}
.match $count
one {{З них у файлі старіших, ніж на сервері: {$count}.}}
few {{З них у файлі старіших, ніж на сервері: {$count}.}}
* {{З них у файлі старіших, ніж на сервері: {$count}.}}`,
  'import.kept': `.input {$count :number}
.match $count
one {{З них містять також завдання чи запис журналу або не читаються, тож ніколи не замінюються: {$count}.}}
few {{З них містять також завдання чи запис журналу або не читаються, тож ніколи не замінюються: {$count}.}}
* {{З них містять також завдання чи запис журналу або не читаються, тож ніколи не замінюються: {$count}.}}`,
  'import.notify': 'Інші люди',
  'import.notify.attendees': `.input {$count :number}
.match $count
one {{Ваших зустрічей серед подій: {$count}.}}
few {{Ваших зустрічей серед подій: {$count}.}}
* {{Ваших зустрічей серед подій: {$count}.}}`,
  'import.notify.organizer': `.input {$count :number}
.match $count
one {{Запрошень, на які ви відповіли: {$count}.}}
few {{Запрошень, на які ви відповіли: {$count}.}}
* {{Запрошень, на які ви відповіли: {$count}.}}`,
  'import.notify.yes': 'Сервер сам пише людям: він знову запросив би ваших гостей і знову надіслав би ваші відповіді.',
  'import.notify.maybe': 'Сервер може сам писати людям: він знову запросив би ваших гостей і знову надіслав би ваші відповіді.',
  'import.notify.option': 'Дозволити серверу написати їм',
  'import.notify.hint': 'Інакше нікого не буде повідомлено, ні зараз, ні тоді, коли ви згодом зміните ці події.',
  'import.list': 'Вміст файлу',
  'import.list.title.calendar': 'Подія',
  'import.list.title.addressbook': 'Контакт',
  'import.list.when': 'Коли',
  'import.list.outcome': 'Імпорт',
  'import.outcome.new': 'Нове',
  'import.outcome.same': 'Уже є',
  'import.outcome.skip': 'Залишається як на сервері',
  'import.outcome.update': 'Замінюється',
  'import.outcome.older': 'Замінюється старішою версією',
  'import.outcome.copy': 'Копіюється',
  'import.outcome.kept': 'Ніколи не замінюється',
  'import.more': 'Показати більше (залишилося {$count :number})',
  'import.skipped': `.input {$count :number}
.match $count
one {{Пропущено {$count} елемент файлу}}
few {{Пропущено {$count} елементи файлу}}
* {{Пропущено {$count} елементів файлу}}`,
  'import.skipped.line': 'Рядок',
  'import.skipped.title': 'Елемент',
  'import.skipped.reason': 'Причина',
  'import.skip.task': 'Завдання: імпортуються лише події',
  'import.skip.journal': 'Запис журналу: імпортуються лише події',
  'import.skip.other': 'Ні подія, ні контакт',
  'import.skip.unreadable': 'Його не можна прочитати',
  'import.skip.incomplete.calendar': 'Не вказано, коли він починається',
  'import.skip.incomplete.addressbook': 'Він нікого не називає',
  'import.skip.message': 'Відповідь або скасування, а не подія',
  'import.skip.old-format': 'Він у vCalendar 1.0, застарілому форматі',
  'import.skip.repeated': 'Файл містить новішу його версію',
  'import.submit.calendar': `.input {$count :number}
.match $count
0 {{Немає чого імпортувати}}
one {{Імпортувати {$count} подію}}
few {{Імпортувати {$count} події}}
* {{Імпортувати {$count} подій}}`,
  'import.submit.addressbook': `.input {$count :number}
.match $count
0 {{Немає чого імпортувати}}
one {{Імпортувати {$count} контакт}}
few {{Імпортувати {$count} контакти}}
* {{Імпортувати {$count} контактів}}`,
  'import.writing': 'Імпорт до {$name}…',
  'common.progress': '{$done :number} із {$total :number}',
  'common.stop': 'Зупинити',
  'common.stopping': 'Зупиняється…',
  'import.report.created.calendar': `.input {$count :number}
.match $count
0 {{До {$name} не імпортовано жодної нової події.}}
one {{До {$name} імпортовано {$count} нову подію.}}
few {{До {$name} імпортовано {$count} нові події.}}
* {{До {$name} імпортовано {$count} нових подій.}}`,
  'import.report.created.addressbook': `.input {$count :number}
.match $count
0 {{До {$name} не імпортовано жодного нового контакту.}}
one {{До {$name} імпортовано {$count} новий контакт.}}
few {{До {$name} імпортовано {$count} нові контакти.}}
* {{До {$name} імпортовано {$count} нових контактів.}}`,
  'import.report.updated': `.input {$count :number}
.match $count
one {{Замінено: {$count}.}}
few {{Замінено: {$count}.}}
* {{Замінено: {$count}.}}`,
  'import.report.failed': `.input {$count :number}
.match $count
one {{Не вдалося імпортувати: {$count}.}}
few {{Не вдалося імпортувати: {$count}.}}
* {{Не вдалося імпортувати: {$count}.}}`,
  'import.report.left': `.input {$count :number}
.match $count
one {{Не випробувано: {$count}. Щоб продовжити, імпортуйте той самий файл ще раз: те, що вже є, буде розпізнано.}}
few {{Не випробувано: {$count}. Щоб продовжити, імпортуйте той самий файл ще раз: те, що вже є, буде розпізнано.}}
* {{Не випробувано: {$count}. Щоб продовжити, імпортуйте той самий файл ще раз: те, що вже є, буде розпізнано.}}`,
  'import.ended.aborted': 'Ви зупинили імпорт.',
  'import.ended.busy': 'Сервер поки що більше нічого не приймає.',
  'import.ended.full': 'На сервері не залишилося місця для цього облікового запису.',
  'import.failure.answer': 'Відповідь',
  'import.failure.changed': 'Він тим часом змінився на сервері й залишається таким, як там є',
  'import.failure.too-large': 'Він більший, ніж приймає сервер',
  'import.failure.refused': 'Сервер його відхилив',
  'import.failure.failed': 'На сервері сталася помилка',

  'export.heading': 'Експорт у файл',
  'export.intro': 'Календар стає одним файлом .ics, а адресна книга одним файлом .vcf, з усім, що вони містять.',
  'export.which': 'Календар або адресна книга',
  'export.save': 'Зберегти файл',
  'export.cancel': 'Скасувати',
  'export.empty': 'У {$name} немає чого експортувати.',
  'export.unreadable': 'Нічого не експортовано: вміст сервера не можна прочитати.',
  'export.done': 'Експортовано до {$file}.',
  'export.left': `.input {$count :number}
.match $count
one {{Експортовано до {$file}, без {$count} елемента, який не можна прочитати.}}
few {{Експортовано до {$file}, без {$count} елементів, які не можна прочитати.}}
* {{Експортовано до {$file}, без {$count} елементів, які не можна прочитати.}}`,

  'preferences.heading': 'Налаштування',
  'preferences.language': 'Мова',
  'preferences.language.default': 'Типово ({$language})',
  'preferences.refresh': 'Оновлювати календарі та контакти',
  'preferences.refresh.every': `.input {$minutes :number}
.match $minutes
1 {{Щохвилини}}
60 {{Щогодини}}
one {{Кожну {$minutes} хвилину}}
few {{Кожні {$minutes} хвилини}}
* {{Кожні {$minutes} хвилин}}`,
  'preferences.refresh.never': 'Лише на мій запит',
  'preferences.shortcuts': 'Керування окремими клавішами',
  'preferences.shortcuts.hint': 'Вимкніть його, якщо ви диктуєте комп’ютеру або часто натискаєте клавішу помилково. Перелік клавіш є в меню вашого облікового запису.',
  'preferences.reminders': 'Нагадування про події',
  'preferences.reminders.page': 'На цій сторінці',
  'preferences.reminders.system': 'На цій сторінці та як сповіщення системи',
  'preferences.reminders.none': 'Немає',
  'preferences.reminders.hint': 'Нагадування показуються, доки ця програма відкрита.',
  'preferences.reminders.ask': 'Цей браузер запитає вашого дозволу, перш ніж показувати сповіщення.',
  'preferences.reminders.allow': 'Дозволити сповіщення…',
  'preferences.reminders.denied':
    'Цей браузер не дозволяє цьому сайту показувати сповіщення: нагадування з’являються лише на цій сторінці. Можливо, це можна змінити в його налаштуваннях.',
  'preferences.reminders.unsupported': 'Цей браузер не може показувати сповіщення для цього сайту: нагадування з’являються лише на цій сторінці.',
  'preferences.address': 'Ваша адреса електронної пошти',
  'preferences.address.hint': 'Нею вас позначають запрошення на ваші події. Ваш сервер її не повідомляє; вона зберігається з вашими налаштуваннями.',
  'preferences.address.invalid': 'Це не адреса електронної пошти: її не збережено.',
  'preferences.kept.server':
    'Ваш сервер зберігає ці налаштування, параметри показу календаря та контактів і вибір того, що показано: вони супроводжують вас у кожному браузері, де ви входите.',
  'preferences.kept.pending': 'Останні зміни ще не вдалося записати на ваш сервер. Цей браузер зберігає їх і запише туди пізніше.',
  'preferences.kept.browser': 'Ваш сервер не зберігає налаштувань. Вони залишаються в цьому браузері та зникають разом із його даними.',
  'preferences.close': 'Закрити',
  'shortcuts.heading': 'Комбінації клавіш',
  'shortcuts.key': 'Клавіша',
  'shortcuts.key.delete': 'Delete',
  'shortcuts.key.ctrl': 'Ctrl',
  'shortcuts.key.enter': 'Enter',
  'shortcuts.key.escape': 'Esc',
  'shortcuts.next': 'Наступний контакт',
  'shortcuts.previous': 'Попередній контакт',
  'shortcuts.on': 'Одна клавіша робить те саме, що й кнопка з такою назвою, якщо ви не пишете в полі чи формі. Вимкнути це можна в налаштуваннях.',
  'shortcuts.off': 'Керування окремими клавішами вимкнено. Увімкнути його можна в налаштуваннях.',
  'shortcuts.tip': '{$label} ({$key})',
  'shortcuts.tip.key': 'Клавіша: {$key}',

  'reminders.heading': 'Нагадування',
  'reminders.news': 'Нагадування: {$title}, {$when}',
  'reminders.now': 'зараз',
  'reminders.show': 'Показати',
  'reminders.show.label': 'Показати {$title}',
  'reminders.dismiss': 'Закрити',
  'reminders.dismiss.label': 'Закрити нагадування: {$title}',
  'reminders.dismiss.all': 'Закрити всі',

  'sync.refresh': 'Оновити',
  'sync.refresh.hint': 'Запитати сервер, що змінилося',
  'sync.progress': 'Оновлення…',
  'sync.failed': 'Останнє оновлення не вдалося.',
  'sync.failed.some': 'Не оновлено: {$names}. Решта актуальна.',
  'sync.offline': 'Цей браузер не в мережі.',
  'sync.offline.advice': 'Ви можете читати те, що в ньому збережено. Зміни не можна зберегти, доки не відновиться з’єднання.',
  'sync.as-of': 'Показані дані від {$time}.',

  'calendar.label': 'Події',
  'calendar.side': 'Дата та календарі',
  'calendar.picker': 'Вибрати дату',
  'calendar.untitled': 'Без назви',
  'calendar.all-day': 'Увесь день',
  'calendar.timed': 'За часом',
  'calendar.time': 'Час',
  'calendar.empty': 'У ці дні подій немає.',
  'calendar.previous-month': 'Попередній місяць',
  'calendar.next-month': 'Наступний місяць',
  'calendar.more': 'Ще {$count :number}',
  'calendar.count': `.input {$count :number}
.match $count
one {{{$count} подія}}
few {{{$count} події}}
* {{{$count} подій}}`,
  'calendar.place.keys': 'Alt і клавіші зі стрілками переміщують її; Alt, Shift і клавіші зі стрілками змінюють її кінець',
  'calendar.place.confirm': 'Enter, щоб підтвердити, Escape, щоб скасувати',
  'calendar.place.cancelled': 'Не переміщено',
  'calendar.place.fixed': 'Цю подію не можна перемістити',
  'calendar.earlier': 'Раніше',
  'calendar.later': 'Пізніше',
  'calendar.today': 'Сьогодні',
  'calendar.move': 'Дати',
  'calendar.view': 'Вигляд',
  'calendar.view.month': 'Місяць',
  'calendar.view.weeks': 'Тижні',
  'calendar.view.week': 'Тиждень',
  'calendar.view.day': 'День',
  'calendar.view.agenda': 'Список',
  'calendar.loading': 'Завантаження подій…',
  'calendar.search': 'Шукати події',
  'calendar.search.found': `.input {$count :number}
.match $count
0 {{Подій не знайдено}}
one {{Знайдено {$count} подію}}
few {{Знайдено {$count} події}}
* {{Знайдено {$count} подій}}`,
  'calendar.search.none': 'Жодна подія показаних календарів не містить усіх цих слів.',
  'calendar.search.coming': 'Майбутні',
  'calendar.search.past': 'Минулі',
  'calendar.search.more': 'Показати більше (залишилося {$count :number})',
  'calendar.search.back': 'Назад до календаря',
  'calendar.search.export': 'Експортувати ці події',
  'calendar.search.export.hint': 'Зберегти знайдені події у файл',
  'calendar.search.show': 'Показати в календарі',
  'calendar.unreadable': `.input {$count :number}
.match $count
one {{У {$name} {$count} подію не можна прочитати, тож її не показано.}}
few {{У {$name} {$count} події не можна прочитати, тож їх не показано.}}
* {{У {$name} {$count} подій не можна прочитати, тож їх не показано.}}`,
  'calendar.zone': 'Часовий пояс: {$zone}',
  'calendar.options': 'Параметри показу',
  'calendar.option.zone': 'Часовий пояс',
  'calendar.option.zone.default': 'Типовий ({$zone})',
  'calendar.option.weeks': 'Кількість тижнів у вигляді кількох тижнів',
  'calendar.option.first-day': 'Перший день тижня',
  'calendar.option.as-region': 'Як у вашому регіоні ({$value})',
  'calendar.option.weekend': 'Вихідні',
  'calendar.option.hours': 'Робочі години',
  'calendar.option.hours.from': 'З',
  'calendar.option.hours.to': 'До',
  'calendar.option.clock': 'Годинник',
  'calendar.option.background': 'Фонові календарі',
  'calendar.option.background.hint': 'Їхні події блідіші, поступаються місцем, коли день заповнено, і не мають нагадувань.',
  'calendar.option.clock.h12': '12-годинний',
  'calendar.option.clock.h23': '24-годинний',
  'calendar.note.repeats': 'повторюється',
  'calendar.note.tentative': 'попередньо',
  'calendar.note.cancelled': 'скасовано',
  'calendar.note.declined': 'ви відмовилися',
  'calendar.note.perhaps': 'ви, можливо, прийдете',
  'calendar.note.unanswered': 'чекає на вашу відповідь',
  'calendar.note.free': 'не робить вас зайнятими',
  'calendar.birthdays': 'Дні народження',
  'calendar.birthday': '{$name} ({$age :number})',
  'calendar.issue.unknown-zone': 'Її часовий пояс невідомий: показаний час може бути хибним.',
  'calendar.issue.rule': 'Не вдалося прочитати її повторення: показано лише першу дату.',
  'calendar.issue.incomplete': 'Вона повторюється надто часто: деякі дати не показано.',
  'calendar.issue.end': 'Не вдалося прочитати її кінець: показано лише початок.',
  'calendar.issue.same-uid': 'Інші події з тим самим ідентифікатором не показано.',

  'event-view.loading': 'Завантаження…',
  'event-view.missing': 'Ця подія змінилася або її видалено. Закрийте це вікно, щоб побачити календар таким, яким він є зараз.',
  'event-view.close': 'Закрити',
  'event-view.when': 'Коли',
  'event-view.own-zone': 'Введено в часовому поясі {$zone}',
  'event-view.repeats': 'Повторення',
  'event-view.calendar': 'Календар',
  'event-view.status': 'Стан',
  'event-view.location': 'Місце',
  'event-view.conference': 'Конференція',
  'event-view.url': 'Сайт',
  'event-view.organizer': 'Організатор',
  'event-view.attendees': 'Учасники',
  'event-view.attendee': '{$name}: {$answer}',
  'event-view.attendee.optional': '{$name} (необов’язково): {$answer}',
  'event-view.add-contact': 'Додати до контактів: {$name}',
  'event-view.attendee.unreached': 'Сервер не зміг доставити запрошення.',
  'event-view.unsent':
    'Ваш сервер нікому не пише: запрошені дізнаються про цю подію та її зміни від вас. Долучіть запрошення до листа: хто його отримає, відкриє долучений файл, щоб додати подію до календаря.',
  'event-view.unsent.save': 'Зберегти запрошення',
  'event-view.unsent.write': 'Написати їм',
  'event-view.answer.accepted': 'прийнято',
  'event-view.answer.declined': 'відхилено',
  'event-view.answer.tentative': 'можливо',
  'event-view.answer.delegated': 'передано комусь іншому',
  'event-view.answer.none': 'відповіді ще немає',
  'event-view.alarms': 'Нагадування',
  'event-view.description': 'Опис',
  'event-view.attachments': 'Вкладення',
  'event-view.attachment.inside': '{$name}, у самій події',
  'event-view.attachment.unnamed': 'Файл у самій події',
  'event-view.categories': 'Категорії',
  'event-view.private': 'Позначено як приватне',
  'event-view.confidential': 'Позначено як конфіденційне',

  'event.new': 'Нова подія',
  'event.edit': 'Редагувати',
  'event.duplicate': 'Дублювати',
  'event.move': 'Перемістити до…',
  'event.move.hint': 'Перемістити цю подію до іншого календаря',
  'event.delete': 'Видалити',
  'event.export': 'Експортувати',
  'event.export.hint': 'Зберегти цю подію у файл',
  'event.actions': 'Що можна зробити з цією подією',
  'event.card.back': 'Назад до події',
  'event.card.open': 'Відкрити в розділі «Контакти»',
  'event.back': 'Назад',
  'event.scope.this': 'Лише це повторення',
  'event.scope.following': 'Це повторення та наступні',
  'event.scope.all': 'Усі повторення',
  'event.edit.question': '{$name} повторюється. Що ви хочете редагувати?',
  'event.duplicate.question': '{$name} повторюється. Що ви хочете дублювати?',
  'event.duplicate.this': 'Лише це повторення',
  'event.duplicate.all': 'Уся серія',
  'event.delete.question':
    'Видалити {$name} з календаря {$calendar}? Видалення відбувається на сервері, для всіх пристроїв і програм, які користуються цим календарем.',
  'event.delete.which': 'Що видалити',
  'event.delete.confirm': 'Видалити',
  'event.delete.cancel': 'Залишити',
  'event.delete.reply': 'Повідомити організатора ({$people}), що ви відмовляєтеся',
  'event.delete.changed': 'Цю подію тим часом змінено деінде, тож нічого не видалено. Перевірте її, а тоді видаліть ще раз, якщо й досі цього хочете.',
  'event.deleted': '{$name} видалено.',
  'event.deleted.this': 'Одне повторення {$name} видалено.',
  'event.deleted.following': '{$name} видалено, починаючи з того повторення.',
  'event.move.question':
    'Перемістити {$name} з календаря {$calendar} до іншого? Переміщення відбувається на сервері, для всіх пристроїв і програм, які користуються цими календарями.',
  'event.move.all': 'Вона повторюється: переміщуються всі повторення.',
  'event.move.target': 'Календар',
  'event.move.confirm': 'Перемістити',
  'event.move.cancel': 'Залишити тут',
  'event.move.changed': 'Цю подію тим часом змінено деінде, тож нічого не переміщено. Перевірте її, а тоді перемістіть ще раз, якщо й досі цього хочете.',
  'event.move.gone': 'Цю подію тим часом видалено деінде: не було чого переміщувати.',
  'event.move.copied': '{$name} скопійовано до {$target}, але не вдалося вилучити з {$calendar}: тепер подія є в обох календарях.',
  'event.move.refused': '{$target} відхиляє цю подію, можливо, тому, що вона там уже є. Нічого не переміщено.',
  'event.moved': '{$name} переміщено до {$calendar}.',
  'event.moved.hidden': '{$name} переміщено до календаря {$calendar}, який не показано.',
  'event.place.question': 'Змінити {$name} на {$when}?',
  'event.place.repeats': 'Вона повторюється. Інші вибрані вами повторення зміняться на стільки ж, як це.',
  'event.place.drops': `.input {$count :number}
.match $count
one {{Видаляє {$count} повторення, яке змінили окремо: йому немає місця в новому повторенні.}}
few {{Видаляє {$count} повторення, які змінили окремо: їм немає місця в новому повторенні.}}
* {{Видаляє {$count} повторень, які змінили окремо: їм немає місця в новому повторенні.}}`,
  'event.place.partial':
    'Повторення, починаючи з цього, змінено, але сервер не повідомив, чи завершив він попередню серію перед ними: деякі можуть бути двічі. Щоб довершити, змініть їх ще раз.',
  'event.place.confirm': 'Змінити',
  'event.place.cancel': 'Залишити як було',
  'event.place.busy': 'Остання зміна ще зберігається. Спробуйте ще раз за мить.',
  'event.place.organizer': 'Лише організатор може змінити час {$name}.',
  'event.place.changed':
    'Цю подію тим часом змінено деінде, тож її залишено такою, як вона є зараз. Перевірте її, а тоді змініть ще раз, якщо й досі цього хочете.',
  'event.placed': 'Новий час {$name}: {$when}.',
  'event.placed.this': 'Новий час цього повторення {$name}: {$when}.',
  'event.placed.following': '{$name} змінено, починаючи з цього повторення; його новий час: {$when}.',
  'event.placed.all': 'Усі повторення {$name} змінено. Новий час цього: {$when}.',
  'event.created': 'Подію створено в календарі {$calendar}.',
  'event.created.hidden': 'Подію створено в календарі {$calendar}, який не показано.',
  'event.saved': 'Подію збережено.',
  'event.saved.merged': 'Подію збережено разом зі змінами, внесеними тим часом деінде.',
  'event.saved.stale': 'Подію збережено, але її ще не вдалося знову прочитати із сервера: наступне оновлення покаже її такою, як вона там є.',
  'event.refused.missing': 'Ця подія змінилася або її видалено. Календар показує теперішній стан.',
  'event.refused.read-only': 'Цей календар лише для читання.',
  'event.refused.stale': 'Цю подію знову читають із сервера. Спробуйте ще раз за мить.',
  'event.refused.unreadable': 'Цю подію не можна прочитати, тож її не можна змінити.',
  'event.refused.foreign': 'Цю подію збережено разом із чимось іншим, наприклад завданням, чого ця програма не має права записувати. Тут її не можна змінити.',

  'scheduling.asking': 'Запитуємо сервер, чи повідомляє він інших про цю зміну…',
  'scheduling.organizer.yes': 'Сервер сам повідомляє запрошених: {$people}.',
  'scheduling.organizer.maybe': 'Сервер може сам повідомити запрошених: {$people}.',
  'scheduling.organizer.no': 'Сервер нікого не повідомляє. Про цю зміну мають дізнатися від вас: {$people}.',
  'scheduling.attendee.yes': 'Сервер надсилає вашу відповідь організаторові: {$people}.',
  'scheduling.attendee.maybe': 'Сервер може надіслати вашу відповідь організаторові: {$people}.',
  'scheduling.attendee.no': 'Сервер нікого не повідомляє. Організатор має дізнатися вашу відповідь від вас: {$people}.',

  'event-editor.heading.new': 'Нова подія',
  'event-editor.heading.edit': 'Редагувати {$name}',
  'event-editor.heading.copy': 'Копія {$name}',
  'event-editor.scope.this': 'Лише повторення {$date}',
  'event-editor.scope.following': 'Повторення {$date} та наступні',
  'event-editor.scope.all': 'Усі повторення',
  'event-editor.copy.invites-nobody': 'Копія нікого не запрошує.',
  'event-editor.calendar': 'Календар',
  'event-editor.title': 'Назва',
  'event-editor.answer': 'Ваша відповідь',
  'event-editor.answer.hint': 'Вас запрошено: інші поля належать організаторові.',
  'event-editor.start-date': 'Дата початку',
  'event-editor.start-time': 'Час початку',
  'event-editor.end-date': 'Дата завершення',
  'event-editor.end-time': 'Час завершення',
  'event-editor.first-day': 'Перший день',
  'event-editor.last-day': 'Останній день',
  'event-editor.zone': 'Часовий пояс',
  'event-editor.zone.end': 'Часовий пояс завершення',
  'event-editor.zone.floating': 'Немає: скрізь та сама година',
  'event-editor.zone.apart': 'Вона завершується в іншому часовому поясі',
  'event-editor.zone.here': 'У поясі {$zone}: {$when}',
  'event-editor.clashes': `.input {$others :number}
.match $others
0 {{У той самий час: {$events}}}
1 {{У той самий час: {$events} і ще одна}}
one {{У той самий час: {$events} і ще {$others}}}
few {{У той самий час: {$events} і ще {$others}}}
* {{У той самий час: {$events} і ще {$others}}}`,

  'event-view.busy-only': 'Цей календар повідомляє, коли його власник зайнятий, але не чим.',

  'availability.open': 'Вільний час…',
  'availability.open.hint': 'Перелічити години, коли ви вільні, як текст для вставлення в лист',
  'availability.heading': 'Мій вільний час',
  'availability.hint': 'Те, що залишають вільним ці календарі: {$calendars}. Текст не називає жодної події.',
  'availability.no-calendar': 'Не показано жодного з ваших календарів: немає з чого визначити вільний час.',
  'availability.days': 'Кількість днів',
  'availability.weekends': 'Також вихідні',
  'availability.least': 'Тривалістю щонайменше',
  'availability.text': 'Текст для копіювання',
  'availability.line': '{$day}: {$times}',
  'availability.line.none': '{$day}: вільного часу немає',
  'availability.zone': '(часовий пояс: {$zone})',
  'availability.copy': 'Копіювати',
  'availability.copied': 'Текст скопійовано.',
  'availability.selected': 'Браузер не дозволив скопіювати текст. Його виділено: скопіюйте його з клавіатури.',

  'event-editor.repeat': 'Повторення',
  'event-editor.repeat.frequency': 'Повторюється',
  'event-editor.repeat.none': 'Не повторюється',
  'event-editor.repeat.DAILY': 'Щодня',
  'event-editor.repeat.WEEKLY': 'Щотижня',
  'event-editor.repeat.MONTHLY': 'Щомісяця',
  'event-editor.repeat.YEARLY': 'Щороку',
  'event-editor.repeat.custom': 'За власним правилом',
  'event-editor.repeat.custom.kept': 'Ця форма не пропонує правила, за яким повторюється ця подія. Його буде збережено, якщо ви не виберете іншого повторення.',
  'event-editor.repeat.interval.DAILY': 'Через скільки днів',
  'event-editor.repeat.interval.WEEKLY': 'Через скільки тижнів',
  'event-editor.repeat.interval.MONTHLY': 'Через скільки місяців',
  'event-editor.repeat.interval.YEARLY': 'Через скільки років',
  'event-editor.repeat.weekdays': 'У ці дні',
  'event-editor.repeat.on': 'Коли',
  'event-editor.repeat.on.day': '{$day :number} число місяця',
  'event-editor.repeat.on.date': 'Та сама дата',
  'event-editor.repeat.on.weekday': `.input {$ordinal :number}
.input {$weekday :string}
.match $ordinal $weekday
1 середа {{Перша {$weekday} місяця}}
1 пʼятниця {{Перша {$weekday} місяця}}
1 субота {{Перша {$weekday} місяця}}
1 неділя {{Перша {$weekday} місяця}}
1 * {{Перший {$weekday} місяця}}
2 середа {{Друга {$weekday} місяця}}
2 пʼятниця {{Друга {$weekday} місяця}}
2 субота {{Друга {$weekday} місяця}}
2 неділя {{Друга {$weekday} місяця}}
2 * {{Другий {$weekday} місяця}}
3 середа {{Третя {$weekday} місяця}}
3 пʼятниця {{Третя {$weekday} місяця}}
3 субота {{Третя {$weekday} місяця}}
3 неділя {{Третя {$weekday} місяця}}
3 * {{Третій {$weekday} місяця}}
* середа {{Четверта {$weekday} місяця}}
* пʼятниця {{Четверта {$weekday} місяця}}
* субота {{Четверта {$weekday} місяця}}
* неділя {{Четверта {$weekday} місяця}}
* * {{Четвертий {$weekday} місяця}}`,
  'event-editor.repeat.on.last-weekday': `.input {$weekday :string}
.match $weekday
середа {{Остання {$weekday} місяця}}
пʼятниця {{Остання {$weekday} місяця}}
субота {{Остання {$weekday} місяця}}
неділя {{Остання {$weekday} місяця}}
* {{Останній {$weekday} місяця}}`,
  'event-editor.repeat.on.last-day': 'Останній день місяця',
  'event-editor.repeat.end': 'Завершується',
  'event-editor.repeat.end.never': 'Ніколи',
  'event-editor.repeat.end.until': 'У певну дату',
  'event-editor.repeat.end.count': 'Після певної кількості разів',
  'event-editor.repeat.until': 'До',
  'event-editor.repeat.count': 'Кількість разів',
  'event-editor.alarm': 'Нагадування {$position :number}',
  'event-editor.alarm.amount': 'Скільки',
  'event-editor.alarm.unit': 'Одиниця',
  'event-editor.alarm.relation': 'Коли',
  'event-editor.alarm.unit.minutes': 'хвилин',
  'event-editor.alarm.unit.hours': 'годин',
  'event-editor.alarm.unit.days': 'днів',
  'event-editor.alarm.unit.weeks': 'тижнів',
  'event-editor.alarm.relation.before-start': 'до початку',
  'event-editor.alarm.relation.after-start': 'після початку',
  'event-editor.alarm.relation.before-end': 'до завершення',
  'event-editor.alarm.relation.after-end': 'після завершення',
  'event-editor.alarm.add': 'Додати нагадування',
  'event-editor.alarm.remove': 'Вилучити нагадування {$position :number}',
  'event-editor.conference': 'Посилання на онлайн-зустріч',
  'event-editor.url': 'Вебадреса',
  'event-editor.more': 'Більше полів',
  'event-editor.category': 'Нова категорія',
  'event-editor.category.add': 'Додати',
  'event-editor.category.remove': 'Вилучити категорію {$name}',
  'event-editor.person': 'Запросити',
  'event-editor.person.hint': 'Ім’я або група з ваших контактів чи адреса електронної пошти.',
  'event-editor.person.add': 'Додати',
  'event-editor.person.remove': 'Вилучити {$name}',
  'event-editor.person.role': 'Участь',
  'event-editor.person.answer': 'Відповідь',
  'event-editor.person.group': `.input {$count :number}
.match $count
one {{група, {$count} особа}}
few {{група, {$count} особи}}
* {{група, {$count} осіб}}`,
  'event-editor.person.found': `.input {$count :number}
.match $count
0 {{Нікого не знайдено. Того, кого немає у ваших контактах, можна запросити за повною адресою електронної пошти.}}
one {{Знайдено: {$count}.}}
few {{Знайдено: {$count}.}}
* {{Знайдено: {$count}.}}`,
  'event-editor.person.found.first': 'Знайдено: {$count}; ось перші {$shown}. Введіть більше, щоб знайти решту.',
  'event-editor.person.unknown': 'У ваших контактах немає нікого з таким ім’ям, і це не адреса електронної пошти.',
  'event-editor.person.as': 'Ви запрошуєте як {$address}.',
  'event-editor.person.again': 'Час змінено: дані відповіді стосувалися попереднього, і всіх буде запитано знову.',
  'event-editor.person.busy': 'Зайняті в цей час: {$people}.',
  'event-editor.person.free': 'Вільні в цей час: {$people}.',
  'event-editor.person.not-yours':
    'Організатор цієї події: {$name}. Запрошувати може лише організатор. Якщо це ви, вкажіть свою адресу електронної пошти в налаштуваннях.',
  'event-editor.own-address.missing': 'Для запрошень потрібна ваша адреса електронної пошти, на яку люди відповідатимуть.',
  'event-editor.role.required': 'участь потрібна',
  'event-editor.role.optional': 'необов’язково',
  'event-editor.role.chair': 'веде',
  'event-editor.role.informed': 'до відома',
  'event-editor.busy': 'Показувати мене як',
  'event-editor.busy.busy': 'Час зайнято',
  'event-editor.busy.free': 'Час вільний',
  'event-editor.status.none': 'Не вказано',
  'event-editor.status.CONFIRMED': 'Підтверджено',
  'event-editor.status.TENTATIVE': 'Попередньо',
  'event-editor.status.CANCELLED': 'Скасовано',
  'event-editor.privacy': 'Приватність',
  'event-editor.privacy.PUBLIC': 'Відкрите',
  'event-editor.privacy.PRIVATE': 'Приватне',
  'event-editor.privacy.CONFIDENTIAL': 'Конфіденційне',
  'event-editor.color': 'Колір',
  'event-editor.color.none': 'Як у календаря',
  'event-editor.color.crimson': 'Малиновий',
  'event-editor.color.orange': 'Помаранчевий',
  'event-editor.color.gold': 'Золотий',
  'event-editor.color.green': 'Зелений',
  'event-editor.color.teal': 'Бірюзовий',
  'event-editor.color.skyblue': 'Небесно-блакитний',
  'event-editor.color.royalblue': 'Волошковий',
  'event-editor.color.navy': 'Темно-синій',
  'event-editor.color.purple': 'Фіолетовий',
  'event-editor.color.hotpink': 'Рожевий',
  'event-editor.color.sienna': 'Коричневий',
  'event-editor.color.gray': 'Сірий',
  'event-editor.problem.date': 'Введіть повну дату.',
  'event-editor.problem.time': 'Введіть повний час.',
  'event-editor.problem.number': 'Введіть ціле число, не більше ніж 9999.',
  'event-editor.problem.end': 'Подія завершується раніше, ніж починається.',
  'event-editor.problem.until': 'Повторення завершується раніше, ніж починається подія.',
  'event-editor.error': 'Подію не збережено.',
  'event-editor.error.too-large': 'Подію не збережено: вона більша, ніж приймає цей календар.',
  'event-editor.error.changing': 'Подію не збережено: вона постійно змінюється на сервері. Спробуйте ще раз за мить.',
  'event-editor.error.forbidden': 'Подію не збережено: цьому обліковому запису не дозволено змінювати цей календар або цю подію.',
  'event-editor.error.unauthorized': 'Подію не збережено. Увійдіть знову, а тоді збережіть: ваші зміни не втрачено.',
  'event-editor.error.partial':
    'Повторення, починаючи з цього, збережено, але сервер не повідомив, чи завершив він попередню серію перед ними: деякі можуть бути двічі. Щоб довершити зміну, збережіть ще раз.',
  'event-editor.discard.question': 'Відкинути ваші зміни в цій події?',
  'event-editor.conflict.heading': 'Цю подію змінено деінде',
  'event-editor.conflict.nothing': 'нічого',
  'event-editor.deleted.heading': 'Цю подію видалено деінде',
  'event-editor.gone.heading': 'Цього повторення вже немає',
  'event-editor.gone.explanation':
    'Поки ви редагували, його видалено деінде або змінено повторення події. Збережіть свою версію як окрему подію або відкиньте її.',
  'event-editor.gone.keep': 'Зберегти як нову подію',
  'event-editor.drops.heading': 'Деякі повторення буде втрачено',
  'event-editor.drops.explanation': `.input {$count :number}
.match $count
one {{{$count} повторення змінили окремо, і воно не вписується в нове повторення. Збереження видалить його.}}
few {{{$count} повторення змінили окремо, і вони не вписуються в нове повторення. Збереження видалить їх.}}
* {{{$count} повторень змінили окремо, і вони не вписуються в нове повторення. Збереження видалить їх.}}`,
  'event-editor.drops.confirm': 'Однаково зберегти',

  'alarm.at-start': 'На початку',
  'alarm.before-start': '{$duration} до початку',
  'alarm.after-start': '{$duration} після початку',
  'alarm.at-end': 'Наприкінці',
  'alarm.before-end': '{$duration} до завершення',
  'alarm.after-end': '{$duration} після завершення',

  'recurrence.daily': `.input {$interval :number}
.match $interval
1 {{Щодня}}
one {{Кожен {$interval} день}}
few {{Кожні {$interval} дні}}
* {{Кожні {$interval} днів}}`,
  'recurrence.weekly': `.input {$interval :number}
.match $interval
1 {{Щотижня}}
one {{Кожен {$interval} тиждень}}
few {{Кожні {$interval} тижні}}
* {{Кожні {$interval} тижнів}}`,
  'recurrence.weekly-on': `.input {$interval :number}
.match $interval
1 {{Щотижня: {$days}}}
one {{Кожен {$interval} тиждень: {$days}}}
few {{Кожні {$interval} тижні: {$days}}}
* {{Кожні {$interval} тижнів: {$days}}}`,
  'recurrence.monthly': `.input {$interval :number}
.match $interval
1 {{Щомісяця}}
one {{Кожен {$interval} місяць}}
few {{Кожні {$interval} місяці}}
* {{Кожні {$interval} місяців}}`,
  'recurrence.monthly-day': `.input {$interval :number}
.match $interval
1 {{Щомісяця, {$day :number} числа}}
one {{Кожен {$interval} місяць, {$day :number} числа}}
few {{Кожні {$interval} місяці, {$day :number} числа}}
* {{Кожні {$interval} місяців, {$day :number} числа}}`,
  'recurrence.monthly-last-day': `.input {$interval :number}
.match $interval
1 {{Щомісяця, останнього дня}}
one {{Кожен {$interval} місяць, останнього дня}}
few {{Кожні {$interval} місяці, останнього дня}}
* {{Кожні {$interval} місяців, останнього дня}}`,
  'recurrence.monthly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.input {$weekday :string}
.match $interval $ordinal $weekday
1 1 середа {{Щомісяця: перша {$weekday}}}
1 1 пʼятниця {{Щомісяця: перша {$weekday}}}
1 1 субота {{Щомісяця: перша {$weekday}}}
1 1 неділя {{Щомісяця: перша {$weekday}}}
1 1 * {{Щомісяця: перший {$weekday}}}
1 2 середа {{Щомісяця: друга {$weekday}}}
1 2 пʼятниця {{Щомісяця: друга {$weekday}}}
1 2 субота {{Щомісяця: друга {$weekday}}}
1 2 неділя {{Щомісяця: друга {$weekday}}}
1 2 * {{Щомісяця: другий {$weekday}}}
1 3 середа {{Щомісяця: третя {$weekday}}}
1 3 пʼятниця {{Щомісяця: третя {$weekday}}}
1 3 субота {{Щомісяця: третя {$weekday}}}
1 3 неділя {{Щомісяця: третя {$weekday}}}
1 3 * {{Щомісяця: третій {$weekday}}}
1 4 середа {{Щомісяця: четверта {$weekday}}}
1 4 пʼятниця {{Щомісяця: четверта {$weekday}}}
1 4 субота {{Щомісяця: четверта {$weekday}}}
1 4 неділя {{Щомісяця: четверта {$weekday}}}
1 4 * {{Щомісяця: четвертий {$weekday}}}
1 5 середа {{Щомісяця: п’ята {$weekday}, якщо є}}
1 5 пʼятниця {{Щомісяця: п’ята {$weekday}, якщо є}}
1 5 субота {{Щомісяця: п’ята {$weekday}, якщо є}}
1 5 неділя {{Щомісяця: п’ята {$weekday}, якщо є}}
1 5 * {{Щомісяця: п’ятий {$weekday}, якщо є}}
1 -1 середа {{Щомісяця: остання {$weekday}}}
1 -1 пʼятниця {{Щомісяця: остання {$weekday}}}
1 -1 субота {{Щомісяця: остання {$weekday}}}
1 -1 неділя {{Щомісяця: остання {$weekday}}}
1 -1 * {{Щомісяця: останній {$weekday}}}
one 1 середа {{Кожен {$interval} місяць: перша {$weekday}}}
one 1 пʼятниця {{Кожен {$interval} місяць: перша {$weekday}}}
one 1 субота {{Кожен {$interval} місяць: перша {$weekday}}}
one 1 неділя {{Кожен {$interval} місяць: перша {$weekday}}}
one 1 * {{Кожен {$interval} місяць: перший {$weekday}}}
one 2 середа {{Кожен {$interval} місяць: друга {$weekday}}}
one 2 пʼятниця {{Кожен {$interval} місяць: друга {$weekday}}}
one 2 субота {{Кожен {$interval} місяць: друга {$weekday}}}
one 2 неділя {{Кожен {$interval} місяць: друга {$weekday}}}
one 2 * {{Кожен {$interval} місяць: другий {$weekday}}}
one 3 середа {{Кожен {$interval} місяць: третя {$weekday}}}
one 3 пʼятниця {{Кожен {$interval} місяць: третя {$weekday}}}
one 3 субота {{Кожен {$interval} місяць: третя {$weekday}}}
one 3 неділя {{Кожен {$interval} місяць: третя {$weekday}}}
one 3 * {{Кожен {$interval} місяць: третій {$weekday}}}
one 4 середа {{Кожен {$interval} місяць: четверта {$weekday}}}
one 4 пʼятниця {{Кожен {$interval} місяць: четверта {$weekday}}}
one 4 субота {{Кожен {$interval} місяць: четверта {$weekday}}}
one 4 неділя {{Кожен {$interval} місяць: четверта {$weekday}}}
one 4 * {{Кожен {$interval} місяць: четвертий {$weekday}}}
one 5 середа {{Кожен {$interval} місяць: п’ята {$weekday}, якщо є}}
one 5 пʼятниця {{Кожен {$interval} місяць: п’ята {$weekday}, якщо є}}
one 5 субота {{Кожен {$interval} місяць: п’ята {$weekday}, якщо є}}
one 5 неділя {{Кожен {$interval} місяць: п’ята {$weekday}, якщо є}}
one 5 * {{Кожен {$interval} місяць: п’ятий {$weekday}, якщо є}}
one -1 середа {{Кожен {$interval} місяць: остання {$weekday}}}
one -1 пʼятниця {{Кожен {$interval} місяць: остання {$weekday}}}
one -1 субота {{Кожен {$interval} місяць: остання {$weekday}}}
one -1 неділя {{Кожен {$interval} місяць: остання {$weekday}}}
one -1 * {{Кожен {$interval} місяць: останній {$weekday}}}
one * * {{Кожен {$interval} місяць: {$weekday}}}
few 1 середа {{Кожні {$interval} місяці: перша {$weekday}}}
few 1 пʼятниця {{Кожні {$interval} місяці: перша {$weekday}}}
few 1 субота {{Кожні {$interval} місяці: перша {$weekday}}}
few 1 неділя {{Кожні {$interval} місяці: перша {$weekday}}}
few 1 * {{Кожні {$interval} місяці: перший {$weekday}}}
few 2 середа {{Кожні {$interval} місяці: друга {$weekday}}}
few 2 пʼятниця {{Кожні {$interval} місяці: друга {$weekday}}}
few 2 субота {{Кожні {$interval} місяці: друга {$weekday}}}
few 2 неділя {{Кожні {$interval} місяці: друга {$weekday}}}
few 2 * {{Кожні {$interval} місяці: другий {$weekday}}}
few 3 середа {{Кожні {$interval} місяці: третя {$weekday}}}
few 3 пʼятниця {{Кожні {$interval} місяці: третя {$weekday}}}
few 3 субота {{Кожні {$interval} місяці: третя {$weekday}}}
few 3 неділя {{Кожні {$interval} місяці: третя {$weekday}}}
few 3 * {{Кожні {$interval} місяці: третій {$weekday}}}
few 4 середа {{Кожні {$interval} місяці: четверта {$weekday}}}
few 4 пʼятниця {{Кожні {$interval} місяці: четверта {$weekday}}}
few 4 субота {{Кожні {$interval} місяці: четверта {$weekday}}}
few 4 неділя {{Кожні {$interval} місяці: четверта {$weekday}}}
few 4 * {{Кожні {$interval} місяці: четвертий {$weekday}}}
few 5 середа {{Кожні {$interval} місяці: п’ята {$weekday}, якщо є}}
few 5 пʼятниця {{Кожні {$interval} місяці: п’ята {$weekday}, якщо є}}
few 5 субота {{Кожні {$interval} місяці: п’ята {$weekday}, якщо є}}
few 5 неділя {{Кожні {$interval} місяці: п’ята {$weekday}, якщо є}}
few 5 * {{Кожні {$interval} місяці: п’ятий {$weekday}, якщо є}}
few -1 середа {{Кожні {$interval} місяці: остання {$weekday}}}
few -1 пʼятниця {{Кожні {$interval} місяці: остання {$weekday}}}
few -1 субота {{Кожні {$interval} місяці: остання {$weekday}}}
few -1 неділя {{Кожні {$interval} місяці: остання {$weekday}}}
few -1 * {{Кожні {$interval} місяці: останній {$weekday}}}
few * * {{Кожні {$interval} місяці: {$weekday}}}
* 1 середа {{Кожні {$interval} місяців: перша {$weekday}}}
* 1 пʼятниця {{Кожні {$interval} місяців: перша {$weekday}}}
* 1 субота {{Кожні {$interval} місяців: перша {$weekday}}}
* 1 неділя {{Кожні {$interval} місяців: перша {$weekday}}}
* 1 * {{Кожні {$interval} місяців: перший {$weekday}}}
* 2 середа {{Кожні {$interval} місяців: друга {$weekday}}}
* 2 пʼятниця {{Кожні {$interval} місяців: друга {$weekday}}}
* 2 субота {{Кожні {$interval} місяців: друга {$weekday}}}
* 2 неділя {{Кожні {$interval} місяців: друга {$weekday}}}
* 2 * {{Кожні {$interval} місяців: другий {$weekday}}}
* 3 середа {{Кожні {$interval} місяців: третя {$weekday}}}
* 3 пʼятниця {{Кожні {$interval} місяців: третя {$weekday}}}
* 3 субота {{Кожні {$interval} місяців: третя {$weekday}}}
* 3 неділя {{Кожні {$interval} місяців: третя {$weekday}}}
* 3 * {{Кожні {$interval} місяців: третій {$weekday}}}
* 4 середа {{Кожні {$interval} місяців: четверта {$weekday}}}
* 4 пʼятниця {{Кожні {$interval} місяців: четверта {$weekday}}}
* 4 субота {{Кожні {$interval} місяців: четверта {$weekday}}}
* 4 неділя {{Кожні {$interval} місяців: четверта {$weekday}}}
* 4 * {{Кожні {$interval} місяців: четвертий {$weekday}}}
* 5 середа {{Кожні {$interval} місяців: п’ята {$weekday}, якщо є}}
* 5 пʼятниця {{Кожні {$interval} місяців: п’ята {$weekday}, якщо є}}
* 5 субота {{Кожні {$interval} місяців: п’ята {$weekday}, якщо є}}
* 5 неділя {{Кожні {$interval} місяців: п’ята {$weekday}, якщо є}}
* 5 * {{Кожні {$interval} місяців: п’ятий {$weekday}, якщо є}}
* -1 середа {{Кожні {$interval} місяців: остання {$weekday}}}
* -1 пʼятниця {{Кожні {$interval} місяців: остання {$weekday}}}
* -1 субота {{Кожні {$interval} місяців: остання {$weekday}}}
* -1 неділя {{Кожні {$interval} місяців: остання {$weekday}}}
* -1 * {{Кожні {$interval} місяців: останній {$weekday}}}
* * * {{Кожні {$interval} місяців: {$weekday}}}`,
  'recurrence.yearly': `.input {$interval :number}
.match $interval
1 {{Щороку}}
one {{Кожен {$interval} рік}}
few {{Кожні {$interval} роки}}
* {{Кожні {$interval} років}}`,
  'recurrence.yearly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.input {$weekday :string}
.match $interval $ordinal $weekday
1 1 середа {{Щороку, {$month}: перша {$weekday}}}
1 1 пʼятниця {{Щороку, {$month}: перша {$weekday}}}
1 1 субота {{Щороку, {$month}: перша {$weekday}}}
1 1 неділя {{Щороку, {$month}: перша {$weekday}}}
1 1 * {{Щороку, {$month}: перший {$weekday}}}
1 2 середа {{Щороку, {$month}: друга {$weekday}}}
1 2 пʼятниця {{Щороку, {$month}: друга {$weekday}}}
1 2 субота {{Щороку, {$month}: друга {$weekday}}}
1 2 неділя {{Щороку, {$month}: друга {$weekday}}}
1 2 * {{Щороку, {$month}: другий {$weekday}}}
1 3 середа {{Щороку, {$month}: третя {$weekday}}}
1 3 пʼятниця {{Щороку, {$month}: третя {$weekday}}}
1 3 субота {{Щороку, {$month}: третя {$weekday}}}
1 3 неділя {{Щороку, {$month}: третя {$weekday}}}
1 3 * {{Щороку, {$month}: третій {$weekday}}}
1 4 середа {{Щороку, {$month}: четверта {$weekday}}}
1 4 пʼятниця {{Щороку, {$month}: четверта {$weekday}}}
1 4 субота {{Щороку, {$month}: четверта {$weekday}}}
1 4 неділя {{Щороку, {$month}: четверта {$weekday}}}
1 4 * {{Щороку, {$month}: четвертий {$weekday}}}
1 5 середа {{Щороку, {$month}: п’ята {$weekday}, якщо є}}
1 5 пʼятниця {{Щороку, {$month}: п’ята {$weekday}, якщо є}}
1 5 субота {{Щороку, {$month}: п’ята {$weekday}, якщо є}}
1 5 неділя {{Щороку, {$month}: п’ята {$weekday}, якщо є}}
1 5 * {{Щороку, {$month}: п’ятий {$weekday}, якщо є}}
1 -1 середа {{Щороку, {$month}: остання {$weekday}}}
1 -1 пʼятниця {{Щороку, {$month}: остання {$weekday}}}
1 -1 субота {{Щороку, {$month}: остання {$weekday}}}
1 -1 неділя {{Щороку, {$month}: остання {$weekday}}}
1 -1 * {{Щороку, {$month}: останній {$weekday}}}
one 1 середа {{Кожен {$interval} рік, {$month}: перша {$weekday}}}
one 1 пʼятниця {{Кожен {$interval} рік, {$month}: перша {$weekday}}}
one 1 субота {{Кожен {$interval} рік, {$month}: перша {$weekday}}}
one 1 неділя {{Кожен {$interval} рік, {$month}: перша {$weekday}}}
one 1 * {{Кожен {$interval} рік, {$month}: перший {$weekday}}}
one 2 середа {{Кожен {$interval} рік, {$month}: друга {$weekday}}}
one 2 пʼятниця {{Кожен {$interval} рік, {$month}: друга {$weekday}}}
one 2 субота {{Кожен {$interval} рік, {$month}: друга {$weekday}}}
one 2 неділя {{Кожен {$interval} рік, {$month}: друга {$weekday}}}
one 2 * {{Кожен {$interval} рік, {$month}: другий {$weekday}}}
one 3 середа {{Кожен {$interval} рік, {$month}: третя {$weekday}}}
one 3 пʼятниця {{Кожен {$interval} рік, {$month}: третя {$weekday}}}
one 3 субота {{Кожен {$interval} рік, {$month}: третя {$weekday}}}
one 3 неділя {{Кожен {$interval} рік, {$month}: третя {$weekday}}}
one 3 * {{Кожен {$interval} рік, {$month}: третій {$weekday}}}
one 4 середа {{Кожен {$interval} рік, {$month}: четверта {$weekday}}}
one 4 пʼятниця {{Кожен {$interval} рік, {$month}: четверта {$weekday}}}
one 4 субота {{Кожен {$interval} рік, {$month}: четверта {$weekday}}}
one 4 неділя {{Кожен {$interval} рік, {$month}: четверта {$weekday}}}
one 4 * {{Кожен {$interval} рік, {$month}: четвертий {$weekday}}}
one 5 середа {{Кожен {$interval} рік, {$month}: п’ята {$weekday}, якщо є}}
one 5 пʼятниця {{Кожен {$interval} рік, {$month}: п’ята {$weekday}, якщо є}}
one 5 субота {{Кожен {$interval} рік, {$month}: п’ята {$weekday}, якщо є}}
one 5 неділя {{Кожен {$interval} рік, {$month}: п’ята {$weekday}, якщо є}}
one 5 * {{Кожен {$interval} рік, {$month}: п’ятий {$weekday}, якщо є}}
one -1 середа {{Кожен {$interval} рік, {$month}: остання {$weekday}}}
one -1 пʼятниця {{Кожен {$interval} рік, {$month}: остання {$weekday}}}
one -1 субота {{Кожен {$interval} рік, {$month}: остання {$weekday}}}
one -1 неділя {{Кожен {$interval} рік, {$month}: остання {$weekday}}}
one -1 * {{Кожен {$interval} рік, {$month}: останній {$weekday}}}
one * * {{Кожен {$interval} рік, {$month}: {$weekday}}}
few 1 середа {{Кожні {$interval} роки, {$month}: перша {$weekday}}}
few 1 пʼятниця {{Кожні {$interval} роки, {$month}: перша {$weekday}}}
few 1 субота {{Кожні {$interval} роки, {$month}: перша {$weekday}}}
few 1 неділя {{Кожні {$interval} роки, {$month}: перша {$weekday}}}
few 1 * {{Кожні {$interval} роки, {$month}: перший {$weekday}}}
few 2 середа {{Кожні {$interval} роки, {$month}: друга {$weekday}}}
few 2 пʼятниця {{Кожні {$interval} роки, {$month}: друга {$weekday}}}
few 2 субота {{Кожні {$interval} роки, {$month}: друга {$weekday}}}
few 2 неділя {{Кожні {$interval} роки, {$month}: друга {$weekday}}}
few 2 * {{Кожні {$interval} роки, {$month}: другий {$weekday}}}
few 3 середа {{Кожні {$interval} роки, {$month}: третя {$weekday}}}
few 3 пʼятниця {{Кожні {$interval} роки, {$month}: третя {$weekday}}}
few 3 субота {{Кожні {$interval} роки, {$month}: третя {$weekday}}}
few 3 неділя {{Кожні {$interval} роки, {$month}: третя {$weekday}}}
few 3 * {{Кожні {$interval} роки, {$month}: третій {$weekday}}}
few 4 середа {{Кожні {$interval} роки, {$month}: четверта {$weekday}}}
few 4 пʼятниця {{Кожні {$interval} роки, {$month}: четверта {$weekday}}}
few 4 субота {{Кожні {$interval} роки, {$month}: четверта {$weekday}}}
few 4 неділя {{Кожні {$interval} роки, {$month}: четверта {$weekday}}}
few 4 * {{Кожні {$interval} роки, {$month}: четвертий {$weekday}}}
few 5 середа {{Кожні {$interval} роки, {$month}: п’ята {$weekday}, якщо є}}
few 5 пʼятниця {{Кожні {$interval} роки, {$month}: п’ята {$weekday}, якщо є}}
few 5 субота {{Кожні {$interval} роки, {$month}: п’ята {$weekday}, якщо є}}
few 5 неділя {{Кожні {$interval} роки, {$month}: п’ята {$weekday}, якщо є}}
few 5 * {{Кожні {$interval} роки, {$month}: п’ятий {$weekday}, якщо є}}
few -1 середа {{Кожні {$interval} роки, {$month}: остання {$weekday}}}
few -1 пʼятниця {{Кожні {$interval} роки, {$month}: остання {$weekday}}}
few -1 субота {{Кожні {$interval} роки, {$month}: остання {$weekday}}}
few -1 неділя {{Кожні {$interval} роки, {$month}: остання {$weekday}}}
few -1 * {{Кожні {$interval} роки, {$month}: останній {$weekday}}}
few * * {{Кожні {$interval} роки, {$month}: {$weekday}}}
* 1 середа {{Кожні {$interval} років, {$month}: перша {$weekday}}}
* 1 пʼятниця {{Кожні {$interval} років, {$month}: перша {$weekday}}}
* 1 субота {{Кожні {$interval} років, {$month}: перша {$weekday}}}
* 1 неділя {{Кожні {$interval} років, {$month}: перша {$weekday}}}
* 1 * {{Кожні {$interval} років, {$month}: перший {$weekday}}}
* 2 середа {{Кожні {$interval} років, {$month}: друга {$weekday}}}
* 2 пʼятниця {{Кожні {$interval} років, {$month}: друга {$weekday}}}
* 2 субота {{Кожні {$interval} років, {$month}: друга {$weekday}}}
* 2 неділя {{Кожні {$interval} років, {$month}: друга {$weekday}}}
* 2 * {{Кожні {$interval} років, {$month}: другий {$weekday}}}
* 3 середа {{Кожні {$interval} років, {$month}: третя {$weekday}}}
* 3 пʼятниця {{Кожні {$interval} років, {$month}: третя {$weekday}}}
* 3 субота {{Кожні {$interval} років, {$month}: третя {$weekday}}}
* 3 неділя {{Кожні {$interval} років, {$month}: третя {$weekday}}}
* 3 * {{Кожні {$interval} років, {$month}: третій {$weekday}}}
* 4 середа {{Кожні {$interval} років, {$month}: четверта {$weekday}}}
* 4 пʼятниця {{Кожні {$interval} років, {$month}: четверта {$weekday}}}
* 4 субота {{Кожні {$interval} років, {$month}: четверта {$weekday}}}
* 4 неділя {{Кожні {$interval} років, {$month}: четверта {$weekday}}}
* 4 * {{Кожні {$interval} років, {$month}: четвертий {$weekday}}}
* 5 середа {{Кожні {$interval} років, {$month}: п’ята {$weekday}, якщо є}}
* 5 пʼятниця {{Кожні {$interval} років, {$month}: п’ята {$weekday}, якщо є}}
* 5 субота {{Кожні {$interval} років, {$month}: п’ята {$weekday}, якщо є}}
* 5 неділя {{Кожні {$interval} років, {$month}: п’ята {$weekday}, якщо є}}
* 5 * {{Кожні {$interval} років, {$month}: п’ятий {$weekday}, якщо є}}
* -1 середа {{Кожні {$interval} років, {$month}: остання {$weekday}}}
* -1 пʼятниця {{Кожні {$interval} років, {$month}: остання {$weekday}}}
* -1 субота {{Кожні {$interval} років, {$month}: остання {$weekday}}}
* -1 неділя {{Кожні {$interval} років, {$month}: остання {$weekday}}}
* -1 * {{Кожні {$interval} років, {$month}: останній {$weekday}}}
* * * {{Кожні {$interval} років, {$month}: {$weekday}}}`,
  'recurrence.other': 'Власне правило: дати є в календарі',
  'recurrence.until': 'До {$date}',
  'recurrence.times': `.input {$count :number}
.match $count
one {{{$count} раз}}
few {{{$count} рази}}
* {{{$count} разів}}`,

  'contacts.search': 'Шукати контакти',
  'contacts.group': 'Група',
  'contacts.group.all': 'Усі контакти',
  'contacts.group.hint': 'Показати лише членів однієї групи',
  'contacts.group.option': '{$name} ({$size :number})',
  'contacts.options': 'Параметри показу',
  'contacts.name-order': 'Показ імен',
  'contacts.name-order.formatted': 'Як записано в контакті',
  'contacts.name-order.given-first': 'Спершу ім’я',
  'contacts.name-order.family-first': 'Спершу прізвище',
  'contacts.sort-by': 'Упорядкувати за',
  'contacts.sort-by.family': 'Прізвище',
  'contacts.sort-by.given': 'Ім’я',
  'contacts.sort-by.display': 'Показуване ім’я',
  'contacts.group-by-company': 'Групувати за компанією',
  'contacts.back': 'Назад до списку',
  'contacts.new': 'Новий контакт',
  'contacts.new.address-book': 'Адресна книга нового контакту',
  'contacts.edit': 'Редагувати',
  'contacts.delete': 'Видалити',
  'contacts.export': 'Експортувати',
  'contacts.export.hint': 'Зберегти цей контакт у файл',
  'contacts.export-list': 'Експортувати ці контакти',
  'contacts.export-list.hint': 'Зберегти контакти цього списку у файл',
  'contacts.duplicates': 'Дублікати…',
  'contacts.duplicates.hint': 'Знайти контакти, які є двічі, щоб об’єднати їх',
  'contacts.delete.question':
    'Видалити {$name} з книги {$book}? Контакт буде видалено на сервері, для всіх пристроїв і програм, які користуються цією адресною книгою.',
  'contacts.delete.confirm': 'Видалити',
  'contacts.delete.cancel': 'Залишити',
  'contacts.delete.changed': 'Цей контакт тим часом змінено деінде, тож нічого не видалено. Перевірте його, а тоді видаліть ще раз, якщо й досі цього хочете.',
  'contacts.deleted': '{$name} видалено.',
  'contacts.move': 'Перемістити до…',
  'contacts.move.hint': 'Перемістити цей контакт до іншої адресної книги',
  'contacts.move.question':
    'Перемістити {$name} з книги {$book} до іншої? Переміщення відбувається на сервері, для всіх пристроїв і програм, які користуються цими адресними книгами.',
  'contacts.move.target': 'Адресна книга',
  'contacts.move.groups': `.input {$count :number}
.match $count
1 {{Він залишить групу {$groups}, яка належить до {$book}.}}
one {{Він залишить групи {$groups}, які належать до {$book}.}}
few {{Він залишить групи {$groups}, які належать до {$book}.}}
* {{Він залишить групи {$groups}, які належать до {$book}.}}`,
  'contacts.move.confirm': 'Перемістити',
  'contacts.move.cancel': 'Залишити тут',
  'contacts.move.changed': 'Цей контакт тим часом змінено деінде, тож нічого не переміщено. Перевірте його, а тоді перемістіть ще раз, якщо й досі цього хочете.',
  'contacts.move.gone': 'Цей контакт тим часом видалено деінде: не було чого переміщувати.',
  'contacts.move.copied': '{$name} скопійовано до {$target}, але не вдалося вилучити з {$book}: тепер контакт є в обох адресних книгах.',
  'contacts.move.refused': '{$target} відхиляє цей контакт, можливо, тому, що він там уже є. Нічого не переміщено.',
  'contacts.groups': 'Групи…',
  'contacts.groups.hint': 'Групи, до яких належить цей контакт',
  'contacts.new-event.hint': 'Запросити цей контакт на нову подію',
  'contacts.groups.heading': 'Групи: {$name}',
  'contacts.groups.none': 'Груп ще немає.',
  'contacts.groups.new': 'Нова група',
  'contacts.groups.save': 'Зберегти',
  'contacts.groups.cancel': 'Скасувати',
  'contacts.groups.saved': 'Групи контакту {$name} збережено.',
  'contacts.groups.remove': 'Вилучити з групи {$group}',
  'contacts.groups.removed': '{$name} вилучено з групи {$group}.',
  'contacts.gone': 'Цей контакт тим часом видалено деінде.',
  'contacts.moved': '{$name} переміщено до {$book}.',
  'contacts.moved.hidden': '{$name} переміщено до книги {$book}, яку не показано в списку.',
  'contacts.several': 'Вибрати кілька контактів',
  'contacts.several.count': 'Вибрано: {$count :number}',
  'contacts.several.all': 'Вибрати всі',
  'contacts.several.end': 'Завершити вибір',
  'contacts.several.none': 'Позначте контакти у списку: тоді тут з’явиться те, що з ними можна зробити.',
  'contacts.several.read-only': 'В адресній книзі лише для читання, тож їх можна тільки експортувати: {$count :number}',
  'contacts.several.delete': 'Видалити вибрані контакти ({$count :number})? Їх буде видалено на сервері, для всіх пристроїв і програм, які користуються їхньою адресною книгою.',
  'contacts.several.move': 'Перемістити вибрані контакти ({$count :number}) до іншої адресної книги. Їх буде переміщено на сервері, для всіх пристроїв і програм, які користуються цими адресними книгами.',
  'contacts.several.move.groups': 'Вони залишать ці групи, що належать до їхньої теперішньої адресної книги: {$groups}',
  'contacts.several.groups': 'Групи вибраних контактів ({$count :number})',
  'contacts.several.deleted': 'Видалено контактів: {$count :number}',
  'contacts.several.moved': 'Переміщено контактів до {$book}: {$count :number}',
  'contacts.several.saved': 'Контакти, групи яких збережено: {$count :number}',
  'contacts.several.left': 'Не виконано, і досі вибрано:',
  'contacts.several.left.changed': 'Тим часом змінені деінде: {$names}',
  'contacts.several.left.missing': 'Їх уже немає: {$names}',
  'contacts.several.left.read-only': 'В адресній книзі лише для читання: {$names}',
  'contacts.several.left.stale': 'Знову зчитуються із сервера, спробуйте за мить: {$names}',
  'contacts.several.left.copied': 'Скопійовані, але не вилучені з попередньої адресної книги: {$names}',
  'contacts.several.left.refused': 'Відхилені сервером: {$names}',
  'contacts.several.untried': 'Не випробувано: {$count :number}',
  'contacts.saved': 'Збережено.',
  'contacts.saved.merged': 'Збережено. Зміни, внесені тим часом деінде, об’єднано з вашими.',
  'contacts.saved.stale': 'Збережено. Контакт буде знову прочитано із сервера.',

  'duplicates.question': 'Це та сама людина?',
  'duplicates.position': 'Пара {$at :number} із {$count :number}',
  'duplicates.reason.card': 'Копії одного контакту',
  'duplicates.reason.name': 'Те саме ім’я: {$text}',
  'duplicates.reason.email': 'Та сама адреса електронної пошти: {$text}',
  'duplicates.reason.phone': 'Той самий номер телефону: {$text}',
  'duplicates.merge': 'Об’єднати…',
  'duplicates.distinct': 'Це різні люди',
  'duplicates.distinct.done': 'Цю пару більше не буде запропоновано.',
  'duplicates.previous': 'Попередня пара',
  'duplicates.next': 'Наступна пара',
  'duplicates.none': 'Жодні два контакти не схожі на ту саму людину.',
  'duplicates.none.scope': 'Пошук охоплює лише показані адресні книги, які ви можете змінювати.',
  'duplicates.set-aside': `.input {$count :number}
.match $count
1 {{Одну пару відкладено як двох різних людей.}}
one {{{$count} пару відкладено як різних людей.}}
few {{{$count} пари відкладено як різних людей.}}
* {{{$count} пар відкладено як різних людей.}}`,
  'duplicates.propose-again': 'Запропонувати знову',
  'duplicates.merge.heading': 'Об’єднати два контакти в один',
  'duplicates.merge.explanation':
    'Залишиться один контакт з усім, що є в обох. Інший буде видалено на сервері, для всіх пристроїв і програм, які користуються його адресною книгою.',
  'duplicates.merge.book': 'Адресна книга контакту, що залишиться',
  'duplicates.merge.lost': 'Зникне разом із видаленим контактом, бо той, що залишиться, не може цього вмістити: {$properties}.',
  'duplicates.merge.preview': 'Контакт після об’єднання',
  'duplicates.merge.confirm': 'Об’єднати',
  'duplicates.merge.cancel': 'Скасувати',
  'duplicates.merged': 'Із двох контактів тепер один: {$name}.',
  'duplicates.changed':
    'Один із двох тим часом змінено або видалено деінде, тож нічого не об’єднано. Перевірте їх, а тоді об’єднайте ще раз, якщо й досі цього хочете.',
  'duplicates.both': 'Об’єднаний контакт збережено, але інший не вдалося видалити: є обидва. Щоб довершити, об’єднайте їх ще раз.',
  'duplicates.both.changed':
    'Об’єднаний контакт збережено, але інший тим часом змінено деінде, тож його не видалено. Перевірте обидва, а тоді об’єднайте їх ще раз.',

  'editor.heading.new': 'Новий контакт',
  'editor.heading.edit': 'Редагувати {$name}',
  'editor.loading': 'Завантаження контакту…',
  'editor.refused.missing': 'Цього контакту вже немає в адресній книзі.',
  'editor.refused.read-only': 'Ця адресна книга лише для читання.',
  'editor.refused.stale': 'Цей контакт знову читають із сервера. Спробуйте ще раз за мить.',
  'editor.refused.unreadable': 'Цей контакт не можна прочитати, тож його не можна редагувати.',
  'editor.refused.version': 'Цей контакт записано у версії vCard, яку ця програма не редагує.',
  'editor.section.name': 'Ім’я',
  'editor.section.work': 'Робота',
  'editor.section.photo': 'Фото',
  'editor.photo.choose': 'Вибрати фото…',
  'editor.photo.replace': 'Замінити фото…',
  'editor.photo.remove': 'Вилучити фото',
  'editor.photo.unreadable': 'Не вдалося прочитати цей файл як зображення.',
  'editor.photo.heading': 'Кадрувати фото',
  'editor.photo.frame': 'Фото таким, яким його буде збережено',
  'editor.photo.help': 'Щоб вибрати кадр, перетягніть зображення або перемістіть його клавішами зі стрілками. Масштаб змінюють повзунком або клавішами + та -.',
  'editor.photo.zoom': 'Масштаб',
  'editor.photo.use': 'Використати це фото',
  'editor.given': 'Ім’я',
  'editor.additional': 'По батькові та інші імена',
  'editor.family': 'Прізвище',
  'editor.prefix': 'Префікс',
  'editor.suffix': 'Суфікс',
  'editor.formatted': 'Показуване ім’я',
  'editor.formatted.hint': 'Повторює ім’я вище, якщо ви його не зміните; якщо порожнє, утворюється з імені, організації або адреси електронної пошти.',
  'editor.more-names': 'Більше полів імені',
  'editor.nickname': 'Прізвиська, через кому',
  'editor.phonetic-given': 'Ім’я, як вимовляється',
  'editor.phonetic-family': 'Прізвище, як вимовляється',
  'editor.organisation': 'Організація',
  'editor.department': 'Відділ',
  'editor.job-title': 'Посада',
  'editor.role': 'Роль',
  'editor.label': 'Позначка',
  'editor.label.none': 'Без позначки',
  'editor.label.custom': 'Власна позначка…',
  'editor.label.custom-text': 'Власна позначка',
  'editor.preferred': 'Основне',
  'editor.remove': 'Вилучити',
  'editor.remove.label': 'Вилучити: {$what} {$position :number}',
  'editor.value.phone': 'Номер',
  'editor.value.email': 'Адреса електронної пошти',
  'editor.value.url': 'Вебадреса',
  'editor.value.messaging': 'Адреса для повідомлень',
  'editor.value.related': 'Ім’я',
  'editor.date.day': 'День',
  'editor.date.month': 'Місяць',
  'editor.date.year': 'Рік, якщо відомий',
  'editor.date.as-written': 'Записано як «{$value}».',
  'editor.date.incomplete': 'Вкажіть день і місяць. Рік має чотири цифри або залишається порожнім.',
  'editor.date.impossible': 'У цьому місяці немає такого дня.',
  'editor.value.note': 'Нотатка',
  'editor.street': 'Вулиця',
  'editor.locality': 'Місто',
  'editor.region': 'Область',
  'editor.postal-code': 'Поштовий індекс',
  'editor.country': 'Країна',
  'editor.categories': 'Категорії, через кому',
  'editor.add.phone': 'Додати номер телефону',
  'editor.add.email': 'Додати адресу електронної пошти',
  'editor.add.address': 'Додати адресу',
  'editor.add.url': 'Додати вебадресу',
  'editor.add.messaging': 'Додати адресу для повідомлень',
  'editor.add.related': 'Додати пов’язану особу',
  'editor.add.date': 'Додати дату',
  'editor.save': 'Зберегти',
  'editor.cancel': 'Скасувати',
  'editor.saving': 'Збереження…',
  'editor.error': 'Контакт не збережено.',
  'editor.error.too-large': 'Контакт більший, ніж приймає ця адресна книга.',
  'editor.error.changing': 'Контакт постійно змінюється на сервері. Спробуйте ще раз за мить.',
  'editor.error.forbidden': 'Цьому обліковому запису не дозволено змінювати цю адресну книгу.',
  'editor.error.unauthorized': 'Увійдіть знову, а тоді збережіть: ваші зміни не втрачено.',
  'editor.discard.question': 'Відкинути ваші зміни в цьому контакті?',
  'editor.discard.confirm': 'Відкинути зміни',
  'editor.discard.keep': 'Продовжити редагування',

  'conflict.heading': 'Цей контакт змінено деінде',
  'conflict.explanation': 'Відколи ви почали, ці поля змінено і тут, і деінде. Для кожного виберіть, що залишити.',
  'conflict.again': 'Поки ви вибирали, ці поля змінено деінде ще раз. Ще нічого не збережено: виберіть знову.',
  'conflict.kept': `.input {$count :number}
.match $count
0 {{Зміни, внесені деінде в інших полях, збережено.}}
1 {{Вашу іншу зміну та зміни, внесені деінде в інших полях, збережено.}}
one {{{$count} вашу іншу зміну та зміни, внесені деінде в інших полях, збережено.}}
few {{{$count} ваші інші зміни та зміни, внесені деінде в інших полях, збережено.}}
* {{{$count} ваших інших змін та зміни, внесені деінде в інших полях, збережено.}}`,
  'conflict.field': '{$field}',
  'conflict.mine': 'Ваше: {$value}',
  'conflict.theirs': 'Деінде: {$value}',
  'conflict.both': 'Залишити обидва',
  'conflict.removed': 'вилучено',
  'conflict.photo': 'фото',
  'conflict.save': 'Зберегти з цим вибором',
  'conflict.cancel': 'Назад до редагування',
  'conflict.recreate.heading': 'Цей контакт видалено деінде',
  'conflict.recreate.explanation': 'Його видалено, поки ви редагували. Створіть його знову зі своїми змінами або відкиньте їх.',
  'conflict.recreate': 'Створити знову',
  'conflict.discard': 'Відкинути мої зміни',

  'contact-list.label': 'Контакти',
  'contact-list.loading': 'Завантаження контактів…',
  'contact-list.count': `.input {$count :number}
.match $count
one {{{$count} контакт}}
few {{{$count} контакти}}
* {{{$count} контактів}}`,
  'contact-list.filtered': `.input {$total :number}
.match $total
one {{{$count :number} із {$total} контакту}}
few {{{$count :number} із {$total} контактів}}
* {{{$count :number} із {$total} контактів}}`,
  'contact-list.none': 'У показаних адресних книгах немає контактів.',
  'contact-list.no-match': 'Жоден контакт не відповідає.',
  'contact-list.no-name': 'Без імені',
  'contact-list.unreadable': 'Нечитабельний контакт',
  'contact-list.no-company': 'Без компанії',
  'contact-list.address-book': 'У {$name}',

  'contact-view.empty': 'Виберіть контакт, щоб побачити його тут.',
  'contact-view.loading': 'Завантаження…',
  'contact-view.missing': 'Цього контакту вже немає в показаних адресних книгах.',
  'contact-view.unreadable': 'Цей контакт не можна прочитати: його дані не є правильною карткою vCard.',
  'contact-view.photo': 'Фото: {$name}',
  'contact-view.photo.external': 'Фото, що зберігається деінде, не завантажено: {$url}',
  'contact-view.photo.unsupported': 'Фото у форматі, якого ця програма не показує.',
  'contact-view.address-book': 'Адресна книга: {$name}',
  'contact-view.company': 'Компанія',
  'contact-view.phonetic': 'Вимова: {$name}',
  'contact-view.nicknames': 'Також відомо як {$names}',
  'contact-view.preferred': 'основне',
  'contact-view.binary': 'Дані не показано',
  'contact-view.map': 'Карта',
  'contact-view.map.label': 'Карта: {$place}',
  'contact-view.gender': 'Стать',
  'contact-view.gender.M': 'Чоловіча',
  'contact-view.gender.F': 'Жіноча',
  'contact-view.gender.O': 'Інша',
  'contact-view.gender.N': 'Немає або не застосовується',
  'contact-view.gender.U': 'Невідома',
  'contact-view.section.phone': 'Телефон',
  'contact-view.section.email': 'Електронна пошта',
  'contact-view.section.address': 'Адреси',
  'contact-view.section.url': 'Сайти',
  'contact-view.section.messaging': 'Повідомлення',
  'contact-view.section.related': 'Пов’язані особи',
  'contact-view.section.date': 'Дати',
  'contact-view.section.geo': 'Розташування',
  'contact-view.section.note': 'Нотатки',
  'contact-view.section.other': 'Інше',
  'contact-view.section.categories': 'Категорії',
  'contact-view.section.groups': 'Групи',
  'contact-view.section.events': 'Події',
  'contact-view.events.limit': 'У показаних календарях',
  'contact-view.events.none': 'Немає подій із цією особою в показаних календарях.',
  'contact-view.events.all': 'Усі події',

  'label.home': 'домашній',
  'label.work': 'робочий',
  'label.mobile': 'мобільний',
  'label.iphone': 'iPhone',
  'label.main': 'основний',
  'label.fax': 'факс',
  'label.home-fax': 'домашній факс',
  'label.work-fax': 'робочий факс',
  'label.other-fax': 'інший факс',
  'label.pager': 'пейджер',
  'label.voice': 'голос',
  'label.text': 'текстові повідомлення',
  'label.textphone': 'текстовий телефон',
  'label.video': 'відео',
  'label.car': 'автомобіль',
  'label.other': 'інше',
  'label.homepage': 'домашня сторінка',
  'label.blog': 'блог',
  'label.social': 'профіль у соцмережі',
  'label.key': 'відкритий ключ',
  'label.source': 'джерело цієї картки',
  'label.free-busy': 'вільний або зайнятий час',
  'label.calendar': 'календар',
  'label.calendar-request': 'запити на зустріч',
  'label.directory': 'каталог',
  'label.contact': 'сторінка для зв’язку',
  'label.school': 'навчання',
  'label.spouse': 'чоловік або дружина',
  'label.partner': 'партнер або партнерка',
  'label.child': 'дитина',
  'label.parent': 'хтось із батьків',
  'label.father': 'батько',
  'label.mother': 'мати',
  'label.sibling': 'брат або сестра',
  'label.brother': 'брат',
  'label.sister': 'сестра',
  'label.kin': 'родич або родичка',
  'label.friend': 'друг або подруга',
  'label.acquaintance': 'знайома особа',
  'label.colleague': 'колега',
  'label.neighbour': 'сусід або сусідка',
  'label.assistant': 'асистент або асистентка',
  'label.manager': 'керівник або керівниця',
  'label.emergency': 'контакт для надзвичайних ситуацій',
  'label.agent': 'представник',
  'label.birthday': 'день народження',
  'label.anniversary': 'річниця',
  'label.death': 'дата смерті',

  'property.tel': 'телефон',
  'property.email': 'електронна пошта',
  'property.adr': 'адреса',
  'property.url': 'вебсторінка',
  'property.impp': 'повідомлення',
  'property.note': 'нотатка',
  'property.fn': 'ім’я',
  'property.n': 'ім’я',
  'property.org': 'організація',
  'property.label': 'адресна наліпка',
  'property.lang': 'мова',
  'property.tz': 'часовий пояс',
  'property.geo': 'розташування',
  'property.kind': 'вид',
  'property.birthplace': 'місце народження',
  'property.deathplace': 'місце смерті',
  'property.expertise': 'фах',
  'property.hobby': 'хобі',
  'property.interest': 'зацікавлення',
  'property.mailer': 'поштова програма',
  'property.sound': 'звук',
  'property.key': 'відкритий ключ',
  'property.maiden-name': 'дівоче прізвище',
  'property.date': 'дата',
  'property.related': 'пов’язане',

  'browser.outdated': 'Цей браузер надто старий, тож програма не може запуститися.',
  'browser.outdated.advice': 'Оновіть його. Програмі потрібен Firefox {$firefox}, Chrome або Edge {$chromium}, Safari {$safari} чи новіша версія.',
  'browser.missing': 'Цьому браузеру бракує:',
  'config.failed': 'Цей сайт налаштовано неправильно, тож програма не може запуститися.',
  'config.failed.advice': 'Повідомте адміністратора цього сайту; подробиці нижче йому допоможуть.',
  'config.unreachable': 'Не вдалося завантажити файл конфігурації {$url}: запит не виконано.',
  'config.status': 'Не вдалося завантажити файл конфігурації {$url}: сервер відповів станом HTTP {$status}.',
  'config.not-json': 'Файл конфігурації {$url} не є правильним JSON.',
  'config.invalid': 'Файл конфігурації {$url} містить помилки:',
  'config.problem.missing': '{$path}: цей параметр обов’язковий.',
  'config.problem.unknown': '{$path}: невідомий параметр; перевірте написання.',
  'config.problem.not-object': '{$path}: очікувався об’єкт.',
  'config.problem.not-string': '{$path}: очікувався рядок.',
  'config.problem.empty': '{$path}: не може бути порожнім.',
  'config.problem.not-url': '{$path}: неправильна URL-адреса.',
  'config.problem.not-http-url': '{$path}: має бути URL-адресою http або https.',
  'config.problem.insecure': '{$path}: має використовувати https; звичайний http дозволено лише для localhost.',
  'config.problem.credentials': '{$path}: не може містити імені користувача або пароля.',
  'config.problem.mode': '{$path}: очікувалося "pinned" або "open".',
  'config.problem.servers': '{$path}: очікувалося "any" або список дозволених серверів.',
  'config.problem.not-origin': '{$path}: очікувалася адреса сервера без шляху, наприклад https://dav.example.org.',
  'config.problem.locale': '{$path}: неправильний мовний тег.',
  'config.problem.time-zone': '{$path}: часовий пояс, невідомий цьому браузеру.',
  'config.problem.map-address': '{$path}: має бути абсолютною URL-адресою http або https, яка містить заповнювач query.',
  'config.problem.map-coordinates': '{$path}: має бути абсолютною URL-адресою http або https, яка містить заповнювачі latitude і longitude.',
  'config.problem.not-count': '{$path}: має бути цілим числом, не меншим за 1.',
};
