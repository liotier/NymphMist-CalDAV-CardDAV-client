// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Translation } from './languages.js';

/**
 * The Italian catalogue. It addresses nobody by "tu" or "Lei": instructions
 * are infinitives, as is usual in programs of this kind. Those who organise
 * or administer are named by what they do ("chi organizza"), without a
 * gender. No space before a mark (R-UX-24).
 *
 * A weekday has a gender, which the ordinal before it follows: "la prima
 * domenica", "il primo lunedì".
 */
export const it: Translation = {
  'common.details': 'Dettagli',
  'common.working': 'Operazione in corso…',
  'common.undo': 'Annulla questa azione',
  'common.undone': "L'azione è stata annullata.",
  'common.undo.changed': "Nel frattempo è stata fatta un'altra modifica altrove: non è stato annullato nulla.",
  'common.undo.partly': "Non è stato annullato tutto: nel frattempo una parte è stata modificata altrove, ed è rimasta com'è.",
  'source-link.label': 'Codice sorgente',
  'accessibility-link.label': 'Accessibilità',

  'shell.signed-in-as': 'Account: {$user}',
  'shell.signed-in-as-on': 'Account: {$user}, su {$server}',
  'shell.sign-out': 'Esci',
  'shell.sections': 'Sezioni',
  'shell.section.calendar': 'Calendario',
  'shell.section.contacts': 'Contatti',
  'shell.preferences': 'Preferenze…',
  'shell.shortcuts': 'Scorciatoie da tastiera…',
  'shell.forget': 'Cancella i dati da questo browser',
  'shell.forget.hint':
    'Cancella i calendari e i contatti conservati in questo browser, e chiude la sessione in tutte le schede di questa applicazione. Consigliato su un computer condiviso.',
  'shell.forget.done': 'I dati conservati in questo browser sono stati cancellati.',
  'shell.forget.failed': 'Non è stato possibile cancellare i dati conservati in questo browser.',
  'shell.failed': "L'applicazione non ha potuto avviarsi.",
  'shell.failed.advice': 'Ricaricare la pagina; se il problema persiste, avvisare chi amministra questo sito.',

  'sign-in.heading': 'Accesso',
  'sign-in.username': 'Nome utente',
  'sign-in.password': 'Password',
  'sign-in.advanced': 'Avanzate',
  'sign-in.start-url': "Indirizzo dell'account o di una raccolta",
  'sign-in.start-url.hint': "Serve solo se non viene trovato alcun servizio: l'indirizzo comunicato da chi amministra il server, ad esempio /dav/alice/.",
  'sign-in.submit': 'Accedi',
  'sign-in.progress': 'Accesso in corso…',
  'sign-in.colon': 'Un nome utente non può contenere i due punti (:).',
  'sign-in.start-url.invalid': 'Questo indirizzo non si trova sul server di questa applicazione, {$origin}.',
  'sign-in.server': 'Server o indirizzo e-mail',
  'sign-in.server.hint': 'Ad esempio dav.example.org. Il nome utente e la password vengono inviati solo a questo server.',
  'sign-in.server.hint.listed': 'Uno tra: {$servers}. Il nome utente e la password vengono inviati solo a questo server.',
  'sign-in.server.invalid': "Non è l'indirizzo di un server, né un indirizzo e-mail.",
  'sign-in.server.insecure': "L'indirizzo deve iniziare con https: una password non viene mai inviata senza cifratura.",
  'sign-in.server.not-allowed': 'Questa applicazione non può essere usata con questo server.',
  'sign-in.server.moved':
    'Questo server indica che i suoi calendari e contatti si trovano su un altro, {$server}. Il nome utente e la password non vi sono stati inviati.',
  'sign-in.server.moved.advice': 'Continuare solo se si conosce quel server.',
  'sign-in.server.moved.continue': 'Continua con {$server}',

  'reauth.heading': 'Nuovo accesso',
  'reauth.explanation': 'Il server non accetta più la password. Immetterla di nuovo per continuare; nulla di ciò che è sullo schermo va perduto.',
  'reauth.submit': 'Continua',
  'reauth.progress': 'Verifica in corso…',

  'diagnosis.unauthorized': 'Nome utente o password non corretti.',
  'diagnosis.unauthorized.advice': 'Verificarli e riprovare.',
  'diagnosis.forbidden': 'Questo account non è autorizzato a usare questo server.',
  'diagnosis.forbidden.advice': "Chiedere l'autorizzazione a chi amministra il server.",
  'diagnosis.forbidden.explanation': "Il server ha risposto 403 Forbidden: controllare i permessi dell'account sul server.",
  'diagnosis.cors': 'Il server è raggiungibile, ma rifiuta le richieste di questa applicazione.',
  'diagnosis.cors.advice': 'Avvisare chi amministra questo sito.',
  'diagnosis.cors.advice.open': 'Deve consentirlo chi amministra quel server.',
  'diagnosis.cors.explanation':
    "Il browser ha bloccato la risposta: il server DAV deve inviare intestazioni CORS che ammettano l'origine di questa applicazione (specifica, sezione 8.3).",
  'diagnosis.network': 'Il server non è raggiungibile.',
  'diagnosis.network.advice': 'Controllare la connessione di rete e riprovare.',
  'diagnosis.network.advice.open': "Controllare l'indirizzo e la connessione di rete, poi riprovare.",
  'diagnosis.network.explanation': 'Un problema di rete, di DNS o di certificato: i browser non li distinguono.',
  'diagnosis.timeout': 'Il server non ha risposto in tempo.',
  'diagnosis.timeout.advice': 'Riprovare tra un momento.',
  'diagnosis.timeout.explanation': 'La richiesta è stata abbandonata allo scadere del tempo concesso.',
  'diagnosis.no-service': 'A questo indirizzo non è stato trovato alcun servizio di calendari o contatti.',
  'diagnosis.no-service.advice': "Avvisare chi amministra questo sito, oppure indicare l'indirizzo dell'account in «Avanzate».",
  'diagnosis.no-service.advice.open': "Controllare l'indirizzo, oppure immettere l'indirizzo completo dell'account, come comunicato da chi amministra quel server.",
  'diagnosis.no-service.explanation': 'Nessun principal trovato: il server ha risposto 404 o 405, oppure un multistatus senza current-user-principal.',
  'diagnosis.unexpected': 'Il server ha risposto in modo inatteso.',
  'diagnosis.unexpected.advice': 'Avvisare chi amministra questo sito.',
  'diagnosis.unexpected.explanation': 'La risposta non è XML, o non è il multistatus richiesto da WebDAV.',
  'diagnosis.server-error': 'Il server ha avuto un errore durante la risposta.',
  'diagnosis.server-error.advice': 'Riprovare più tardi; se il problema persiste, avvisare chi amministra questo sito.',
  'diagnosis.server-error.explanation': 'Il server ha risposto con uno stato 5xx.',
  'diagnosis.refused': 'Questo indirizzo non è ammesso.',
  'diagnosis.refused.advice': 'Le richieste possono essere inviate solo al server di questa applicazione, tramite HTTPS.',
  'diagnosis.refused.explanation': "La richiesta è stata rifiutata prima dell'invio.",
  'diagnosis.moved': 'Il server rinvia questa applicazione a un altro indirizzo.',
  'diagnosis.moved.advice': 'Avvisare chi amministra questo sito.',
  'diagnosis.moved.explanation': "La richiesta è stata reindirizzata verso un'altra origine, dove le credenziali non la seguono: la base DAV deve essere l'indirizzo che risponde.",
  'diagnosis.policy': 'Questa applicazione non è configurata per raggiungere questo server.',
  'diagnosis.policy.advice': 'Avvisare chi amministra questo sito.',
  'diagnosis.policy.explanation':
    "Il browser ha bloccato la richiesta: la direttiva connect-src dell'intestazione Content-Security-Policy di questo sito deve contenere l'origine del server DAV (specifica, sezione 8.3).",
  'diagnosis.storage': 'Questo browser non ha potuto usare i dati che conserva per questa applicazione.',
  'diagnosis.storage.advice': 'Ricaricare la pagina; se il problema persiste, liberare spazio su questo dispositivo.',
  'diagnosis.storage.explanation': 'Il database locale (IndexedDB) non è utilizzabile: è pieno, è stato cancellato o qui non è consentito.',
  'diagnosis.not-loaded': "Non è stato possibile caricare questa parte dell'applicazione.",
  'diagnosis.not-loaded.advice': 'Ricaricare la pagina, poi riprovare.',
  'diagnosis.not-loaded.explanation': "Uno dei suoi file non è arrivato: la rete non ha funzionato, oppure il sito è stato aggiornato dopo l'apertura di questa pagina.",
  'diagnosis.signed-out': 'La sessione è chiusa.',
  'diagnosis.signed-out.advice': 'Accedere, poi riprovare.',
  'diagnosis.other': 'Si è verificato un errore inatteso.',
  'diagnosis.other.advice': 'Riprovare; se il problema persiste, avvisare chi amministra questo sito.',
  'diagnosis.other.explanation': "Un errore che l'applicazione non classifica; le righe seguenti sono utili per una segnalazione.",
  'detail.request': 'Richiesta: {$method} {$url}',
  'detail.status': 'Stato HTTP: {$status}',
  'detail.content-type': 'Tipo di contenuto: {$type}',
  'detail.error': 'Errore: {$kind}, {$message}',
  'detail.address': "L'indirizzo qui sopra può contenere il nome utente: toglierlo prima di inoltrare queste righe.",

  'collections.heading': 'Calendari e rubriche',
  'collections.address-books': 'Rubriche',
  'collections.calendars': 'Calendari',
  'collections.other-calendars': 'Calendari senza eventi',
  'collections.other-calendars.hint': 'Questi calendari contengono solo attività o voci di diario, che questa applicazione non mostra.',
  'collections.read-only': '(sola lettura)',
  'collections.busy-only': '(solo orari occupati)',
  'collections.busy-times.refused': 'Il server non indica più quando questa persona è occupata. Forse ha smesso di condividerlo.',
  'collections.busy-times.failed': 'Il server non ha potuto indicare quando questa persona è occupata.',
  'collections.choose': 'Scegliere i calendari e le rubriche da mostrare. La scelta può essere cambiata in qualsiasi momento.',
  'collections.none': 'Questo account non ha ancora né calendari né rubriche.',
  'collections.none.advice': "Crearli con un'altra applicazione, o chiedere a chi gestisce il server.",
  'collections.none.create': 'Crearne uno qui sotto.',
  'collections.empty.addressbook': 'Ancora nessuna rubrica.',
  'collections.empty.calendar': 'Ancora nessun calendario.',
  'collections.new.addressbook': 'Nuova rubrica…',
  'collections.new.calendar': 'Nuovo calendario…',
  'collections.edit.label.addressbook': 'Modifica la rubrica {$name}',
  'collections.edit.label.calendar': 'Modifica il calendario {$name}',
  'collections.dialog.new.addressbook': 'Nuova rubrica',
  'collections.dialog.new.calendar': 'Nuovo calendario',
  'collections.dialog.edit.addressbook': 'Modifica della rubrica {$name}',
  'collections.dialog.edit.calendar': 'Modifica del calendario {$name}',
  'collections.name': 'Nome',
  'collections.name.taken.addressbook': "Un'altra rubrica ha già questo nome.",
  'collections.name.taken.calendar': 'Un altro calendario ha già questo nome.',
  'collections.color': 'Colore',
  'collections.no-color': 'Nessun colore',
  'collections.create': 'Crea',
  'collections.save': 'Salva',
  'collections.cancel': 'Annulla',
  'collections.delete.addressbook': 'Elimina questa rubrica…',
  'collections.delete.calendar': 'Elimina questo calendario…',
  'collections.delete.question.addressbook': `.input {$count :number}
.match $count
0 {{Eliminare la rubrica {$name}? Non contiene contatti.}}
one {{Eliminare la rubrica {$name} e il suo contatto?}}
* {{Eliminare la rubrica {$name} e i suoi {$count} contatti?}}`,
  'collections.delete.question.calendar': `.input {$count :number}
.match $count
0 {{Eliminare il calendario {$name}? Non contiene eventi.}}
one {{Eliminare il calendario {$name} e il suo evento?}}
* {{Eliminare il calendario {$name} e i suoi {$count} eventi?}}`,
  'collections.delete.unseen': 'Contiene anche elementi che questa applicazione non mostra:',
  'collections.delete.unseen.none': 'Non contiene attività né voci di diario.',
  'collections.delete.unseen.tasks': `.input {$count :number}
.match $count
one {{{$count} attività}}
* {{{$count} attività}}`,
  'collections.delete.unseen.journals': `.input {$count :number}
.match $count
one {{{$count} voce di diario}}
* {{{$count} voci di diario}}`,
  'collections.delete.unseen.confirm': 'Eliminare anche questi elementi',
  'collections.delete.scheduling.yes':
    "Se i suoi eventi hanno altri partecipanti, il server li avvisa da sé: chi è stato invitato, che l'evento è annullato; chi ha invitato, che l'invito è rifiutato.",
  'collections.delete.scheduling.maybe':
    "Se i suoi eventi hanno altri partecipanti, il server potrebbe avvisarli da sé: chi è stato invitato, che l'evento è annullato; chi ha invitato, che l'invito è rifiutato.",
  'collections.delete.warning': "L'eliminazione avviene sul server, per tutti i dispositivi e i programmi che lo usano. Non può essere annullata.",
  'collections.delete.changed.addressbook': 'Nel frattempo la rubrica è cambiata: non è stato eliminato nulla.',
  'collections.delete.changed.calendar': 'Nel frattempo il calendario è cambiato: non è stato eliminato nulla.',
  'collections.delete.confirm.addressbook': 'Elimina la rubrica',
  'collections.delete.confirm.calendar': 'Elimina il calendario',
  'collections.delete.keep': 'Conserva',
  'collections.working': 'Operazione in corso…',
  'collections.error': 'Nulla è stato modificato.',
  'collections.created.addressbook': 'La rubrica {$name} è stata creata.',
  'collections.created.calendar': 'Il calendario {$name} è stato creato.',
  'collections.updated.addressbook': 'La rubrica {$name} è stata salvata.',
  'collections.updated.calendar': 'Il calendario {$name} è stato salvato.',
  'collections.color-refused.addressbook': 'Il server non conserva i colori delle rubriche: questa non ne ha.',
  'collections.color-refused.calendar': 'Il server non conserva i colori dei calendari: questo non ne ha.',
  'collections.deleted.addressbook': 'La rubrica {$name} è stata eliminata.',
  'collections.deleted.calendar': 'Il calendario {$name} è stato eliminato.',
  'collections.delete.conflict': 'Il server rifiuta di eliminare {$name}, forse perché altre persone vi hanno accesso. Revochi prima questo accesso.',
  'collections.import': 'Importa…',
  'collections.import.hint': 'Aggiungere gli eventi o i contatti di un file a un calendario o a una rubrica',
  'collections.export': 'Esporta…',
  'collections.export.hint': 'Salvare un intero calendario o una intera rubrica in un file',

  'import.heading': 'Importazione da un file',
  'import.heading.named': 'Importazione da {$name}',
  'import.drop': 'Rilasci il file per importarlo',
  'import.drop.several': 'Un solo file alla volta',
  'import.intro': 'Eventi da un file .ics, o contatti da un file .vcf. Il contenuto viene mostrato prima di scrivere qualsiasi cosa.',
  'import.file': 'File',
  'import.cancel': 'Annulla',
  'import.close': 'Chiudi',
  'import.other-file': 'Scegli un altro file',
  'import.reading': 'Lettura di {$name}…',
  'import.error.nothing': 'Questo file non contiene né eventi né contatti: {$name}.',
  'import.error.too-large': 'Qui si possono importare file di {$megabytes :number} MB al massimo, e {$name} è più grande.',
  'import.error.too-many': 'Si possono importare al massimo {$items :number} eventi o contatti alla volta, e {$name} ne contiene di più.',
  'import.error.failed': 'Non è stato possibile leggere questo file: {$name}.',
  'import.error.encoding': 'Salvare di nuovo {$name} in UTF-8, con il programma da cui proviene o con un editor di testo, poi importarlo.',
  'import.encoding':
    "Il file non indica come sono codificate le sue lettere, e non lo sono in UTF-8 come dovrebbero. Letto come la maggior parte dei file dell'Europa occidentale (Windows-1252), dice:",
  'import.encoding.question': 'Il testo è corretto?',
  'import.encoding.yes': 'Sì, continua',
  'import.encoding.no': 'No',
  'import.count.calendar': `.input {$count :number}
.match $count
one {{Il file contiene {$count} evento.}}
* {{Il file contiene {$count} eventi.}}`,
  'import.count.addressbook': `.input {$count :number}
.match $count
one {{Il file contiene {$count} contatto.}}
* {{Il file contiene {$count} contatti.}}`,
  'import.target': 'Importa in',
  'import.no-target.calendar': 'Nessuno dei calendari mostrati è modificabile. Mostrarne o crearne uno, poi importare il file.',
  'import.no-target.addressbook': 'Nessuna delle rubriche mostrate è modificabile. Mostrarne o crearne una, poi importare il file.',
  'import.comparing': 'Confronto con {$name}…',
  'import.compare.failed': 'Non è stato possibile confrontare il file con {$name}: non vi si può importare nulla.',
  'import.new': `.input {$count :number}
.match $count
one {{{$count} è nuovo.}}
* {{{$count} sono nuovi.}}`,
  'import.same': `.input {$count :number}
.match $count
one {{{$count} è già presente, identico.}}
* {{{$count} sono già presenti, identici.}}`,
  'import.differing': `.input {$count :number}
.match $count
one {{{$count} è già presente, ma diverso.}}
* {{{$count} sono già presenti, ma diversi.}}`,
  'import.policy': 'Quelli diversi',
  'import.policy.skip': 'Lasciarli come sono sul server',
  'import.policy.update': 'Sostituirli con quelli del file',
  'import.policy.copy': 'Importare quelli del file accanto a essi, come copie',
  'import.older': `.input {$count :number}
.match $count
one {{{$count} di essi è più vecchio nel file che sul server.}}
* {{{$count} di essi sono più vecchi nel file che sul server.}}`,
  'import.kept': `.input {$count :number}
.match $count
one {{{$count} di essi contiene anche un'attività o una voce di diario, o non è leggibile, e non viene mai sostituito.}}
* {{{$count} di essi contengono anche un'attività o una voce di diario, o non sono leggibili, e non vengono mai sostituiti.}}`,
  'import.notify': 'Altre persone',
  'import.notify.attendees': `.input {$count :number}
.match $count
one {{{$count} evento è una riunione organizzata da questo account.}}
* {{{$count} eventi sono riunioni organizzate da questo account.}}`,
  'import.notify.organizer': `.input {$count :number}
.match $count
one {{{$count} evento è un invito a cui è già stata data risposta.}}
* {{{$count} eventi sono inviti a cui è già stata data risposta.}}`,
  'import.notify.yes': 'Il server scrive da sé alle persone: invierebbe di nuovo gli inviti e le risposte.',
  'import.notify.maybe': 'Il server potrebbe scrivere da sé alle persone: invierebbe di nuovo gli inviti e le risposte.',
  'import.notify.option': 'Lasciare che il server scriva loro',
  'import.notify.hint': 'Altrimenti non avvisa nessuno, né ora né quando questi eventi saranno modificati in seguito.',
  'import.list': 'Contenuto del file',
  'import.list.title.calendar': 'Evento',
  'import.list.title.addressbook': 'Contatto',
  'import.list.when': 'Quando',
  'import.list.outcome': 'Importazione',
  'import.outcome.new': 'Nuovo',
  'import.outcome.same': 'Già presente',
  'import.outcome.skip': 'Lasciato come sul server',
  'import.outcome.update': 'Sostituito',
  'import.outcome.older': 'Sostituito da una versione più vecchia',
  'import.outcome.copy': 'Copiato',
  'import.outcome.kept': 'Mai sostituito',
  'import.more': 'Mostrane altri ({$count :number} rimasti)',
  'import.skipped': `.input {$count :number}
.match $count
one {{{$count} elemento del file viene escluso}}
* {{{$count} elementi del file vengono esclusi}}`,
  'import.skipped.line': 'Riga',
  'import.skipped.title': 'Elemento',
  'import.skipped.reason': 'Motivo',
  'import.skip.task': "Un'attività: vengono importati solo gli eventi",
  'import.skip.journal': 'Una voce di diario: vengono importati solo gli eventi',
  'import.skip.other': 'Né un evento né un contatto',
  'import.skip.unreadable': 'Non è leggibile',
  'import.skip.incomplete.calendar': 'Non indica quando inizia',
  'import.skip.incomplete.addressbook': 'Non nomina nessuno',
  'import.skip.message': 'Una risposta o un annullamento, non un evento',
  'import.skip.old-format': 'È in vCalendar 1.0, un formato obsoleto',
  'import.skip.repeated': 'Il file ne contiene una versione successiva',
  'import.submit.calendar': `.input {$count :number}
.match $count
0 {{Nulla da importare}}
one {{Importa {$count} evento}}
* {{Importa {$count} eventi}}`,
  'import.submit.addressbook': `.input {$count :number}
.match $count
0 {{Nulla da importare}}
one {{Importa {$count} contatto}}
* {{Importa {$count} contatti}}`,
  'import.writing': 'Importazione in {$name}…',
  'common.progress': '{$done :number} di {$total :number}',
  'common.stop': 'Interrompi',
  'common.stopping': 'Interruzione in corso…',
  'import.report.created.calendar': `.input {$count :number}
.match $count
0 {{Nessun nuovo evento è stato importato in {$name}.}}
one {{{$count} nuovo evento è stato importato in {$name}.}}
* {{{$count} nuovi eventi sono stati importati in {$name}.}}`,
  'import.report.created.addressbook': `.input {$count :number}
.match $count
0 {{Nessun nuovo contatto è stato importato in {$name}.}}
one {{{$count} nuovo contatto è stato importato in {$name}.}}
* {{{$count} nuovi contatti sono stati importati in {$name}.}}`,
  'import.report.updated': `.input {$count :number}
.match $count
one {{{$count} è stato sostituito.}}
* {{{$count} sono stati sostituiti.}}`,
  'import.report.failed': `.input {$count :number}
.match $count
one {{{$count} non è stato importato per un errore.}}
* {{{$count} non sono stati importati per un errore.}}`,
  'import.report.left': `.input {$count :number}
.match $count
one {{{$count} non è stato tentato. Importare di nuovo lo stesso file per continuare: ciò che è già presente viene riconosciuto.}}
* {{{$count} non sono stati tentati. Importare di nuovo lo stesso file per continuare: ciò che è già presente viene riconosciuto.}}`,
  'import.ended.aborted': "L'importazione è stata interrotta su richiesta.",
  'import.ended.busy': 'Per ora il server non accetta altro.',
  'import.ended.full': 'Il server non ha più spazio per questo account.',
  'import.failure.answer': 'Risposta',
  'import.failure.changed': "Nel frattempo è cambiato sul server, e vi resta com'è",
  'import.failure.too-large': 'È più grande di quanto il server accetti',
  'import.failure.refused': 'Il server lo ha rifiutato',
  'import.failure.failed': 'Il server ha avuto un errore',

  'export.heading': 'Esportazione in un file',
  'export.intro': 'Un calendario diventa un file .ics e una rubrica un file .vcf, con tutto ciò che contengono.',
  'export.which': 'Calendario o rubrica',
  'export.save': 'Salva il file',
  'export.cancel': 'Annulla',
  'export.empty': "Non c'è nulla da esportare in {$name}.",
  'export.unreadable': 'Non è stato esportato nulla: ciò che il server contiene non è leggibile.',
  'export.done': 'Esportato in {$file}.',
  'export.left': `.input {$count :number}
.match $count
one {{Esportato in {$file}, senza {$count} elemento che non è leggibile.}}
* {{Esportato in {$file}, senza {$count} elementi che non sono leggibili.}}`,

  'preferences.heading': 'Preferenze',
  'preferences.language': 'Lingua',
  'preferences.language.default': 'Predefinita ({$language})',
  'preferences.refresh': 'Aggiornamento dei calendari e dei contatti',
  'preferences.refresh.every': `.input {$minutes :number}
.match $minutes
1 {{Ogni minuto}}
60 {{Ogni ora}}
* {{Ogni {$minutes} minuti}}`,
  'preferences.refresh.never': 'Solo su richiesta',
  'preferences.shortcuts': 'Tasti singoli come scorciatoie',
  'preferences.shortcuts.hint': 'Le disattivi se detta al computer, o se preme spesso un tasto per errore. Il loro elenco è nel menu del Suo account.',
  'preferences.reminders': 'Promemoria degli eventi',
  'preferences.reminders.page': 'In questa pagina',
  'preferences.reminders.system': 'In questa pagina, e come notifiche del sistema',
  'preferences.reminders.none': 'Nessuno',
  'preferences.reminders.hint': 'I promemoria vengono mostrati finché questa applicazione è aperta.',
  'preferences.reminders.ask': "Questo browser chiede un'autorizzazione prima di mostrare notifiche.",
  'preferences.reminders.allow': 'Consenti le notifiche…',
  'preferences.reminders.denied':
    'Questo browser non consente a questo sito di mostrare notifiche: i promemoria vengono mostrati solo in questa pagina. Le sue impostazioni potrebbero permettere di cambiarlo.',
  'preferences.reminders.unsupported': 'Questo browser non può mostrare notifiche per questo sito: i promemoria vengono mostrati solo in questa pagina.',
  'preferences.address': 'Indirizzo e-mail personale',
  'preferences.address.hint': 'È quella con cui figura chi organizza negli inviti ai propri eventi. Il server non la indica; viene conservata con le preferenze.',
  'preferences.address.invalid': 'Non è un indirizzo e-mail: non viene conservato.',
  'preferences.kept.server':
    'Il server conserva queste preferenze, le opzioni di visualizzazione del calendario e dei contatti, e la scelta delle raccolte mostrate: si ritrovano in ogni browser da cui si accede.',
  'preferences.kept.pending': 'Non è stato ancora possibile scrivere le ultime modifiche sul server. Questo browser le conserva, e ve le scriverà più tardi.',
  'preferences.kept.browser': 'Il server non conserva le preferenze. Restano in questo browser, e vanno perdute con i suoi dati.',
  'preferences.close': 'Chiudi',
  'shortcuts.heading': 'Scorciatoie da tastiera',
  'shortcuts.key': 'Tasto',
  'shortcuts.key.delete': 'Canc',
  'shortcuts.key.ctrl': 'Ctrl',
  'shortcuts.key.enter': 'Invio',
  'shortcuts.key.escape': 'Esc',
  'shortcuts.next': 'Contatto successivo',
  'shortcuts.previous': 'Contatto precedente',
  'shortcuts.on': 'Un solo tasto fa ciò che fa il pulsante con quel nome, finché non si scrive in un campo o in un modulo. Le preferenze disattivano queste scorciatoie.',
  'shortcuts.off': 'Queste scorciatoie sono disattivate. Le preferenze le attivano.',
  'shortcuts.tip': '{$label} ({$key})',
  'shortcuts.tip.key': 'Scorciatoia: {$key}',

  'reminders.heading': 'Promemoria',
  'reminders.news': 'Promemoria: {$title}, {$when}',
  'reminders.now': 'adesso',
  'reminders.show': 'Mostra',
  'reminders.show.label': 'Mostra {$title}',
  'reminders.dismiss': 'Ignora',
  'reminders.dismiss.label': 'Ignora il promemoria di {$title}',
  'reminders.dismiss.all': 'Ignora tutti',

  'sync.refresh': 'Aggiorna',
  'sync.refresh.hint': 'Chiedere al server che cosa è cambiato',
  'sync.progress': 'Aggiornamento in corso…',
  'sync.failed': "L'ultimo aggiornamento non è riuscito.",
  'sync.failed.some': 'Non aggiornato: {$names}. Il resto è aggiornato.',
  'sync.offline': 'Questo browser non è in linea.',
  'sync.offline.advice': 'È possibile leggere ciò che conserva. Le modifiche non possono essere salvate fino al ritorno della connessione.',
  'sync.as-of': 'Ultimo aggiornamento riuscito: {$time}.',

  'calendar.label': 'Eventi',
  'calendar.side': 'Data e calendari',
  'calendar.picker': 'Scegli una data',
  'calendar.untitled': 'Senza titolo',
  'calendar.all-day': 'Tutto il giorno',
  'calendar.timed': 'Per orario',
  'calendar.time': 'Ora',
  'calendar.empty': 'Nessun evento in questi giorni.',
  'calendar.previous-month': 'Mese precedente',
  'calendar.next-month': 'Mese successivo',
  'calendar.more': 'Altri {$count :number}',
  'calendar.count': `.input {$count :number}
.match $count
one {{{$count} evento}}
* {{{$count} eventi}}`,
  'calendar.place.keys': 'Alt e i tasti freccia lo spostano; Alt, Maiusc e i tasti freccia ne cambiano la fine',
  'calendar.place.confirm': 'Invio per confermare, Esc per annullare',
  'calendar.place.cancelled': 'Non spostato',
  'calendar.place.fixed': 'Questo evento non può essere spostato',
  'calendar.earlier': 'Precedente',
  'calendar.later': 'Successivo',
  'calendar.today': 'Oggi',
  'calendar.move': 'Date',
  'calendar.view': 'Vista',
  'calendar.view.month': 'Mese',
  'calendar.view.weeks': 'Settimane',
  'calendar.view.week': 'Settimana',
  'calendar.view.day': 'Giorno',
  'calendar.view.agenda': 'Agenda',
  'calendar.loading': 'Caricamento degli eventi…',
  'calendar.search': 'Cerca eventi',
  'calendar.search.found': `.input {$count :number}
.match $count
0 {{Nessun evento trovato}}
one {{{$count} evento trovato}}
* {{{$count} eventi trovati}}`,
  'calendar.search.none': 'Nessun evento dei calendari mostrati contiene tutte queste parole.',
  'calendar.search.coming': 'Prossimi',
  'calendar.search.past': 'Passati',
  'calendar.search.more': 'Mostrane altri ({$count :number} rimasti)',
  'calendar.search.back': 'Torna al calendario',
  'calendar.search.export': 'Esporta questi eventi',
  'calendar.search.export.hint': 'Salvare gli eventi trovati in un file',
  'calendar.search.show': 'Mostra nel calendario',
  'calendar.unreadable': `.input {$count :number}
.match $count
one {{{$count} evento di {$name} non è leggibile, e non viene mostrato.}}
* {{{$count} eventi di {$name} non sono leggibili, e non vengono mostrati.}}`,
  'calendar.zone': 'Orari nel fuso {$zone}',
  'calendar.options': 'Opzioni di visualizzazione',
  'calendar.option.zone': 'Fuso orario',
  'calendar.option.zone.default': 'Predefinito ({$zone})',
  'calendar.option.weeks': 'Settimane mostrate nella vista di più settimane',
  'calendar.option.first-day': 'Primo giorno della settimana',
  'calendar.option.as-region': "Secondo l'area geografica ({$value})",
  'calendar.option.weekend': 'Fine settimana',
  'calendar.option.hours': 'Orario di lavoro',
  'calendar.option.hours.from': 'Dalle',
  'calendar.option.hours.to': 'Alle',
  'calendar.option.clock': 'Orologio',
  'calendar.option.background': 'Calendari sullo sfondo',
  'calendar.option.background.hint': 'I loro eventi sono più chiari, cedono il posto quando un giorno è pieno, e non hanno promemoria.',
  'calendar.option.clock.h12': '12 ore',
  'calendar.option.clock.h23': '24 ore',
  'calendar.note.repeats': 'si ripete',
  'calendar.note.tentative': 'provvisorio',
  'calendar.note.cancelled': 'annullato',
  'calendar.note.declined': 'invito rifiutato',
  'calendar.note.perhaps': 'partecipazione incerta',
  'calendar.note.unanswered': 'attende una risposta',
  'calendar.note.free': 'lascia il periodo libero',
  'calendar.birthdays': 'Compleanni',
  'calendar.birthday': '{$name} ({$age :number})',
  'calendar.issue.unknown-zone': "Il suo fuso orario è sconosciuto: l'ora mostrata potrebbe essere errata.",
  'calendar.issue.rule': 'Non è stato possibile leggere la sua ripetizione: viene mostrata solo la prima data.',
  'calendar.issue.incomplete': 'Si ripete troppo spesso: alcune delle sue date non vengono mostrate.',
  'calendar.issue.end': 'Non è stato possibile leggere la sua fine: viene mostrato solo il suo inizio.',
  'calendar.issue.same-uid': 'Altri eventi con lo stesso identificatore non vengono mostrati.',

  'event-view.loading': 'Caricamento…',
  'event-view.missing': "Questo evento è cambiato o è stato eliminato. Chiudere questa finestra per vedere il calendario com'è adesso.",
  'event-view.close': 'Chiudi',
  'event-view.when': 'Quando',
  'event-view.own-zone': 'Immesso nel fuso orario {$zone}',
  'event-view.repeats': 'Ripetizione',
  'event-view.calendar': 'Calendario',
  'event-view.status': 'Stato',
  'event-view.location': 'Luogo',
  'event-view.conference': 'Conferenza',
  'event-view.url': 'Web',
  'event-view.organizer': 'Organizzato da',
  'event-view.attendees': 'Partecipanti',
  'event-view.attendee': '{$name}: {$answer}',
  'event-view.attendee.optional': '{$name} (facoltativo): {$answer}',
  'event-view.add-contact': 'Aggiungere {$name} ai contatti',
  'event-view.attendee.unreached': "Il server non è riuscito a recapitare l'invito.",
  'event-view.unsent': "Il server non scrive a nessuno: chi è invitato viene a sapere di questo evento, e delle sue modifiche, solo da chi lo organizza. Con l'invito allegato a un messaggio, chi lo riceve apre il file allegato per aggiungere l'evento a un calendario.",
  'event-view.unsent.save': "Salva l'invito",
  'event-view.unsent.write': 'Scrivi a tutti',
  'event-view.answer.accepted': 'ha accettato',
  'event-view.answer.declined': 'ha rifiutato',
  'event-view.answer.tentative': 'forse',
  'event-view.answer.delegated': "ha delegato un'altra persona",
  'event-view.answer.none': 'nessuna risposta per ora',
  'event-view.alarms': 'Promemoria',
  'event-view.description': 'Descrizione',
  'event-view.attachments': 'Allegati',
  'event-view.attachment.inside': "{$name}, contenuto nell'evento",
  'event-view.attachment.unnamed': "Un file contenuto nell'evento",
  'event-view.categories': 'Categorie',
  'event-view.private': 'Contrassegnato come privato',
  'event-view.confidential': 'Contrassegnato come riservato',

  'event.new': 'Nuovo evento',
  'event.edit': 'Modifica',
  'event.duplicate': 'Duplica',
  'event.move': 'Sposta in…',
  'event.move.hint': 'Spostare questo evento in un altro calendario',
  'event.delete': 'Elimina',
  'event.export': 'Esporta',
  'event.export.hint': 'Salvare questo evento in un file',
  'event.actions': 'Azioni su questo evento',
  'event.card.back': "Torna all'evento",
  'event.card.open': 'Apri in Contatti',
  'event.back': 'Indietro',
  'event.scope.this': 'Solo questa occorrenza',
  'event.scope.following': 'Questa occorrenza e le successive',
  'event.scope.all': 'Tutte le occorrenze',
  'event.edit.question': '{$name} si ripete. Che cosa modificare?',
  'event.duplicate.question': '{$name} si ripete. Che cosa duplicare?',
  'event.duplicate.this': 'Solo questa occorrenza',
  'event.duplicate.all': "L'intera serie",
  'event.delete.question': "Eliminare {$name} da {$calendar}? L'eliminazione avviene sul server, per tutti i dispositivi e i programmi che usano questo calendario.",
  'event.delete.which': 'Che cosa eliminare',
  'event.delete.confirm': 'Elimina',
  'event.delete.cancel': 'Conserva',
  'event.delete.reply': "Comunicare a chi organizza, {$people}, che l'invito è rifiutato",
  'event.delete.changed': 'Nel frattempo questo evento è stato modificato altrove: non è stato eliminato nulla. Controllarlo, poi eliminarlo di nuovo se è ancora il caso.',
  'event.deleted': "L'evento {$name} è stato eliminato.",
  'event.deleted.this': "Un'occorrenza di {$name} è stata eliminata.",
  'event.deleted.following': "L'evento {$name} è stato eliminato a partire da quell'occorrenza.",
  'event.move.question':
    'Spostare {$name} da {$calendar} a un altro calendario. Lo spostamento avviene sul server, per tutti i dispositivi e i programmi che usano questi calendari.',
  'event.move.all': 'Si ripete: vengono spostate tutte le sue occorrenze.',
  'event.move.target': 'Calendario',
  'event.move.confirm': 'Sposta',
  'event.move.cancel': 'Lascia qui',
  'event.move.changed': 'Nel frattempo questo evento è stato modificato altrove: non è stato spostato nulla. Controllarlo, poi spostarlo di nuovo se è ancora il caso.',
  'event.move.gone': "Nel frattempo questo evento è stato eliminato altrove: non c'era nulla da spostare.",
  'event.move.copied': "L'evento {$name} è stato copiato in {$target}, ma non è stato possibile rimuoverlo da {$calendar}: ora si trova in entrambi i calendari.",
  'event.move.refused': '{$target} ha rifiutato questo evento, forse perché lo contiene già. Non è stato spostato nulla.',
  'event.moved': "L'evento {$name} è stato spostato in {$calendar}.",
  'event.moved.hidden': "L'evento {$name} è stato spostato in {$calendar}, che non è mostrato.",
  'event.place.question': 'Nuovo orario per {$name}: {$when}. Confermare?',
  'event.place.repeats': 'Si ripete. Le altre occorrenze scelte cambiano di altrettanto.',
  'event.place.drops': `.input {$count :number}
.match $count
one {{Elimina {$count} occorrenza modificata singolarmente: non trova posto nella nuova ripetizione.}}
* {{Elimina {$count} occorrenze modificate singolarmente: non trovano posto nella nuova ripetizione.}}`,
  'event.place.partial':
    'Le occorrenze a partire da questa sono state modificate, ma il server non ha confermato di avere concluso la serie precedente: alcune potrebbero comparire due volte. Modificarle di nuovo per completare.',
  'event.place.confirm': 'Modifica',
  'event.place.cancel': "Lascia com'era",
  'event.place.busy': "L'ultima modifica è ancora in corso di salvataggio. Riprovare tra un momento.",
  'event.place.organizer': "Solo chi organizza {$name} può cambiarne l'orario.",
  'event.place.changed': "Nel frattempo questo evento è stato modificato altrove: è stato lasciato com'è adesso. Controllarlo, poi modificarlo di nuovo se è ancora il caso.",
  'event.placed': 'Nuovo orario di {$name}: {$when}.',
  'event.placed.this': 'Nuovo orario di questa occorrenza di {$name}: {$when}.',
  'event.placed.following': "L'evento {$name} è stato modificato a partire da questa occorrenza. Il suo nuovo orario: {$when}.",
  'event.placed.all': 'Tutte le occorrenze di {$name} sono state modificate. Nuovo orario di questa: {$when}.',
  'event.created': "L'evento è stato creato in {$calendar}.",
  'event.created.hidden': "L'evento è stato creato in {$calendar}, che non è mostrato.",
  'event.saved': "L'evento è stato salvato.",
  'event.saved.merged': "L'evento è stato salvato, con le modifiche fatte altrove nel frattempo.",
  'event.saved.stale': "L'evento è stato salvato, ma non è stato ancora possibile rileggerlo dal server: il prossimo aggiornamento lo mostrerà com'è.",
  'event.refused.missing': "Questo evento è cambiato o è stato eliminato. Il calendario lo mostra com'è adesso.",
  'event.refused.read-only': 'Questo calendario è di sola lettura.',
  'event.refused.stale': 'Questo evento è in corso di rilettura dal server. Riprovare tra un momento.',
  'event.refused.unreadable': 'Questo evento non è leggibile, quindi non può essere modificato.',
  'event.refused.foreign': "Questo evento è conservato insieme a qualcos'altro, ad esempio un'attività, che questa applicazione non deve scrivere. Non può essere modificato qui.",

  'scheduling.asking': 'Si chiede al server se avvisa altre persone di questa modifica…',
  'scheduling.organizer.yes': 'Il server avvisa da sé le persone invitate: {$people}.',
  'scheduling.organizer.maybe': 'Il server potrebbe avvisare da sé le persone invitate: {$people}.',
  'scheduling.organizer.no': 'Il server non avvisa nessuno: {$people} non sapranno di questa modifica se non vengono avvisati.',
  'scheduling.attendee.yes': 'Il server invia la risposta a chi organizza: {$people}.',
  'scheduling.attendee.maybe': 'Il server potrebbe inviare la risposta a chi organizza: {$people}.',
  'scheduling.attendee.no': 'Il server non avvisa nessuno: chi organizza, {$people}, non saprà della risposta se non viene comunicata in altro modo.',

  'event-editor.heading.new': 'Nuovo evento',
  'event-editor.heading.edit': 'Modifica di {$name}',
  'event-editor.heading.copy': 'Copia di {$name}',
  'event-editor.scope.this': "Solo l'occorrenza di {$date}",
  'event-editor.scope.following': "L'occorrenza di {$date} e le successive",
  'event-editor.scope.all': 'Tutte le occorrenze',
  'event-editor.copy.invites-nobody': 'La copia non invita nessuno.',
  'event-editor.calendar': 'Calendario',
  'event-editor.title': 'Titolo',
  'event-editor.answer': 'Risposta',
  'event-editor.answer.hint': 'Questo è un invito: gli altri campi spettano a chi organizza.',
  'event-editor.start-date': 'Data di inizio',
  'event-editor.start-time': 'Ora di inizio',
  'event-editor.end-date': 'Data di fine',
  'event-editor.end-time': 'Ora di fine',
  'event-editor.first-day': 'Primo giorno',
  'event-editor.last-day': 'Ultimo giorno',
  'event-editor.zone': 'Fuso orario',
  'event-editor.zone.end': 'Fuso orario della fine',
  'event-editor.zone.floating': 'Nessuno: la stessa ora ovunque',
  'event-editor.zone.apart': 'Finisce in un altro fuso orario',
  'event-editor.zone.here': 'Nel fuso {$zone}: {$when}',
  'event-editor.clashes': `.input {$others :number}
.match $others
0 {{Nello stesso momento: {$events}}}
one {{Nello stesso momento: {$events} e un altro evento}}
* {{Nello stesso momento: {$events} e altri {$others} eventi}}`,
  'event-view.busy-only': 'Questo calendario comunica solo gli orari occupati, non gli eventi.',
  'availability.open': 'Orari liberi…',
  'availability.open.hint': 'Elencare i momenti liberi, in un testo da incollare in un messaggio',
  'availability.heading': 'I miei orari liberi',
  'availability.hint': 'Ciò che questi calendari lasciano libero: {$calendars}. Il testo non cita alcun evento.',
  'availability.no-calendar': 'Nessuno dei suoi calendari è mostrato: non si può sapere che cosa è libero.',
  'availability.days': 'Numero di giorni',
  'availability.weekends': 'Anche nei fine settimana',
  'availability.least': 'Della durata di almeno',
  'availability.text': 'Testo da copiare',
  'availability.line': '{$day}: {$times}',
  'availability.line.none': '{$day}: nessuna disponibilità',
  'availability.zone': '(fuso orario: {$zone})',
  'availability.copy': 'Copia',
  'availability.copied': 'Il testo è stato copiato.',
  'availability.selected': 'Il browser non ha permesso di copiare il testo. È selezionato: lo copi con la tastiera.',
  'event-editor.repeat': 'Ripetizione',
  'event-editor.repeat.frequency': 'Si ripete',
  'event-editor.repeat.none': 'Non si ripete',
  'event-editor.repeat.DAILY': 'A giorni',
  'event-editor.repeat.WEEKLY': 'A settimane',
  'event-editor.repeat.MONTHLY': 'A mesi',
  'event-editor.repeat.YEARLY': 'Ad anni',
  'event-editor.repeat.custom': 'Secondo una regola particolare',
  'event-editor.repeat.custom.kept': "Questo modulo non offre la regola secondo cui l'evento si ripete. Viene mantenuta, a meno di scegliere un'altra ripetizione.",
  'event-editor.repeat.interval.DAILY': 'Ogni quanti giorni',
  'event-editor.repeat.interval.WEEKLY': 'Ogni quante settimane',
  'event-editor.repeat.interval.MONTHLY': 'Ogni quanti mesi',
  'event-editor.repeat.interval.YEARLY': 'Ogni quanti anni',
  'event-editor.repeat.weekdays': 'In questi giorni',
  'event-editor.repeat.on': 'Il',
  'event-editor.repeat.on.day': 'Giorno {$day :number} del mese',
  'event-editor.repeat.on.date': 'La stessa data',
  'event-editor.repeat.on.weekday': `.input {$ordinal :number}
.input {$weekday :string}
.match $ordinal $weekday
1 domenica {{La prima {$weekday} del mese}}
1 * {{Il primo {$weekday} del mese}}
2 domenica {{La seconda {$weekday} del mese}}
2 * {{Il secondo {$weekday} del mese}}
3 domenica {{La terza {$weekday} del mese}}
3 * {{Il terzo {$weekday} del mese}}
* domenica {{La quarta {$weekday} del mese}}
* * {{Il quarto {$weekday} del mese}}`,
  'event-editor.repeat.on.last-weekday': `.input {$weekday :string}
.match $weekday
domenica {{L'ultima {$weekday} del mese}}
* {{L'ultimo {$weekday} del mese}}`,
  'event-editor.repeat.on.last-day': "L'ultimo giorno del mese",
  'event-editor.repeat.end': 'Termine',
  'event-editor.repeat.end.never': 'Mai',
  'event-editor.repeat.end.until': 'A una data',
  'event-editor.repeat.end.count': 'Dopo un certo numero di volte',
  'event-editor.repeat.until': 'Fino al',
  'event-editor.repeat.count': 'Numero di volte',
  'event-editor.alarm': 'Promemoria {$position :number}',
  'event-editor.alarm.amount': 'Quanto tempo',
  'event-editor.alarm.unit': 'Unità',
  'event-editor.alarm.relation': 'Quando',
  'event-editor.alarm.unit.minutes': 'minuti',
  'event-editor.alarm.unit.hours': 'ore',
  'event-editor.alarm.unit.days': 'giorni',
  'event-editor.alarm.unit.weeks': 'settimane',
  'event-editor.alarm.relation.before-start': "prima dell'inizio",
  'event-editor.alarm.relation.after-start': "dopo l'inizio",
  'event-editor.alarm.relation.before-end': 'prima della fine',
  'event-editor.alarm.relation.after-end': 'dopo la fine',
  'event-editor.alarm.add': 'Aggiungi un promemoria',
  'event-editor.alarm.remove': 'Rimuovi il promemoria {$position :number}',
  'event-editor.conference': 'Link a una riunione online',
  'event-editor.url': 'Indirizzo web',
  'event-editor.more': 'Altri campi',
  'event-editor.category': 'Nuova categoria',
  'event-editor.category.add': 'Aggiungi',
  'event-editor.category.remove': 'Rimuovi la categoria {$name}',
  'event-editor.person': 'Invita',
  'event-editor.person.hint': 'Un nome o un gruppo dai contatti, oppure un indirizzo e-mail.',
  'event-editor.person.add': 'Aggiungi',
  'event-editor.person.remove': 'Rimuovi {$name}',
  'event-editor.person.role': 'Presenza',
  'event-editor.person.answer': 'Risposta',
  'event-editor.person.group': `.input {$count :number}
.match $count
one {{gruppo, {$count} persona}}
* {{gruppo, {$count} persone}}`,
  'event-editor.person.found': `.input {$count :number}
.match $count
0 {{Nessuno trovato. Chi non è nei contatti si può invitare con l'indirizzo e-mail completo.}}
one {{{$count} risultato.}}
* {{{$count} risultati.}}`,
  'event-editor.person.found.first': '{$count} risultati; ecco i primi {$shown}. Con altre lettere si trovano gli altri.',
  'event-editor.person.unknown': 'Nessuno con questo nome nei contatti, e non è un indirizzo e-mail.',
  'event-editor.person.as': "L'invito parte da {$address}.",
  'event-editor.person.again': "L'evento cambia orario: le risposte valevano per quello precedente, e la domanda viene posta di nuovo.",
  'event-editor.person.busy': 'Non disponibili in quel momento: {$people}.',
  'event-editor.person.free': 'Disponibili in quel momento: {$people}.',
  'event-editor.person.not-yours': '{$name} organizza questo evento, e solo da lì partono gli inviti. Se si tratta di lei, indichi il suo indirizzo e-mail nelle preferenze.',
  'event-editor.own-address.missing': 'Per gli inviti serve un suo indirizzo e-mail, a cui rispondere.',
  'event-editor.role.required': 'necessaria',
  'event-editor.role.optional': 'facoltativa',
  'event-editor.role.chair': 'presiede',
  'event-editor.role.informed': 'per conoscenza',
  'event-editor.busy': 'Mostra il periodo come',
  'event-editor.busy.busy': 'Occupato',
  'event-editor.busy.free': 'Libero',
  'event-editor.status.none': 'Non indicato',
  'event-editor.status.CONFIRMED': 'Confermato',
  'event-editor.status.TENTATIVE': 'Provvisorio',
  'event-editor.status.CANCELLED': 'Annullato',
  'event-editor.privacy': 'Riservatezza',
  'event-editor.privacy.PUBLIC': 'Pubblico',
  'event-editor.privacy.PRIVATE': 'Privato',
  'event-editor.privacy.CONFIDENTIAL': 'Riservato',
  'event-editor.color': 'Colore',
  'event-editor.color.none': 'Quello del calendario',
  'event-editor.color.crimson': 'Cremisi',
  'event-editor.color.orange': 'Arancione',
  'event-editor.color.gold': 'Oro',
  'event-editor.color.green': 'Verde',
  'event-editor.color.teal': 'Verde petrolio',
  'event-editor.color.skyblue': 'Celeste',
  'event-editor.color.royalblue': 'Blu reale',
  'event-editor.color.navy': 'Blu marino',
  'event-editor.color.purple': 'Viola',
  'event-editor.color.hotpink': 'Rosa',
  'event-editor.color.sienna': 'Marrone',
  'event-editor.color.gray': 'Grigio',
  'event-editor.problem.date': 'Immettere una data completa.',
  'event-editor.problem.time': "Immettere un'ora completa.",
  'event-editor.problem.number': 'Immettere un numero intero, fino a 9999.',
  'event-editor.problem.end': "L'evento finisce prima di iniziare.",
  'event-editor.problem.until': "La ripetizione termina prima dell'inizio dell'evento.",
  'event-editor.error': "L'evento non è stato salvato.",
  'event-editor.error.too-large': "L'evento non è stato salvato: è più grande di quanto questo calendario accetti.",
  'event-editor.error.changing': "L'evento non è stato salvato: continua a cambiare sul server. Riprovare tra un momento.",
  'event-editor.error.forbidden': "L'evento non è stato salvato: questo account non può modificare questo calendario, o questo evento.",
  'event-editor.error.unauthorized': "L'evento non è stato salvato. Accedere di nuovo, poi salvare: le modifiche sono conservate.",
  'event-editor.error.partial':
    'Le occorrenze a partire da questa sono state salvate, ma il server non ha confermato di avere concluso la serie precedente: alcune potrebbero comparire due volte. Salvare di nuovo per completare la modifica.',
  'event-editor.discard.question': 'Scartare le modifiche a questo evento?',
  'event-editor.conflict.heading': 'Questo evento è stato modificato altrove',
  'event-editor.conflict.nothing': 'niente',
  'event-editor.deleted.heading': 'Questo evento è stato eliminato altrove',
  'event-editor.gone.heading': 'Questa occorrenza non esiste più',
  'event-editor.gone.explanation':
    "Durante la modifica è stata eliminata altrove, o è stata cambiata la ripetizione dell'evento. Conservare la propria versione come evento a sé, oppure scartarla.",
  'event-editor.gone.keep': 'Conserva come nuovo evento',
  'event-editor.drops.heading': 'Alcune occorrenze andrebbero perdute',
  'event-editor.drops.explanation': `.input {$count :number}
.match $count
one {{{$count} occorrenza è stata modificata singolarmente e non rientra nella nuova ripetizione. Salvando, viene eliminata.}}
* {{{$count} occorrenze sono state modificate singolarmente e non rientrano nella nuova ripetizione. Salvando, vengono eliminate.}}`,
  'event-editor.drops.confirm': 'Salva comunque',

  'alarm.at-start': "All'inizio",
  'alarm.before-start': "{$duration} prima dell'inizio",
  'alarm.after-start': "{$duration} dopo l'inizio",
  'alarm.at-end': 'Alla fine',
  'alarm.before-end': '{$duration} prima della fine',
  'alarm.after-end': '{$duration} dopo la fine',

  'recurrence.daily': `.input {$interval :number}
.match $interval
1 {{Ogni giorno}}
* {{Ogni {$interval} giorni}}`,
  'recurrence.weekly': `.input {$interval :number}
.match $interval
1 {{Ogni settimana}}
* {{Ogni {$interval} settimane}}`,
  'recurrence.weekly-on': `.input {$interval :number}
.match $interval
1 {{Ogni settimana: {$days}}}
* {{Ogni {$interval} settimane: {$days}}}`,
  'recurrence.monthly': `.input {$interval :number}
.match $interval
1 {{Ogni mese}}
* {{Ogni {$interval} mesi}}`,
  'recurrence.monthly-day': `.input {$interval :number}
.match $interval
1 {{Ogni mese, il giorno {$day :number}}}
* {{Ogni {$interval} mesi, il giorno {$day :number}}}`,
  'recurrence.monthly-last-day': `.input {$interval :number}
.match $interval
1 {{Ogni mese, l'ultimo giorno}}
* {{Ogni {$interval} mesi, l'ultimo giorno}}`,
  'recurrence.monthly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.input {$weekday :string}
.match $interval $ordinal $weekday
1 1 domenica {{Ogni mese, la prima {$weekday}}}
1 1 * {{Ogni mese, il primo {$weekday}}}
1 2 domenica {{Ogni mese, la seconda {$weekday}}}
1 2 * {{Ogni mese, il secondo {$weekday}}}
1 3 domenica {{Ogni mese, la terza {$weekday}}}
1 3 * {{Ogni mese, il terzo {$weekday}}}
1 4 domenica {{Ogni mese, la quarta {$weekday}}}
1 4 * {{Ogni mese, il quarto {$weekday}}}
1 5 domenica {{Ogni mese, la quinta {$weekday}, quando c'è}}
1 5 * {{Ogni mese, il quinto {$weekday}, quando c'è}}
1 -1 domenica {{Ogni mese, l'ultima {$weekday}}}
1 -1 * {{Ogni mese, l'ultimo {$weekday}}}
* 1 domenica {{Ogni {$interval} mesi, la prima {$weekday}}}
* 1 * {{Ogni {$interval} mesi, il primo {$weekday}}}
* 2 domenica {{Ogni {$interval} mesi, la seconda {$weekday}}}
* 2 * {{Ogni {$interval} mesi, il secondo {$weekday}}}
* 3 domenica {{Ogni {$interval} mesi, la terza {$weekday}}}
* 3 * {{Ogni {$interval} mesi, il terzo {$weekday}}}
* 4 domenica {{Ogni {$interval} mesi, la quarta {$weekday}}}
* 4 * {{Ogni {$interval} mesi, il quarto {$weekday}}}
* 5 domenica {{Ogni {$interval} mesi, la quinta {$weekday}, quando c'è}}
* 5 * {{Ogni {$interval} mesi, il quinto {$weekday}, quando c'è}}
* -1 domenica {{Ogni {$interval} mesi, l'ultima {$weekday}}}
* -1 * {{Ogni {$interval} mesi, l'ultimo {$weekday}}}
* * * {{Ogni {$interval} mesi, di {$weekday}}}`,
  'recurrence.yearly': `.input {$interval :number}
.match $interval
1 {{Ogni anno}}
* {{Ogni {$interval} anni}}`,
  'recurrence.yearly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.input {$weekday :string}
.match $interval $ordinal $weekday
1 1 domenica {{Ogni anno, la prima {$weekday} di {$month}}}
1 1 * {{Ogni anno, il primo {$weekday} di {$month}}}
1 2 domenica {{Ogni anno, la seconda {$weekday} di {$month}}}
1 2 * {{Ogni anno, il secondo {$weekday} di {$month}}}
1 3 domenica {{Ogni anno, la terza {$weekday} di {$month}}}
1 3 * {{Ogni anno, il terzo {$weekday} di {$month}}}
1 4 domenica {{Ogni anno, la quarta {$weekday} di {$month}}}
1 4 * {{Ogni anno, il quarto {$weekday} di {$month}}}
1 5 domenica {{Ogni anno, la quinta {$weekday} di {$month}, quando c'è}}
1 5 * {{Ogni anno, il quinto {$weekday} di {$month}, quando c'è}}
1 -1 domenica {{Ogni anno, l'ultima {$weekday} di {$month}}}
1 -1 * {{Ogni anno, l'ultimo {$weekday} di {$month}}}
* 1 domenica {{Ogni {$interval} anni, la prima {$weekday} di {$month}}}
* 1 * {{Ogni {$interval} anni, il primo {$weekday} di {$month}}}
* 2 domenica {{Ogni {$interval} anni, la seconda {$weekday} di {$month}}}
* 2 * {{Ogni {$interval} anni, il secondo {$weekday} di {$month}}}
* 3 domenica {{Ogni {$interval} anni, la terza {$weekday} di {$month}}}
* 3 * {{Ogni {$interval} anni, il terzo {$weekday} di {$month}}}
* 4 domenica {{Ogni {$interval} anni, la quarta {$weekday} di {$month}}}
* 4 * {{Ogni {$interval} anni, il quarto {$weekday} di {$month}}}
* 5 domenica {{Ogni {$interval} anni, la quinta {$weekday} di {$month}, quando c'è}}
* 5 * {{Ogni {$interval} anni, il quinto {$weekday} di {$month}, quando c'è}}
* -1 domenica {{Ogni {$interval} anni, l'ultima {$weekday} di {$month}}}
* -1 * {{Ogni {$interval} anni, l'ultimo {$weekday} di {$month}}}
* * * {{Ogni {$interval} anni, di {$weekday} a {$month}}}`,
  'recurrence.other': 'Regola particolare: le sue date sono nel calendario',
  'recurrence.until': 'Fino a {$date}',
  'recurrence.times': `.input {$count :number}
.match $count
one {{{$count} volta}}
* {{{$count} volte}}`,

  'contacts.search': 'Cerca contatti',
  'contacts.group': 'Gruppo',
  'contacts.group.all': 'Tutti i contatti',
  'contacts.group.hint': 'Mostrare solo i membri di un gruppo',
  'contacts.group.option': '{$name} ({$size :number})',
  'contacts.options': 'Opzioni di visualizzazione',
  'contacts.name-order': 'Mostra i nomi',
  'contacts.name-order.formatted': 'Come scritti nel contatto',
  'contacts.name-order.given-first': 'Prima il nome',
  'contacts.name-order.family-first': 'Prima il cognome',
  'contacts.sort-by': 'Ordina per',
  'contacts.sort-by.family': 'Cognome',
  'contacts.sort-by.given': 'Nome',
  'contacts.sort-by.display': 'Nome mostrato',
  'contacts.group-by-company': 'Raggruppa per azienda',
  'contacts.back': "Torna all'elenco",
  'contacts.new': 'Nuovo contatto',
  'contacts.new.address-book': 'Rubrica del nuovo contatto',
  'contacts.edit': 'Modifica',
  'contacts.delete': 'Elimina',
  'contacts.export': 'Esporta',
  'contacts.export.hint': 'Salvare questo contatto in un file',
  'contacts.export-list': 'Esporta questi contatti',
  'contacts.export-list.hint': 'Salvare i contatti di questo elenco in un file',
  'contacts.duplicates': 'Duplicati…',
  'contacts.duplicates.hint': 'Cercare i contatti presenti due volte, per unirli',
  'contacts.delete.question': "Eliminare {$name} da {$book}? L'eliminazione avviene sul server, per tutti i dispositivi e i programmi che usano questa rubrica.",
  'contacts.delete.confirm': 'Elimina',
  'contacts.delete.cancel': 'Conserva',
  'contacts.delete.changed': 'Nel frattempo questo contatto è stato modificato altrove: non è stato eliminato nulla. Controllarlo, poi eliminarlo di nuovo se è ancora il caso.',
  'contacts.deleted': 'Il contatto {$name} è stato eliminato.',
  'contacts.move': 'Sposta in…',
  'contacts.move.hint': "Spostare questo contatto in un'altra rubrica",
  'contacts.move.question':
    "Spostare {$name} da {$book} a un'altra rubrica. Lo spostamento avviene sul server, per tutti i dispositivi e i programmi che usano queste rubriche.",
  'contacts.move.target': 'Rubrica',
  'contacts.move.groups': `.input {$count :number}
.match $count
one {{Lascia il gruppo {$groups}, che appartiene a {$book}.}}
* {{Lascia i gruppi {$groups}, che appartengono a {$book}.}}`,
  'contacts.move.confirm': 'Sposta',
  'contacts.move.cancel': 'Lascia qui',
  'contacts.move.changed': 'Nel frattempo questo contatto è stato modificato altrove: non è stato spostato nulla. Controllarlo, poi spostarlo di nuovo se è ancora il caso.',
  'contacts.move.gone': "Nel frattempo questo contatto è stato eliminato altrove: non c'era nulla da spostare.",
  'contacts.move.copied': 'Il contatto {$name} è stato copiato in {$target}, ma non è stato possibile rimuoverlo da {$book}: ora si trova in entrambe le rubriche.',
  'contacts.move.refused': '{$target} ha rifiutato questo contatto, forse perché lo contiene già. Non è stato spostato nulla.',
  'contacts.groups': 'Gruppi…',
  'contacts.groups.hint': 'Gruppi a cui appartiene questo contatto',
  'contacts.new-event.hint': 'Invitare questo contatto a un nuovo evento',
  'contacts.groups.heading': 'Gruppi di {$name}',
  'contacts.groups.none': 'Non ci sono ancora gruppi.',
  'contacts.groups.new': 'Nuovo gruppo',
  'contacts.groups.save': 'Salva',
  'contacts.groups.cancel': 'Annulla',
  'contacts.groups.saved': 'I gruppi di {$name} sono stati salvati.',
  'contacts.groups.remove': 'Rimuovi da {$group}',
  'contacts.groups.removed': 'Il contatto {$name} è stato rimosso da {$group}.',
  'contacts.gone': 'Nel frattempo questo contatto è stato eliminato altrove.',
  'contacts.moved': 'Il contatto {$name} è stato spostato in {$book}.',
  'contacts.moved.hidden': "Il contatto {$name} è stato spostato in {$book}, che non è mostrata nell'elenco.",
  'contacts.several': 'Selezionare più contatti',
  'contacts.several.count': 'Selezionati: {$count :number}',
  'contacts.several.all': 'Seleziona tutto',
  'contacts.several.end': 'Termina la selezione',
  'contacts.several.none': "Spunti dei contatti nell'elenco: qui appare allora ciò che se ne può fare.",
  'contacts.several.read-only': 'In una rubrica di sola lettura, dalla quale si possono solo esportare: {$count :number}',
  'contacts.several.delete': 'Eliminare i contatti selezionati ({$count :number})? Vengono eliminati sul server, per tutti i dispositivi e i programmi che usano la loro rubrica.',
  'contacts.several.move': "Spostare i contatti selezionati ({$count :number}) in un'altra rubrica. Vengono spostati sul server, per tutti i dispositivi e i programmi che usano queste rubriche.",
  'contacts.several.move.groups': 'Lasciano questi gruppi, che appartengono alla loro rubrica attuale: {$groups}',
  'contacts.several.groups': 'Gruppi dei contatti selezionati ({$count :number})',
  'contacts.several.deleted': 'Contatti eliminati: {$count :number}',
  'contacts.several.moved': 'Contatti spostati in {$book}: {$count :number}',
  'contacts.several.saved': 'Contatti i cui gruppi sono stati salvati: {$count :number}',
  'contacts.several.left': 'Non eseguito, e ancora selezionati:',
  'contacts.several.left.changed': 'Modificati altrove nel frattempo: {$names}',
  'contacts.several.left.missing': 'Non più presenti: {$names}',
  'contacts.several.left.read-only': 'In una rubrica di sola lettura: {$names}',
  'contacts.several.left.stale': 'In corso di rilettura dal server, riprovare tra un momento: {$names}',
  'contacts.several.left.copied': 'Copiati, ma non rimossi dalla rubrica precedente: {$names}',
  'contacts.several.left.refused': 'Rifiutati dal server: {$names}',
  'contacts.several.untried': 'Non tentati: {$count :number}',
  'contacts.saved': 'Salvato.',
  'contacts.saved.merged': 'Salvato. Le modifiche fatte altrove nel frattempo sono state unite a queste.',
  'contacts.saved.stale': 'Salvato. Il contatto verrà riletto dal server.',
  'duplicates.question': 'Sono la stessa persona?',
  'duplicates.position': 'Coppia {$at :number} di {$count :number}',
  'duplicates.reason.card': 'Copie di uno stesso contatto',
  'duplicates.reason.name': 'Stesso nome: {$text}',
  'duplicates.reason.email': 'Stesso indirizzo e-mail: {$text}',
  'duplicates.reason.phone': 'Stesso numero di telefono: {$text}',
  'duplicates.merge': 'Unisci…',
  'duplicates.distinct': 'Non sono la stessa persona',
  'duplicates.distinct.done': 'Questa coppia non verrà più proposta.',
  'duplicates.previous': 'Coppia precedente',
  'duplicates.next': 'Coppia successiva',
  'duplicates.none': 'Non ci sono due contatti che sembrino la stessa persona.',
  'duplicates.none.scope': 'Vengono esaminate solo le rubriche mostrate che si possono modificare.',
  'duplicates.set-aside': `.input {$count :number}
.match $count
one {{Una coppia è stata messa da parte: sono due persone diverse.}}
* {{{$count} coppie sono state messe da parte: sono persone diverse.}}`,
  'duplicates.propose-again': 'Proponi di nuovo',
  'duplicates.merge.heading': 'Unisci due contatti in uno',
  'duplicates.merge.explanation': "Si conserva un contatto, con quello che contengono entrambi. L'altro viene eliminato sul server, per tutti i dispositivi e i programmi che usano la sua rubrica.",
  'duplicates.merge.book': 'Rubrica del contatto conservato',
  'duplicates.merge.lost': "Si perde con il contatto eliminato, perché l'altro non può contenerlo: {$properties}.",
  'duplicates.merge.preview': 'Il contatto come sarà',
  'duplicates.merge.confirm': 'Unisci',
  'duplicates.merge.cancel': 'Annulla',
  'duplicates.merged': 'I due contatti sono ora uno solo: {$name}.',
  'duplicates.changed': 'Nel frattempo uno dei due è stato modificato o eliminato altrove: non è stato unito nulla. Controllarli, poi unirli di nuovo se è ancora il caso.',
  'duplicates.both': "Il contatto unito è stato salvato, ma non è stato possibile eliminare l'altro: ci sono entrambi. Unirli di nuovo per finire.",
  'duplicates.both.changed': "Il contatto unito è stato salvato, ma nel frattempo l'altro è stato modificato altrove, e non è stato eliminato. Controllarli entrambi, poi unirli di nuovo.",

  'editor.heading.new': 'Nuovo contatto',
  'editor.heading.edit': 'Modifica di {$name}',
  'editor.loading': 'Caricamento del contatto…',
  'editor.refused.missing': 'Questo contatto non è più nella rubrica.',
  'editor.refused.read-only': 'Questa rubrica è di sola lettura.',
  'editor.refused.stale': 'Questo contatto è in corso di rilettura dal server. Riprovare tra un momento.',
  'editor.refused.unreadable': 'Questo contatto non è leggibile, quindi non può essere modificato.',
  'editor.refused.version': 'Questo contatto è in una versione di vCard che questa applicazione non modifica.',
  'editor.section.name': 'Nome',
  'editor.section.work': 'Lavoro',
  'editor.section.photo': 'Foto',
  'editor.photo.choose': 'Scegli una foto…',
  'editor.photo.replace': 'Sostituisci la foto…',
  'editor.photo.remove': 'Rimuovi la foto',
  'editor.photo.unreadable': "Non è stato possibile leggere questo file come un'immagine.",
  'editor.photo.heading': 'Inquadratura della foto',
  'editor.photo.frame': 'La foto come verrà salvata',
  'editor.photo.help': "Trascinare l'immagine, o spostarla con i tasti freccia, per inquadrarla. Ingrandirla con il cursore, o con i tasti + e -.",
  'editor.photo.zoom': 'Ingrandimento',
  'editor.photo.use': 'Usa questa foto',
  'editor.given': 'Nome',
  'editor.additional': 'Altri nomi',
  'editor.family': 'Cognome',
  'editor.prefix': 'Prefisso',
  'editor.suffix': 'Suffisso',
  'editor.formatted': 'Nome mostrato',
  'editor.formatted.hint': "Segue il nome qui sopra finché non viene cambiato; se lasciato vuoto, è ricavato dal nome, dall'organizzazione o dall'indirizzo e-mail.",
  'editor.more-names': 'Altri campi del nome',
  'editor.nickname': 'Soprannomi, separati da virgole',
  'editor.phonetic-given': 'Nome, come si pronuncia',
  'editor.phonetic-family': 'Cognome, come si pronuncia',
  'editor.organisation': 'Organizzazione',
  'editor.department': 'Reparto',
  'editor.job-title': 'Qualifica',
  'editor.role': 'Ruolo',
  'editor.label': 'Etichetta',
  'editor.label.none': 'Nessuna etichetta',
  'editor.label.custom': 'Etichetta personalizzata…',
  'editor.label.custom-text': 'Etichetta personalizzata',
  'editor.preferred': 'Preferito',
  'editor.remove': 'Rimuovi',
  'editor.remove.label': 'Rimuovi: {$what} {$position :number}',
  'editor.value.phone': 'Numero',
  'editor.value.email': 'Indirizzo e-mail',
  'editor.value.url': 'Indirizzo web',
  'editor.value.messaging': 'Indirizzo di messaggistica',
  'editor.value.related': 'Nome',
  'editor.date.day': 'Giorno',
  'editor.date.month': 'Mese',
  'editor.date.year': 'Anno, se noto',
  'editor.date.as-written': 'Scritto così: "{$value}".',
  'editor.date.incomplete': "Indichi un giorno e un mese. L'anno ha quattro cifre, o resta vuoto.",
  'editor.date.impossible': 'Questo mese non ha quel giorno.',
  'editor.value.note': 'Nota',
  'editor.street': 'Via',
  'editor.locality': 'Città',
  'editor.region': 'Provincia o regione',
  'editor.postal-code': 'Codice postale',
  'editor.country': 'Paese',
  'editor.categories': 'Categorie, separate da virgole',
  'editor.add.phone': 'Aggiungi un numero di telefono',
  'editor.add.email': 'Aggiungi un indirizzo e-mail',
  'editor.add.address': 'Aggiungi un indirizzo',
  'editor.add.url': 'Aggiungi un indirizzo web',
  'editor.add.messaging': 'Aggiungi un indirizzo di messaggistica',
  'editor.add.related': 'Aggiungi una persona collegata',
  'editor.add.date': 'Aggiungi una data',
  'editor.save': 'Salva',
  'editor.cancel': 'Annulla',
  'editor.saving': 'Salvataggio…',
  'editor.error': 'Il contatto non è stato salvato.',
  'editor.error.too-large': 'Il contatto è più grande di quanto questa rubrica accetti.',
  'editor.error.changing': 'Il contatto continua a cambiare sul server. Riprovare tra un momento.',
  'editor.error.forbidden': 'Questo account non può modificare questa rubrica.',
  'editor.error.unauthorized': 'Accedere di nuovo, poi salvare: le modifiche sono conservate.',
  'editor.discard.question': 'Scartare le modifiche a questo contatto?',
  'editor.discard.confirm': 'Scarta le modifiche',
  'editor.discard.keep': 'Continua a modificare',

  'conflict.heading': 'Questo contatto è stato modificato altrove',
  'conflict.explanation': "Dall'inizio della modifica, questi campi sono stati cambiati sia qui sia altrove. Scegliere per ciascuno che cosa conservare.",
  'conflict.again': 'Durante la scelta questi campi sono stati cambiati di nuovo altrove. Non è stato ancora salvato nulla: scegliere di nuovo.',
  'conflict.kept': `.input {$count :number}
.match $count
0 {{Le modifiche fatte altrove agli altri campi vengono conservate.}}
one {{Vengono conservate l'altra modifica fatta qui, e quelle fatte altrove agli altri campi.}}
* {{Vengono conservate le altre {$count} modifiche fatte qui, e quelle fatte altrove agli altri campi.}}`,
  'conflict.field': '{$field}',
  'conflict.mine': 'Qui: {$value}',
  'conflict.theirs': 'Altrove: {$value}',
  'conflict.both': 'Conserva entrambi',
  'conflict.removed': 'rimosso',
  'conflict.photo': 'una foto',
  'conflict.save': 'Salva con queste scelte',
  'conflict.cancel': 'Torna alla modifica',
  'conflict.recreate.heading': 'Questo contatto è stato eliminato altrove',
  'conflict.recreate.explanation': 'È stato eliminato durante la modifica. Crearlo di nuovo con le modifiche, oppure scartarle.',
  'conflict.recreate': 'Crea di nuovo',
  'conflict.discard': 'Scarta le modifiche',

  'contact-list.label': 'Contatti',
  'contact-list.loading': 'Caricamento dei contatti…',
  'contact-list.count': `.input {$count :number}
.match $count
one {{{$count} contatto}}
* {{{$count} contatti}}`,
  'contact-list.filtered': `.input {$total :number}
.match $total
one {{{$count :number} di {$total} contatto}}
* {{{$count :number} di {$total} contatti}}`,
  'contact-list.none': 'Nessun contatto nelle rubriche mostrate.',
  'contact-list.no-match': 'Nessun contatto corrisponde.',
  'contact-list.no-name': 'Senza nome',
  'contact-list.unreadable': 'Contatto non leggibile',
  'contact-list.no-company': 'Senza azienda',
  'contact-list.address-book': 'In {$name}',

  'contact-view.empty': 'Scegliere un contatto per vederlo qui.',
  'contact-view.loading': 'Caricamento…',
  'contact-view.missing': 'Questo contatto non è più nelle rubriche mostrate.',
  'contact-view.unreadable': 'Questo contatto non è leggibile: i suoi dati non sono una vCard valida.',
  'contact-view.photo': 'Foto di {$name}',
  'contact-view.photo.external': 'Foto conservata altrove, non caricata: {$url}',
  'contact-view.photo.unsupported': 'Foto in un formato che questa applicazione non mostra.',
  'contact-view.address-book': 'Rubrica: {$name}',
  'contact-view.company': 'Azienda',
  'contact-view.phonetic': 'Si pronuncia {$name}',
  'contact-view.nicknames': 'Soprannomi: {$names}',
  'contact-view.preferred': 'preferito',
  'contact-view.binary': 'Dati non mostrati',
  'contact-view.map': 'Mappa',
  'contact-view.map.label': 'Mappa di {$place}',
  'contact-view.gender': 'Genere',
  'contact-view.gender.M': 'Maschile',
  'contact-view.gender.F': 'Femminile',
  'contact-view.gender.O': 'Altro',
  'contact-view.gender.N': 'Nessuno o non applicabile',
  'contact-view.gender.U': 'Sconosciuto',
  'contact-view.section.phone': 'Telefono',
  'contact-view.section.email': 'E-mail',
  'contact-view.section.address': 'Indirizzi',
  'contact-view.section.url': 'Web',
  'contact-view.section.messaging': 'Messaggistica',
  'contact-view.section.related': 'Persone collegate',
  'contact-view.section.date': 'Date',
  'contact-view.section.geo': 'Posizione',
  'contact-view.section.note': 'Note',
  'contact-view.section.other': 'Altro',
  'contact-view.section.categories': 'Categorie',
  'contact-view.section.groups': 'Gruppi',
  'contact-view.section.events': 'Eventi',
  'contact-view.events.limit': 'Nei calendari mostrati',
  'contact-view.events.none': 'Nessun evento con questa persona nei calendari mostrati.',
  'contact-view.events.all': 'Tutti gli eventi',

  'label.home': 'casa',
  'label.work': 'lavoro',
  'label.mobile': 'cellulare',
  'label.iphone': 'iPhone',
  'label.main': 'principale',
  'label.fax': 'fax',
  'label.home-fax': 'fax di casa',
  'label.work-fax': "fax dell'ufficio",
  'label.other-fax': 'altro fax',
  'label.pager': 'cercapersone',
  'label.voice': 'voce',
  'label.text': 'SMS',
  'label.textphone': 'telefono testuale',
  'label.video': 'video',
  'label.car': 'auto',
  'label.other': 'altro',
  'label.homepage': 'pagina personale',
  'label.blog': 'blog',
  'label.social': 'profilo social',
  'label.key': 'chiave pubblica',
  'label.source': 'origine di questa scheda',
  'label.free-busy': 'disponibilità',
  'label.calendar': 'calendario',
  'label.calendar-request': 'richieste di riunione',
  'label.directory': 'elenco',
  'label.contact': 'pagina di contatto',
  'label.school': 'scuola',
  'label.spouse': 'coniuge',
  'label.partner': 'partner',
  'label.child': 'figlio/a',
  'label.parent': 'genitore',
  'label.father': 'padre',
  'label.mother': 'madre',
  'label.sibling': 'fratello o sorella',
  'label.brother': 'fratello',
  'label.sister': 'sorella',
  'label.kin': 'parente',
  'label.friend': 'amico/a',
  'label.acquaintance': 'conoscente',
  'label.colleague': 'collega',
  'label.neighbour': 'vicino/a',
  'label.assistant': 'assistente',
  'label.manager': 'responsabile',
  'label.emergency': 'contatto di emergenza',
  'label.agent': 'agente',
  'label.birthday': 'compleanno',
  'label.anniversary': 'anniversario',
  'label.death': 'data di morte',

  'property.tel': 'telefono',
  'property.email': 'e-mail',
  'property.adr': 'indirizzo',
  'property.url': 'pagina web',
  'property.impp': 'messaggistica',
  'property.note': 'nota',
  'property.fn': 'nome',
  'property.n': 'nome',
  'property.org': 'organizzazione',
  'property.label': "etichetta dell'indirizzo",
  'property.lang': 'lingua',
  'property.tz': 'fuso orario',
  'property.geo': 'posizione',
  'property.kind': 'tipo',
  'property.birthplace': 'luogo di nascita',
  'property.deathplace': 'luogo di morte',
  'property.expertise': 'competenza',
  'property.hobby': 'hobby',
  'property.interest': 'interesse',
  'property.mailer': 'programma di posta',
  'property.sound': 'suono',
  'property.key': 'chiave pubblica',
  'property.maiden-name': 'cognome di nascita',
  'property.date': 'data',
  'property.related': 'persona collegata',

  'browser.outdated': "Questo browser è troppo vecchio: l'applicazione non può avviarsi.",
  'browser.outdated.advice': "Occorre aggiornarlo. L'applicazione richiede Firefox {$firefox}, Chrome o Edge {$chromium}, Safari {$safari}, o una versione successiva.",
  'browser.missing': 'A questo browser manca:',
  'config.failed': "Questo sito non è configurato correttamente: l'applicazione non può avviarsi.",
  'config.failed.advice': 'Avvisare chi amministra questo sito; i dettagli seguenti saranno utili.',
  'config.unreachable': 'Non è stato possibile caricare il file di configurazione {$url}: la richiesta non è riuscita.',
  'config.status': 'Non è stato possibile caricare il file di configurazione {$url}: il server ha risposto con lo stato HTTP {$status}.',
  'config.not-json': 'Il file di configurazione {$url} non è JSON valido.',
  'config.invalid': 'Il file di configurazione {$url} contiene errori:',
  'config.problem.missing': '{$path}: questa impostazione è obbligatoria.',
  'config.problem.unknown': "{$path}: impostazione sconosciuta; controllarne l'ortografia.",
  'config.problem.not-object': '{$path}: atteso un oggetto.',
  'config.problem.not-string': '{$path}: attesa una stringa.',
  'config.problem.empty': '{$path}: non deve essere vuoto.',
  'config.problem.not-url': '{$path}: non è un URL valido.',
  'config.problem.not-http-url': '{$path}: deve essere un URL http o https.',
  'config.problem.insecure': '{$path}: deve usare https; http senza cifratura è ammesso solo per localhost.',
  'config.problem.credentials': '{$path}: non deve contenere un nome utente o una password.',
  'config.problem.mode': '{$path}: atteso "pinned" o "open".',
  'config.problem.servers': '{$path}: atteso "any", o un elenco dei server ammessi.',
  'config.problem.not-origin': "{$path}: atteso l'indirizzo di un server senza percorso, ad esempio https://dav.example.org.",
  'config.problem.locale': '{$path}: non è un codice di lingua valido.',
  'config.problem.time-zone': '{$path}: non è un fuso orario noto a questo browser.',
  'config.problem.map-address': '{$path}: deve essere un URL http o https assoluto che contiene il segnaposto query.',
  'config.problem.map-coordinates': '{$path}: deve essere un URL http o https assoluto che contiene i segnaposto latitude e longitude.',
  'config.problem.not-count': '{$path}: deve essere un numero intero, 1 o più.',
};
