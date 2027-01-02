// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Translation } from './languages.js';

/**
 * The Turkish catalogue. It addresses the reader as "siz". A name that comes
 * from elsewhere takes no suffix, whose vowels it would command: a noun
 * stands after it ("Ev takvimi") and takes the case. No space before a mark
 * (R-UX-24).
 *
 * It is complete: a message that the English catalogue gains and that this
 * one lacks does not compile. Loaded on demand (ADR 0015).
 */
export const tr: Translation = {
  'common.details': 'Ayrıntılar',
  'common.working': 'İşleniyor…',
  'common.undo': 'Geri al',
  'common.undone': 'Değişiklik geri alındı.',
  'common.undo.changed': 'Bu arada başka yerde bir değişiklik yapıldı, bu yüzden hiçbir şey geri alınmadı.',
  'common.undo.partly': 'Her şey geri alınmadı: bu arada bir bölümü başka yerde değiştirildi ve o bölüm olduğu gibi bırakıldı.',

  'source-link.label': 'Kaynak kodu',
  'accessibility-link.label': 'Erişilebilirlik',

  'shell.signed-in-as': 'Oturum açan: {$user}',
  'shell.signed-in-as-on': 'Oturum açan: {$user}, sunucu: {$server}',
  'shell.sign-out': 'Oturumu kapat',
  'shell.sections': 'Bölümler',
  'shell.section.calendar': 'Takvim',
  'shell.section.contacts': 'Kişiler',
  'shell.preferences': 'Tercihler…',
  'shell.shortcuts': 'Klavye kısayolları…',
  'shell.forget': 'Bu tarayıcıdaki verileri unut',
  'shell.forget.hint':
    'Bu tarayıcıda tutulan takvimleri ve kişileri siler ve bu uygulamanın bütün sekmelerinde oturumu kapatır. Paylaşılan bir bilgisayarda önerilir.',
  'shell.forget.done': 'Bu tarayıcıda tutulan veriler silindi.',
  'shell.forget.failed': 'Bu tarayıcıda tutulan veriler silinemedi.',
  'shell.failed': 'Uygulama başlatılamadı.',
  'shell.failed.advice': 'Sayfayı yeniden yükleyin; sorun sürerse bu sitenin yöneticisine bildirin.',

  'sign-in.heading': 'Oturum açın',
  'sign-in.username': 'Kullanıcı adı',
  'sign-in.password': 'Parola',
  'sign-in.advanced': 'Gelişmiş',
  'sign-in.start-url': 'Hesabınızın veya bir koleksiyonun adresi',
  'sign-in.start-url.hint': 'Yalnızca hizmet bulunamadığında gerekir: yöneticinizin verdiği adres, örneğin /dav/alice/.',
  'sign-in.submit': 'Oturum aç',
  'sign-in.progress': 'Oturum açılıyor…',
  'sign-in.colon': 'Kullanıcı adında iki nokta (:) olamaz.',
  'sign-in.start-url.invalid': 'Bu adres, uygulamanın sunucusunda değil: {$origin}.',
  'sign-in.server': 'Sunucu veya e-posta adresi',
  'sign-in.server.hint': 'Örneğin dav.example.org. Kullanıcı adınız ve parolanız yalnızca bu sunucuya gönderilir.',
  'sign-in.server.hint.listed': 'Şunlardan biri: {$servers}. Kullanıcı adınız ve parolanız yalnızca bu sunucuya gönderilir.',
  'sign-in.server.invalid': 'Bu, ne bir sunucu adresi ne de bir e-posta adresi.',
  'sign-in.server.insecure': 'Adres https ile başlamalıdır: parola hiçbir zaman şifrelenmeden gönderilmez.',
  'sign-in.server.not-allowed': 'Bu uygulama bu sunucuyla kullanılamaz.',
  'sign-in.server.moved':
    'Bu sunucu, takvimlerinin ve kişilerinin başka bir sunucuda olduğunu bildiriyor: {$server}. Kullanıcı adınız ve parolanız oraya gönderilmedi.',
  'sign-in.server.moved.advice': 'Yalnızca o sunucuyu tanıyorsanız devam edin.',
  'sign-in.server.moved.continue': '{$server} ile devam et',

  'reauth.heading': 'Yeniden oturum açın',
  'reauth.explanation': 'Sunucu artık parolanızı kabul etmiyor. Devam etmek için parolanızı yeniden yazın; bu ekrandaki hiçbir şey kaybolmaz.',
  'reauth.submit': 'Devam et',
  'reauth.progress': 'Denetleniyor…',

  'diagnosis.unauthorized': 'Kullanıcı adı veya parola yanlış.',
  'diagnosis.unauthorized.advice': 'İkisini de denetleyip yeniden deneyin.',
  'diagnosis.forbidden': 'Bu hesabın bu sunucuyu kullanma izni yok.',
  'diagnosis.forbidden.advice': 'Sunucunun yöneticisinden erişim isteyin.',
  'diagnosis.forbidden.explanation': 'Sunucu 403 Forbidden yanıtını verdi: hesabın sunucudaki izinlerini denetleyin.',
  'diagnosis.cors': 'Sunucuya ulaşılıyor ancak bu uygulamanın isteklerini reddediyor.',
  'diagnosis.cors.advice': 'Bu sitenin yöneticisine bildirin.',
  'diagnosis.cors.advice.open': 'Buna o sunucunun yöneticisi izin vermelidir.',
  'diagnosis.cors.explanation':
    'Tarayıcı yanıtı engelledi: DAV sunucusu, bu uygulamanın kökenine izin veren CORS başlıkları göndermelidir (belirtim, bölüm 8.3).',
  'diagnosis.network': 'Sunucuya ulaşılamıyor.',
  'diagnosis.network.advice': 'Ağ bağlantınızı denetleyip yeniden deneyin.',
  'diagnosis.network.advice.open': 'Adresi ve ağ bağlantınızı denetleyip yeniden deneyin.',
  'diagnosis.network.explanation': 'Ağ, DNS veya sertifika sorunu: tarayıcılar bunları birbirinden ayırmaz.',
  'diagnosis.timeout': 'Sunucu zamanında yanıt vermedi.',
  'diagnosis.timeout.advice': 'Birazdan yeniden deneyin.',
  'diagnosis.timeout.explanation': 'İstek, süre sınırı dolunca bırakıldı.',
  'diagnosis.no-service': 'Bu adreste takvim veya kişi hizmeti bulunamadı.',
  'diagnosis.no-service.advice': 'Bu sitenin yöneticisine bildirin veya “Gelişmiş” bölümünde hesabınızın adresini verin.',
  'diagnosis.no-service.advice.open': 'Adresi denetleyin veya hesabınızın tam adresini, o sunucunun yöneticisinin verdiği biçimde yazın.',
  'diagnosis.no-service.explanation': 'Principal bulunamadı: sunucu 404 veya 405 ya da current-user-principal içermeyen bir multistatus yanıtı verdi.',
  'diagnosis.unexpected': 'Sunucu beklenmedik bir yanıt verdi.',
  'diagnosis.unexpected.advice': 'Bu sitenin yöneticisine bildirin.',
  'diagnosis.unexpected.explanation': 'Yanıt XML değil ya da WebDAV’ın gerektirdiği multistatus değil.',
  'diagnosis.server-error': 'Sunucuda yanıt verirken bir hata oluştu.',
  'diagnosis.server-error.advice': 'Daha sonra yeniden deneyin; sorun sürerse bu sitenin yöneticisine bildirin.',
  'diagnosis.server-error.explanation': 'Sunucu 5xx durumuyla yanıt verdi.',
  'diagnosis.refused': 'Bu adrese izin verilmiyor.',
  'diagnosis.refused.advice': 'İstekler yalnızca bu uygulamanın sunucusuna, HTTPS üzerinden gidebilir.',
  'diagnosis.refused.explanation': 'İstek gönderilmeden önce reddedildi.',
  'diagnosis.moved': 'Sunucu bu uygulamayı başka bir adrese yönlendiriyor.',
  'diagnosis.moved.advice': 'Bu sitenin yöneticisine bildirin.',
  'diagnosis.moved.explanation': 'İstek, kimlik bilgilerinin izlemediği başka bir kökene yönlendirildi: DAV tabanı, yanıt veren adres olmalıdır.',
  'diagnosis.policy': 'Bu uygulama bu sunucuya ulaşacak biçimde ayarlanmamış.',
  'diagnosis.policy.advice': 'Bu sitenin yöneticisine bildirin.',
  'diagnosis.policy.explanation':
    'Tarayıcı isteği engelledi: bu sitenin Content-Security-Policy başlığındaki connect-src yönergesi DAV sunucusunun kökenini içermelidir (belirtim, bölüm 8.3).',
  'diagnosis.storage': 'Bu tarayıcı, bu uygulama için sakladığı verileri kullanamadı.',
  'diagnosis.storage.advice': 'Sayfayı yeniden yükleyin; sorun sürerse bu cihazda yer açın.',
  'diagnosis.storage.explanation': 'Yerel veritabanı (IndexedDB) kullanılamıyor: dolu, silinmiş veya burada izinli değil.',
  'diagnosis.not-loaded': 'Uygulamanın bu bölümü alınamadı.',
  'diagnosis.not-loaded.advice': 'Sayfayı yeniden yükleyip tekrar deneyin.',
  'diagnosis.not-loaded.explanation': 'Dosyalarından biri gelmedi: ağ çalışmadı veya site bu sayfa açıldıktan sonra güncellendi.',
  'diagnosis.signed-out': 'Oturumunuz kapalı.',
  'diagnosis.signed-out.advice': 'Oturum açın, sonra yeniden deneyin.',
  'diagnosis.other': 'Beklenmedik bir sorun oluştu.',
  'diagnosis.other.advice': 'Yeniden deneyin; sorun sürerse bu sitenin yöneticisine bildirin.',
  'diagnosis.other.explanation': 'Uygulamanın sınıflandıramadığı bir hata; aşağıdaki satırlar hata bildiriminde işe yarar.',

  'detail.request': 'İstek: {$method} {$url}',
  'detail.status': 'HTTP durumu: {$status}',
  'detail.content-type': 'İçerik türü: {$type}',
  'detail.error': 'Hata: {$kind}, {$message}',
  'detail.address': 'Yukarıdaki adres kullanıcı adınızı içerebilir: bu satırları başkasına iletmeden önce onu silin.',

  'collections.heading': 'Takvimleriniz ve adres defterleriniz',
  'collections.address-books': 'Adres defterleri',
  'collections.calendars': 'Takvimler',
  'collections.other-calendars': 'Etkinlik içermeyen takvimler',
  'collections.other-calendars.hint': 'Bu takvimlerde yalnızca bu uygulamanın göstermediği görevler veya günlük kayıtları var.',
  'collections.read-only': '(salt okunur)',
  'collections.busy-only': '(yalnızca meşgul saatler)',
  'collections.busy-times.refused': 'Sunucu bu kişinin ne zaman meşgul olduğunu artık bildirmiyor. Belki bu bilgi artık paylaşılmıyor.',
  'collections.busy-times.failed': 'Sunucu bu kişinin ne zaman meşgul olduğunu bildiremedi.',
  'collections.choose': 'Gösterilecek takvimleri ve adres defterlerini seçin. Bunu istediğiniz zaman değiştirebilirsiniz.',
  'collections.none': 'Bu hesapta henüz takvim veya adres defteri yok.',
  'collections.none.advice': 'Bunları başka bir uygulamayla oluşturun veya sunucuyu yöneten kişiye sorun.',
  'collections.none.create': 'Aşağıdan bir tane oluşturun.',
  'collections.empty.addressbook': 'Henüz adres defteri yok.',
  'collections.empty.calendar': 'Henüz takvim yok.',
  'collections.new.addressbook': 'Yeni adres defteri…',
  'collections.new.calendar': 'Yeni takvim…',
  'collections.edit.label.addressbook': '{$name} adres defterini düzenle',
  'collections.edit.label.calendar': '{$name} takvimini düzenle',
  'collections.dialog.new.addressbook': 'Yeni adres defteri',
  'collections.dialog.new.calendar': 'Yeni takvim',
  'collections.dialog.edit.addressbook': '{$name} adres defterini düzenle',
  'collections.dialog.edit.calendar': '{$name} takvimini düzenle',
  'collections.name': 'Ad',
  'collections.name.taken.addressbook': 'Bu ad başka bir adres defterinde kullanılıyor.',
  'collections.name.taken.calendar': 'Bu ad başka bir takvimde kullanılıyor.',
  'collections.color': 'Renk',
  'collections.no-color': 'Renk yok',
  'collections.create': 'Oluştur',
  'collections.save': 'Kaydet',
  'collections.cancel': 'İptal',
  'collections.delete.addressbook': 'Bu adres defterini sil…',
  'collections.delete.calendar': 'Bu takvimi sil…',
  'collections.delete.question.addressbook': `.input {$count :number}
.match $count
0 {{{$name} adres defteri silinsin mi? İçinde kişi yok.}}
one {{{$name} adres defteri ve içindeki kişi silinsin mi?}}
* {{{$name} adres defteri ve içindeki {$count} kişi silinsin mi?}}`,
  'collections.delete.question.calendar': `.input {$count :number}
.match $count
0 {{{$name} takvimi silinsin mi? İçinde etkinlik yok.}}
one {{{$name} takvimi ve içindeki etkinlik silinsin mi?}}
* {{{$name} takvimi ve içindeki {$count} etkinlik silinsin mi?}}`,
  'collections.delete.unseen': 'İçinde bu uygulamanın göstermediği şunlar da var:',
  'collections.delete.unseen.none': 'İçinde görev veya günlük kaydı yok.',
  'collections.delete.unseen.tasks': `.input {$count :number}
.match $count
one {{{$count} görev}}
* {{{$count} görev}}`,
  'collections.delete.unseen.journals': `.input {$count :number}
.match $count
one {{{$count} günlük kaydı}}
* {{{$count} günlük kaydı}}`,
  'collections.delete.unseen.confirm': 'Bunları da sil',
  'collections.delete.scheduling.yes':
    'Etkinliklerin başka katılımcıları varsa sunucu onlara kendiliğinden bildirir: davet edilenlere etkinliğin iptal edildiğini, davet edenlere davetin reddedildiğini.',
  'collections.delete.scheduling.maybe':
    'Etkinliklerin başka katılımcıları varsa sunucu onlara kendiliğinden bildirebilir: davet edilenlere etkinliğin iptal edildiğini, davet edenlere davetin reddedildiğini.',
  'collections.delete.warning': 'Silme işlemi sunucuda, bunu kullanan bütün aygıtlar ve programlar için yapılır. Geri alınamaz.',
  'collections.delete.changed.addressbook': 'Adres defteri bu arada değişti, bu yüzden hiçbir şey silinmedi.',
  'collections.delete.changed.calendar': 'Takvim bu arada değişti, bu yüzden hiçbir şey silinmedi.',
  'collections.delete.confirm.addressbook': 'Adres defterini sil',
  'collections.delete.confirm.calendar': 'Takvimi sil',
  'collections.delete.keep': 'Koru',
  'collections.working': 'İşleniyor…',
  'collections.error': 'Hiçbir şey değiştirilmedi.',
  'collections.created.addressbook': '{$name} adres defteri oluşturuldu.',
  'collections.created.calendar': '{$name} takvimi oluşturuldu.',
  'collections.updated.addressbook': '{$name} adres defteri kaydedildi.',
  'collections.updated.calendar': '{$name} takvimi kaydedildi.',
  'collections.color-refused.addressbook': 'Sunucu adres defterleri için renk saklamıyor, bu yüzden rengi yok.',
  'collections.color-refused.calendar': 'Sunucu takvimler için renk saklamıyor, bu yüzden rengi yok.',
  'collections.deleted.addressbook': '{$name} adres defteri silindi.',
  'collections.deleted.calendar': '{$name} takvimi silindi.',
  'collections.delete.conflict': 'Sunucu silmeyi reddediyor: {$name}. Belki başkalarının da erişimi var; önce paylaşımı durdurun.',
  'collections.import': 'İçe aktar…',
  'collections.import.hint': 'Bir dosyadaki etkinlikleri veya kişileri bir takvime ya da adres defterine ekle',
  'collections.export': 'Dışa aktar…',
  'collections.export.hint': 'Bütün bir takvimi veya adres defterini dosyaya kaydet',

  'import.heading': 'Dosyadan içe aktar',
  'import.heading.named': 'İçe aktarılan dosya: {$name}',
  'import.drop': 'İçe aktarmak için dosyayı bırakın',
  'import.drop.several': 'Her seferinde bir dosya',
  'import.intro': 'Bir .ics dosyasındaki etkinlikler veya bir .vcf dosyasındaki kişiler. Herhangi bir şey yazılmadan önce dosyanın içeriğini görürsünüz.',
  'import.file': 'Dosya',
  'import.cancel': 'İptal',
  'import.close': 'Kapat',
  'import.other-file': 'Başka bir dosya seç',
  'import.reading': '{$name} okunuyor…',
  'import.error.nothing': 'Bu dosyada ne etkinlik ne de kişi var: {$name}.',
  'import.error.too-large': 'Burada içe aktarılabilecek en büyük dosya {$megabytes :number} MB; {$name} daha büyük.',
  'import.error.too-many': 'Bir kerede en çok {$items :number} etkinlik veya kişi içe aktarılabilir; {$name} daha fazlasını içeriyor.',
  'import.error.failed': 'Bu dosya okunamadı: {$name}.',
  'import.error.encoding': '{$name} dosyasını, geldiği programla veya bir metin düzenleyicisiyle UTF-8 olarak yeniden kaydedin, sonra içe aktarın.',
  'import.encoding':
    'Dosya, harflerinin nasıl kodlandığını belirtmiyor ve olması gerektiği gibi UTF-8 değil. Batı Avrupa dosyalarının çoğu gibi (Windows-1252) okunduğunda şöyle diyor:',
  'import.encoding.question': 'Bu doğru okunuyor mu?',
  'import.encoding.yes': 'Evet, devam et',
  'import.encoding.no': 'Hayır',
  'import.count.calendar': `.input {$count :number}
.match $count
one {{Dosyada {$count} etkinlik var.}}
* {{Dosyada {$count} etkinlik var.}}`,
  'import.count.addressbook': `.input {$count :number}
.match $count
one {{Dosyada {$count} kişi var.}}
* {{Dosyada {$count} kişi var.}}`,
  'import.target': 'İçe aktarılacak yer',
  'import.no-target.calendar': 'Gösterilen takvimlerin hiçbirine yazılamıyor. Birini gösterin veya oluşturun, sonra dosyayı içe aktarın.',
  'import.no-target.addressbook': 'Gösterilen adres defterlerinin hiçbirine yazılamıyor. Birini gösterin veya oluşturun, sonra dosyayı içe aktarın.',
  'import.comparing': '{$name} ile karşılaştırılıyor…',
  'import.compare.failed': 'Dosya {$name} ile karşılaştırılamadı, bu yüzden oraya hiçbir şey aktarılamaz.',
  'import.new': `.input {$count :number}
.match $count
one {{{$count} yeni.}}
* {{{$count} yeni.}}`,
  'import.same': `.input {$count :number}
.match $count
one {{{$count} tanesi aynı içerikle zaten var.}}
* {{{$count} tanesi aynı içerikle zaten var.}}`,
  'import.differing': `.input {$count :number}
.match $count
one {{{$count} tanesi farklı içerikle zaten var.}}
* {{{$count} tanesi farklı içerikle zaten var.}}`,
  'import.policy': 'Farklı olanlar',
  'import.policy.skip': 'Sunucudaki gibi bırak',
  'import.policy.update': 'Dosyadakilerle değiştir',
  'import.policy.copy': 'Dosyadakileri yanlarına kopya olarak aktar',
  'import.older': `.input {$count :number}
.match $count
one {{Bunlardan {$count} tanesi dosyada sunucudakinden daha eski.}}
* {{Bunlardan {$count} tanesi dosyada sunucudakinden daha eski.}}`,
  'import.kept': `.input {$count :number}
.match $count
one {{Bunlardan {$count} tanesi bir görev veya günlük kaydı da içeriyor ya da okunamıyor; hiçbir zaman değiştirilmez.}}
* {{Bunlardan {$count} tanesi bir görev veya günlük kaydı da içeriyor ya da okunamıyor; hiçbir zaman değiştirilmez.}}`,
  'import.notify': 'Başka kişiler',
  'import.notify.attendees': `.input {$count :number}
.match $count
one {{{$count} etkinlik sizin toplantınız.}}
* {{{$count} etkinlik sizin toplantınız.}}`,
  'import.notify.organizer': `.input {$count :number}
.match $count
one {{{$count} etkinlik yanıtladığınız bir davet.}}
* {{{$count} etkinlik yanıtladığınız davetler.}}`,
  'import.notify.yes': 'Sunucu kişilere kendiliğinden yazar: konuklarınızı yeniden davet eder ve yanıtlarınızı yeniden gönderir.',
  'import.notify.maybe': 'Sunucu kişilere kendiliğinden yazabilir: konuklarınızı yeniden davet eder ve yanıtlarınızı yeniden gönderir.',
  'import.notify.option': 'Sunucunun onlara yazmasına izin ver',
  'import.notify.hint': 'Aksi halde ne şimdi ne de bu etkinlikleri sonra değiştirdiğinizde kimseye bildirilir.',
  'import.list': 'Dosyanın içeriği',
  'import.list.title.calendar': 'Etkinlik',
  'import.list.title.addressbook': 'Kişi',
  'import.list.when': 'Zaman',
  'import.list.outcome': 'İçe aktarma',
  'import.outcome.new': 'Yeni',
  'import.outcome.same': 'Zaten var',
  'import.outcome.skip': 'Sunucudaki gibi kalır',
  'import.outcome.update': 'Değiştirilir',
  'import.outcome.older': 'Eski bir sürümle değiştirilir',
  'import.outcome.copy': 'Kopyalanır',
  'import.outcome.kept': 'Hiçbir zaman değiştirilmez',
  'import.more': 'Daha fazla göster (kalan: {$count :number})',
  'import.skipped': `.input {$count :number}
.match $count
one {{Dosyadaki {$count} öğe dışarıda bırakıldı}}
* {{Dosyadaki {$count} öğe dışarıda bırakıldı}}`,
  'import.skipped.line': 'Satır',
  'import.skipped.title': 'Öğe',
  'import.skipped.reason': 'Neden',
  'import.skip.task': 'Görev: yalnızca etkinlikler içe aktarılır',
  'import.skip.journal': 'Günlük kaydı: yalnızca etkinlikler içe aktarılır',
  'import.skip.other': 'Ne etkinlik ne de kişi',
  'import.skip.unreadable': 'Okunamıyor',
  'import.skip.incomplete.calendar': 'Ne zaman başladığı belirtilmemiş',
  'import.skip.incomplete.addressbook': 'Kimsenin adı geçmiyor',
  'import.skip.message': 'Etkinlik değil, bir yanıt veya iptal',
  'import.skip.old-format': 'Eskimiş bir biçim olan vCalendar 1.0 ile yazılmış',
  'import.skip.repeated': 'Dosyada bunun daha yeni bir sürümü var',
  'import.submit.calendar': `.input {$count :number}
.match $count
0 {{İçe aktarılacak bir şey yok}}
one {{{$count} etkinliği içe aktar}}
* {{{$count} etkinliği içe aktar}}`,
  'import.submit.addressbook': `.input {$count :number}
.match $count
0 {{İçe aktarılacak bir şey yok}}
one {{{$count} kişiyi içe aktar}}
* {{{$count} kişiyi içe aktar}}`,
  'import.writing': 'İçe aktarılıyor: {$name}…',
  'common.progress': '{$done :number} / {$total :number}',
  'common.stop': 'Durdur',
  'common.stopping': 'Durduruluyor…',
  'import.report.created.calendar': `.input {$count :number}
.match $count
0 {{İçe aktarılan yeni etkinlik yok: {$name}.}}
one {{İçe aktarılan yeni etkinlik sayısı: {$count}, {$name}.}}
* {{İçe aktarılan yeni etkinlik sayısı: {$count}, {$name}.}}`,
  'import.report.created.addressbook': `.input {$count :number}
.match $count
0 {{İçe aktarılan yeni kişi yok: {$name}.}}
one {{İçe aktarılan yeni kişi sayısı: {$count}, {$name}.}}
* {{İçe aktarılan yeni kişi sayısı: {$count}, {$name}.}}`,
  'import.report.updated': `.input {$count :number}
.match $count
one {{{$count} tanesi değiştirildi.}}
* {{{$count} tanesi değiştirildi.}}`,
  'import.report.failed': `.input {$count :number}
.match $count
one {{{$count} tanesi içe aktarılamadı.}}
* {{{$count} tanesi içe aktarılamadı.}}`,
  'import.report.left': `.input {$count :number}
.match $count
one {{{$count} tanesi denenmedi. Devam etmek için aynı dosyayı yeniden içe aktarın: zaten var olanlar tanınır.}}
* {{{$count} tanesi denenmedi. Devam etmek için aynı dosyayı yeniden içe aktarın: zaten var olanlar tanınır.}}`,
  'import.ended.aborted': 'İçe aktarmayı durdurdunuz.',
  'import.ended.busy': 'Sunucu şimdilik başka bir şey kabul etmiyor.',
  'import.ended.full': 'Sunucuda bu hesap için yer kalmadı.',
  'import.failure.answer': 'Yanıt',
  'import.failure.changed': 'Bu arada sunucuda değişti ve orada olduğu gibi kalıyor',
  'import.failure.too-large': 'Sunucunun kabul ettiğinden daha büyük',
  'import.failure.refused': 'Sunucu reddetti',
  'import.failure.failed': 'Sunucuda hata oluştu',

  'export.heading': 'Dosyaya dışa aktar',
  'export.intro': 'Bir takvim tek bir .ics dosyası, bir adres defteri tek bir .vcf dosyası olur; içerdikleri her şeyle birlikte.',
  'export.which': 'Takvim veya adres defteri',
  'export.save': 'Dosyayı kaydet',
  'export.cancel': 'İptal',
  'export.empty': 'Dışa aktarılacak bir şey yok: {$name}.',
  'export.unreadable': 'Hiçbir şey dışa aktarılmadı: sunucudaki içerik okunamıyor.',
  'export.done': 'Dışa aktarılan dosya: {$file}.',
  'export.left': `.input {$count :number}
.match $count
one {{Dışa aktarılan dosya: {$file}. Okunamayan {$count} öğe dışarıda kaldı.}}
* {{Dışa aktarılan dosya: {$file}. Okunamayan {$count} öğe dışarıda kaldı.}}`,

  'preferences.heading': 'Tercihler',
  'preferences.language': 'Dil',
  'preferences.language.default': 'Varsayılan ({$language})',
  'preferences.refresh': 'Takvimleri ve kişileri yenile',
  'preferences.refresh.every': `.input {$minutes :number}
.match $minutes
1 {{Her dakika}}
60 {{Her saat}}
one {{Her {$minutes} dakikada bir}}
* {{Her {$minutes} dakikada bir}}`,
  'preferences.refresh.never': 'Yalnızca istediğimde',
  'preferences.shortcuts': 'Kısayol olarak tek tuşlar',
  'preferences.shortcuts.hint': 'Bilgisayara sesle yazdırıyorsanız veya sık sık yanlışlıkla bir tuşa basıyorsanız kapatın. Listeleri hesabınızın menüsündedir.',
  'preferences.reminders': 'Etkinlik anımsatıcıları',
  'preferences.reminders.page': 'Bu sayfada',
  'preferences.reminders.system': 'Bu sayfada ve sistem bildirimi olarak',
  'preferences.reminders.none': 'Yok',
  'preferences.reminders.hint': 'Anımsatıcılar bu uygulama açık olduğu sürece gösterilir.',
  'preferences.reminders.ask': 'Bu tarayıcı, bildirim göstermeden önce izninizi ister.',
  'preferences.reminders.allow': 'Bildirimlere izin ver…',
  'preferences.reminders.denied':
    'Bu tarayıcı bu sitenin bildirim göstermesine izin vermiyor: anımsatıcılar yalnızca bu sayfada gösterilir. Bunu tarayıcının ayarlarından değiştirebilirsiniz.',
  'preferences.reminders.unsupported': 'Bu tarayıcı bu site için bildirim gösteremiyor: anımsatıcılar yalnızca bu sayfada gösterilir.',
  'preferences.address': 'E-posta adresiniz',
  'preferences.address.hint': 'Etkinliklerinizin davetlerinde bu adresle anılırsınız. Sunucunuz bunu bildirmiyor; tercihlerinizle birlikte saklanır.',
  'preferences.address.invalid': 'Bu bir e-posta adresi değil: saklanmadı.',
  'preferences.kept.server':
    'Sunucunuz bu tercihleri, takvimin ve kişilerin görüntüleme seçeneklerini ve neyin gösterileceğini saklar: oturum açtığınız her tarayıcıda sizi izlerler.',
  'preferences.kept.pending': 'Son değişiklikler henüz sunucunuza yazılamadı. Bu tarayıcı onları saklıyor ve daha sonra oraya yazacak.',
  'preferences.kept.browser': 'Sunucunuz tercihleri saklamıyor. Bu tarayıcıda kalırlar ve verileriyle birlikte kaybolurlar.',
  'preferences.close': 'Kapat',
  'shortcuts.heading': 'Klavye kısayolları',
  'shortcuts.key': 'Tuş',
  'shortcuts.key.delete': 'Delete',
  'shortcuts.key.ctrl': 'Ctrl',
  'shortcuts.key.enter': 'Enter',
  'shortcuts.key.escape': 'Esc',
  'shortcuts.next': 'Sonraki kişi',
  'shortcuts.previous': 'Önceki kişi',
  'shortcuts.on': 'Bir alana veya forma yazmadığınız sürece tek bir tuş, o adı taşıyan düğmenin yaptığını yapar. Bu kısayollar tercihlerden kapatılır.',
  'shortcuts.off': 'Bu kısayollar kapalı. Tercihlerden açılır.',
  'shortcuts.tip': '{$label} ({$key})',
  'shortcuts.tip.key': 'Kısayol: {$key}',

  'reminders.heading': 'Anımsatıcılar',
  'reminders.news': 'Anımsatıcı: {$title}, {$when}',
  'reminders.now': 'şimdi',
  'reminders.show': 'Göster',
  'reminders.show.label': 'Göster: {$title}',
  'reminders.dismiss': 'Kapat',
  'reminders.dismiss.label': 'Anımsatıcıyı kapat: {$title}',
  'reminders.dismiss.all': 'Tümünü kapat',

  'sync.refresh': 'Yenile',
  'sync.refresh.hint': 'Nelerin değiştiğini sunucuya sor',
  'sync.progress': 'Yenileniyor…',
  'sync.failed': 'Son yenileme başarısız oldu.',
  'sync.failed.some': 'Yenilenmeyenler: {$names}. Geri kalanı güncel.',
  'sync.offline': 'Bu tarayıcı çevrimdışı.',
  'sync.offline.advice': 'Sakladıklarını okuyabilirsiniz. Bağlantı geri gelene kadar değişiklikler kaydedilemez.',
  'sync.as-of': 'Gördüklerinizin tarihi: {$time}.',

  'calendar.label': 'Etkinlikler',
  'calendar.side': 'Tarih ve takvimler',
  'calendar.picker': 'Tarih seçin',
  'calendar.untitled': 'Başlıksız',
  'calendar.all-day': 'Tüm gün',
  'calendar.timed': 'Saatli',
  'calendar.time': 'Saat',
  'calendar.empty': 'Bu günlerde etkinlik yok.',
  'calendar.previous-month': 'Önceki ay',
  'calendar.next-month': 'Sonraki ay',
  'calendar.more': '{$count :number} tane daha',
  'calendar.count': `.input {$count :number}
.match $count
one {{{$count} etkinlik}}
* {{{$count} etkinlik}}`,
  'calendar.place.keys': 'Alt ve ok tuşları etkinliği taşır; Alt, Shift ve ok tuşları bitişini değiştirir',
  'calendar.place.confirm': 'Onaylamak için Enter, iptal etmek için Escape',
  'calendar.place.cancelled': 'Taşınmadı',
  'calendar.place.fixed': 'Bu etkinlik taşınamaz',
  'calendar.earlier': 'Daha önce',
  'calendar.later': 'Daha sonra',
  'calendar.today': 'Bugün',
  'calendar.move': 'Tarihler',
  'calendar.view': 'Görünüm',
  'calendar.view.month': 'Ay',
  'calendar.view.weeks': 'Haftalar',
  'calendar.view.week': 'Hafta',
  'calendar.view.day': 'Gün',
  'calendar.view.agenda': 'Liste',
  'calendar.loading': 'Etkinlikler yükleniyor…',
  'calendar.search': 'Etkinliklerde ara',
  'calendar.search.found': `.input {$count :number}
.match $count
0 {{Etkinlik bulunamadı}}
one {{{$count} etkinlik bulundu}}
* {{{$count} etkinlik bulundu}}`,
  'calendar.search.none': 'Gösterilen takvimlerdeki hiçbir etkinlik bu sözcüklerin tümünü içermiyor.',
  'calendar.search.coming': 'Yaklaşan',
  'calendar.search.past': 'Geçmiş',
  'calendar.search.more': 'Daha fazla göster (kalan: {$count :number})',
  'calendar.search.back': 'Takvime dön',
  'calendar.search.export': 'Bu etkinlikleri dışa aktar',
  'calendar.search.export.hint': 'Bulunan etkinlikleri dosyaya kaydet',
  'calendar.search.show': 'Takvimde göster',
  'calendar.unreadable': `.input {$count :number}
.match $count
one {{{$name} takvimindeki {$count} etkinlik okunamıyor ve gösterilmiyor.}}
* {{{$name} takvimindeki {$count} etkinlik okunamıyor ve gösterilmiyor.}}`,
  'calendar.zone': 'Saat dilimi: {$zone}',
  'calendar.options': 'Görüntüleme seçenekleri',
  'calendar.option.zone': 'Saat dilimi',
  'calendar.option.zone.default': 'Varsayılan ({$zone})',
  'calendar.option.weeks': 'Birkaç haftalık görünümde gösterilen hafta sayısı',
  'calendar.option.first-day': 'Haftanın ilk günü',
  'calendar.option.as-region': 'Bölgenizdeki gibi ({$value})',
  'calendar.option.weekend': 'Hafta sonu',
  'calendar.option.hours': 'Çalışma saatleri',
  'calendar.option.hours.from': 'Başlangıç',
  'calendar.option.hours.to': 'Bitiş',
  'calendar.option.clock': 'Saat biçimi',
  'calendar.option.background': 'Arka plandaki takvimler',
  'calendar.option.background.hint': 'Bunların etkinlikleri daha soluktur, gün doluyken yer açar ve anımsatıcıları yoktur.',
  'calendar.option.clock.h12': '12 saat',
  'calendar.option.clock.h23': '24 saat',
  'calendar.note.repeats': 'yineleniyor',
  'calendar.note.tentative': 'geçici',
  'calendar.note.cancelled': 'iptal edildi',
  'calendar.note.declined': 'reddettiniz',
  'calendar.note.perhaps': 'katılabilirsiniz',
  'calendar.note.unanswered': 'yanıtınızı bekliyor',
  'calendar.note.free': 'sizi meşgul göstermez',
  'calendar.birthdays': 'Doğum günleri',
  'calendar.birthday': '{$name} ({$age :number})',
  'calendar.issue.unknown-zone': 'Saat dilimi bilinmiyor: gösterilen saat yanlış olabilir.',
  'calendar.issue.rule': 'Yinelemesi okunamadı: yalnızca ilk tarihi gösteriliyor.',
  'calendar.issue.incomplete': 'Çok sık yineleniyor: bazı tarihleri gösterilmiyor.',
  'calendar.issue.end': 'Bitişi okunamadı: yalnızca başlangıcı gösteriliyor.',
  'calendar.issue.same-uid': 'Aynı tanımlayıcıyı taşıyan diğer etkinlikler gösterilmiyor.',

  'event-view.loading': 'Yükleniyor…',
  'event-view.missing': 'Bu etkinlik değişti veya silindi. Takvimin şimdiki durumunu görmek için bu pencereyi kapatın.',
  'event-view.close': 'Kapat',
  'event-view.when': 'Zaman',
  'event-view.own-zone': 'Girildiği saat dilimi: {$zone}',
  'event-view.repeats': 'Yineleme',
  'event-view.calendar': 'Takvim',
  'event-view.status': 'Durum',
  'event-view.location': 'Yer',
  'event-view.conference': 'Konferans',
  'event-view.url': 'Web',
  'event-view.organizer': 'Düzenleyen',
  'event-view.attendees': 'Katılımcılar',
  'event-view.attendee': '{$name}: {$answer}',
  'event-view.attendee.optional': '{$name} (isteğe bağlı): {$answer}',
  'event-view.add-contact': 'Kişilere ekle: {$name}',
  'event-view.attendee.unreached': 'Sunucu daveti iletemedi.',
  'event-view.unsent':
    'Sunucunuz kimseye yazmıyor: davet edilenler bu etkinliği ve değişikliklerini sizden öğrenir. Daveti bir iletiye ekleyin: iletiyi alan kişi, etkinliği bir takvime eklemek için ekteki dosyayı açar.',
  'event-view.unsent.save': 'Daveti kaydet',
  'event-view.unsent.write': 'Onlara yaz',
  'event-view.answer.accepted': 'kabul edildi',
  'event-view.answer.declined': 'reddedildi',
  'event-view.answer.tentative': 'belki',
  'event-view.answer.delegated': 'başkasına devredildi',
  'event-view.answer.none': 'henüz yanıt yok',
  'event-view.alarms': 'Anımsatıcılar',
  'event-view.description': 'Açıklama',
  'event-view.attachments': 'Ekler',
  'event-view.attachment.inside': '{$name}, etkinliğin içinde',
  'event-view.attachment.unnamed': 'Etkinliğin içindeki bir dosya',
  'event-view.categories': 'Kategoriler',
  'event-view.private': 'Özel olarak işaretli',
  'event-view.confidential': 'Gizli olarak işaretli',

  'event.new': 'Yeni etkinlik',
  'event.edit': 'Düzenle',
  'event.duplicate': 'Çoğalt',
  'event.move': 'Taşı…',
  'event.move.hint': 'Bu etkinliği başka bir takvime taşı',
  'event.delete': 'Sil',
  'event.export': 'Dışa aktar',
  'event.export.hint': 'Bu etkinliği dosyaya kaydet',
  'event.actions': 'Bu etkinlikle yapılabilecekler',
  'event.card.back': 'Etkinliğe dön',
  'event.card.open': 'Kişiler bölümünde aç',
  'event.back': 'Geri',
  'event.scope.this': 'Yalnızca bu yineleme',
  'event.scope.following': 'Bu yineleme ve sonrakiler',
  'event.scope.all': 'Bütün yinelemeler',
  'event.edit.question': '{$name} yineleniyor. Neyi düzenlemek istiyorsunuz?',
  'event.duplicate.question': '{$name} yineleniyor. Neyi çoğaltmak istiyorsunuz?',
  'event.duplicate.this': 'Yalnızca bu yineleme',
  'event.duplicate.all': 'Bütün dizi',
  'event.delete.question':
    '{$name}, {$calendar} takviminden silinsin mi? Silme işlemi sunucuda, bu takvimi kullanan bütün aygıtlar ve programlar için yapılır.',
  'event.delete.which': 'Silinecekler',
  'event.delete.confirm': 'Sil',
  'event.delete.cancel': 'Koru',
  'event.delete.reply': 'Reddettiğinizi düzenleyene bildir: {$people}',
  'event.delete.changed': 'Bu arada bu etkinlik başka yerde değiştirildi, bu yüzden hiçbir şey silinmedi. Etkinliğe bakın, hâlâ istiyorsanız yeniden silin.',
  'event.deleted': '{$name} silindi.',
  'event.deleted.this': '{$name}: bir yineleme silindi.',
  'event.deleted.following': '{$name}: o yinelemeden sonrası silindi.',
  'event.move.question':
    '{$name}, {$calendar} takviminden başka bir takvime taşınsın mı? Taşıma sunucuda, bu takvimleri kullanan bütün aygıtlar ve programlar için yapılır.',
  'event.move.all': 'Yineleniyor: bütün yinelemeleri taşınır.',
  'event.move.target': 'Takvim',
  'event.move.confirm': 'Taşı',
  'event.move.cancel': 'Burada bırak',
  'event.move.changed': 'Bu arada bu etkinlik başka yerde değiştirildi, bu yüzden hiçbir şey taşınmadı. Etkinliğe bakın, hâlâ istiyorsanız yeniden taşıyın.',
  'event.move.gone': 'Bu arada bu etkinlik başka yerde silindi: taşınacak bir şey yoktu.',
  'event.move.copied': '{$name}, {$target} takvimine kopyalandı ancak {$calendar} takviminden kaldırılamadı: şimdi iki takvimde de var.',
  'event.move.refused': '{$target} bu etkinliği reddetti; belki zaten içeriyor. Hiçbir şey taşınmadı.',
  'event.moved': '{$name}, {$calendar} takvimine taşındı.',
  'event.moved.hidden': '{$name}, gösterilmeyen {$calendar} takvimine taşındı.',
  'event.place.question': '{$name} şu zamana alınsın mı: {$when}?',
  'event.place.repeats': 'Yineleniyor. Seçtiğiniz öteki yinelemeler de bununla aynı ölçüde değişir.',
  'event.place.drops': `.input {$count :number}
.match $count
one {{Ayrıca değiştirilmiş {$count} yinelemeyi siler: yeni yinelemede yeri yok.}}
* {{Ayrıca değiştirilmiş {$count} yinelemeyi siler: yeni yinelemede yerleri yok.}}`,
  'event.place.partial':
    'Bundan sonraki yinelemeler değiştirildi ancak sunucu, önceki diziyi onlardan önce bitirip bitirmediğini bildirmedi: bazıları iki kez görünebilir. Tamamlamak için onları yeniden değiştirin.',
  'event.place.confirm': 'Değiştir',
  'event.place.cancel': 'Olduğu gibi bırak',
  'event.place.busy': 'Son değişiklik hâlâ kaydediliyor. Birazdan yeniden deneyin.',
  'event.place.organizer': '{$name} etkinliğinin zamanını yalnızca düzenleyen değiştirebilir.',
  'event.place.changed': 'Bu arada bu etkinlik başka yerde değiştirildi, bu yüzden şimdiki haliyle bırakıldı. Etkinliğe bakın, hâlâ istiyorsanız yeniden değiştirin.',
  'event.placed': '{$name} için yeni zaman: {$when}.',
  'event.placed.this': '{$name} etkinliğinin bu yinelemesi için yeni zaman: {$when}.',
  'event.placed.following': '{$name} bu yinelemeden başlayarak değiştirildi. Bunun yeni zamanı: {$when}.',
  'event.placed.all': '{$name} etkinliğinin bütün yinelemeleri değiştirildi. Bunun yeni zamanı: {$when}.',
  'event.created': 'Etkinlik {$calendar} takviminde oluşturuldu.',
  'event.created.hidden': 'Etkinlik, gösterilmeyen {$calendar} takviminde oluşturuldu.',
  'event.saved': 'Etkinlik kaydedildi.',
  'event.saved.merged': 'Etkinlik, bu arada başka yerde yapılan değişikliklerle birlikte kaydedildi.',
  'event.saved.stale': 'Etkinlik kaydedildi ancak henüz sunucudan yeniden okunamadı: sonraki yenileme onu orada olduğu gibi gösterir.',
  'event.refused.missing': 'Bu etkinlik değişti veya silindi. Takvim şimdiki durumu gösteriyor.',
  'event.refused.read-only': 'Bu takvim salt okunur.',
  'event.refused.stale': 'Bu etkinlik sunucudan yeniden okunuyor. Birazdan yeniden deneyin.',
  'event.refused.unreadable': 'Bu etkinlik okunamıyor, bu yüzden değiştirilemez.',
  'event.refused.foreign': 'Bu etkinlik, bu uygulamanın yazmaması gereken başka bir şeyle, örneğin bir görevle birlikte saklanıyor. Burada değiştirilemez.',

  'scheduling.asking': 'Sunucuya bu değişikliği başkalarına bildirip bildirmediği soruluyor…',
  'scheduling.organizer.yes': 'Sunucu davet edilenlere kendiliğinden bildirir: {$people}.',
  'scheduling.organizer.maybe': 'Sunucu davet edilenlere kendiliğinden bildirebilir: {$people}.',
  'scheduling.organizer.no': 'Sunucu kimseye bildirmez. Bu değişikliği sizden öğrenecekler: {$people}.',
  'scheduling.attendee.yes': 'Sunucu yanıtınızı düzenleyene gönderir: {$people}.',
  'scheduling.attendee.maybe': 'Sunucu yanıtınızı düzenleyene gönderebilir: {$people}.',
  'scheduling.attendee.no': 'Sunucu kimseye bildirmez. Düzenleyen, yanıtınızı sizden öğrenecek: {$people}.',

  'event-editor.heading.new': 'Yeni etkinlik',
  'event-editor.heading.edit': 'Düzenle: {$name}',
  'event-editor.heading.copy': 'Kopya: {$name}',
  'event-editor.scope.this': 'Yalnızca şu yineleme: {$date}',
  'event-editor.scope.following': 'Şu yineleme ve sonrakiler: {$date}',
  'event-editor.scope.all': 'Bütün yinelemeler',
  'event-editor.copy.invites-nobody': 'Kopya kimseyi davet etmez.',
  'event-editor.calendar': 'Takvim',
  'event-editor.title': 'Başlık',
  'event-editor.answer': 'Yanıtınız',
  'event-editor.answer.hint': 'Davet edildiniz: öteki alanlar düzenleyene ait.',
  'event-editor.start-date': 'Başlangıç tarihi',
  'event-editor.start-time': 'Başlangıç saati',
  'event-editor.end-date': 'Bitiş tarihi',
  'event-editor.end-time': 'Bitiş saati',
  'event-editor.first-day': 'İlk gün',
  'event-editor.last-day': 'Son gün',
  'event-editor.zone': 'Saat dilimi',
  'event-editor.zone.end': 'Bitişin saat dilimi',
  'event-editor.zone.floating': 'Yok: her yerde aynı saat',
  'event-editor.zone.apart': 'Başka bir saat diliminde bitiyor',
  'event-editor.zone.here': '{$zone} saatiyle: {$when}',
  'event-editor.clashes': `.input {$others :number}
.match $others
0 {{Aynı zamanda: {$events}}}
one {{Aynı zamanda: {$events} ve bir tane daha}}
* {{Aynı zamanda: {$events} ve {$others} tane daha}}`,

  'event-view.busy-only': 'Bu takvim, sahibinin ne zaman meşgul olduğunu paylaşır; neyle meşgul olduğunu paylaşmaz.',

  'availability.open': 'Boş zamanlar…',
  'availability.open.hint': 'Boş olduğunuz zamanları bir iletiye yapıştırılacak metin olarak listele',
  'availability.heading': 'Boş zamanlarım',
  'availability.hint': 'Bu takvimlerin boş bıraktığı zamanlar: {$calendars}. Metin hiçbir etkinliğin adını vermez.',
  'availability.no-calendar': 'Takvimlerinizin hiçbiri gösterilmiyor: neyin boş olduğunu anlamanın yolu yok.',
  'availability.days': 'Gün sayısı',
  'availability.weekends': 'Hafta sonları da',
  'availability.least': 'En az süre',
  'availability.text': 'Kopyalanacak metin',
  'availability.line': '{$day}: {$times}',
  'availability.line.none': '{$day}: uygun değil',
  'availability.zone': '(saat dilimi: {$zone})',
  'availability.copy': 'Kopyala',
  'availability.copied': 'Metin kopyalandı.',
  'availability.selected': 'Tarayıcı metnin kopyalanmasına izin vermedi. Metin seçili: klavyeyle kopyalayın.',

  'event-editor.repeat': 'Yineleme',
  'event-editor.repeat.frequency': 'Yinelenme',
  'event-editor.repeat.none': 'Yinelenmez',
  'event-editor.repeat.DAILY': 'Günlük',
  'event-editor.repeat.WEEKLY': 'Haftalık',
  'event-editor.repeat.MONTHLY': 'Aylık',
  'event-editor.repeat.YEARLY': 'Yıllık',
  'event-editor.repeat.custom': 'Özel bir kuralla',
  'event-editor.repeat.custom.kept': 'Bu form, etkinliğin yinelendiği kuralı sunmuyor. Başka bir yineleme seçmezseniz korunur.',
  'event-editor.repeat.interval.DAILY': 'Kaç günde bir',
  'event-editor.repeat.interval.WEEKLY': 'Kaç haftada bir',
  'event-editor.repeat.interval.MONTHLY': 'Kaç ayda bir',
  'event-editor.repeat.interval.YEARLY': 'Kaç yılda bir',
  'event-editor.repeat.weekdays': 'Şu günlerde',
  'event-editor.repeat.on': 'Ne zaman',
  'event-editor.repeat.on.day': 'Ayın {$day :number}. günü',
  'event-editor.repeat.on.date': 'Aynı tarih',
  'event-editor.repeat.on.weekday': `.input {$ordinal :number}
.match $ordinal
1 {{Ayın birinci {$weekday} günü}}
2 {{Ayın ikinci {$weekday} günü}}
3 {{Ayın üçüncü {$weekday} günü}}
* {{Ayın dördüncü {$weekday} günü}}`,
  'event-editor.repeat.on.last-weekday': 'Ayın son {$weekday} günü',
  'event-editor.repeat.on.last-day': 'Ayın son günü',
  'event-editor.repeat.end': 'Bitiş',
  'event-editor.repeat.end.never': 'Hiçbir zaman',
  'event-editor.repeat.end.until': 'Belirli bir tarihte',
  'event-editor.repeat.end.count': 'Belirli sayıda yinelemeden sonra',
  'event-editor.repeat.until': 'Son tarih',
  'event-editor.repeat.count': 'Yineleme sayısı',
  'event-editor.alarm': 'Anımsatıcı {$position :number}',
  'event-editor.alarm.amount': 'Ne kadar',
  'event-editor.alarm.unit': 'Birim',
  'event-editor.alarm.relation': 'Zaman',
  'event-editor.alarm.unit.minutes': 'dakika',
  'event-editor.alarm.unit.hours': 'saat',
  'event-editor.alarm.unit.days': 'gün',
  'event-editor.alarm.unit.weeks': 'hafta',
  'event-editor.alarm.relation.before-start': 'başlangıçtan önce',
  'event-editor.alarm.relation.after-start': 'başlangıçtan sonra',
  'event-editor.alarm.relation.before-end': 'bitişten önce',
  'event-editor.alarm.relation.after-end': 'bitişten sonra',
  'event-editor.alarm.add': 'Anımsatıcı ekle',
  'event-editor.alarm.remove': 'Anımsatıcıyı kaldır: {$position :number}',
  'event-editor.conference': 'Çevrimiçi toplantı bağlantısı',
  'event-editor.url': 'Web adresi',
  'event-editor.more': 'Daha fazla alan',
  'event-editor.category': 'Yeni kategori',
  'event-editor.category.add': 'Ekle',
  'event-editor.category.remove': '{$name} kategorisini kaldır',
  'event-editor.person': 'Davet et',
  'event-editor.person.hint': 'Kişilerinizden bir ad veya grup ya da bir e-posta adresi.',
  'event-editor.person.add': 'Ekle',
  'event-editor.person.remove': 'Kaldır: {$name}',
  'event-editor.person.role': 'Katılım',
  'event-editor.person.answer': 'Yanıt',
  'event-editor.person.group': `.input {$count :number}
.match $count
one {{grup, {$count} kişi}}
* {{grup, {$count} kişi}}`,
  'event-editor.person.found': `.input {$count :number}
.match $count
0 {{Kimse bulunamadı. Kişilerinizde olmayan biri tam e-posta adresiyle davet edilebilir.}}
one {{{$count} kişi bulundu.}}
* {{{$count} kişi bulundu.}}`,
  'event-editor.person.found.first': '{$count} kişi bulundu; işte ilk {$shown}. Ötekileri bulmak için daha fazla yazın.',
  'event-editor.person.unknown': 'Kişilerinizde bu adda kimse yok ve bu bir e-posta adresi değil.',
  'event-editor.person.as': 'Davet eden adresiniz: {$address}.',
  'event-editor.person.again': 'Zamanı değişti: verilen yanıtlar öncekine aitti ve herkese yeniden sorulacak.',
  'event-editor.person.busy': 'Bu saatte meşgul: {$people}.',
  'event-editor.person.free': 'Bu saatte uygun: {$people}.',
  'event-editor.person.not-yours': 'Bu etkinliği {$name} düzenliyor ve yalnızca düzenleyen davet edebilir. Bu sizseniz tercihlerde e-posta adresinizi verin.',
  'event-editor.own-address.missing': 'Davetler için, kişilerin yanıtlayacağı bir e-posta adresiniz gerekir.',
  'event-editor.role.required': 'gerekli',
  'event-editor.role.optional': 'isteğe bağlı',
  'event-editor.role.chair': 'yönetiyor',
  'event-editor.role.informed': 'bilgi için',
  'event-editor.busy': 'Beni şöyle göster',
  'event-editor.busy.busy': 'Meşgul',
  'event-editor.busy.free': 'Uygun',
  'event-editor.status.none': 'Belirtilmemiş',
  'event-editor.status.CONFIRMED': 'Onaylandı',
  'event-editor.status.TENTATIVE': 'Geçici',
  'event-editor.status.CANCELLED': 'İptal edildi',
  'event-editor.privacy': 'Gizlilik',
  'event-editor.privacy.PUBLIC': 'Herkese açık',
  'event-editor.privacy.PRIVATE': 'Özel',
  'event-editor.privacy.CONFIDENTIAL': 'Gizli',
  'event-editor.color': 'Renk',
  'event-editor.color.none': 'Takvimin rengi',
  'event-editor.color.crimson': 'Koyu kırmızı',
  'event-editor.color.orange': 'Turuncu',
  'event-editor.color.gold': 'Altın',
  'event-editor.color.green': 'Yeşil',
  'event-editor.color.teal': 'Camgöbeği',
  'event-editor.color.skyblue': 'Gök mavisi',
  'event-editor.color.royalblue': 'Kraliyet mavisi',
  'event-editor.color.navy': 'Lacivert',
  'event-editor.color.purple': 'Mor',
  'event-editor.color.hotpink': 'Pembe',
  'event-editor.color.sienna': 'Kahverengi',
  'event-editor.color.gray': 'Gri',
  'event-editor.problem.date': 'Tam bir tarih girin.',
  'event-editor.problem.time': 'Tam bir saat girin.',
  'event-editor.problem.number': 'En çok 9999 olan bir tam sayı girin.',
  'event-editor.problem.end': 'Etkinlik başlamadan bitiyor.',
  'event-editor.problem.until': 'Yineleme, etkinlik başlamadan bitiyor.',
  'event-editor.error': 'Etkinlik kaydedilmedi.',
  'event-editor.error.too-large': 'Etkinlik kaydedilmedi: bu takvimin kabul ettiğinden daha büyük.',
  'event-editor.error.changing': 'Etkinlik kaydedilmedi: sunucuda sürekli değişiyor. Birazdan yeniden deneyin.',
  'event-editor.error.forbidden': 'Etkinlik kaydedilmedi: bu hesabın bu takvimi veya bu etkinliği değiştirme izni yok.',
  'event-editor.error.unauthorized': 'Etkinlik kaydedilmedi. Yeniden oturum açın, sonra kaydedin: değişiklikleriniz duruyor.',
  'event-editor.error.partial':
    'Bundan sonraki yinelemeler kaydedildi ancak sunucu, önceki diziyi onlardan önce bitirip bitirmediğini bildirmedi: bazıları iki kez görünebilir. Değişikliği tamamlamak için yeniden kaydedin.',
  'event-editor.discard.question': 'Bu etkinlikteki değişiklikleriniz atılsın mı?',
  'event-editor.conflict.heading': 'Bu etkinlik başka bir yerde değiştirildi',
  'event-editor.conflict.nothing': 'hiçbir şey',
  'event-editor.deleted.heading': 'Bu etkinlik başka bir yerde silindi',
  'event-editor.gone.heading': 'Bu yineleme artık yok',
  'event-editor.gone.explanation':
    'Siz düzenlerken başka yerde silindi veya etkinliğin yinelenmesi değiştirildi. Kendi sürümünüzü ayrı bir etkinlik olarak saklayın veya atın.',
  'event-editor.gone.keep': 'Yeni etkinlik olarak sakla',
  'event-editor.drops.heading': 'Bazı yinelemeler kaybolacak',
  'event-editor.drops.explanation': `.input {$count :number}
.match $count
one {{{$count} yineleme ayrıca değiştirilmişti ve yeni yinelemeye uymuyor. Kaydedince silinir.}}
* {{{$count} yineleme ayrıca değiştirilmişti ve yeni yinelemeye uymuyor. Kaydedince silinirler.}}`,
  'event-editor.drops.confirm': 'Yine de kaydet',

  'alarm.at-start': 'Başlangıçta',
  'alarm.before-start': 'Başlangıçtan {$duration} önce',
  'alarm.after-start': 'Başlangıçtan {$duration} sonra',
  'alarm.at-end': 'Bitişte',
  'alarm.before-end': 'Bitişten {$duration} önce',
  'alarm.after-end': 'Bitişten {$duration} sonra',

  'recurrence.daily': `.input {$interval :number}
.match $interval
1 {{Her gün}}
one {{Her {$interval} günde bir}}
* {{Her {$interval} günde bir}}`,
  'recurrence.weekly': `.input {$interval :number}
.match $interval
1 {{Her hafta}}
one {{Her {$interval} haftada bir}}
* {{Her {$interval} haftada bir}}`,
  'recurrence.weekly-on': `.input {$interval :number}
.match $interval
1 {{Her hafta: {$days}}}
one {{Her {$interval} haftada bir: {$days}}}
* {{Her {$interval} haftada bir: {$days}}}`,
  'recurrence.monthly': `.input {$interval :number}
.match $interval
1 {{Her ay}}
one {{Her {$interval} ayda bir}}
* {{Her {$interval} ayda bir}}`,
  'recurrence.monthly-day': `.input {$interval :number}
.match $interval
1 {{Her ayın {$day :number}. günü}}
one {{Her {$interval} ayda bir, ayın {$day :number}. günü}}
* {{Her {$interval} ayda bir, ayın {$day :number}. günü}}`,
  'recurrence.monthly-last-day': `.input {$interval :number}
.match $interval
1 {{Her ayın son günü}}
one {{Her {$interval} ayda bir, ayın son günü}}
* {{Her {$interval} ayda bir, ayın son günü}}`,
  'recurrence.monthly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.match $interval $ordinal
1 1 {{Her ay, birinci {$weekday} günü}}
1 2 {{Her ay, ikinci {$weekday} günü}}
1 3 {{Her ay, üçüncü {$weekday} günü}}
1 4 {{Her ay, dördüncü {$weekday} günü}}
1 5 {{Her ay, varsa beşinci {$weekday} günü}}
1 -1 {{Her ay, son {$weekday} günü}}
* 1 {{Her {$interval} ayda bir, birinci {$weekday} günü}}
* 2 {{Her {$interval} ayda bir, ikinci {$weekday} günü}}
* 3 {{Her {$interval} ayda bir, üçüncü {$weekday} günü}}
* 4 {{Her {$interval} ayda bir, dördüncü {$weekday} günü}}
* 5 {{Her {$interval} ayda bir, varsa beşinci {$weekday} günü}}
* -1 {{Her {$interval} ayda bir, son {$weekday} günü}}
* * {{Her {$interval} ayda bir, bir {$weekday} günü}}`,
  'recurrence.yearly': `.input {$interval :number}
.match $interval
1 {{Her yıl}}
one {{Her {$interval} yılda bir}}
* {{Her {$interval} yılda bir}}`,
  'recurrence.yearly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.match $interval $ordinal
1 1 {{Her yıl, {$month} ayının birinci {$weekday} günü}}
1 2 {{Her yıl, {$month} ayının ikinci {$weekday} günü}}
1 3 {{Her yıl, {$month} ayının üçüncü {$weekday} günü}}
1 4 {{Her yıl, {$month} ayının dördüncü {$weekday} günü}}
1 5 {{Her yıl, varsa {$month} ayının beşinci {$weekday} günü}}
1 -1 {{Her yıl, {$month} ayının son {$weekday} günü}}
* 1 {{Her {$interval} yılda bir, {$month} ayının birinci {$weekday} günü}}
* 2 {{Her {$interval} yılda bir, {$month} ayının ikinci {$weekday} günü}}
* 3 {{Her {$interval} yılda bir, {$month} ayının üçüncü {$weekday} günü}}
* 4 {{Her {$interval} yılda bir, {$month} ayının dördüncü {$weekday} günü}}
* 5 {{Her {$interval} yılda bir, varsa {$month} ayının beşinci {$weekday} günü}}
* -1 {{Her {$interval} yılda bir, {$month} ayının son {$weekday} günü}}
* * {{Her {$interval} yılda bir, {$month} ayının bir {$weekday} günü}}`,
  'recurrence.other': 'Özel kural: tarihleri takvimde',
  'recurrence.until': 'Son tarih: {$date}',
  'recurrence.times': `.input {$count :number}
.match $count
one {{{$count} kez}}
* {{{$count} kez}}`,

  'contacts.search': 'Kişilerde ara',
  'contacts.group': 'Grup',
  'contacts.group.all': 'Bütün kişiler',
  'contacts.group.hint': 'Yalnızca bir grubun üyelerini göster',
  'contacts.group.option': '{$name} ({$size :number})',
  'contacts.options': 'Görüntüleme seçenekleri',
  'contacts.name-order': 'Adların gösterimi',
  'contacts.name-order.formatted': 'Kişide yazıldığı gibi',
  'contacts.name-order.given-first': 'Önce ad',
  'contacts.name-order.family-first': 'Önce soyadı',
  'contacts.sort-by': 'Sıralama',
  'contacts.sort-by.family': 'Soyadı',
  'contacts.sort-by.given': 'Ad',
  'contacts.sort-by.display': 'Gösterilen ad',
  'contacts.group-by-company': 'Şirkete göre grupla',
  'contacts.back': 'Listeye dön',
  'contacts.new': 'Yeni kişi',
  'contacts.new.address-book': 'Yeni kişinin adres defteri',
  'contacts.edit': 'Düzenle',
  'contacts.delete': 'Sil',
  'contacts.export': 'Dışa aktar',
  'contacts.export.hint': 'Bu kişiyi dosyaya kaydet',
  'contacts.export-list': 'Bu kişileri dışa aktar',
  'contacts.export-list.hint': 'Bu listedeki kişileri dosyaya kaydet',
  'contacts.duplicates': 'Yinelenenler…',
  'contacts.duplicates.hint': 'İki kez kayıtlı kişileri bulup birleştir',
  'contacts.delete.question':
    '{$name}, {$book} adres defterinden silinsin mi? Silme işlemi sunucuda, bu adres defterini kullanan bütün aygıtlar ve programlar için yapılır.',
  'contacts.delete.confirm': 'Sil',
  'contacts.delete.cancel': 'Koru',
  'contacts.delete.changed': 'Bu arada bu kişi başka yerde değiştirildi, bu yüzden hiçbir şey silinmedi. Kişiye bakın, hâlâ istiyorsanız yeniden silin.',
  'contacts.deleted': '{$name} silindi.',
  'contacts.move': 'Taşı…',
  'contacts.move.hint': 'Bu kişiyi başka bir adres defterine taşı',
  'contacts.move.question':
    '{$name}, {$book} adres defterinden başka bir adres defterine taşınsın mı? Taşıma sunucuda, bu adres defterlerini kullanan bütün aygıtlar ve programlar için yapılır.',
  'contacts.move.target': 'Adres defteri',
  'contacts.move.groups': `.input {$count :number}
.match $count
one {{{$book} adres defterine ait {$groups} grubundan çıkar.}}
* {{{$book} adres defterine ait şu gruplardan çıkar: {$groups}.}}`,
  'contacts.move.confirm': 'Taşı',
  'contacts.move.cancel': 'Burada bırak',
  'contacts.move.changed': 'Bu arada bu kişi başka yerde değiştirildi, bu yüzden hiçbir şey taşınmadı. Kişiye bakın, hâlâ istiyorsanız yeniden taşıyın.',
  'contacts.move.gone': 'Bu arada bu kişi başka yerde silindi: taşınacak bir şey yoktu.',
  'contacts.move.copied': '{$name}, {$target} adres defterine kopyalandı ancak {$book} adres defterinden kaldırılamadı: şimdi iki adres defterinde de var.',
  'contacts.move.refused': '{$target} bu kişiyi reddetti; belki zaten içeriyor. Hiçbir şey taşınmadı.',
  'contacts.groups': 'Gruplar…',
  'contacts.groups.hint': 'Bu kişinin ait olduğu gruplar',
  'contacts.new-event.hint': 'Bu kişiyi yeni bir etkinliğe davet et',
  'contacts.groups.heading': 'Gruplar: {$name}',
  'contacts.groups.none': 'Henüz grup yok.',
  'contacts.groups.new': 'Yeni grup',
  'contacts.groups.save': 'Kaydet',
  'contacts.groups.cancel': 'İptal',
  'contacts.groups.saved': 'Gruplar kaydedildi: {$name}.',
  'contacts.groups.remove': '{$group} grubundan çıkar',
  'contacts.groups.removed': '{$name}, {$group} grubundan çıkarıldı.',
  'contacts.gone': 'Bu arada bu kişi başka yerde silindi.',
  'contacts.moved': '{$name}, {$book} adres defterine taşındı.',
  'contacts.moved.hidden': '{$name}, listede gösterilmeyen {$book} adres defterine taşındı.',
  'contacts.several': 'Birden çok kişi seç',
  'contacts.several.count': 'Seçilen: {$count :number}',
  'contacts.several.all': 'Tümünü seç',
  'contacts.several.end': 'Seçimi bitir',
  'contacts.several.none': 'Listede kişileri işaretleyin: onlarla yapılabilecekler burada görünür.',
  'contacts.several.read-only': 'Yalnızca okuyabildiğiniz bir adres defterinde, bu yüzden yalnızca dışa aktarılabilir: {$count :number}',
  'contacts.several.delete': 'Seçilen kişiler ({$count :number}) silinsin mi? Adres defterlerini kullanan tüm aygıtlar ve programlar için sunucuda silinirler.',
  'contacts.several.move': 'Seçilen kişileri ({$count :number}) başka bir adres defterine taşıyın. Bu adres defterlerini kullanan tüm aygıtlar ve programlar için sunucuda taşınırlar.',
  'contacts.several.move.groups': 'Şimdiki adres defterlerine ait olan şu gruplardan ayrılırlar: {$groups}',
  'contacts.several.groups': 'Seçilen kişilerin grupları ({$count :number})',
  'contacts.several.deleted': 'Silinen kişiler: {$count :number}',
  'contacts.several.moved': '{$book} adres defterine taşınan kişiler: {$count :number}',
  'contacts.several.saved': 'Grupları kaydedilen kişiler: {$count :number}',
  'contacts.several.left': 'Yapılmadı, hâlâ seçili:',
  'contacts.several.left.changed': 'Bu arada başka yerde değiştirildi: {$names}',
  'contacts.several.left.missing': 'Artık yok: {$names}',
  'contacts.several.left.read-only': 'Yalnızca okuyabildiğiniz bir adres defterinde: {$names}',
  'contacts.several.left.stale': 'Sunucudan yeniden okunuyor, birazdan tekrar deneyin: {$names}',
  'contacts.several.left.copied': 'Kopyalandı, ama önceki adres defterinden kaldırılmadı: {$names}',
  'contacts.several.left.refused': 'Sunucu tarafından reddedildi: {$names}',
  'contacts.several.untried': 'Denenmedi: {$count :number}',
  'contacts.saved': 'Kaydedildi.',
  'contacts.saved.merged': 'Kaydedildi. Bu arada başka yerde yapılan değişiklikler sizinkilerle birleştirildi.',
  'contacts.saved.stale': 'Kaydedildi. Kişi sunucudan yeniden okunacak.',

  'duplicates.question': 'Bunlar aynı kişi mi?',
  'duplicates.position': 'Çift {$at :number} / {$count :number}',
  'duplicates.reason.card': 'Aynı kişinin kopyaları',
  'duplicates.reason.name': 'Aynı ad: {$text}',
  'duplicates.reason.email': 'Aynı e-posta adresi: {$text}',
  'duplicates.reason.phone': 'Aynı telefon numarası: {$text}',
  'duplicates.merge': 'Birleştir…',
  'duplicates.distinct': 'Aynı kişi değil',
  'duplicates.distinct.done': 'Bu çift bir daha önerilmeyecek.',
  'duplicates.previous': 'Önceki çift',
  'duplicates.next': 'Sonraki çift',
  'duplicates.none': 'Aynı kişiye benzeyen iki kayıt yok.',
  'duplicates.none.scope': 'Yalnızca gösterilen ve değiştirebileceğiniz adres defterlerinde aranır.',
  'duplicates.set-aside': `.input {$count :number}
.match $count
one {{Bir çift, iki ayrı kişi olarak kenara ayrıldı.}}
* {{{$count} çift, ayrı kişiler olarak kenara ayrıldı.}}`,
  'duplicates.propose-again': 'Yeniden öner',
  'duplicates.merge.heading': 'İki kişiyi birleştir',
  'duplicates.merge.explanation': 'İkisinin içeriğiyle tek bir kişi kalır. Öteki sunucuda, adres defterini kullanan bütün aygıtlar ve programlar için silinir.',
  'duplicates.merge.book': 'Kalan kişinin adres defteri',
  'duplicates.merge.lost': 'Kalan kişi bunları da alamadığı için silinen kişiyle birlikte kaybolur: {$properties}.',
  'duplicates.merge.preview': 'Birleştirmeden sonra kişi',
  'duplicates.merge.confirm': 'Birleştir',
  'duplicates.merge.cancel': 'İptal',
  'duplicates.merged': 'İki kişi artık tek kayıt: {$name}.',
  'duplicates.changed':
    'Bu arada ikisinden biri başka yerde değiştirildi veya silindi, bu yüzden hiçbir şey birleştirilmedi. Onlara bakın, hâlâ istiyorsanız yeniden birleştirin.',
  'duplicates.both': 'Birleştirilen kişi kaydedildi ancak öteki silinemedi: ikisi de duruyor. Tamamlamak için yeniden birleştirin.',
  'duplicates.both.changed':
    'Birleştirilen kişi kaydedildi ancak bu arada öteki başka yerde değiştirildi, bu yüzden silinmedi. İkisine de bakın, sonra yeniden birleştirin.',

  'editor.heading.new': 'Yeni kişi',
  'editor.heading.edit': 'Düzenle: {$name}',
  'editor.loading': 'Kişi yükleniyor…',
  'editor.refused.missing': 'Bu kişi artık adres defterinde değil.',
  'editor.refused.read-only': 'Bu adres defteri salt okunur.',
  'editor.refused.stale': 'Bu kişi sunucudan yeniden okunuyor. Birazdan yeniden deneyin.',
  'editor.refused.unreadable': 'Bu kişi okunamıyor, bu yüzden düzenlenemez.',
  'editor.refused.version': 'Bu kişi, bu uygulamanın düzenlemediği bir vCard sürümünde.',
  'editor.section.name': 'Ad',
  'editor.section.work': 'İş',
  'editor.section.photo': 'Fotoğraf',
  'editor.photo.choose': 'Fotoğraf seç…',
  'editor.photo.replace': 'Fotoğrafı değiştir…',
  'editor.photo.remove': 'Fotoğrafı kaldır',
  'editor.photo.unreadable': 'Bu dosya resim olarak okunamadı.',
  'editor.photo.heading': 'Fotoğrafı kırp',
  'editor.photo.frame': 'Fotoğrafın kaydedileceği hali',
  'editor.photo.help': 'Kırpmak için resmi sürükleyin veya ok tuşlarıyla taşıyın. Kaydırıcıyla veya + ve - tuşlarıyla yakınlaştırın.',
  'editor.photo.zoom': 'Yakınlaştırma',
  'editor.photo.use': 'Bu fotoğrafı kullan',
  'editor.given': 'Ad',
  'editor.additional': 'Öteki adlar',
  'editor.family': 'Soyadı',
  'editor.prefix': 'Önek',
  'editor.suffix': 'Sonek',
  'editor.formatted': 'Gösterilen ad',
  'editor.formatted.hint': 'Siz değiştirmedikçe yukarıdaki adı izler; boş bırakılırsa addan, kuruluştan veya e-posta adresinden oluşturulur.',
  'editor.more-names': 'Daha fazla ad alanı',
  'editor.nickname': 'Takma adlar, virgülle ayrılmış',
  'editor.phonetic-given': 'Ad, okunduğu gibi',
  'editor.phonetic-family': 'Soyadı, okunduğu gibi',
  'editor.organisation': 'Kuruluş',
  'editor.department': 'Bölüm',
  'editor.job-title': 'Unvan',
  'editor.role': 'Görev',
  'editor.label': 'Etiket',
  'editor.label.none': 'Etiketsiz',
  'editor.label.custom': 'Özel etiket…',
  'editor.label.custom-text': 'Özel etiket',
  'editor.preferred': 'Tercih edilen',
  'editor.remove': 'Kaldır',
  'editor.remove.label': 'Kaldır: {$what} {$position :number}',
  'editor.value.phone': 'Numara',
  'editor.value.email': 'E-posta adresi',
  'editor.value.url': 'Web adresi',
  'editor.value.messaging': 'Mesajlaşma adresi',
  'editor.value.related': 'Ad',
  'editor.date.day': 'Gün',
  'editor.date.month': 'Ay',
  'editor.date.year': 'Yıl, biliniyorsa',
  'editor.date.as-written': '“{$value}” olarak yazılmış.',
  'editor.date.incomplete': 'Gün ve ay girin. Yıl dört hanelidir veya boş kalır.',
  'editor.date.impossible': 'Bu ayda böyle bir gün yok.',
  'editor.value.note': 'Not',
  'editor.street': 'Sokak',
  'editor.locality': 'Şehir',
  'editor.region': 'Bölge',
  'editor.postal-code': 'Posta kodu',
  'editor.country': 'Ülke',
  'editor.categories': 'Kategoriler, virgülle ayrılmış',
  'editor.add.phone': 'Telefon numarası ekle',
  'editor.add.email': 'E-posta adresi ekle',
  'editor.add.address': 'Adres ekle',
  'editor.add.url': 'Web adresi ekle',
  'editor.add.messaging': 'Mesajlaşma adresi ekle',
  'editor.add.related': 'İlişkili kişi ekle',
  'editor.add.date': 'Tarih ekle',
  'editor.save': 'Kaydet',
  'editor.cancel': 'İptal',
  'editor.saving': 'Kaydediliyor…',
  'editor.error': 'Kişi kaydedilmedi.',
  'editor.error.too-large': 'Kişi, bu adres defterinin kabul ettiğinden daha büyük.',
  'editor.error.changing': 'Kişi sunucuda sürekli değişiyor. Birazdan yeniden deneyin.',
  'editor.error.forbidden': 'Bu hesabın bu adres defterini değiştirme izni yok.',
  'editor.error.unauthorized': 'Yeniden oturum açın, sonra kaydedin: değişiklikleriniz duruyor.',
  'editor.discard.question': 'Bu kişideki değişiklikleriniz atılsın mı?',
  'editor.discard.confirm': 'Değişiklikleri at',
  'editor.discard.keep': 'Düzenlemeyi sürdür',

  'conflict.heading': 'Bu kişi başka bir yerde değiştirildi',
  'conflict.explanation': 'Başladığınızdan beri bu alanlar hem burada hem de başka yerde değiştirildi. Her biri için neyin kalacağını seçin.',
  'conflict.again': 'Siz seçerken bu alanlar başka yerde bir kez daha değiştirildi. Henüz hiçbir şey kaydedilmedi: yeniden seçin.',
  'conflict.kept': `.input {$count :number}
.match $count
0 {{Başka yerde öteki alanlarda yapılan değişiklikler korunur.}}
one {{Öteki değişikliğiniz ve başka yerde öteki alanlarda yapılan değişiklikler korunur.}}
* {{Öteki {$count} değişikliğiniz ve başka yerde öteki alanlarda yapılan değişiklikler korunur.}}`,
  'conflict.field': '{$field}',
  'conflict.mine': 'Sizinki: {$value}',
  'conflict.theirs': 'Başka yerdeki: {$value}',
  'conflict.both': 'İkisini de koru',
  'conflict.removed': 'kaldırıldı',
  'conflict.photo': 'fotoğraf',
  'conflict.save': 'Bu seçimlerle kaydet',
  'conflict.cancel': 'Düzenlemeye dön',
  'conflict.recreate.heading': 'Bu kişi başka bir yerde silindi',
  'conflict.recreate.explanation': 'Siz düzenlerken silindi. Değişikliklerinizle yeniden oluşturun veya onları atın.',
  'conflict.recreate': 'Yeniden oluştur',
  'conflict.discard': 'Değişikliklerimi at',

  'contact-list.label': 'Kişiler',
  'contact-list.loading': 'Kişiler yükleniyor…',
  'contact-list.count': `.input {$count :number}
.match $count
one {{{$count} kişi}}
* {{{$count} kişi}}`,
  'contact-list.filtered': `.input {$total :number}
.match $total
one {{{$total} kişiden {$count :number} tanesi}}
* {{{$total} kişiden {$count :number} tanesi}}`,
  'contact-list.none': 'Gösterilen adres defterlerinde kişi yok.',
  'contact-list.no-match': 'Eşleşen kişi yok.',
  'contact-list.no-name': 'Adsız',
  'contact-list.unreadable': 'Okunamayan kişi',
  'contact-list.no-company': 'Şirket yok',
  'contact-list.address-book': '{$name} adres defterinde',

  'contact-view.empty': 'Burada görmek için bir kişi seçin.',
  'contact-view.loading': 'Yükleniyor…',
  'contact-view.missing': 'Bu kişi artık gösterilen adres defterlerinde değil.',
  'contact-view.unreadable': 'Bu kişi okunamıyor: verileri geçerli bir vCard değil.',
  'contact-view.photo': 'Fotoğraf: {$name}',
  'contact-view.photo.external': 'Başka yerde saklanan fotoğraf, yüklenmedi: {$url}',
  'contact-view.photo.unsupported': 'Fotoğraf, bu uygulamanın göstermediği bir biçimde.',
  'contact-view.address-book': 'Adres defteri: {$name}',
  'contact-view.company': 'Şirket',
  'contact-view.phonetic': 'Okunuşu: {$name}',
  'contact-view.nicknames': 'Öteki adları: {$names}',
  'contact-view.preferred': 'tercih edilen',
  'contact-view.binary': 'Veri gösterilmiyor',
  'contact-view.map': 'Harita',
  'contact-view.map.label': 'Harita: {$place}',
  'contact-view.gender': 'Cinsiyet',
  'contact-view.gender.M': 'Erkek',
  'contact-view.gender.F': 'Kadın',
  'contact-view.gender.O': 'Diğer',
  'contact-view.gender.N': 'Yok veya uygulanamaz',
  'contact-view.gender.U': 'Bilinmiyor',
  'contact-view.section.phone': 'Telefon',
  'contact-view.section.email': 'E-posta',
  'contact-view.section.address': 'Adresler',
  'contact-view.section.url': 'Web',
  'contact-view.section.messaging': 'Mesajlaşma',
  'contact-view.section.related': 'İlişkili kişiler',
  'contact-view.section.date': 'Tarihler',
  'contact-view.section.geo': 'Konum',
  'contact-view.section.note': 'Notlar',
  'contact-view.section.other': 'Diğer',
  'contact-view.section.categories': 'Kategoriler',
  'contact-view.section.groups': 'Gruplar',
  'contact-view.section.events': 'Etkinlikler',
  'contact-view.events.limit': 'Gösterilen takvimlerde',
  'contact-view.events.none': 'Gösterilen takvimlerde bu kişiyle bir etkinlik yok.',
  'contact-view.events.all': 'Tüm etkinlikler',

  'label.home': 'ev',
  'label.work': 'iş',
  'label.mobile': 'cep',
  'label.iphone': 'iPhone',
  'label.main': 'ana',
  'label.fax': 'faks',
  'label.home-fax': 'ev faksı',
  'label.work-fax': 'iş faksı',
  'label.other-fax': 'diğer faks',
  'label.pager': 'çağrı cihazı',
  'label.voice': 'ses',
  'label.text': 'kısa mesaj',
  'label.textphone': 'metin telefonu',
  'label.video': 'görüntü',
  'label.car': 'araç',
  'label.other': 'diğer',
  'label.homepage': 'ana sayfa',
  'label.blog': 'blog',
  'label.social': 'sosyal profil',
  'label.key': 'ortak anahtar',
  'label.source': 'bu kartın kaynağı',
  'label.free-busy': 'boş veya meşgul saatler',
  'label.calendar': 'takvim',
  'label.calendar-request': 'toplantı istekleri',
  'label.directory': 'dizin',
  'label.contact': 'iletişim sayfası',
  'label.school': 'okul',
  'label.spouse': 'eş',
  'label.partner': 'partner',
  'label.child': 'çocuk',
  'label.parent': 'ebeveyn',
  'label.father': 'baba',
  'label.mother': 'anne',
  'label.sibling': 'kardeş',
  'label.brother': 'erkek kardeş',
  'label.sister': 'kız kardeş',
  'label.kin': 'akraba',
  'label.friend': 'arkadaş',
  'label.acquaintance': 'tanıdık',
  'label.colleague': 'iş arkadaşı',
  'label.neighbour': 'komşu',
  'label.assistant': 'asistan',
  'label.manager': 'yönetici',
  'label.emergency': 'acil durum kişisi',
  'label.agent': 'temsilci',
  'label.birthday': 'doğum günü',
  'label.anniversary': 'yıl dönümü',
  'label.death': 'ölüm tarihi',

  'property.tel': 'telefon',
  'property.email': 'e-posta',
  'property.adr': 'adres',
  'property.url': 'web sayfası',
  'property.impp': 'mesajlaşma',
  'property.note': 'not',
  'property.fn': 'ad',
  'property.n': 'ad',
  'property.org': 'kuruluş',
  'property.label': 'adres etiketi',
  'property.lang': 'dil',
  'property.tz': 'saat dilimi',
  'property.geo': 'konum',
  'property.kind': 'tür',
  'property.birthplace': 'doğum yeri',
  'property.deathplace': 'ölüm yeri',
  'property.expertise': 'uzmanlık',
  'property.hobby': 'hobi',
  'property.interest': 'ilgi alanı',
  'property.mailer': 'e-posta programı',
  'property.sound': 'ses kaydı',
  'property.key': 'ortak anahtar',
  'property.maiden-name': 'kızlık soyadı',
  'property.date': 'tarih',
  'property.related': 'ilişkili',

  'browser.outdated': 'Bu tarayıcı çok eski, bu yüzden uygulama başlatılamıyor.',
  'browser.outdated.advice': 'Lütfen tarayıcıyı güncelleyin. Uygulama için Firefox {$firefox}, Chrome veya Edge {$chromium}, Safari {$safari} ya da daha yeni bir sürüm gerekir.',
  'browser.missing': 'Bu tarayıcıda eksik olanlar:',
  'config.failed': 'Bu site doğru ayarlanmamış, bu yüzden uygulama başlatılamıyor.',
  'config.failed.advice': 'Lütfen bu sitenin yöneticisine bildirin; aşağıdaki ayrıntılar ona yardımcı olur.',
  'config.unreachable': 'Yapılandırma dosyası yüklenemedi: {$url}. İstek başarısız oldu.',
  'config.status': 'Yapılandırma dosyası yüklenemedi: {$url}. Sunucu {$status} HTTP durumuyla yanıt verdi.',
  'config.not-json': 'Yapılandırma dosyası geçerli bir JSON değil: {$url}.',
  'config.invalid': 'Yapılandırma dosyasında hatalar var: {$url}',
  'config.problem.missing': '{$path}: bu ayar zorunlu.',
  'config.problem.unknown': '{$path}: bilinmeyen ayar; yazımını denetleyin.',
  'config.problem.not-object': '{$path}: bir nesne bekleniyordu.',
  'config.problem.not-string': '{$path}: bir dizge bekleniyordu.',
  'config.problem.empty': '{$path}: boş olamaz.',
  'config.problem.not-url': '{$path}: geçerli bir URL değil.',
  'config.problem.not-http-url': '{$path}: http veya https URL’si olmalıdır.',
  'config.problem.insecure': '{$path}: https kullanmalıdır; düz http yalnızca localhost için kullanılabilir.',
  'config.problem.credentials': '{$path}: kullanıcı adı veya parola içeremez.',
  'config.problem.mode': '{$path}: "pinned" veya "open" bekleniyordu.',
  'config.problem.servers': '{$path}: "any" veya izin verilen sunucuların listesi bekleniyordu.',
  'config.problem.not-origin': '{$path}: yol içermeyen bir sunucu adresi bekleniyordu, örneğin https://dav.example.org.',
  'config.problem.locale': '{$path}: geçerli bir dil etiketi değil.',
  'config.problem.time-zone': '{$path}: bu tarayıcının bildiği bir saat dilimi değil.',
  'config.problem.map-address': '{$path}: query yer tutucusunu içeren mutlak bir http veya https URL’si olmalıdır.',
  'config.problem.map-coordinates': '{$path}: latitude ve longitude yer tutucularını içeren mutlak bir http veya https URL’si olmalıdır.',
  'config.problem.not-count': '{$path}: 1 veya daha büyük bir tam sayı olmalıdır.',
};
