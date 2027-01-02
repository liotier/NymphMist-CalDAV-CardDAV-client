// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Translation } from './languages.js';

/**
 * The Persian catalogue, written from right to left. It addresses the reader
 * as "شما", and says what was done in the passive. The language keeps the
 * noun in the singular after a number. Its marks are its own ("،", "؛", "؟")
 * and take no space before them; parts of one word are held together by a
 * zero-width non-joiner (R-UX-24).
 *
 * It is complete: a message that the English catalogue gains and that this
 * one lacks does not compile. Loaded on demand (ADR 0015).
 */
export const fa: Translation = {
  'common.details': 'جزئیات',
  'common.working': 'در حال انجام…',
  'common.undo': 'برگرداندن',
  'common.undone': 'تغییر برگردانده شد.',
  'common.undo.changed': 'در این میان تغییر دیگری در جای دیگری داده شده است، پس چیزی برگردانده نشد.',
  'common.undo.partly': 'همه چیز برگردانده نشد: در این میان بخشی از آن در جای دیگری تغییر کرده است و آن بخش دست‌نخورده ماند.',

  'source-link.label': 'کد منبع',
  'accessibility-link.label': 'دسترس‌پذیری',

  'shell.signed-in-as': 'کاربر: {$user}',
  'shell.signed-in-as-on': 'کاربر: {$user}، کارساز: {$server}',
  'shell.sign-out': 'خروج',
  'shell.sections': 'بخش‌ها',
  'shell.section.calendar': 'تقویم',
  'shell.section.contacts': 'مخاطبان',
  'shell.preferences': 'ترجیحات…',
  'shell.shortcuts': 'میان‌برهای صفحه‌کلید…',
  'shell.forget': 'فراموش کردن داده‌ها در این مرورگر',
  'shell.forget.hint':
    'تقویم‌ها و مخاطبان نگهداری‌شده در این مرورگر را پاک می‌کند و از همهٔ زبانه‌های این برنامه خارج می‌شود. برای رایانهٔ مشترک توصیه می‌شود.',
  'shell.forget.done': 'داده‌های نگهداری‌شده در این مرورگر پاک شد.',
  'shell.forget.failed': 'داده‌های نگهداری‌شده در این مرورگر پاک نشد.',
  'shell.failed': 'برنامه نتوانست آغاز شود.',
  'shell.failed.advice': 'صفحه را دوباره بارگیری کنید؛ اگر مشکل ادامه یافت، به مدیر این وبگاه خبر دهید.',

  'sign-in.heading': 'ورود',
  'sign-in.username': 'نام کاربری',
  'sign-in.password': 'گذرواژه',
  'sign-in.advanced': 'پیشرفته',
  'sign-in.start-url': 'نشانی حساب شما یا یک مجموعه',
  'sign-in.start-url.hint': 'تنها هنگامی لازم است که خدمتی پیدا نشود: نشانی‌ای که مدیر به شما داده است، مانند /dav/alice/.',
  'sign-in.submit': 'ورود',
  'sign-in.progress': 'در حال ورود…',
  'sign-in.colon': 'نام کاربری نمی‌تواند دونقطه (:) داشته باشد.',
  'sign-in.start-url.invalid': 'این نشانی روی کارساز این برنامه نیست: {$origin}.',
  'sign-in.server': 'کارساز یا نشانی رایانامه',
  'sign-in.server.hint': 'مانند dav.example.org. نام کاربری و گذرواژهٔ شما تنها به این کارساز فرستاده می‌شود.',
  'sign-in.server.hint.listed': 'یکی از این‌ها: {$servers}. نام کاربری و گذرواژهٔ شما تنها به این کارساز فرستاده می‌شود.',
  'sign-in.server.invalid': 'این نه نشانی کارساز است و نه نشانی رایانامه.',
  'sign-in.server.insecure': 'نشانی باید با https آغاز شود: گذرواژه هرگز بدون رمزنگاری فرستاده نمی‌شود.',
  'sign-in.server.not-allowed': 'این برنامه را نمی‌توان با این کارساز به کار برد.',
  'sign-in.server.moved': 'این کارساز می‌گوید تقویم‌ها و مخاطبانش روی کارساز دیگری است: {$server}. نام کاربری و گذرواژهٔ شما به آنجا فرستاده نشده است.',
  'sign-in.server.moved.advice': 'تنها اگر آن کارساز را می‌شناسید ادامه دهید.',
  'sign-in.server.moved.continue': 'ادامه با {$server}',

  'reauth.heading': 'ورود دوباره',
  'reauth.explanation': 'کارساز دیگر گذرواژهٔ شما را نمی‌پذیرد. برای ادامه دوباره آن را بنویسید؛ چیزی در این صفحه از دست نمی‌رود.',
  'reauth.submit': 'ادامه',
  'reauth.progress': 'در حال بررسی…',

  'diagnosis.unauthorized': 'نام کاربری یا گذرواژه نادرست است.',
  'diagnosis.unauthorized.advice': 'آن‌ها را بررسی کنید و دوباره بکوشید.',
  'diagnosis.forbidden': 'این حساب اجازهٔ استفاده از این کارساز را ندارد.',
  'diagnosis.forbidden.advice': 'از مدیر کارساز بخواهید به آن دسترسی بدهد.',
  'diagnosis.forbidden.explanation': 'پاسخ کارساز 403 Forbidden بود: مجوزهای حساب را روی کارساز بررسی کنید.',
  'diagnosis.cors': 'کارساز در دسترس است، اما درخواست‌های این برنامه را رد می‌کند.',
  'diagnosis.cors.advice': 'به مدیر این وبگاه خبر دهید.',
  'diagnosis.cors.advice.open': 'مدیر آن کارساز باید اجازه دهد.',
  'diagnosis.cors.explanation': 'مرورگر پاسخ را مسدود کرد: کارساز DAV باید سرایندهای CORS را بفرستد که مبدأ این برنامه را مجاز می‌کند (مشخصات، بخش 8.3).',
  'diagnosis.network': 'به کارساز نمی‌توان دسترسی یافت.',
  'diagnosis.network.advice': 'اتصال شبکه را بررسی کنید و دوباره بکوشید.',
  'diagnosis.network.advice.open': 'نشانی و اتصال شبکه را بررسی کنید و دوباره بکوشید.',
  'diagnosis.network.explanation': 'مشکلی در شبکه، DNS یا گواهی: مرورگرها آن‌ها را از هم جدا نمی‌کنند.',
  'diagnosis.timeout': 'کارساز به‌موقع پاسخ نداد.',
  'diagnosis.timeout.advice': 'اندکی بعد دوباره بکوشید.',
  'diagnosis.timeout.explanation': 'درخواست پس از پایان مهلت رها شد.',
  'diagnosis.no-service': 'در این نشانی خدمت تقویم یا مخاطبان پیدا نشد.',
  'diagnosis.no-service.advice': 'به مدیر این وبگاه خبر دهید، یا نشانی حساب خود را در «پیشرفته» بنویسید.',
  'diagnosis.no-service.advice.open': 'نشانی را بررسی کنید، یا نشانی کامل حساب خود را همان‌گونه که مدیر آن کارساز می‌گوید بنویسید.',
  'diagnosis.no-service.explanation': 'هیچ principal پیدا نشد: پاسخ کارساز 404 یا 405 بود، یا multistatus بدون current-user-principal.',
  'diagnosis.unexpected': 'پاسخ کارساز نامنتظره بود.',
  'diagnosis.unexpected.advice': 'به مدیر این وبگاه خبر دهید.',
  'diagnosis.unexpected.explanation': 'پاسخ XML نیست، یا multistatus مورد نیاز WebDAV نیست.',
  'diagnosis.server-error': 'کارساز هنگام پاسخ دادن با خطا روبه‌رو شد.',
  'diagnosis.server-error.advice': 'بعداً دوباره بکوشید؛ اگر مشکل ادامه یافت، به مدیر این وبگاه خبر دهید.',
  'diagnosis.server-error.explanation': 'کارساز با وضعیت 5xx پاسخ داد.',
  'diagnosis.refused': 'این نشانی مجاز نیست.',
  'diagnosis.refused.advice': 'درخواست‌ها تنها می‌توانند از راه HTTPS به کارساز این برنامه بروند.',
  'diagnosis.refused.explanation': 'درخواست پیش از فرستادن رد شد.',
  'diagnosis.moved': 'کارساز این برنامه را به نشانی دیگری می‌فرستد.',
  'diagnosis.moved.advice': 'به مدیر این وبگاه خبر دهید.',
  'diagnosis.moved.explanation': 'درخواست به مبدأ دیگری هدایت شد که اطلاعات ورود به آنجا نمی‌رود: پایهٔ DAV باید همان نشانی‌ای باشد که پاسخ می‌دهد.',
  'diagnosis.policy': 'این برنامه برای دسترسی به این کارساز تنظیم نشده است.',
  'diagnosis.policy.advice': 'به مدیر این وبگاه خبر دهید.',
  'diagnosis.policy.explanation':
    'مرورگر درخواست را مسدود کرد: دستور connect-src در سرایند Content-Security-Policy این وبگاه باید مبدأ کارساز DAV را نام ببرد (مشخصات، بخش 8.3).',
  'diagnosis.storage': 'این مرورگر نتوانست از داده‌هایی که برای این برنامه نگه می‌دارد استفاده کند.',
  'diagnosis.storage.advice': 'صفحه را دوباره بارگیری کنید؛ اگر مشکل ادامه یافت، در این دستگاه جا باز کنید.',
  'diagnosis.storage.explanation': 'پایگاه دادهٔ محلی (IndexedDB) کار نمی‌کند: پر است، پاک شده است یا اینجا مجاز نیست.',
  'diagnosis.not-loaded': 'این بخش از برنامه دریافت نشد.',
  'diagnosis.not-loaded.advice': 'صفحه را دوباره بارگیری کنید و باز بکوشید.',
  'diagnosis.not-loaded.explanation': 'یکی از پرونده‌های آن نرسید: شبکه از کار افتاد، یا وبگاه پس از باز شدن این صفحه به‌روز شده است.',
  'diagnosis.signed-out': 'شما خارج شده‌اید.',
  'diagnosis.signed-out.advice': 'وارد شوید و سپس دوباره بکوشید.',
  'diagnosis.other': 'خطای نامنتظره‌ای رخ داد.',
  'diagnosis.other.advice': 'دوباره بکوشید؛ اگر مشکل ادامه یافت، به مدیر این وبگاه خبر دهید.',
  'diagnosis.other.explanation': 'خطایی که برنامه آن را نمی‌شناسد؛ سطرهای زیر به گزارش مشکل کمک می‌کند.',

  'detail.request': 'درخواست: {$method} {$url}',
  'detail.status': 'وضعیت HTTP: {$status}',
  'detail.content-type': 'نوع محتوا: {$type}',
  'detail.error': 'خطا: {$kind}، {$message}',
  'detail.address': 'نشانی بالا ممکن است نام کاربری شما را در بر داشته باشد: پیش از فرستادن این سطرها برای دیگران، آن را بردارید.',

  'collections.heading': 'تقویم‌ها و دفترهای نشانی شما',
  'collections.address-books': 'دفترهای نشانی',
  'collections.calendars': 'تقویم‌ها',
  'collections.other-calendars': 'تقویم‌های بدون رویداد',
  'collections.other-calendars.hint': 'این تقویم‌ها تنها وظیفه یا یادداشت روزانه دارند که این برنامه نشان نمی‌دهد.',
  'collections.read-only': '(فقط خواندنی)',
  'collections.busy-only': '(تنها زمان‌های مشغول)',
  'collections.busy-times.refused': 'کارساز دیگر نمی‌گوید این شخص چه زمانی مشغول است. شاید دیگر به اشتراک گذاشته نمی‌شود.',
  'collections.busy-times.failed': 'کارساز نتوانست بگوید این شخص چه زمانی مشغول است.',
  'collections.choose': 'تقویم‌ها و دفترهای نشانی‌ای را که باید نشان داده شوند انتخاب کنید. هر زمان می‌توانید آن را تغییر دهید.',
  'collections.none': 'در این حساب هنوز تقویم یا دفتر نشانی‌ای نیست.',
  'collections.none.advice': 'آن‌ها را با برنامهٔ دیگری بسازید، یا از گردانندهٔ کارساز بپرسید.',
  'collections.none.create': 'در پایین یکی بسازید.',
  'collections.empty.addressbook': 'هنوز دفتر نشانی‌ای نیست.',
  'collections.empty.calendar': 'هنوز تقویمی نیست.',
  'collections.new.addressbook': 'دفتر نشانی تازه…',
  'collections.new.calendar': 'تقویم تازه…',
  'collections.edit.label.addressbook': 'ویرایش دفتر نشانی «{$name}»',
  'collections.edit.label.calendar': 'ویرایش تقویم «{$name}»',
  'collections.dialog.new.addressbook': 'دفتر نشانی تازه',
  'collections.dialog.new.calendar': 'تقویم تازه',
  'collections.dialog.edit.addressbook': 'ویرایش دفتر نشانی «{$name}»',
  'collections.dialog.edit.calendar': 'ویرایش تقویم «{$name}»',
  'collections.name': 'نام',
  'collections.name.taken.addressbook': 'دفتر نشانی دیگری همین نام را دارد.',
  'collections.name.taken.calendar': 'تقویم دیگری همین نام را دارد.',
  'collections.color': 'رنگ',
  'collections.no-color': 'بدون رنگ',
  'collections.create': 'ساختن',
  'collections.save': 'ذخیره',
  'collections.cancel': 'لغو',
  'collections.delete.addressbook': 'حذف این دفتر نشانی…',
  'collections.delete.calendar': 'حذف این تقویم…',
  'collections.delete.question.addressbook': `.input {$count :number}
.match $count
0 {{دفتر نشانی «{$name}» حذف شود؟ مخاطبی در آن نیست.}}
1 {{دفتر نشانی «{$name}» و مخاطب آن حذف شود؟}}
one {{دفتر نشانی «{$name}» و {$count} مخاطب آن حذف شود؟}}
* {{دفتر نشانی «{$name}» و {$count} مخاطب آن حذف شود؟}}`,
  'collections.delete.question.calendar': `.input {$count :number}
.match $count
0 {{تقویم «{$name}» حذف شود؟ رویدادی در آن نیست.}}
1 {{تقویم «{$name}» و رویداد آن حذف شود؟}}
one {{تقویم «{$name}» و {$count} رویداد آن حذف شود؟}}
* {{تقویم «{$name}» و {$count} رویداد آن حذف شود؟}}`,
  'collections.delete.unseen': 'چیزهایی هم در آن هست که این برنامه نشان نمی‌دهد:',
  'collections.delete.unseen.none': 'وظیفه یا یادداشت روزانه‌ای در آن نیست.',
  'collections.delete.unseen.tasks': `.input {$count :number}
.match $count
one {{{$count} وظیفه}}
* {{{$count} وظیفه}}`,
  'collections.delete.unseen.journals': `.input {$count :number}
.match $count
one {{{$count} یادداشت روزانه}}
* {{{$count} یادداشت روزانه}}`,
  'collections.delete.unseen.confirm': 'این‌ها هم حذف شود',
  'collections.delete.scheduling.yes':
    'اگر رویدادها شرکت‌کنندگان دیگری داشته باشند، کارساز خود به آنان خبر می‌دهد: به دعوت‌شدگان، که رویداد لغو شده است؛ به دعوت‌کنندگان، که دعوت رد شده است.',
  'collections.delete.scheduling.maybe':
    'اگر رویدادها شرکت‌کنندگان دیگری داشته باشند، شاید کارساز خود به آنان خبر دهد: به دعوت‌شدگان، که رویداد لغو شده است؛ به دعوت‌کنندگان، که دعوت رد شده است.',
  'collections.delete.warning': 'حذف روی کارساز انجام می‌شود، برای همهٔ دستگاه‌ها و برنامه‌هایی که از آن استفاده می‌کنند. برگشت‌پذیر نیست.',
  'collections.delete.changed.addressbook': 'دفتر نشانی در این میان تغییر کرد، پس چیزی حذف نشد.',
  'collections.delete.changed.calendar': 'تقویم در این میان تغییر کرد، پس چیزی حذف نشد.',
  'collections.delete.confirm.addressbook': 'حذف دفتر نشانی',
  'collections.delete.confirm.calendar': 'حذف تقویم',
  'collections.delete.keep': 'نگه داشتن',
  'collections.working': 'در حال انجام…',
  'collections.error': 'چیزی تغییر نکرد.',
  'collections.created.addressbook': 'دفتر نشانی «{$name}» ساخته شد.',
  'collections.created.calendar': 'تقویم «{$name}» ساخته شد.',
  'collections.updated.addressbook': 'دفتر نشانی «{$name}» ذخیره شد.',
  'collections.updated.calendar': 'تقویم «{$name}» ذخیره شد.',
  'collections.color-refused.addressbook': 'کارساز رنگ دفترهای نشانی را نگه نمی‌دارد، پس این دفتر رنگی ندارد.',
  'collections.color-refused.calendar': 'کارساز رنگ تقویم‌ها را نگه نمی‌دارد، پس این تقویم رنگی ندارد.',
  'collections.deleted.addressbook': 'دفتر نشانی «{$name}» حذف شد.',
  'collections.deleted.calendar': 'تقویم «{$name}» حذف شد.',
  'collections.delete.conflict': 'کارساز از حذف «{$name}» خودداری می‌کند، شاید چون دیگران به آن دسترسی دارند. نخست اشتراک‌گذاری آن را متوقف کنید.',
  'collections.import': 'درون‌برد…',
  'collections.import.hint': 'افزودن رویدادها یا مخاطبان یک پرونده به تقویم یا دفتر نشانی',
  'collections.export': 'برون‌برد…',
  'collections.export.hint': 'ذخیرهٔ کل یک تقویم یا دفتر نشانی در یک پرونده',

  'import.heading': 'درون‌برد از پرونده',
  'import.heading.named': 'درون‌برد از {$name}',
  'import.drop': 'پرونده را برای درون‌برد رها کنید',
  'import.drop.several': 'هر بار یک پرونده',
  'import.intro': 'رویدادها از یک پروندهٔ \u200E.ics، یا مخاطبان از یک پروندهٔ \u200E.vcf. پیش از نوشتن هر چیز، محتوای پرونده را می‌بینید.',
  'import.file': 'پرونده',
  'import.cancel': 'لغو',
  'import.close': 'بستن',
  'import.other-file': 'انتخاب پرونده‌ای دیگر',
  'import.reading': 'در حال خواندن {$name}…',
  'import.error.nothing': 'در این پرونده نه رویدادی هست و نه مخاطبی: {$name}.',
  'import.error.too-large': 'بزرگ‌ترین پرونده‌ای که اینجا می‌توان درون برد {$megabytes :number} مگابایت است و {$name} بزرگ‌تر است.',
  'import.error.too-many': 'هر بار حداکثر {$items :number} رویداد یا مخاطب را می‌توان درون برد و {$name} بیشتر دارد.',
  'import.error.failed': 'این پرونده خوانده نشد: {$name}.',
  'import.error.encoding': 'پروندهٔ {$name} را با برنامهٔ سازنده‌اش یا با یک ویرایشگر متن دوباره به صورت UTF-8 ذخیره کنید، سپس درون ببرید.',
  'import.encoding':
    'پرونده نمی‌گوید حروفش چگونه رمزگذاری شده است و آن‌گونه که باید UTF-8 نیست. اگر مانند بیشتر پرونده‌های اروپای غربی خوانده شود (Windows-1252)، چنین می‌گوید:',
  'import.encoding.question': 'آیا این درست خوانده می‌شود؟',
  'import.encoding.yes': 'بله، ادامه',
  'import.encoding.no': 'نه',
  'import.count.calendar': `.input {$count :number}
.match $count
one {{در پرونده {$count} رویداد هست.}}
* {{در پرونده {$count} رویداد هست.}}`,
  'import.count.addressbook': `.input {$count :number}
.match $count
one {{در پرونده {$count} مخاطب هست.}}
* {{در پرونده {$count} مخاطب هست.}}`,
  'import.target': 'درون‌برد به',
  'import.no-target.calendar': 'در هیچ‌یک از تقویم‌های نشان‌داده‌شده نمی‌توان نوشت. یکی را نشان دهید یا بسازید، سپس پرونده را درون ببرید.',
  'import.no-target.addressbook': 'در هیچ‌یک از دفترهای نشانی نشان‌داده‌شده نمی‌توان نوشت. یکی را نشان دهید یا بسازید، سپس پرونده را درون ببرید.',
  'import.comparing': 'در حال مقایسه با «{$name}»…',
  'import.compare.failed': 'پرونده را نشد با «{$name}» مقایسه کرد، پس چیزی را نمی‌توان به آنجا درون برد.',
  'import.new': `.input {$count :number}
.match $count
one {{{$count} مورد تازه است.}}
* {{{$count} مورد تازه است.}}`,
  'import.same': `.input {$count :number}
.match $count
one {{{$count} مورد از پیش با همین محتوا هست.}}
* {{{$count} مورد از پیش با همین محتوا هست.}}`,
  'import.differing': `.input {$count :number}
.match $count
one {{{$count} مورد از پیش با محتوایی دیگر هست.}}
* {{{$count} مورد از پیش با محتوایی دیگر هست.}}`,
  'import.policy': 'موارد متفاوت',
  'import.policy.skip': 'همان‌گونه که روی کارساز است بماند',
  'import.policy.update': 'با محتوای پرونده جایگزین شود',
  'import.policy.copy': 'محتوای پرونده به صورت رونوشت در کنارشان افزوده شود',
  'import.older': `.input {$count :number}
.match $count
one {{{$count} مورد از آن‌ها در پرونده قدیمی‌تر از کارساز است.}}
* {{{$count} مورد از آن‌ها در پرونده قدیمی‌تر از کارساز است.}}`,
  'import.kept': `.input {$count :number}
.match $count
one {{{$count} مورد از آن‌ها وظیفه یا یادداشت روزانه هم دارد یا خوانده نمی‌شود و هرگز جایگزین نمی‌شود.}}
* {{{$count} مورد از آن‌ها وظیفه یا یادداشت روزانه هم دارد یا خوانده نمی‌شود و هرگز جایگزین نمی‌شود.}}`,
  'import.notify': 'افراد دیگر',
  'import.notify.attendees': `.input {$count :number}
.match $count
one {{{$count} رویداد جلسهٔ شماست.}}
* {{{$count} رویداد جلسهٔ شماست.}}`,
  'import.notify.organizer': `.input {$count :number}
.match $count
one {{{$count} رویداد دعوتی است که به آن پاسخ داده‌اید.}}
* {{{$count} رویداد دعوتی است که به آن پاسخ داده‌اید.}}`,
  'import.notify.yes': 'کارساز خود به افراد می‌نویسد: مهمانان شما را دوباره دعوت می‌کند و پاسخ‌های شما را دوباره می‌فرستد.',
  'import.notify.maybe': 'شاید کارساز خود به افراد بنویسد: مهمانان شما را دوباره دعوت می‌کند و پاسخ‌های شما را دوباره می‌فرستد.',
  'import.notify.option': 'کارساز به آنان بنویسد',
  'import.notify.hint': 'وگرنه به کسی خبر داده نمی‌شود، نه اکنون و نه هنگامی که بعداً این رویدادها را تغییر دهید.',
  'import.list': 'محتوای پرونده',
  'import.list.title.calendar': 'رویداد',
  'import.list.title.addressbook': 'مخاطب',
  'import.list.when': 'زمان',
  'import.list.outcome': 'درون‌برد',
  'import.outcome.new': 'تازه',
  'import.outcome.same': 'از پیش هست',
  'import.outcome.skip': 'مانند کارساز می‌ماند',
  'import.outcome.update': 'جایگزین می‌شود',
  'import.outcome.older': 'با نسخه‌ای قدیمی‌تر جایگزین می‌شود',
  'import.outcome.copy': 'رونوشت می‌شود',
  'import.outcome.kept': 'هرگز جایگزین نمی‌شود',
  'import.more': 'نمایش بیشتر ({$count :number} مورد مانده)',
  'import.skipped': `.input {$count :number}
.match $count
one {{{$count} مورد از پرونده کنار گذاشته می‌شود}}
* {{{$count} مورد از پرونده کنار گذاشته می‌شود}}`,
  'import.skipped.line': 'سطر',
  'import.skipped.title': 'مورد',
  'import.skipped.reason': 'دلیل',
  'import.skip.task': 'وظیفه: تنها رویدادها درون برده می‌شوند',
  'import.skip.journal': 'یادداشت روزانه: تنها رویدادها درون برده می‌شوند',
  'import.skip.other': 'نه رویداد است و نه مخاطب',
  'import.skip.unreadable': 'خوانده نمی‌شود',
  'import.skip.incomplete.calendar': 'زمان آغاز آن گفته نشده است',
  'import.skip.incomplete.addressbook': 'نام کسی در آن نیست',
  'import.skip.message': 'پاسخ یا لغو است، نه رویداد',
  'import.skip.old-format': 'به قالب منسوخ vCalendar 1.0 است',
  'import.skip.repeated': 'پرونده نسخهٔ تازه‌تری از آن دارد',
  'import.submit.calendar': `.input {$count :number}
.match $count
0 {{چیزی برای درون‌برد نیست}}
one {{درون‌برد {$count} رویداد}}
* {{درون‌برد {$count} رویداد}}`,
  'import.submit.addressbook': `.input {$count :number}
.match $count
0 {{چیزی برای درون‌برد نیست}}
one {{درون‌برد {$count} مخاطب}}
* {{درون‌برد {$count} مخاطب}}`,
  'import.writing': 'در حال درون‌برد به «{$name}»…',
  'common.progress': '{$done :number} از {$total :number}',
  'common.stop': 'توقف',
  'common.stopping': 'در حال توقف…',
  'import.report.created.calendar': `.input {$count :number}
.match $count
0 {{هیچ رویداد تازه‌ای به «{$name}» درون برده نشد.}}
one {{{$count} رویداد تازه به «{$name}» درون برده شد.}}
* {{{$count} رویداد تازه به «{$name}» درون برده شد.}}`,
  'import.report.created.addressbook': `.input {$count :number}
.match $count
0 {{هیچ مخاطب تازه‌ای به «{$name}» درون برده نشد.}}
one {{{$count} مخاطب تازه به «{$name}» درون برده شد.}}
* {{{$count} مخاطب تازه به «{$name}» درون برده شد.}}`,
  'import.report.updated': `.input {$count :number}
.match $count
one {{{$count} مورد جایگزین شد.}}
* {{{$count} مورد جایگزین شد.}}`,
  'import.report.failed': `.input {$count :number}
.match $count
one {{{$count} مورد درون برده نشد.}}
* {{{$count} مورد درون برده نشد.}}`,
  'import.report.left': `.input {$count :number}
.match $count
one {{{$count} مورد آزموده نشد. برای ادامه همان پرونده را دوباره درون ببرید: آنچه از پیش هست شناخته می‌شود.}}
* {{{$count} مورد آزموده نشد. برای ادامه همان پرونده را دوباره درون ببرید: آنچه از پیش هست شناخته می‌شود.}}`,
  'import.ended.aborted': 'شما درون‌برد را متوقف کردید.',
  'import.ended.busy': 'کارساز فعلاً چیز بیشتری نمی‌پذیرد.',
  'import.ended.full': 'کارساز دیگر برای این حساب جا ندارد.',
  'import.failure.answer': 'پاسخ',
  'import.failure.changed': 'در این میان روی کارساز تغییر کرد و همان‌گونه می‌ماند',
  'import.failure.too-large': 'بزرگ‌تر از آن است که کارساز می‌پذیرد',
  'import.failure.refused': 'کارساز آن را رد کرد',
  'import.failure.failed': 'خطایی در کارساز رخ داد',

  'export.heading': 'برون‌برد به پرونده',
  'export.intro': 'هر تقویم یک پروندهٔ \u200E.ics و هر دفتر نشانی یک پروندهٔ \u200E.vcf می‌شود، با همهٔ محتوایشان.',
  'export.which': 'تقویم یا دفتر نشانی',
  'export.save': 'ذخیرهٔ پرونده',
  'export.cancel': 'لغو',
  'export.empty': 'در «{$name}» چیزی برای برون‌برد نیست.',
  'export.unreadable': 'چیزی برون برده نشد: محتوای کارساز خوانده نمی‌شود.',
  'export.done': 'برون‌برد به {$file} انجام شد.',
  'export.left': `.input {$count :number}
.match $count
one {{برون‌برد به {$file} انجام شد، بدون {$count} مورد که خوانده نمی‌شود.}}
* {{برون‌برد به {$file} انجام شد، بدون {$count} مورد که خوانده نمی‌شود.}}`,

  'preferences.heading': 'ترجیحات',
  'preferences.language': 'زبان',
  'preferences.language.default': 'پیش‌فرض ({$language})',
  'preferences.refresh': 'تازه کردن تقویم‌ها و مخاطبان',
  'preferences.refresh.every': `.input {$minutes :number}
.match $minutes
1 {{هر دقیقه}}
60 {{هر ساعت}}
one {{هر {$minutes} دقیقه}}
* {{هر {$minutes} دقیقه}}`,
  'preferences.refresh.never': 'تنها به درخواست من',
  'preferences.shortcuts': 'تک‌کلیدها به عنوان میان‌بر',
  'preferences.shortcuts.hint': 'اگر به رایانه دیکته می‌کنید یا اغلب کلیدی را به اشتباه می‌زنید، خاموششان کنید. فهرستشان در منوی حساب شماست.',
  'preferences.reminders': 'یادآوری رویدادها',
  'preferences.reminders.page': 'در این صفحه',
  'preferences.reminders.system': 'در این صفحه و به صورت آگاه‌سازی سامانه',
  'preferences.reminders.none': 'هیچ',
  'preferences.reminders.hint': 'یادآوری‌ها تا زمانی که این برنامه باز است نشان داده می‌شوند.',
  'preferences.reminders.ask': 'این مرورگر پیش از نشان دادن آگاه‌سازی از شما اجازه می‌خواهد.',
  'preferences.reminders.allow': 'اجازه به آگاه‌سازی‌ها…',
  'preferences.reminders.denied':
    'این مرورگر به این وبگاه اجازهٔ آگاه‌سازی نمی‌دهد: یادآوری‌ها تنها در این صفحه نشان داده می‌شوند. شاید بتوانید آن را در تنظیمات مرورگر تغییر دهید.',
  'preferences.reminders.unsupported': 'این مرورگر نمی‌تواند برای این وبگاه آگاه‌سازی نشان دهد: یادآوری‌ها تنها در این صفحه نشان داده می‌شوند.',
  'preferences.address': 'نشانی رایانامهٔ شما',
  'preferences.address.hint': 'دعوت به رویدادهایتان شما را با آن معرفی می‌کند. کارساز شما آن را نمی‌گوید؛ همراه ترجیحات شما نگهداری می‌شود.',
  'preferences.address.invalid': 'این نشانی رایانامه نیست: نگهداری نمی‌شود.',
  'preferences.kept.server':
    'کارساز شما این ترجیحات، گزینه‌های نمایش تقویم و مخاطبان، و انتخاب آنچه را نشان داده می‌شود نگه می‌دارد: در هر مرورگری که وارد شوید همراه شما هستند.',
  'preferences.kept.pending': 'آخرین تغییرها هنوز روی کارساز شما نوشته نشده است. این مرورگر آن‌ها را نگه می‌دارد و بعداً آنجا می‌نویسد.',
  'preferences.kept.browser': 'کارساز شما ترجیحات را نگه نمی‌دارد. آن‌ها در این مرورگر می‌مانند و با داده‌های آن از دست می‌روند.',
  'preferences.close': 'بستن',
  'shortcuts.heading': 'میان‌برهای صفحه‌کلید',
  'shortcuts.key': 'کلید',
  'shortcuts.key.delete': 'Delete',
  'shortcuts.key.ctrl': 'Ctrl',
  'shortcuts.key.enter': 'Enter',
  'shortcuts.key.escape': 'Esc',
  'shortcuts.next': 'مخاطب بعدی',
  'shortcuts.previous': 'مخاطب قبلی',
  'shortcuts.on': 'تا وقتی در کادر یا فرمی نمی‌نویسید، یک کلید همان کاری را می‌کند که دکمهٔ هم‌نامش می‌کند. این میان‌برها در ترجیحات خاموش می‌شوند.',
  'shortcuts.off': 'این میان‌برها خاموش‌اند. در ترجیحات روشن می‌شوند.',
  'shortcuts.tip': '{$label} ({$key})',
  'shortcuts.tip.key': 'میان‌بر: {$key}',

  'reminders.heading': 'یادآوری‌ها',
  'reminders.news': 'یادآوری: {$title}، {$when}',
  'reminders.now': 'اکنون',
  'reminders.show': 'نمایش',
  'reminders.show.label': 'نمایش «{$title}»',
  'reminders.dismiss': 'بستن',
  'reminders.dismiss.label': 'بستن یادآوری «{$title}»',
  'reminders.dismiss.all': 'بستن همه',

  'sync.refresh': 'تازه کردن',
  'sync.refresh.hint': 'پرسیدن از کارساز که چه چیزی تغییر کرده است',
  'sync.progress': 'در حال تازه کردن…',
  'sync.failed': 'آخرین تازه‌سازی ناموفق بود.',
  'sync.failed.some': 'تازه نشد: {$names}. بقیه به‌روز است.',
  'sync.offline': 'این مرورگر برون‌خط است.',
  'sync.offline.advice': 'می‌توانید آنچه را نگه داشته است بخوانید. تا اتصال برنگردد تغییرها ذخیره نمی‌شود.',
  'sync.as-of': 'آنچه می‌بینید مربوط به این زمان است: {$time}.',

  'calendar.label': 'رویدادها',
  'calendar.side': 'تاریخ و تقویم‌ها',
  'calendar.picker': 'انتخاب تاریخ',
  'calendar.untitled': 'بدون عنوان',
  'calendar.all-day': 'تمام روز',
  'calendar.timed': 'زمان‌دار',
  'calendar.time': 'زمان',
  'calendar.empty': 'در این روزها رویدادی نیست.',
  'calendar.previous-month': 'ماه پیش',
  'calendar.next-month': 'ماه بعد',
  'calendar.more': '{$count :number} مورد دیگر',
  'calendar.count': `.input {$count :number}
.match $count
one {{{$count} رویداد}}
* {{{$count} رویداد}}`,
  'calendar.place.keys': 'Alt و کلیدهای جهت آن را جابه‌جا می‌کند؛ Alt و Shift و کلیدهای جهت پایان آن را تغییر می‌دهد',
  'calendar.place.confirm': 'Enter برای تأیید، Escape برای لغو',
  'calendar.place.cancelled': 'جابه‌جا نشد',
  'calendar.place.fixed': 'این رویداد را نمی‌توان جابه‌جا کرد',
  'calendar.earlier': 'زودتر',
  'calendar.later': 'دیرتر',
  'calendar.today': 'امروز',
  'calendar.move': 'تاریخ‌ها',
  'calendar.view': 'نما',
  'calendar.view.month': 'ماه',
  'calendar.view.weeks': 'هفته‌ها',
  'calendar.view.week': 'هفته',
  'calendar.view.day': 'روز',
  'calendar.view.agenda': 'فهرست',
  'calendar.loading': 'در حال بارگیری رویدادها…',
  'calendar.search': 'جست‌وجوی رویدادها',
  'calendar.search.found': `.input {$count :number}
.match $count
0 {{رویدادی پیدا نشد}}
one {{{$count} رویداد پیدا شد}}
* {{{$count} رویداد پیدا شد}}`,
  'calendar.search.none': 'هیچ رویدادی در تقویم‌های نشان‌داده‌شده همهٔ این واژه‌ها را ندارد.',
  'calendar.search.coming': 'پیش رو',
  'calendar.search.past': 'گذشته',
  'calendar.search.more': 'نمایش بیشتر ({$count :number} مورد مانده)',
  'calendar.search.back': 'بازگشت به تقویم',
  'calendar.search.export': 'برون‌برد این رویدادها',
  'calendar.search.export.hint': 'ذخیرهٔ رویدادهای پیداشده در یک پرونده',
  'calendar.search.show': 'نمایش در تقویم',
  'calendar.unreadable': `.input {$count :number}
.match $count
one {{{$count} رویداد در «{$name}» خوانده نمی‌شود و نشان داده نمی‌شود.}}
* {{{$count} رویداد در «{$name}» خوانده نمی‌شود و نشان داده نمی‌شود.}}`,
  'calendar.zone': 'منطقهٔ زمانی: {$zone}',
  'calendar.options': 'گزینه‌های نمایش',
  'calendar.option.zone': 'منطقهٔ زمانی',
  'calendar.option.zone.default': 'پیش‌فرض ({$zone})',
  'calendar.option.weeks': 'شمار هفته‌ها در نمای چندهفته‌ای',
  'calendar.option.first-day': 'نخستین روز هفته',
  'calendar.option.as-region': 'مانند منطقهٔ شما ({$value})',
  'calendar.option.weekend': 'آخر هفته',
  'calendar.option.hours': 'ساعت‌های کاری',
  'calendar.option.hours.from': 'از',
  'calendar.option.hours.to': 'تا',
  'calendar.option.clock': 'ساعت',
  'calendar.option.background': 'تقویم‌های پس‌زمینه',
  'calendar.option.background.hint': 'رویدادهایشان کم‌رنگ‌تر است، در روزهای پر جا می‌دهند و یادآوری ندارند.',
  'calendar.option.clock.h12': '۱۲ ساعته',
  'calendar.option.clock.h23': '۲۴ ساعته',
  'calendar.note.repeats': 'تکرار می‌شود',
  'calendar.note.tentative': 'موقت',
  'calendar.note.cancelled': 'لغوشده',
  'calendar.note.declined': 'شما رد کرده‌اید',
  'calendar.note.perhaps': 'شاید شرکت کنید',
  'calendar.note.unanswered': 'در انتظار پاسخ شما',
  'calendar.note.free': 'شما را مشغول نشان نمی‌دهد',
  'calendar.birthdays': 'زادروزها',
  'calendar.birthday': '{$name} ({$age :number})',
  'calendar.issue.unknown-zone': 'منطقهٔ زمانی آن شناخته نیست: زمان نشان‌داده‌شده شاید نادرست باشد.',
  'calendar.issue.rule': 'تکرار آن خوانده نشد: تنها نخستین تاریخ نشان داده می‌شود.',
  'calendar.issue.incomplete': 'بیش از اندازه تکرار می‌شود: برخی تاریخ‌ها نشان داده نمی‌شود.',
  'calendar.issue.end': 'پایان آن خوانده نشد: تنها آغاز آن نشان داده می‌شود.',
  'calendar.issue.same-uid': 'رویدادهای دیگر با همین شناسه نشان داده نمی‌شوند.',

  'event-view.loading': 'در حال بارگیری…',
  'event-view.missing': 'این رویداد تغییر کرده یا حذف شده است. برای دیدن وضعیت کنونی تقویم این پنجره را ببندید.',
  'event-view.close': 'بستن',
  'event-view.when': 'زمان',
  'event-view.own-zone': 'واردشده در منطقهٔ زمانی {$zone}',
  'event-view.repeats': 'تکرار',
  'event-view.calendar': 'تقویم',
  'event-view.status': 'وضعیت',
  'event-view.location': 'مکان',
  'event-view.conference': 'کنفرانس',
  'event-view.url': 'وب',
  'event-view.organizer': 'برگزارکننده',
  'event-view.attendees': 'شرکت‌کنندگان',
  'event-view.attendee': '{$name}: {$answer}',
  'event-view.attendee.optional': '{$name} (اختیاری): {$answer}',
  'event-view.add-contact': 'افزودن {$name} به مخاطبان',
  'event-view.attendee.unreached': 'کارساز نتوانست دعوت را برساند.',
  'event-view.unsent':
    'کارساز شما به کسی نمی‌نویسد: دعوت‌شدگان از این رویداد و تغییرهایش از راه شما آگاه می‌شوند. دعوت را به پیامی پیوست کنید: گیرنده پروندهٔ پیوست را باز می‌کند تا رویداد را به تقویمی بیفزاید.',
  'event-view.unsent.save': 'ذخیرهٔ دعوت',
  'event-view.unsent.write': 'نوشتن به آنان',
  'event-view.answer.accepted': 'پذیرفته',
  'event-view.answer.declined': 'ردشده',
  'event-view.answer.tentative': 'شاید',
  'event-view.answer.delegated': 'واگذارشده به شخصی دیگر',
  'event-view.answer.none': 'هنوز بدون پاسخ',
  'event-view.alarms': 'یادآوری‌ها',
  'event-view.description': 'شرح',
  'event-view.attachments': 'پیوست‌ها',
  'event-view.attachment.inside': '{$name}، درون خود رویداد',
  'event-view.attachment.unnamed': 'پرونده‌ای درون خود رویداد',
  'event-view.categories': 'دسته‌ها',
  'event-view.private': 'با نشان خصوصی',
  'event-view.confidential': 'با نشان محرمانه',

  'event.new': 'رویداد تازه',
  'event.edit': 'ویرایش',
  'event.duplicate': 'تکثیر',
  'event.move': 'جابه‌جایی به…',
  'event.move.hint': 'جابه‌جایی این رویداد به تقویمی دیگر',
  'event.delete': 'حذف',
  'event.export': 'برون‌برد',
  'event.export.hint': 'ذخیرهٔ این رویداد در یک پرونده',
  'event.actions': 'کارهایی که با این رویداد می‌توان کرد',
  'event.card.back': 'بازگشت به رویداد',
  'event.card.open': 'باز کردن در مخاطبان',
  'event.back': 'بازگشت',
  'event.scope.this': 'تنها همین نوبت',
  'event.scope.following': 'این نوبت و نوبت‌های بعدی',
  'event.scope.all': 'همهٔ نوبت‌ها',
  'event.edit.question': '«{$name}» تکرار می‌شود. چه چیزی را می‌خواهید ویرایش کنید؟',
  'event.duplicate.question': '«{$name}» تکرار می‌شود. چه چیزی را می‌خواهید تکثیر کنید؟',
  'event.duplicate.this': 'تنها همین نوبت',
  'event.duplicate.all': 'کل مجموعه',
  'event.delete.question':
    '«{$name}» از «{$calendar}» حذف شود؟ حذف روی کارساز انجام می‌شود، برای همهٔ دستگاه‌ها و برنامه‌هایی که از این تقویم استفاده می‌کنند.',
  'event.delete.which': 'چه چیزی حذف شود',
  'event.delete.confirm': 'حذف',
  'event.delete.cancel': 'نگه داشتن',
  'event.delete.reply': 'به برگزارکننده ({$people}) خبر داده شود که شرکت نمی‌کنید',
  'event.delete.changed': 'در این میان این رویداد در جای دیگری تغییر کرد، پس چیزی حذف نشد. آن را بررسی کنید و اگر هنوز می‌خواهید دوباره حذف کنید.',
  'event.deleted': '«{$name}» حذف شد.',
  'event.deleted.this': 'یک نوبت از «{$name}» حذف شد.',
  'event.deleted.following': '«{$name}» از آن نوبت به بعد حذف شد.',
  'event.move.question':
    '«{$name}» از «{$calendar}» به تقویمی دیگر جابه‌جا شود؟ جابه‌جایی روی کارساز انجام می‌شود، برای همهٔ دستگاه‌ها و برنامه‌هایی که از این تقویم‌ها استفاده می‌کنند.',
  'event.move.all': 'تکرار می‌شود: همهٔ نوبت‌ها جابه‌جا می‌شوند.',
  'event.move.target': 'تقویم',
  'event.move.confirm': 'جابه‌جایی',
  'event.move.cancel': 'همین‌جا بماند',
  'event.move.changed': 'در این میان این رویداد در جای دیگری تغییر کرد، پس چیزی جابه‌جا نشد. آن را بررسی کنید و اگر هنوز می‌خواهید دوباره جابه‌جا کنید.',
  'event.move.gone': 'در این میان این رویداد در جای دیگری حذف شد: چیزی برای جابه‌جایی نبود.',
  'event.move.copied': '«{$name}» در «{$target}» رونوشت شد، اما از «{$calendar}» برداشته نشد: اکنون در هر دو تقویم هست.',
  'event.move.refused': '«{$target}» این رویداد را نپذیرفت، شاید چون از پیش آن را دارد. چیزی جابه‌جا نشد.',
  'event.moved': '«{$name}» به «{$calendar}» جابه‌جا شد.',
  'event.moved.hidden': '«{$name}» به «{$calendar}» جابه‌جا شد که نشان داده نمی‌شود.',
  'event.place.question': 'زمان «{$name}» به {$when} تغییر کند؟',
  'event.place.repeats': 'تکرار می‌شود. نوبت‌های دیگری که انتخاب کنید به همین اندازه تغییر می‌کنند.',
  'event.place.drops': `.input {$count :number}
.match $count
one {{{$count} نوبت را که جداگانه تغییر داده شده بود حذف می‌کند: در تکرار تازه جایی ندارد.}}
* {{{$count} نوبت را که جداگانه تغییر داده شده بود حذف می‌کند: در تکرار تازه جایی ندارند.}}`,
  'event.place.partial':
    'نوبت‌ها از این نوبت به بعد تغییر کرد، اما کارساز نگفت که مجموعهٔ پیشین را پیش از آن‌ها پایان داده است یا نه: شاید برخی دو بار باشند. برای کامل کردن، دوباره آن‌ها را تغییر دهید.',
  'event.place.confirm': 'تغییر',
  'event.place.cancel': 'همان‌گونه که بود بماند',
  'event.place.busy': 'آخرین تغییر هنوز در حال ذخیره شدن است. اندکی بعد دوباره بکوشید.',
  'event.place.organizer': 'تنها برگزارکننده می‌تواند زمان «{$name}» را تغییر دهد.',
  'event.place.changed': 'در این میان این رویداد در جای دیگری تغییر کرد، پس به وضع کنونی رها شد. آن را بررسی کنید و اگر هنوز می‌خواهید دوباره تغییر دهید.',
  'event.placed': 'زمان تازهٔ «{$name}»: {$when}.',
  'event.placed.this': 'زمان تازهٔ این نوبت از «{$name}»: {$when}.',
  'event.placed.following': '«{$name}» از این نوبت به بعد تغییر کرد؛ زمان تازهٔ این نوبت: {$when}.',
  'event.placed.all': 'همهٔ نوبت‌های «{$name}» تغییر کرد. زمان تازهٔ این نوبت: {$when}.',
  'event.created': 'رویداد در «{$calendar}» ساخته شد.',
  'event.created.hidden': 'رویداد در «{$calendar}» ساخته شد که نشان داده نمی‌شود.',
  'event.saved': 'رویداد ذخیره شد.',
  'event.saved.merged': 'رویداد همراه با تغییرهایی که در این میان در جای دیگری داده شده بود ذخیره شد.',
  'event.saved.stale': 'رویداد ذخیره شد، اما هنوز دوباره از کارساز خوانده نشده است: تازه‌سازی بعدی آن را همان‌گونه که آنجاست نشان می‌دهد.',
  'event.refused.missing': 'این رویداد تغییر کرده یا حذف شده است. تقویم وضع کنونی آن را نشان می‌دهد.',
  'event.refused.read-only': 'این تقویم فقط خواندنی است.',
  'event.refused.stale': 'این رویداد دوباره از کارساز خوانده می‌شود. اندکی بعد دوباره بکوشید.',
  'event.refused.unreadable': 'این رویداد خوانده نمی‌شود، پس نمی‌توان آن را تغییر داد.',
  'event.refused.foreign': 'این رویداد همراه چیز دیگری مانند یک وظیفه نگهداری می‌شود که این برنامه نباید آن را بنویسد. اینجا نمی‌توان آن را تغییر داد.',

  'scheduling.asking': 'پرسش از کارساز که آیا این تغییر را به دیگران خبر می‌دهد…',
  'scheduling.organizer.yes': 'کارساز خود به دعوت‌شدگان خبر می‌دهد: {$people}.',
  'scheduling.organizer.maybe': 'شاید کارساز خود به دعوت‌شدگان خبر دهد: {$people}.',
  'scheduling.organizer.no': 'کارساز به کسی خبر نمی‌دهد. این افراد باید این تغییر را از شما بشنوند: {$people}.',
  'scheduling.attendee.yes': 'کارساز پاسخ شما را به برگزارکننده می‌فرستد: {$people}.',
  'scheduling.attendee.maybe': 'شاید کارساز پاسخ شما را به برگزارکننده بفرستد: {$people}.',
  'scheduling.attendee.no': 'کارساز به کسی خبر نمی‌دهد. برگزارکننده باید پاسخ شما را از خودتان بشنود: {$people}.',

  'event-editor.heading.new': 'رویداد تازه',
  'event-editor.heading.edit': 'ویرایش «{$name}»',
  'event-editor.heading.copy': 'رونوشت «{$name}»',
  'event-editor.scope.this': 'تنها نوبت {$date}',
  'event-editor.scope.following': 'نوبت {$date} و نوبت‌های بعدی',
  'event-editor.scope.all': 'همهٔ نوبت‌ها',
  'event-editor.copy.invites-nobody': 'رونوشت کسی را دعوت نمی‌کند.',
  'event-editor.calendar': 'تقویم',
  'event-editor.title': 'عنوان',
  'event-editor.answer': 'پاسخ شما',
  'event-editor.answer.hint': 'شما دعوت شده‌اید: فیلدهای دیگر از آنِ برگزارکننده است.',
  'event-editor.start-date': 'تاریخ آغاز',
  'event-editor.start-time': 'ساعت آغاز',
  'event-editor.end-date': 'تاریخ پایان',
  'event-editor.end-time': 'ساعت پایان',
  'event-editor.first-day': 'نخستین روز',
  'event-editor.last-day': 'آخرین روز',
  'event-editor.zone': 'منطقهٔ زمانی',
  'event-editor.zone.end': 'منطقهٔ زمانی پایان',
  'event-editor.zone.floating': 'هیچ: همه‌جا همان ساعت',
  'event-editor.zone.apart': 'در منطقهٔ زمانی دیگری پایان می‌یابد',
  'event-editor.zone.here': 'به وقت {$zone}: {$when}',
  'event-editor.clashes': `.input {$others :number}
.match $others
0 {{هم‌زمان: {$events}}}
1 {{هم‌زمان: {$events} و یکی دیگر}}
one {{هم‌زمان: {$events} و {$others} مورد دیگر}}
* {{هم‌زمان: {$events} و {$others} مورد دیگر}}`,

  'event-view.busy-only': 'این تقویم می‌گوید صاحبش چه زمانی مشغول است، نه با چه کاری.',

  'availability.open': 'زمان‌های آزاد…',
  'availability.open.hint': 'فهرست زمان‌های آزاد شما، به صورت متنی برای چسباندن در پیام',
  'availability.heading': 'زمان‌های آزاد من',
  'availability.hint': 'آنچه این تقویم‌ها آزاد می‌گذارند: {$calendars}. متن از هیچ رویدادی نام نمی‌برد.',
  'availability.no-calendar': 'هیچ‌یک از تقویم‌های شما نشان داده نمی‌شود: نمی‌توان گفت چه زمانی آزاد است.',
  'availability.days': 'شمار روزها',
  'availability.weekends': 'آخر هفته‌ها هم',
  'availability.least': 'دست‌کم به مدت',
  'availability.text': 'متن برای رونوشت',
  'availability.line': '{$day}: {$times}',
  'availability.line.none': '{$day}: بدون زمان آزاد',
  'availability.zone': '(منطقهٔ زمانی: {$zone})',
  'availability.copy': 'رونوشت',
  'availability.copied': 'متن رونوشت شد.',
  'availability.selected': 'مرورگر اجازهٔ رونوشت متن را نداد. متن انتخاب شده است: با صفحه‌کلید از آن رونوشت بگیرید.',

  'event-editor.repeat': 'تکرار',
  'event-editor.repeat.frequency': 'نوع تکرار',
  'event-editor.repeat.none': 'تکرار نمی‌شود',
  'event-editor.repeat.DAILY': 'روزانه',
  'event-editor.repeat.WEEKLY': 'هفتگی',
  'event-editor.repeat.MONTHLY': 'ماهانه',
  'event-editor.repeat.YEARLY': 'سالانه',
  'event-editor.repeat.custom': 'با قاعده‌ای ویژه',
  'event-editor.repeat.custom.kept': 'این فرم قاعدهٔ تکرار این رویداد را ارائه نمی‌کند. آن قاعده می‌ماند مگر تکرار دیگری انتخاب کنید.',
  'event-editor.repeat.interval.DAILY': 'هر چند روز',
  'event-editor.repeat.interval.WEEKLY': 'هر چند هفته',
  'event-editor.repeat.interval.MONTHLY': 'هر چند ماه',
  'event-editor.repeat.interval.YEARLY': 'هر چند سال',
  'event-editor.repeat.weekdays': 'در این روزها',
  'event-editor.repeat.on': 'در',
  'event-editor.repeat.on.day': 'روز {$day :number} ماه',
  'event-editor.repeat.on.date': 'همان تاریخ',
  'event-editor.repeat.on.weekday': `.input {$ordinal :number}
.match $ordinal
1 {{نخستین {$weekday} ماه}}
2 {{دومین {$weekday} ماه}}
3 {{سومین {$weekday} ماه}}
* {{چهارمین {$weekday} ماه}}`,
  'event-editor.repeat.on.last-weekday': 'آخرین {$weekday} ماه',
  'event-editor.repeat.on.last-day': 'آخرین روز ماه',
  'event-editor.repeat.end': 'پایان',
  'event-editor.repeat.end.never': 'هرگز',
  'event-editor.repeat.end.until': 'در تاریخی معین',
  'event-editor.repeat.end.count': 'پس از چند بار',
  'event-editor.repeat.until': 'تا',
  'event-editor.repeat.count': 'شمار دفعات',
  'event-editor.alarm': 'یادآوری {$position :number}',
  'event-editor.alarm.amount': 'مقدار',
  'event-editor.alarm.unit': 'واحد',
  'event-editor.alarm.relation': 'زمان',
  'event-editor.alarm.unit.minutes': 'دقیقه',
  'event-editor.alarm.unit.hours': 'ساعت',
  'event-editor.alarm.unit.days': 'روز',
  'event-editor.alarm.unit.weeks': 'هفته',
  'event-editor.alarm.relation.before-start': 'پیش از آغاز',
  'event-editor.alarm.relation.after-start': 'پس از آغاز',
  'event-editor.alarm.relation.before-end': 'پیش از پایان',
  'event-editor.alarm.relation.after-end': 'پس از پایان',
  'event-editor.alarm.add': 'افزودن یادآوری',
  'event-editor.alarm.remove': 'برداشتن یادآوری {$position :number}',
  'event-editor.conference': 'پیوند به جلسهٔ برخط',
  'event-editor.url': 'نشانی وب',
  'event-editor.more': 'فیلدهای بیشتر',
  'event-editor.category': 'دستهٔ تازه',
  'event-editor.category.add': 'افزودن',
  'event-editor.category.remove': 'برداشتن دستهٔ «{$name}»',
  'event-editor.person': 'دعوت',
  'event-editor.person.hint': 'نام یا گروهی از مخاطبان شما، یا یک نشانی رایانامه.',
  'event-editor.person.add': 'افزودن',
  'event-editor.person.remove': 'برداشتن {$name}',
  'event-editor.person.role': 'حضور',
  'event-editor.person.answer': 'پاسخ',
  'event-editor.person.group': `.input {$count :number}
.match $count
one {{گروه، {$count} نفر}}
* {{گروه، {$count} نفر}}`,
  'event-editor.person.found': `.input {$count :number}
.match $count
0 {{کسی پیدا نشد. کسی را که در مخاطبان شما نیست می‌توان با نشانی کامل رایانامه دعوت کرد.}}
one {{{$count} مورد پیدا شد.}}
* {{{$count} مورد پیدا شد.}}`,
  'event-editor.person.found.first': '{$count} مورد پیدا شد؛ این‌ها {$shown} مورد نخست است. برای یافتن بقیه بیشتر بنویسید.',
  'event-editor.person.unknown': 'کسی با این نام در مخاطبان شما نیست و این نشانی رایانامه هم نیست.',
  'event-editor.person.as': 'شما با نشانی {$address} دعوت می‌کنید.',
  'event-editor.person.again': 'زمان آن تغییر کرده است: پاسخ‌های داده‌شده برای زمان پیشین بود و از همه دوباره پرسیده می‌شود.',
  'event-editor.person.busy': 'در این زمان مشغول: {$people}.',
  'event-editor.person.free': 'در این زمان آزاد: {$people}.',
  'event-editor.person.not-yours':
    'برگزارکنندهٔ این رویداد {$name} است و تنها برگزارکننده دعوت می‌کند. اگر آن شخص شمایید، نشانی رایانامهٔ خود را در ترجیحات بنویسید.',
  'event-editor.own-address.missing': 'دعوت به یک نشانی رایانامه از شما نیاز دارد تا افراد به آن پاسخ دهند.',
  'event-editor.role.required': 'لازم',
  'event-editor.role.optional': 'اختیاری',
  'event-editor.role.chair': 'گرداننده',
  'event-editor.role.informed': 'برای آگاهی',
  'event-editor.busy': 'مرا نشان بده',
  'event-editor.busy.busy': 'مشغول',
  'event-editor.busy.free': 'آزاد',
  'event-editor.status.none': 'گفته نشده',
  'event-editor.status.CONFIRMED': 'تأییدشده',
  'event-editor.status.TENTATIVE': 'موقت',
  'event-editor.status.CANCELLED': 'لغوشده',
  'event-editor.privacy': 'حریم خصوصی',
  'event-editor.privacy.PUBLIC': 'عمومی',
  'event-editor.privacy.PRIVATE': 'خصوصی',
  'event-editor.privacy.CONFIDENTIAL': 'محرمانه',
  'event-editor.color': 'رنگ',
  'event-editor.color.none': 'رنگ تقویم',
  'event-editor.color.crimson': 'زرشکی',
  'event-editor.color.orange': 'نارنجی',
  'event-editor.color.gold': 'طلایی',
  'event-editor.color.green': 'سبز',
  'event-editor.color.teal': 'سبزآبی',
  'event-editor.color.skyblue': 'آبی آسمانی',
  'event-editor.color.royalblue': 'آبی کاربنی',
  'event-editor.color.navy': 'سرمه‌ای',
  'event-editor.color.purple': 'بنفش',
  'event-editor.color.hotpink': 'صورتی',
  'event-editor.color.sienna': 'قهوه‌ای',
  'event-editor.color.gray': 'خاکستری',
  'event-editor.problem.date': 'تاریخ کامل را وارد کنید.',
  'event-editor.problem.time': 'ساعت کامل را وارد کنید.',
  'event-editor.problem.number': 'عددی درست، حداکثر ۹۹۹۹، وارد کنید.',
  'event-editor.problem.end': 'رویداد پیش از آغاز پایان می‌یابد.',
  'event-editor.problem.until': 'تکرار پیش از آغاز رویداد پایان می‌یابد.',
  'event-editor.error': 'رویداد ذخیره نشد.',
  'event-editor.error.too-large': 'رویداد ذخیره نشد: بزرگ‌تر از آن است که این تقویم می‌پذیرد.',
  'event-editor.error.changing': 'رویداد ذخیره نشد: پیوسته روی کارساز تغییر می‌کند. اندکی بعد دوباره بکوشید.',
  'event-editor.error.forbidden': 'رویداد ذخیره نشد: این حساب اجازهٔ تغییر این تقویم یا این رویداد را ندارد.',
  'event-editor.error.unauthorized': 'رویداد ذخیره نشد. دوباره وارد شوید و سپس ذخیره کنید: تغییرهای شما نگه داشته شده است.',
  'event-editor.error.partial':
    'نوبت‌ها از این نوبت به بعد ذخیره شد، اما کارساز نگفت که مجموعهٔ پیشین را پیش از آن‌ها پایان داده است یا نه: شاید برخی دو بار باشند. برای کامل کردن تغییر دوباره ذخیره کنید.',
  'event-editor.discard.question': 'تغییرهای شما در این رویداد دور ریخته شود؟',
  'event-editor.conflict.heading': 'این رویداد در جای دیگری تغییر کرد',
  'event-editor.conflict.nothing': 'هیچ',
  'event-editor.deleted.heading': 'این رویداد در جای دیگری حذف شد',
  'event-editor.gone.heading': 'این نوبت دیگر وجود ندارد',
  'event-editor.gone.explanation':
    'هنگام ویرایش شما، در جای دیگری حذف شد یا تکرار رویداد تغییر کرد. نسخهٔ خود را به صورت رویدادی جداگانه نگه دارید، یا دور بریزید.',
  'event-editor.gone.keep': 'نگه داشتن به صورت رویداد تازه',
  'event-editor.drops.heading': 'برخی نوبت‌ها از دست می‌رود',
  'event-editor.drops.explanation': `.input {$count :number}
.match $count
one {{{$count} نوبت جداگانه تغییر کرده بود و با تکرار تازه جور نیست. ذخیره کردن آن را حذف می‌کند.}}
* {{{$count} نوبت جداگانه تغییر کرده بود و با تکرار تازه جور نیست. ذخیره کردن آن‌ها را حذف می‌کند.}}`,
  'event-editor.drops.confirm': 'با این حال ذخیره شود',

  'alarm.at-start': 'هنگام آغاز',
  'alarm.before-start': '{$duration} پیش از آغاز',
  'alarm.after-start': '{$duration} پس از آغاز',
  'alarm.at-end': 'هنگام پایان',
  'alarm.before-end': '{$duration} پیش از پایان',
  'alarm.after-end': '{$duration} پس از پایان',

  'recurrence.daily': `.input {$interval :number}
.match $interval
1 {{هر روز}}
one {{هر {$interval} روز}}
* {{هر {$interval} روز}}`,
  'recurrence.weekly': `.input {$interval :number}
.match $interval
1 {{هر هفته}}
one {{هر {$interval} هفته}}
* {{هر {$interval} هفته}}`,
  'recurrence.weekly-on': `.input {$interval :number}
.match $interval
1 {{هر هفته: {$days}}}
one {{هر {$interval} هفته: {$days}}}
* {{هر {$interval} هفته: {$days}}}`,
  'recurrence.monthly': `.input {$interval :number}
.match $interval
1 {{هر ماه}}
one {{هر {$interval} ماه}}
* {{هر {$interval} ماه}}`,
  'recurrence.monthly-day': `.input {$interval :number}
.match $interval
1 {{هر ماه، روز {$day :number}}}
one {{هر {$interval} ماه، روز {$day :number}}}
* {{هر {$interval} ماه، روز {$day :number}}}`,
  'recurrence.monthly-last-day': `.input {$interval :number}
.match $interval
1 {{هر ماه، آخرین روز}}
one {{هر {$interval} ماه، آخرین روز}}
* {{هر {$interval} ماه، آخرین روز}}`,
  'recurrence.monthly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.match $interval $ordinal
1 1 {{هر ماه، نخستین {$weekday}}}
1 2 {{هر ماه، دومین {$weekday}}}
1 3 {{هر ماه، سومین {$weekday}}}
1 4 {{هر ماه، چهارمین {$weekday}}}
1 5 {{هر ماه، پنجمین {$weekday}، اگر باشد}}
1 -1 {{هر ماه، آخرین {$weekday}}}
* 1 {{هر {$interval} ماه، نخستین {$weekday}}}
* 2 {{هر {$interval} ماه، دومین {$weekday}}}
* 3 {{هر {$interval} ماه، سومین {$weekday}}}
* 4 {{هر {$interval} ماه، چهارمین {$weekday}}}
* 5 {{هر {$interval} ماه، پنجمین {$weekday}، اگر باشد}}
* -1 {{هر {$interval} ماه، آخرین {$weekday}}}
* * {{هر {$interval} ماه، {$weekday}}}`,
  'recurrence.yearly': `.input {$interval :number}
.match $interval
1 {{هر سال}}
one {{هر {$interval} سال}}
* {{هر {$interval} سال}}`,
  'recurrence.yearly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.match $interval $ordinal
1 1 {{هر سال، نخستین {$weekday} {$month}}}
1 2 {{هر سال، دومین {$weekday} {$month}}}
1 3 {{هر سال، سومین {$weekday} {$month}}}
1 4 {{هر سال، چهارمین {$weekday} {$month}}}
1 5 {{هر سال، پنجمین {$weekday} {$month}، اگر باشد}}
1 -1 {{هر سال، آخرین {$weekday} {$month}}}
* 1 {{هر {$interval} سال، نخستین {$weekday} {$month}}}
* 2 {{هر {$interval} سال، دومین {$weekday} {$month}}}
* 3 {{هر {$interval} سال، سومین {$weekday} {$month}}}
* 4 {{هر {$interval} سال، چهارمین {$weekday} {$month}}}
* 5 {{هر {$interval} سال، پنجمین {$weekday} {$month}، اگر باشد}}
* -1 {{هر {$interval} سال، آخرین {$weekday} {$month}}}
* * {{هر {$interval} سال، {$weekday} {$month}}}`,
  'recurrence.other': 'قاعدهٔ ویژه: تاریخ‌هایش در تقویم است',
  'recurrence.until': 'تا {$date}',
  'recurrence.times': `.input {$count :number}
.match $count
one {{{$count} بار}}
* {{{$count} بار}}`,

  'contacts.search': 'جست‌وجوی مخاطبان',
  'contacts.group': 'گروه',
  'contacts.group.all': 'همهٔ مخاطبان',
  'contacts.group.hint': 'تنها اعضای یک گروه نشان داده شود',
  'contacts.group.option': '{$name} ({$size :number})',
  'contacts.options': 'گزینه‌های نمایش',
  'contacts.name-order': 'نمایش نام‌ها',
  'contacts.name-order.formatted': 'همان‌گونه که در مخاطب نوشته شده',
  'contacts.name-order.given-first': 'نخست نام',
  'contacts.name-order.family-first': 'نخست نام خانوادگی',
  'contacts.sort-by': 'مرتب‌سازی بر پایهٔ',
  'contacts.sort-by.family': 'نام خانوادگی',
  'contacts.sort-by.given': 'نام کوچک',
  'contacts.sort-by.display': 'نام نمایشی',
  'contacts.group-by-company': 'گروه‌بندی بر پایهٔ شرکت',
  'contacts.back': 'بازگشت به فهرست',
  'contacts.new': 'مخاطب تازه',
  'contacts.new.address-book': 'دفتر نشانی مخاطب تازه',
  'contacts.edit': 'ویرایش',
  'contacts.delete': 'حذف',
  'contacts.export': 'برون‌برد',
  'contacts.export.hint': 'ذخیرهٔ این مخاطب در یک پرونده',
  'contacts.export-list': 'برون‌برد این مخاطبان',
  'contacts.export-list.hint': 'ذخیرهٔ مخاطبان این فهرست در یک پرونده',
  'contacts.duplicates': 'تکراری‌ها…',
  'contacts.duplicates.hint': 'یافتن مخاطبانی که دو بار هستند، برای ادغام آن‌ها',
  'contacts.delete.question':
    '«{$name}» از «{$book}» حذف شود؟ حذف روی کارساز انجام می‌شود، برای همهٔ دستگاه‌ها و برنامه‌هایی که از این دفتر نشانی استفاده می‌کنند.',
  'contacts.delete.confirm': 'حذف',
  'contacts.delete.cancel': 'نگه داشتن',
  'contacts.delete.changed': 'در این میان این مخاطب در جای دیگری تغییر کرد، پس چیزی حذف نشد. آن را بررسی کنید و اگر هنوز می‌خواهید دوباره حذف کنید.',
  'contacts.deleted': '«{$name}» حذف شد.',
  'contacts.move': 'جابه‌جایی به…',
  'contacts.move.hint': 'جابه‌جایی این مخاطب به دفتر نشانی دیگر',
  'contacts.move.question':
    '«{$name}» از «{$book}» به دفتر نشانی دیگری جابه‌جا شود؟ جابه‌جایی روی کارساز انجام می‌شود، برای همهٔ دستگاه‌ها و برنامه‌هایی که از این دفترهای نشانی استفاده می‌کنند.',
  'contacts.move.target': 'دفتر نشانی',
  'contacts.move.groups': `.input {$count :number}
.match $count
one {{از گروه {$groups} که در «{$book}» است بیرون می‌رود.}}
* {{از گروه‌های {$groups} که در «{$book}» است بیرون می‌رود.}}`,
  'contacts.move.confirm': 'جابه‌جایی',
  'contacts.move.cancel': 'همین‌جا بماند',
  'contacts.move.changed': 'در این میان این مخاطب در جای دیگری تغییر کرد، پس چیزی جابه‌جا نشد. آن را بررسی کنید و اگر هنوز می‌خواهید دوباره جابه‌جا کنید.',
  'contacts.move.gone': 'در این میان این مخاطب در جای دیگری حذف شد: چیزی برای جابه‌جایی نبود.',
  'contacts.move.copied': '«{$name}» در «{$target}» رونوشت شد، اما از «{$book}» برداشته نشد: اکنون در هر دو دفتر نشانی هست.',
  'contacts.move.refused': '«{$target}» این مخاطب را نپذیرفت، شاید چون از پیش آن را دارد. چیزی جابه‌جا نشد.',
  'contacts.groups': 'گروه‌ها…',
  'contacts.groups.hint': 'گروه‌هایی که این مخاطب در آن‌هاست',
  'contacts.new-event.hint': 'دعوت این مخاطب به رویدادی تازه',
  'contacts.groups.heading': 'گروه‌های «{$name}»',
  'contacts.groups.none': 'هنوز گروهی نیست.',
  'contacts.groups.new': 'گروه تازه',
  'contacts.groups.save': 'ذخیره',
  'contacts.groups.cancel': 'لغو',
  'contacts.groups.saved': 'گروه‌های «{$name}» ذخیره شد.',
  'contacts.groups.remove': 'برداشتن از «{$group}»',
  'contacts.groups.removed': '«{$name}» از «{$group}» برداشته شد.',
  'contacts.gone': 'در این میان این مخاطب در جای دیگری حذف شد.',
  'contacts.moved': '«{$name}» به «{$book}» جابه‌جا شد.',
  'contacts.moved.hidden': '«{$name}» به «{$book}» جابه‌جا شد که در فهرست نشان داده نمی‌شود.',
  'contacts.several': 'انتخاب چند مخاطب',
  'contacts.several.count': 'انتخاب‌شده: {$count :number}',
  'contacts.several.all': 'انتخاب همه',
  'contacts.several.end': 'پایان انتخاب',
  'contacts.several.none': 'مخاطبان را در فهرست علامت بزنید: آنچه می‌توان با آنها کرد اینجا می‌آید.',
  'contacts.several.read-only': 'در دفتر نشانی فقط خواندنی، پس تنها می‌توان آنها را برون‌برد: {$count :number}',
  'contacts.several.delete': 'مخاطبان انتخاب‌شده ({$count :number}) حذف شوند؟ آنها روی سرور حذف می‌شوند، برای همهٔ دستگاه‌ها و برنامه‌هایی که از دفتر نشانی آنها استفاده می‌کنند.',
  'contacts.several.move': 'انتقال مخاطبان انتخاب‌شده ({$count :number}) به دفتر نشانی دیگر. آنها روی سرور جابه‌جا می‌شوند، برای همهٔ دستگاه‌ها و برنامه‌هایی که از این دفترها استفاده می‌کنند.',
  'contacts.several.move.groups': 'آنها این گروه‌ها را که به دفتر نشانی کنونی‌شان تعلق دارند ترک می‌کنند: {$groups}',
  'contacts.several.groups': 'گروه‌های مخاطبان انتخاب‌شده ({$count :number})',
  'contacts.several.deleted': 'مخاطبان حذف‌شده: {$count :number}',
  'contacts.several.moved': 'مخاطبان جابه‌جاشده به «{$book}»: {$count :number}',
  'contacts.several.saved': 'مخاطبانی که گروه‌هایشان ذخیره شد: {$count :number}',
  'contacts.several.left': 'انجام نشد و هنوز انتخاب‌شده:',
  'contacts.several.left.changed': 'در این میان در جای دیگری تغییر کرده است: {$names}',
  'contacts.several.left.missing': 'دیگر وجود ندارند: {$names}',
  'contacts.several.left.read-only': 'در دفتر نشانی فقط خواندنی: {$names}',
  'contacts.several.left.stale': 'دوباره از سرور خوانده می‌شوند، کمی بعد دوباره بکوشید: {$names}',
  'contacts.several.left.copied': 'رونوشت شدند، ولی از دفتر پیشین برداشته نشدند: {$names}',
  'contacts.several.left.refused': 'سرور نپذیرفت: {$names}',
  'contacts.several.untried': 'امتحان‌نشده: {$count :number}',
  'contacts.saved': 'ذخیره شد.',
  'contacts.saved.merged': 'ذخیره شد. تغییرهایی که در این میان در جای دیگری داده شده بود با تغییرهای شما ادغام شد.',
  'contacts.saved.stale': 'ذخیره شد. مخاطب دوباره از کارساز خوانده خواهد شد.',

  'duplicates.question': 'آیا این‌ها یک نفرند؟',
  'duplicates.position': 'جفت {$at :number} از {$count :number}',
  'duplicates.reason.card': 'رونوشت‌های یک مخاطب',
  'duplicates.reason.name': 'نام یکسان: {$text}',
  'duplicates.reason.email': 'نشانی رایانامهٔ یکسان: {$text}',
  'duplicates.reason.phone': 'شمارهٔ تلفن یکسان: {$text}',
  'duplicates.merge': 'ادغام…',
  'duplicates.distinct': 'یک نفر نیستند',
  'duplicates.distinct.done': 'این جفت دیگر پیشنهاد نمی‌شود.',
  'duplicates.previous': 'جفت پیشین',
  'duplicates.next': 'جفت بعدی',
  'duplicates.none': 'هیچ دو مخاطبی مانند یک نفر به نظر نمی‌رسند.',
  'duplicates.none.scope': 'تنها در دفترهای نشانی نشان‌داده‌شده که می‌توانید تغییر دهید جست‌وجو می‌شود.',
  'duplicates.set-aside': `.input {$count :number}
.match $count
one {{{$count} جفت به عنوان افراد متفاوت کنار گذاشته شد.}}
* {{{$count} جفت به عنوان افراد متفاوت کنار گذاشته شد.}}`,
  'duplicates.propose-again': 'پیشنهاد دوباره',
  'duplicates.merge.heading': 'ادغام دو مخاطب در یکی',
  'duplicates.merge.explanation':
    'یک مخاطب با محتوای هر دو می‌ماند. دیگری روی کارساز حذف می‌شود، برای همهٔ دستگاه‌ها و برنامه‌هایی که از دفتر نشانی آن استفاده می‌کنند.',
  'duplicates.merge.book': 'دفتر نشانی مخاطبی که می‌ماند',
  'duplicates.merge.lost': 'همراه مخاطب حذف‌شده از دست می‌رود، چون مخاطبی که می‌ماند نمی‌تواند آن را هم داشته باشد: {$properties}.',
  'duplicates.merge.preview': 'مخاطب پس از ادغام',
  'duplicates.merge.confirm': 'ادغام',
  'duplicates.merge.cancel': 'لغو',
  'duplicates.merged': 'دو مخاطب اکنون یکی است: {$name}.',
  'duplicates.changed': 'در این میان یکی از آن دو در جای دیگری تغییر کرد یا حذف شد، پس چیزی ادغام نشد. آن‌ها را بررسی کنید و اگر هنوز می‌خواهید دوباره ادغام کنید.',
  'duplicates.both': 'مخاطب ادغام‌شده ذخیره شد، اما دیگری حذف نشد: هر دو هستند. برای پایان کار دوباره ادغام کنید.',
  'duplicates.both.changed': 'مخاطب ادغام‌شده ذخیره شد، اما در این میان مخاطب دیگر در جای دیگری تغییر کرد و حذف نشد. هر دو را بررسی کنید و دوباره ادغام کنید.',

  'editor.heading.new': 'مخاطب تازه',
  'editor.heading.edit': 'ویرایش «{$name}»',
  'editor.loading': 'در حال بارگیری مخاطب…',
  'editor.refused.missing': 'این مخاطب دیگر در دفتر نشانی نیست.',
  'editor.refused.read-only': 'این دفتر نشانی فقط خواندنی است.',
  'editor.refused.stale': 'این مخاطب دوباره از کارساز خوانده می‌شود. اندکی بعد دوباره بکوشید.',
  'editor.refused.unreadable': 'این مخاطب خوانده نمی‌شود، پس نمی‌توان آن را ویرایش کرد.',
  'editor.refused.version': 'این مخاطب به نسخه‌ای از vCard است که این برنامه ویرایش نمی‌کند.',
  'editor.section.name': 'نام',
  'editor.section.work': 'کار',
  'editor.section.photo': 'عکس',
  'editor.photo.choose': 'انتخاب عکس…',
  'editor.photo.replace': 'جایگزینی عکس…',
  'editor.photo.remove': 'برداشتن عکس',
  'editor.photo.unreadable': 'این پرونده به صورت تصویر خوانده نشد.',
  'editor.photo.heading': 'برش عکس',
  'editor.photo.frame': 'عکس آن‌گونه که ذخیره خواهد شد',
  'editor.photo.help': 'برای برش، تصویر را بکشید یا با کلیدهای جهت جابه‌جا کنید. با لغزنده یا با کلیدهای + و - بزرگ‌نمایی کنید.',
  'editor.photo.zoom': 'بزرگ‌نمایی',
  'editor.photo.use': 'استفاده از این عکس',
  'editor.given': 'نام کوچک',
  'editor.additional': 'نام‌های میانی',
  'editor.family': 'نام خانوادگی',
  'editor.prefix': 'پیشوند',
  'editor.suffix': 'پسوند',
  'editor.formatted': 'نام نمایشی',
  'editor.formatted.hint': 'از نام بالا پیروی می‌کند مگر آن را تغییر دهید؛ اگر خالی بماند از نام، سازمان یا نشانی رایانامه ساخته می‌شود.',
  'editor.more-names': 'فیلدهای بیشتر نام',
  'editor.nickname': 'نام‌های خودمانی، جداشده با ویرگول',
  'editor.phonetic-given': 'نام کوچک، آن‌گونه که تلفظ می‌شود',
  'editor.phonetic-family': 'نام خانوادگی، آن‌گونه که تلفظ می‌شود',
  'editor.organisation': 'سازمان',
  'editor.department': 'بخش',
  'editor.job-title': 'عنوان شغلی',
  'editor.role': 'نقش',
  'editor.label': 'برچسب',
  'editor.label.none': 'بدون برچسب',
  'editor.label.custom': 'برچسب دلخواه…',
  'editor.label.custom-text': 'برچسب دلخواه',
  'editor.preferred': 'ترجیحی',
  'editor.remove': 'برداشتن',
  'editor.remove.label': 'برداشتن {$what} {$position :number}',
  'editor.value.phone': 'شماره',
  'editor.value.email': 'نشانی رایانامه',
  'editor.value.url': 'نشانی وب',
  'editor.value.messaging': 'نشانی پیام‌رسان',
  'editor.value.related': 'نام',
  'editor.date.day': 'روز',
  'editor.date.month': 'ماه',
  'editor.date.year': 'سال، اگر دانسته است',
  'editor.date.as-written': 'نوشته‌شده به صورت «{$value}».',
  'editor.date.incomplete': 'روز و ماه را بنویسید. سال چهار رقم دارد، یا خالی می‌ماند.',
  'editor.date.impossible': 'این ماه چنین روزی ندارد.',
  'editor.value.note': 'یادداشت',
  'editor.street': 'خیابان',
  'editor.locality': 'شهر',
  'editor.region': 'استان',
  'editor.postal-code': 'کد پستی',
  'editor.country': 'کشور',
  'editor.categories': 'دسته‌ها، جداشده با ویرگول',
  'editor.add.phone': 'افزودن شمارهٔ تلفن',
  'editor.add.email': 'افزودن نشانی رایانامه',
  'editor.add.address': 'افزودن نشانی',
  'editor.add.url': 'افزودن نشانی وب',
  'editor.add.messaging': 'افزودن نشانی پیام‌رسان',
  'editor.add.related': 'افزودن شخص مرتبط',
  'editor.add.date': 'افزودن تاریخ',
  'editor.save': 'ذخیره',
  'editor.cancel': 'لغو',
  'editor.saving': 'در حال ذخیره…',
  'editor.error': 'مخاطب ذخیره نشد.',
  'editor.error.too-large': 'مخاطب بزرگ‌تر از آن است که این دفتر نشانی می‌پذیرد.',
  'editor.error.changing': 'مخاطب پیوسته روی کارساز تغییر می‌کند. اندکی بعد دوباره بکوشید.',
  'editor.error.forbidden': 'این حساب اجازهٔ تغییر این دفتر نشانی را ندارد.',
  'editor.error.unauthorized': 'دوباره وارد شوید و سپس ذخیره کنید: تغییرهای شما نگه داشته شده است.',
  'editor.discard.question': 'تغییرهای شما در این مخاطب دور ریخته شود؟',
  'editor.discard.confirm': 'دور ریختن تغییرها',
  'editor.discard.keep': 'ادامهٔ ویرایش',

  'conflict.heading': 'این مخاطب در جای دیگری تغییر کرد',
  'conflict.explanation': 'از زمانی که آغاز کردید این فیلدها هم اینجا و هم در جای دیگری تغییر کرده است. برای هر یک انتخاب کنید چه بماند.',
  'conflict.again': 'هنگام انتخاب شما، این فیلدها یک بار دیگر در جای دیگری تغییر کرد. هنوز چیزی ذخیره نشده است: دوباره انتخاب کنید.',
  'conflict.kept': `.input {$count :number}
.match $count
0 {{تغییرهایی که در جای دیگری در فیلدهای دیگر داده شده نگه داشته می‌شود.}}
1 {{تغییر دیگر شما و تغییرهایی که در جای دیگری در فیلدهای دیگر داده شده نگه داشته می‌شود.}}
one {{{$count} تغییر دیگر شما و تغییرهایی که در جای دیگری در فیلدهای دیگر داده شده نگه داشته می‌شود.}}
* {{{$count} تغییر دیگر شما و تغییرهایی که در جای دیگری در فیلدهای دیگر داده شده نگه داشته می‌شود.}}`,
  'conflict.field': '{$field}',
  'conflict.mine': 'از شما: {$value}',
  'conflict.theirs': 'در جای دیگر: {$value}',
  'conflict.both': 'نگه داشتن هر دو',
  'conflict.removed': 'برداشته‌شده',
  'conflict.photo': 'یک عکس',
  'conflict.save': 'ذخیره با این انتخاب‌ها',
  'conflict.cancel': 'بازگشت به ویرایش',
  'conflict.recreate.heading': 'این مخاطب در جای دیگری حذف شد',
  'conflict.recreate.explanation': 'هنگام ویرایش شما حذف شد. آن را با تغییرهای خود دوباره بسازید، یا تغییرها را دور بریزید.',
  'conflict.recreate': 'ساختن دوباره',
  'conflict.discard': 'دور ریختن تغییرهای من',

  'contact-list.label': 'مخاطبان',
  'contact-list.loading': 'در حال بارگیری مخاطبان…',
  'contact-list.count': `.input {$count :number}
.match $count
one {{{$count} مخاطب}}
* {{{$count} مخاطب}}`,
  'contact-list.filtered': `.input {$total :number}
.match $total
one {{{$count :number} از {$total} مخاطب}}
* {{{$count :number} از {$total} مخاطب}}`,
  'contact-list.none': 'در دفترهای نشانی نشان‌داده‌شده مخاطبی نیست.',
  'contact-list.no-match': 'هیچ مخاطبی جور نیست.',
  'contact-list.no-name': 'بدون نام',
  'contact-list.unreadable': 'مخاطب ناخوانا',
  'contact-list.no-company': 'بدون شرکت',
  'contact-list.address-book': 'در «{$name}»',

  'contact-view.empty': 'برای دیدن یک مخاطب در اینجا، آن را انتخاب کنید.',
  'contact-view.loading': 'در حال بارگیری…',
  'contact-view.missing': 'این مخاطب دیگر در دفترهای نشانی نشان‌داده‌شده نیست.',
  'contact-view.unreadable': 'این مخاطب خوانده نمی‌شود: داده‌هایش vCard معتبری نیست.',
  'contact-view.photo': 'عکس {$name}',
  'contact-view.photo.external': 'عکس در جای دیگری نگهداری می‌شود و بارگیری نشد: {$url}',
  'contact-view.photo.unsupported': 'عکس در قالبی است که این برنامه نشان نمی‌دهد.',
  'contact-view.address-book': 'دفتر نشانی: {$name}',
  'contact-view.company': 'شرکت',
  'contact-view.phonetic': 'تلفظ: {$name}',
  'contact-view.nicknames': 'شناخته‌شده نیز به نام {$names}',
  'contact-view.preferred': 'ترجیحی',
  'contact-view.binary': 'داده‌ها نشان داده نمی‌شود',
  'contact-view.map': 'نقشه',
  'contact-view.map.label': 'نقشهٔ {$place}',
  'contact-view.gender': 'جنسیت',
  'contact-view.gender.M': 'مرد',
  'contact-view.gender.F': 'زن',
  'contact-view.gender.O': 'دیگر',
  'contact-view.gender.N': 'هیچ یا نامربوط',
  'contact-view.gender.U': 'نامشخص',
  'contact-view.section.phone': 'تلفن',
  'contact-view.section.email': 'رایانامه',
  'contact-view.section.address': 'نشانی‌ها',
  'contact-view.section.url': 'وب',
  'contact-view.section.messaging': 'پیام‌رسانی',
  'contact-view.section.related': 'افراد مرتبط',
  'contact-view.section.date': 'تاریخ‌ها',
  'contact-view.section.geo': 'موقعیت',
  'contact-view.section.note': 'یادداشت‌ها',
  'contact-view.section.other': 'دیگر',
  'contact-view.section.categories': 'دسته‌ها',
  'contact-view.section.groups': 'گروه‌ها',
  'contact-view.section.events': 'رویدادها',
  'contact-view.events.limit': 'در تقویم‌های نشان‌داده‌شده',
  'contact-view.events.none': 'در تقویم‌های نشان‌داده‌شده رویدادی با این شخص نیست.',
  'contact-view.events.all': 'همهٔ رویدادها',

  'label.home': 'خانه',
  'label.work': 'کار',
  'label.mobile': 'همراه',
  'label.iphone': 'iPhone',
  'label.main': 'اصلی',
  'label.fax': 'دورنگار',
  'label.home-fax': 'دورنگار خانه',
  'label.work-fax': 'دورنگار کار',
  'label.other-fax': 'دورنگار دیگر',
  'label.pager': 'پیجو',
  'label.voice': 'صوتی',
  'label.text': 'پیامک',
  'label.textphone': 'تلفن متنی',
  'label.video': 'ویدیو',
  'label.car': 'خودرو',
  'label.other': 'دیگر',
  'label.homepage': 'صفحهٔ خانگی',
  'label.blog': 'وبلاگ',
  'label.social': 'نمایهٔ اجتماعی',
  'label.key': 'کلید عمومی',
  'label.source': 'منبع این کارت',
  'label.free-busy': 'زمان‌های آزاد یا مشغول',
  'label.calendar': 'تقویم',
  'label.calendar-request': 'درخواست‌های جلسه',
  'label.directory': 'فهرست راهنما',
  'label.contact': 'صفحهٔ تماس',
  'label.school': 'مدرسه',
  'label.spouse': 'همسر',
  'label.partner': 'شریک زندگی',
  'label.child': 'فرزند',
  'label.parent': 'والد',
  'label.father': 'پدر',
  'label.mother': 'مادر',
  'label.sibling': 'خواهر یا برادر',
  'label.brother': 'برادر',
  'label.sister': 'خواهر',
  'label.kin': 'خویشاوند',
  'label.friend': 'دوست',
  'label.acquaintance': 'آشنا',
  'label.colleague': 'همکار',
  'label.neighbour': 'همسایه',
  'label.assistant': 'دستیار',
  'label.manager': 'مدیر',
  'label.emergency': 'تماس اضطراری',
  'label.agent': 'نماینده',
  'label.birthday': 'زادروز',
  'label.anniversary': 'سالگرد',
  'label.death': 'تاریخ درگذشت',

  'property.tel': 'تلفن',
  'property.email': 'رایانامه',
  'property.adr': 'نشانی',
  'property.url': 'صفحهٔ وب',
  'property.impp': 'پیام‌رسانی',
  'property.note': 'یادداشت',
  'property.fn': 'نام',
  'property.n': 'نام',
  'property.org': 'سازمان',
  'property.label': 'برچسب نشانی',
  'property.lang': 'زبان',
  'property.tz': 'منطقهٔ زمانی',
  'property.geo': 'موقعیت',
  'property.kind': 'گونه',
  'property.birthplace': 'زادگاه',
  'property.deathplace': 'محل درگذشت',
  'property.expertise': 'تخصص',
  'property.hobby': 'سرگرمی',
  'property.interest': 'علاقه',
  'property.mailer': 'برنامهٔ رایانامه',
  'property.sound': 'صدا',
  'property.key': 'کلید عمومی',
  'property.maiden-name': 'نام خانوادگی پیش از ازدواج',
  'property.date': 'تاریخ',
  'property.related': 'مرتبط',

  'browser.outdated': 'این مرورگر بیش از اندازه قدیمی است، پس برنامه نمی‌تواند آغاز شود.',
  'browser.outdated.advice': 'لطفاً آن را به‌روز کنید. برنامه به Firefox {$firefox}، Chrome یا Edge {$chromium}، Safari {$safari} یا نسخه‌ای تازه‌تر نیاز دارد.',
  'browser.missing': 'این مرورگر این‌ها را ندارد:',
  'config.failed': 'این وبگاه درست تنظیم نشده است، پس برنامه نمی‌تواند آغاز شود.',
  'config.failed.advice': 'لطفاً به مدیر این وبگاه خبر دهید؛ جزئیات زیر به کارش می‌آید.',
  'config.unreachable': 'پروندهٔ پیکربندی {$url} بارگیری نشد: درخواست ناموفق بود.',
  'config.status': 'پروندهٔ پیکربندی {$url} بارگیری نشد: کارساز با وضعیت HTTP {$status} پاسخ داد.',
  'config.not-json': 'پروندهٔ پیکربندی {$url} یک JSON معتبر نیست.',
  'config.invalid': 'پروندهٔ پیکربندی {$url} خطا دارد:',
  'config.problem.missing': '{$path}: این تنظیم الزامی است.',
  'config.problem.unknown': '{$path}: تنظیم ناشناخته؛ املای آن را بررسی کنید.',
  'config.problem.not-object': '{$path}: باید شیء باشد.',
  'config.problem.not-string': '{$path}: باید رشته باشد.',
  'config.problem.empty': '{$path}: نباید خالی باشد.',
  'config.problem.not-url': '{$path}: نشانی URL معتبری نیست.',
  'config.problem.not-http-url': '{$path}: باید نشانی URL با http یا https باشد.',
  'config.problem.insecure': '{$path}: باید از https استفاده کند؛ http ساده تنها برای localhost مجاز است.',
  'config.problem.credentials': '{$path}: نباید نام کاربری یا گذرواژه داشته باشد.',
  'config.problem.mode': '{$path}: باید "pinned" یا "open" باشد.',
  'config.problem.servers': '{$path}: باید "any" یا فهرستی از کارسازهای مجاز باشد.',
  'config.problem.not-origin': '{$path}: باید نشانی کارساز بدون مسیر باشد، مانند https://dav.example.org.',
  'config.problem.locale': '{$path}: برچسب زبان معتبری نیست.',
  'config.problem.time-zone': '{$path}: منطقهٔ زمانی‌ای نیست که این مرورگر بشناسد.',
  'config.problem.map-address': '{$path}: باید نشانی URL مطلق http یا https و دارای جانگهدار query باشد.',
  'config.problem.map-coordinates': '{$path}: باید نشانی URL مطلق http یا https و دارای جانگهدارهای latitude و longitude باشد.',
  'config.problem.not-count': '{$path}: باید عددی درست، ۱ یا بیشتر، باشد.',
};
