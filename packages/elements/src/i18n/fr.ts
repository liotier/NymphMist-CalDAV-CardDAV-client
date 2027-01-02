// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Translation } from './languages.js';

/**
 * The French catalogue, addressed formally ("vous"). Its typography is that of
 * the language (R-UX-24): a narrow no-break space (U+202F) before "?", "!" and
 * ";", a no-break space (U+00A0) before ":" and inside the guillemets.
 *
 * It is complete: a message that the English catalogue gains and that this
 * one lacks does not compile. Loaded on demand (ADR 0015).
 */
export const fr: Translation = {
  'common.details': 'Détails',
  'common.working': 'Opération en cours…',
  'common.undo': 'Annuler cette action',
  'common.undone': 'Cette action a été annulée.',
  'common.undo.changed': "Une autre modification a été faite ailleurs entre-temps\u202F; rien n'a été annulé.",
  'common.undo.partly': "Tout n'a pas été annulé\u00A0: une partie a été modifiée ailleurs entre-temps, et est restée telle quelle.",
  'source-link.label': 'Code source',
  'accessibility-link.label': 'Accessibilité',

  'shell.signed-in-as': 'Compte\u00A0: {$user}',
  'shell.signed-in-as-on': 'Compte\u00A0: {$user}, sur {$server}',
  'shell.sign-out': 'Se déconnecter',
  'shell.sections': 'Rubriques',
  'shell.section.calendar': 'Calendrier',
  'shell.section.contacts': 'Contacts',
  'shell.preferences': 'Préférences…',
  'shell.shortcuts': 'Raccourcis clavier…',
  'shell.forget': 'Oublier les données sur ce navigateur',
  'shell.forget.hint':
    'Efface les calendriers et les contacts conservés sur ce navigateur, et déconnecte tous les onglets de cette application. Conseillé sur un ordinateur partagé.',
  'shell.forget.done': 'Les données conservées sur ce navigateur ont été effacées.',
  'shell.forget.failed': "Les données conservées sur ce navigateur n'ont pas pu être effacées.",
  'shell.failed': "L'application n'a pas pu démarrer.",
  'shell.failed.advice': "Rechargez la page\u202F; si le problème persiste, prévenez l'administrateur de ce site.",

  'sign-in.heading': 'Connexion',
  'sign-in.username': "Nom d'utilisateur",
  'sign-in.password': 'Mot de passe',
  'sign-in.advanced': 'Options avancées',
  'sign-in.start-url': "Adresse de votre compte ou d'une collection",
  'sign-in.start-url.hint': "Utile seulement si aucun service n'est trouvé\u00A0: l'adresse donnée par votre administrateur, telle que /dav/alice/.",
  'sign-in.submit': 'Se connecter',
  'sign-in.progress': 'Connexion en cours…',
  'sign-in.colon': "Un nom d'utilisateur ne peut pas contenir de deux-points (:).",
  'sign-in.start-url.invalid': "Cette adresse n'est pas sur le serveur de cette application, {$origin}.",
  'sign-in.server': 'Serveur ou adresse électronique',
  'sign-in.server.hint': "Par exemple dav.example.org. Votre nom d'utilisateur et votre mot de passe ne sont envoyés qu'à ce serveur.",
  'sign-in.server.hint.listed': "Au choix\u00A0: {$servers}. Votre nom d'utilisateur et votre mot de passe ne sont envoyés qu'à ce serveur.",
  'sign-in.server.invalid': "Ce n'est ni l'adresse d'un serveur, ni une adresse électronique.",
  'sign-in.server.insecure': "L'adresse doit commencer par https\u00A0: un mot de passe n'est jamais envoyé sans chiffrement.",
  'sign-in.server.not-allowed': 'Cette application ne peut pas être utilisée avec ce serveur.',
  'sign-in.server.moved':
    "Ce serveur indique que ses calendriers et ses contacts sont sur un autre, {$server}. Votre nom d'utilisateur et votre mot de passe n'y ont pas été envoyés.",
  'sign-in.server.moved.advice': 'Ne continuez que si vous connaissez ce serveur.',
  'sign-in.server.moved.continue': 'Continuer avec {$server}',

  'reauth.heading': 'Reconnexion',
  'reauth.explanation': "Le serveur n'accepte plus votre mot de passe. Saisissez-le à nouveau pour continuer\u202F; rien de ce qui est à l'écran n'est perdu.",
  'reauth.submit': 'Continuer',
  'reauth.progress': 'Vérification…',

  'diagnosis.unauthorized': "Nom d'utilisateur ou mot de passe incorrect.",
  'diagnosis.unauthorized.advice': 'Vérifiez-les, puis réessayez.',
  'diagnosis.forbidden': "Ce compte n'est pas autorisé à utiliser ce serveur.",
  'diagnosis.forbidden.advice': "Demandez l'accès à l'administrateur du serveur.",
  'diagnosis.forbidden.explanation': 'Le serveur a répondu 403 Forbidden\u00A0: vérifiez les droits du compte sur le serveur.',
  'diagnosis.cors': 'Le serveur est joignable, mais refuse les requêtes de cette application.',
  'diagnosis.cors.advice': "Prévenez l'administrateur de ce site.",
  'diagnosis.cors.advice.open': "C'est à l'administrateur de ce serveur de l'autoriser.",
  'diagnosis.cors.explanation':
    "Le navigateur a bloqué la réponse\u00A0: le serveur DAV doit envoyer des en-têtes CORS qui autorisent l'origine de cette application (spécification, section 8.3).",
  'diagnosis.network': 'Le serveur est injoignable.',
  'diagnosis.network.advice': 'Vérifiez votre connexion au réseau, puis réessayez.',
  'diagnosis.network.advice.open': "Vérifiez l'adresse et votre connexion au réseau, puis réessayez.",
  'diagnosis.network.explanation': 'Un problème de réseau, de DNS ou de certificat\u00A0: les navigateurs ne les distinguent pas.',
  'diagnosis.timeout': "Le serveur n'a pas répondu à temps.",
  'diagnosis.timeout.advice': 'Réessayez dans un moment.',
  'diagnosis.timeout.explanation': 'La requête a été abandonnée au terme du délai prévu.',
  'diagnosis.no-service': "Aucun service de calendriers ou de contacts n'a été trouvé à cette adresse.",
  'diagnosis.no-service.advice': "Prévenez l'administrateur de ce site, ou donnez l'adresse de votre compte sous «\u00A0Options avancées\u00A0».",
  'diagnosis.no-service.advice.open': "Vérifiez l'adresse, ou saisissez l'adresse complète de votre compte, telle que l'administrateur de ce serveur la donne.",
  'diagnosis.no-service.explanation': "Aucun principal n'a été trouvé\u00A0: le serveur a répondu 404 ou 405, ou un multistatus sans current-user-principal.",
  'diagnosis.unexpected': 'Le serveur a donné une réponse inattendue.',
  'diagnosis.unexpected.advice': "Prévenez l'administrateur de ce site.",
  'diagnosis.unexpected.explanation': "La réponse n'est pas du XML, ou n'est pas le multistatus que WebDAV exige.",
  'diagnosis.server-error': "Le serveur n'a pas pu répondre à cause d'une erreur interne.",
  'diagnosis.server-error.advice': "Réessayez plus tard\u202F; si le problème persiste, prévenez l'administrateur de ce site.",
  'diagnosis.server-error.explanation': 'Le serveur a répondu par un statut 5xx.',
  'diagnosis.refused': "Cette adresse n'est pas autorisée.",
  'diagnosis.refused.advice': "Les requêtes ne peuvent aller qu'au serveur de cette application, en HTTPS.",
  'diagnosis.refused.explanation': "La requête a été refusée avant d'être envoyée.",
  'diagnosis.moved': 'Le serveur renvoie cette application vers une autre adresse.',
  'diagnosis.moved.advice': "Prévenez l'administrateur de ce site.",
  'diagnosis.moved.explanation':
    "La requête a été redirigée vers une autre origine, où les identifiants ne suivent pas\u00A0: la base DAV doit être l'adresse qui répond.",
  'diagnosis.policy': "Cette application n'est pas configurée pour joindre ce serveur.",
  'diagnosis.policy.advice': "Prévenez l'administrateur de ce site.",
  'diagnosis.policy.explanation':
    "Le navigateur a bloqué la requête\u00A0: la directive connect-src de l'en-tête Content-Security-Policy de ce site doit nommer l'origine du serveur DAV (spécification, section 8.3).",
  'diagnosis.storage': "Ce navigateur n'a pas pu utiliser les données qu'il conserve pour cette application.",
  'diagnosis.storage.advice': 'Rechargez la page\u202F; si le problème persiste, libérez de la place sur cet appareil.',
  'diagnosis.storage.explanation': "La base de données locale (IndexedDB) est inutilisable\u00A0: elle est pleine, a été effacée ou n'est pas permise ici.",
  'diagnosis.not-loaded': "Cette partie de l'application n'a pas pu être chargée.",
  'diagnosis.not-loaded.advice': 'Rechargez la page, puis réessayez.',
  'diagnosis.not-loaded.explanation': "L'un de ses fichiers n'est pas arrivé\u00A0: le réseau a fait défaut, ou le site a été mis à jour depuis l'ouverture de cette page.",
  'diagnosis.signed-out': 'Votre session est fermée.',
  'diagnosis.signed-out.advice': 'Connectez-vous, puis réessayez.',
  'diagnosis.other': "Une erreur inattendue s'est produite.",
  'diagnosis.other.advice': "Réessayez\u202F; si le problème persiste, prévenez l'administrateur de ce site.",
  'diagnosis.other.explanation': "Une erreur que l'application ne sait pas classer\u202F; les lignes ci-dessous aideront à la signaler.",
  'detail.request': 'Requête\u00A0: {$method} {$url}',
  'detail.status': 'Statut HTTP\u00A0: {$status}',
  'detail.content-type': 'Type de contenu\u00A0: {$type}',
  'detail.error': 'Erreur\u00A0: {$kind}, {$message}',
  'detail.address': "L'adresse ci-dessus peut contenir votre nom d'utilisateur\u00A0: retirez-le avant de transmettre ces lignes.",

  'collections.heading': "Vos calendriers et carnets d'adresses",
  'collections.address-books': "Carnets d'adresses",
  'collections.calendars': 'Calendriers',
  'collections.other-calendars': 'Calendriers sans événements',
  'collections.other-calendars.hint': "Ces calendriers ne contiennent que des tâches ou des entrées de journal, que cette application n'affiche pas.",
  'collections.read-only': '(lecture seule)',
  'collections.busy-only': '(heures occupées seulement)',
  'collections.busy-times.refused': "Le serveur n'indique plus quand cette personne est occupée. Peut-être a-t-elle cessé de le partager.",
  'collections.busy-times.failed': "Le serveur n'a pas pu indiquer quand cette personne est occupée.",
  'collections.choose': "Choisissez les calendriers et les carnets d'adresses à afficher. Vous pourrez changer d'avis à tout moment.",
  'collections.none': "Ce compte n'a encore ni calendrier ni carnet d'adresses.",
  'collections.none.advice': 'Créez-en avec une autre application, ou adressez-vous à la personne qui gère le serveur.',
  'collections.none.create': 'Créez-en un ci-dessous.',
  'collections.empty.addressbook': "Pas encore de carnet d'adresses.",
  'collections.empty.calendar': 'Pas encore de calendrier.',
  'collections.new.addressbook': "Nouveau carnet d'adresses…",
  'collections.new.calendar': 'Nouveau calendrier…',
  'collections.edit.label.addressbook': "Modifier le carnet d'adresses {$name}",
  'collections.edit.label.calendar': 'Modifier le calendrier {$name}',
  'collections.dialog.new.addressbook': "Nouveau carnet d'adresses",
  'collections.dialog.new.calendar': 'Nouveau calendrier',
  'collections.dialog.edit.addressbook': "Modifier le carnet d'adresses {$name}",
  'collections.dialog.edit.calendar': 'Modifier le calendrier {$name}',
  'collections.name': 'Nom',
  'collections.name.taken.addressbook': "Un autre carnet d'adresses porte déjà ce nom.",
  'collections.name.taken.calendar': 'Un autre calendrier porte déjà ce nom.',
  'collections.color': 'Couleur',
  'collections.no-color': 'Aucune couleur',
  'collections.create': 'Créer',
  'collections.save': 'Enregistrer',
  'collections.cancel': 'Annuler',
  'collections.delete.addressbook': "Supprimer ce carnet d'adresses…",
  'collections.delete.calendar': 'Supprimer ce calendrier…',
  'collections.delete.question.addressbook': `.input {$count :number}
.match $count
0 {{Supprimer le carnet d'adresses {$name}\u202F? Il ne contient aucun contact.}}
one {{Supprimer le carnet d'adresses {$name} et son contact\u202F?}}
* {{Supprimer le carnet d'adresses {$name} et ses {$count} contacts\u202F?}}`,
  'collections.delete.question.calendar': `.input {$count :number}
.match $count
0 {{Supprimer le calendrier {$name}\u202F? Il ne contient aucun événement.}}
one {{Supprimer le calendrier {$name} et son événement\u202F?}}
* {{Supprimer le calendrier {$name} et ses {$count} événements\u202F?}}`,
  'collections.delete.unseen': "Il contient aussi ce que cette application n'affiche pas\u00A0:",
  'collections.delete.unseen.none': 'Il ne contient ni tâche, ni entrée de journal.',
  'collections.delete.unseen.tasks': `.input {$count :number}
.match $count
one {{{$count} tâche}}
* {{{$count} tâches}}`,
  'collections.delete.unseen.journals': `.input {$count :number}
.match $count
one {{{$count} entrée de journal}}
* {{{$count} entrées de journal}}`,
  'collections.delete.unseen.confirm': 'Les supprimer aussi',
  'collections.delete.scheduling.yes':
    "Lorsque ses événements ont d'autres participants, le serveur les prévient de lui-même\u00A0: les personnes invitées, que l'événement est annulé\u202F; celles qui invitaient, que l'invitation est déclinée.",
  'collections.delete.scheduling.maybe':
    "Lorsque ses événements ont d'autres participants, il se peut que le serveur les prévienne de lui-même\u00A0: les personnes invitées, que l'événement est annulé\u202F; celles qui invitaient, que l'invitation est déclinée.",
  'collections.delete.warning': "Il est supprimé sur le serveur, pour tous les appareils et programmes qui l'utilisent. C'est définitif.",
  'collections.delete.changed.addressbook': "Le carnet d'adresses a changé entre-temps\u202F; rien n'a été supprimé.",
  'collections.delete.changed.calendar': "Le calendrier a changé entre-temps\u202F; rien n'a été supprimé.",
  'collections.delete.confirm.addressbook': "Supprimer le carnet d'adresses",
  'collections.delete.confirm.calendar': 'Supprimer le calendrier',
  'collections.delete.keep': 'Le garder',
  'collections.working': 'Opération en cours…',
  'collections.error': "Rien n'a été modifié.",
  'collections.created.addressbook': "Le carnet d'adresses {$name} a été créé.",
  'collections.created.calendar': 'Le calendrier {$name} a été créé.',
  'collections.updated.addressbook': "Le carnet d'adresses {$name} a été enregistré.",
  'collections.updated.calendar': 'Le calendrier {$name} a été enregistré.',
  'collections.color-refused.addressbook': "Le serveur ne conserve pas les couleurs des carnets d'adresses\u00A0: celui-ci n'en a pas.",
  'collections.color-refused.calendar': "Le serveur ne conserve pas les couleurs des calendriers\u00A0: celui-ci n'en a pas.",
  'collections.deleted.addressbook': "Le carnet d'adresses {$name} a été supprimé.",
  'collections.deleted.calendar': 'Le calendrier {$name} a été supprimé.',
  'collections.delete.conflict': "Le serveur refuse de supprimer {$name}, peut-être parce que d'autres personnes y ont accès. Mettez d'abord fin à ce partage.",
  'collections.import': 'Importer…',
  'collections.import.hint': "Ajouter les événements ou les contacts d'un fichier à un calendrier ou à un carnet d'adresses",
  'collections.export': 'Exporter…',
  'collections.export.hint': "Enregistrer un calendrier ou un carnet d'adresses entier dans un fichier",

  'import.heading': 'Importer un fichier',
  'import.heading.named': 'Importer {$name}',
  'import.drop': "Déposez le fichier pour l'importer",
  'import.drop.several': 'Un seul fichier à la fois',
  'import.intro': "Des événements d'un fichier .ics, ou des contacts d'un fichier .vcf. Vous verrez ce qu'il contient avant que rien ne soit écrit.",
  'import.file': 'Fichier',
  'import.cancel': 'Annuler',
  'import.close': 'Fermer',
  'import.other-file': 'Choisir un autre fichier',
  'import.reading': 'Lecture de {$name}…',
  'import.error.nothing': 'Ce fichier ne contient ni événement ni contact\u00A0: {$name}.',
  'import.error.too-large': 'Un fichier à importer ici ne peut pas dépasser {$megabytes :number}\u00A0Mo, et {$name} est plus gros.',
  'import.error.too-many': 'On peut importer au plus {$items :number} événements ou contacts à la fois, et {$name} en contient davantage.',
  'import.error.failed': "Ce fichier n'a pas pu être lu\u00A0: {$name}.",
  'import.error.encoding': 'Enregistrez à nouveau {$name} en UTF-8, avec le programme dont il vient ou avec un éditeur de texte, puis importez-le.',
  'import.encoding':
    "Le fichier ne dit pas comment ses lettres sont codées, et ce n'est pas en UTF-8 comme il se devrait. Lu comme la plupart des fichiers d'Europe de l'Ouest (Windows-1252), il dit\u00A0:",
  'import.encoding.question': 'Est-ce bien lisible\u202F?',
  'import.encoding.yes': 'Oui, continuer',
  'import.encoding.no': 'Non',
  'import.count.calendar': `.input {$count :number}
.match $count
one {{Le fichier contient {$count} événement.}}
* {{Le fichier contient {$count} événements.}}`,
  'import.count.addressbook': `.input {$count :number}
.match $count
one {{Le fichier contient {$count} contact.}}
* {{Le fichier contient {$count} contacts.}}`,
  'import.target': 'Importer dans',
  'import.no-target.calendar': "Aucun des calendriers affichés n'est modifiable. Affichez-en un ou créez-en un, puis importez le fichier.",
  'import.no-target.addressbook': "Aucun des carnets d'adresses affichés n'est modifiable. Affichez-en un ou créez-en un, puis importez le fichier.",
  'import.comparing': 'Comparaison avec {$name}…',
  'import.compare.failed': "Le fichier n'a pas pu être comparé avec {$name}\u00A0: rien ne peut y être importé.",
  'import.new': `.input {$count :number}
.match $count
one {{{$count} est nouveau.}}
* {{{$count} sont nouveaux.}}`,
  'import.same': `.input {$count :number}
.match $count
one {{{$count} y est déjà, identique.}}
* {{{$count} y sont déjà, identiques.}}`,
  'import.differing': `.input {$count :number}
.match $count
one {{{$count} y est déjà, différent.}}
* {{{$count} y sont déjà, différents.}}`,
  'import.policy': 'Ceux qui diffèrent',
  'import.policy.skip': "Les laisser tels qu'ils sont sur le serveur",
  'import.policy.update': 'Les remplacer par ceux du fichier',
  'import.policy.copy': 'Importer ceux du fichier à côté, comme copies',
  'import.older': `.input {$count :number}
.match $count
one {{{$count} d'entre eux est plus ancien dans le fichier que sur le serveur.}}
* {{{$count} d'entre eux sont plus anciens dans le fichier que sur le serveur.}}`,
  'import.kept': `.input {$count :number}
.match $count
one {{{$count} d'entre eux contient aussi une tâche ou une entrée de journal, ou est illisible, et n'est jamais remplacé.}}
* {{{$count} d'entre eux contiennent aussi une tâche ou une entrée de journal, ou sont illisibles, et ne sont jamais remplacés.}}`,
  'import.notify': 'Les autres personnes',
  'import.notify.attendees': `.input {$count :number}
.match $count
one {{{$count} événement est une réunion que vous organisez.}}
* {{{$count} événements sont des réunions que vous organisez.}}`,
  'import.notify.organizer': `.input {$count :number}
.match $count
one {{{$count} événement est une invitation à laquelle vous avez répondu.}}
* {{{$count} événements sont des invitations auxquelles vous avez répondu.}}`,
  'import.notify.yes': 'Le serveur écrit aux gens de lui-même\u00A0: il inviterait à nouveau vos invités, et renverrait vos réponses.',
  'import.notify.maybe': 'Il se peut que le serveur écrive aux gens de lui-même\u00A0: il inviterait à nouveau vos invités, et renverrait vos réponses.',
  'import.notify.option': 'Laisser le serveur leur écrire',
  'import.notify.hint': 'Sinon il ne prévient personne, ni maintenant ni quand vous modifierez ces événements plus tard.',
  'import.list': 'Contenu du fichier',
  'import.list.title.calendar': 'Événement',
  'import.list.title.addressbook': 'Contact',
  'import.list.when': 'Quand',
  'import.list.outcome': 'Importation',
  'import.outcome.new': 'Nouveau',
  'import.outcome.same': 'Déjà présent',
  'import.outcome.skip': 'Laissé tel que sur le serveur',
  'import.outcome.update': 'Remplacé',
  'import.outcome.older': 'Remplacé par une version plus ancienne',
  'import.outcome.copy': 'Copié',
  'import.outcome.kept': 'Jamais remplacé',
  'import.more': 'En afficher plus ({$count :number} restants)',
  'import.skipped': `.input {$count :number}
.match $count
one {{{$count} élément du fichier est laissé de côté}}
* {{{$count} éléments du fichier sont laissés de côté}}`,
  'import.skipped.line': 'Ligne',
  'import.skipped.title': 'Élément',
  'import.skipped.reason': 'Raison',
  'import.skip.task': 'Une tâche\u00A0: seuls les événements sont importés',
  'import.skip.journal': 'Une entrée de journal\u00A0: seuls les événements sont importés',
  'import.skip.other': 'Ni un événement, ni un contact',
  'import.skip.unreadable': 'Il est illisible',
  'import.skip.incomplete.calendar': 'Il ne dit pas quand il commence',
  'import.skip.incomplete.addressbook': 'Il ne nomme personne',
  'import.skip.message': 'Une réponse ou une annulation, pas un événement',
  'import.skip.old-format': 'Il est au format vCalendar 1.0, obsolète',
  'import.skip.repeated': 'Le fichier en contient une version plus récente',
  'import.submit.calendar': `.input {$count :number}
.match $count
0 {{Rien à importer}}
one {{Importer {$count} événement}}
* {{Importer {$count} événements}}`,
  'import.submit.addressbook': `.input {$count :number}
.match $count
0 {{Rien à importer}}
one {{Importer {$count} contact}}
* {{Importer {$count} contacts}}`,
  'import.writing': 'Importation dans {$name}…',
  'common.progress': '{$done :number} sur {$total :number}',
  'common.stop': 'Arrêter',
  'common.stopping': 'Arrêt en cours…',
  'import.report.created.calendar': `.input {$count :number}
.match $count
0 {{Aucun nouvel événement n'a été importé dans {$name}.}}
one {{{$count} nouvel événement a été importé dans {$name}.}}
* {{{$count} nouveaux événements ont été importés dans {$name}.}}`,
  'import.report.created.addressbook': `.input {$count :number}
.match $count
0 {{Aucun nouveau contact n'a été importé dans {$name}.}}
one {{{$count} nouveau contact a été importé dans {$name}.}}
* {{{$count} nouveaux contacts ont été importés dans {$name}.}}`,
  'import.report.updated': `.input {$count :number}
.match $count
one {{{$count} a été remplacé.}}
* {{{$count} ont été remplacés.}}`,
  'import.report.failed': `.input {$count :number}
.match $count
one {{{$count} n'a pas pu être importé.}}
* {{{$count} n'ont pas pu être importés.}}`,
  'import.report.left': `.input {$count :number}
.match $count
one {{{$count} n'a pas été essayé. Importez à nouveau le même fichier pour continuer\u00A0: ce qui est déjà là est reconnu.}}
* {{{$count} n'ont pas été essayés. Importez à nouveau le même fichier pour continuer\u00A0: ce qui est déjà là est reconnu.}}`,
  'import.ended.aborted': "Vous avez arrêté l'importation.",
  'import.ended.busy': "Le serveur n'accepte plus rien pour l'instant.",
  'import.ended.full': "Le serveur n'a plus de place pour ce compte.",
  'import.failure.answer': 'Réponse',
  'import.failure.changed': 'Il a changé entre-temps sur le serveur, et y reste tel quel',
  'import.failure.too-large': 'Il est plus gros que ce que le serveur accepte',
  'import.failure.refused': "Le serveur l'a refusé",
  'import.failure.failed': 'Erreur du serveur',

  'export.heading': 'Exporter vers un fichier',
  'export.intro': "Un calendrier devient un fichier .ics et un carnet d'adresses un fichier .vcf, avec tout ce qu'ils contiennent.",
  'export.which': "Calendrier ou carnet d'adresses",
  'export.save': 'Enregistrer le fichier',
  'export.cancel': 'Annuler',
  'export.empty': "Il n'y a rien à exporter dans {$name}.",
  'export.unreadable': "Rien n'a été exporté\u00A0: ce que contient le serveur est illisible.",
  'export.done': 'Exporté dans {$file}.',
  'export.left': `.input {$count :number}
.match $count
one {{Exporté dans {$file}, sans {$count} élément illisible.}}
* {{Exporté dans {$file}, sans {$count} éléments illisibles.}}`,

  'preferences.heading': 'Préférences',
  'preferences.language': 'Langue',
  'preferences.language.default': 'Par défaut ({$language})',
  'preferences.refresh': 'Actualiser les calendriers et les contacts',
  'preferences.refresh.every': `.input {$minutes :number}
.match $minutes
1 {{Toutes les minutes}}
60 {{Toutes les heures}}
* {{Toutes les {$minutes} minutes}}`,
  'preferences.refresh.never': 'Seulement à ma demande',
  'preferences.shortcuts': 'Touches seules comme raccourcis',
  'preferences.shortcuts.hint': "Désactivez-les si vous dictez à l'ordinateur, ou s'il vous arrive souvent d'appuyer sur une touche par erreur. Leur liste est dans le menu de votre compte.",
  'preferences.reminders': 'Rappels des événements',
  'preferences.reminders.page': 'Dans cette page',
  'preferences.reminders.system': 'Dans cette page, et comme notifications du système',
  'preferences.reminders.none': 'Aucun',
  'preferences.reminders.hint': "Les rappels s'affichent tant que cette application est ouverte.",
  'preferences.reminders.ask': "Ce navigateur demande votre autorisation avant d'afficher des notifications.",
  'preferences.reminders.allow': 'Autoriser les notifications…',
  'preferences.reminders.denied':
    "Ce navigateur ne laisse pas ce site afficher de notifications\u00A0: les rappels ne s'affichent que dans cette page. Ses réglages permettent peut-être d'en décider autrement.",
  'preferences.reminders.unsupported':
    "Ce navigateur ne peut pas afficher de notifications pour ce site\u00A0: les rappels ne s'affichent que dans cette page.",
  'preferences.address': 'Votre adresse électronique',
  'preferences.address.hint': "Les invitations à vos événements vous désignent par elle. Votre serveur ne l'indique pas\u202F; elle est conservée avec vos préférences.",
  'preferences.address.invalid': "Ce n'est pas une adresse électronique\u00A0: elle n'est pas conservée.",
  'preferences.kept.server':
    "Votre serveur conserve ces préférences, les options d'affichage du calendrier et des contacts, et le choix des collections affichées\u00A0: vous les retrouvez dans tout navigateur où vous vous connectez.",
  'preferences.kept.pending':
    "Les dernières modifications n'ont pas encore pu être écrites sur votre serveur. Ce navigateur les conserve, et les y écrira plus tard.",
  'preferences.kept.browser': 'Votre serveur ne conserve pas de préférences. Elles restent sur ce navigateur, et seront perdues avec ses données.',
  'preferences.close': 'Fermer',
  'shortcuts.heading': 'Raccourcis clavier',
  'shortcuts.key': 'Touche',
  'shortcuts.key.delete': 'Suppr',
  'shortcuts.key.ctrl': 'Ctrl',
  'shortcuts.key.enter': 'Entrée',
  'shortcuts.key.escape': 'Échap',
  'shortcuts.next': 'Contact suivant',
  'shortcuts.previous': 'Contact précédent',
  'shortcuts.on': "Une seule touche fait ce que fait le bouton de ce nom, tant que vous n'écrivez pas dans un champ ou un formulaire. Les préférences désactivent ces raccourcis.",
  'shortcuts.off': 'Ces raccourcis sont désactivés. Les préférences les activent.',
  'shortcuts.tip': '{$label} ({$key})',
  'shortcuts.tip.key': 'Raccourci\u00A0: {$key}',

  'reminders.heading': 'Rappels',
  'reminders.news': 'Rappel\u00A0: {$title}, {$when}',
  'reminders.now': 'maintenant',
  'reminders.show': 'Afficher',
  'reminders.show.label': 'Afficher {$title}',
  'reminders.dismiss': 'Ignorer',
  'reminders.dismiss.label': 'Ignorer le rappel de {$title}',
  'reminders.dismiss.all': 'Tout ignorer',

  'sync.refresh': 'Actualiser',
  'sync.refresh.hint': 'Demander au serveur ce qui a changé',
  'sync.progress': 'Actualisation…',
  'sync.failed': 'La dernière actualisation a échoué.',
  'sync.failed.some': 'Non actualisé\u00A0: {$names}. Le reste est à jour.',
  'sync.offline': 'Ce navigateur est hors ligne.',
  'sync.offline.advice': "Vous pouvez lire ce qu'il conserve. Rien ne peut être enregistré avant le retour de la connexion.",
  'sync.as-of': 'Ce que vous voyez date de {$time}.',

  'calendar.label': 'Événements',
  'calendar.side': 'Date et calendriers',
  'calendar.picker': 'Choisir une date',
  'calendar.untitled': 'Sans titre',
  'calendar.all-day': 'Toute la journée',
  'calendar.timed': 'À heure fixe',
  'calendar.time': 'Heure',
  'calendar.empty': 'Aucun événement ces jours-ci.',
  'calendar.previous-month': 'Mois précédent',
  'calendar.next-month': 'Mois suivant',
  'calendar.more': '{$count :number} de plus',
  'calendar.count': `.input {$count :number}
.match $count
one {{{$count} événement}}
* {{{$count} événements}}`,
  'calendar.place.keys': 'Alt et les flèches le déplacent\u202F; Alt, Maj et les flèches en changent la fin',
  'calendar.place.confirm': 'Entrée pour confirmer, Échap pour annuler',
  'calendar.place.cancelled': 'Non déplacé',
  'calendar.place.fixed': 'Cet événement ne peut pas être déplacé',
  'calendar.earlier': 'Avant',
  'calendar.later': 'Après',
  'calendar.today': "Aujourd'hui",
  'calendar.move': 'Dates',
  'calendar.view': 'Vue',
  'calendar.view.month': 'Mois',
  'calendar.view.weeks': 'Semaines',
  'calendar.view.week': 'Semaine',
  'calendar.view.day': 'Jour',
  'calendar.view.agenda': 'Liste',
  'calendar.loading': 'Chargement des événements…',
  'calendar.search': 'Chercher des événements',
  'calendar.search.found': `.input {$count :number}
.match $count
0 {{Aucun événement trouvé}}
one {{{$count} événement trouvé}}
* {{{$count} événements trouvés}}`,
  'calendar.search.none': 'Aucun événement des calendriers affichés ne contient tous ces mots.',
  'calendar.search.coming': 'À venir',
  'calendar.search.past': 'Passés',
  'calendar.search.more': 'En afficher plus ({$count :number} restants)',
  'calendar.search.back': 'Revenir au calendrier',
  'calendar.search.export': 'Exporter ces événements',
  'calendar.search.export.hint': 'Enregistrer les événements trouvés dans un fichier',
  'calendar.search.show': 'Afficher dans le calendrier',
  'calendar.unreadable': `.input {$count :number}
.match $count
one {{{$count} événement de {$name} est illisible, et n'est pas affiché.}}
* {{{$count} événements de {$name} sont illisibles, et ne sont pas affichés.}}`,
  'calendar.zone': 'Heures de {$zone}',
  'calendar.options': "Options d'affichage",
  'calendar.option.zone': 'Fuseau horaire',
  'calendar.option.zone.default': 'Par défaut ({$zone})',
  'calendar.option.weeks': 'Nombre de semaines dans la vue de plusieurs semaines',
  'calendar.option.first-day': 'Les semaines commencent le',
  'calendar.option.as-region': 'Comme dans votre région ({$value})',
  'calendar.option.weekend': 'Week-end',
  'calendar.option.hours': 'Heures de travail',
  'calendar.option.hours.from': 'De',
  'calendar.option.hours.to': 'À',
  'calendar.option.clock': 'Horloge',
  'calendar.option.background': 'Calendriers en arrière-plan',
  'calendar.option.background.hint': "Leurs événements sont plus pâles, cèdent la place quand un jour est plein, et n'ont pas de rappels.",
  'calendar.option.clock.h12': '12 heures',
  'calendar.option.clock.h23': '24 heures',
  'calendar.note.repeats': 'se répète',
  'calendar.note.tentative': 'à confirmer',
  'calendar.note.cancelled': 'annulé',
  'calendar.note.declined': 'vous avez décliné',
  'calendar.note.perhaps': 'vous viendrez peut-être',
  'calendar.note.unanswered': 'attend votre réponse',
  'calendar.note.free': 'ne vous occupe pas',
  'calendar.birthdays': 'Anniversaires',
  'calendar.birthday': '{$name} ({$age :number})',
  'calendar.issue.unknown-zone': "Son fuseau horaire est inconnu\u00A0: l'heure affichée est peut-être fausse.",
  'calendar.issue.rule': "Sa répétition n'a pas pu être lue\u00A0: seule sa première date est affichée.",
  'calendar.issue.incomplete': 'Il se répète trop souvent\u00A0: certaines de ses dates ne sont pas affichées.',
  'calendar.issue.end': "Sa fin n'a pas pu être lue\u00A0: seul son début est affiché.",
  'calendar.issue.same-uid': "D'autres événements sous le même identifiant ne sont pas affichés.",

  'event-view.loading': 'Chargement…',
  'event-view.missing': "Cet événement a changé ou a été supprimé. Fermez cette fenêtre pour voir le calendrier tel qu'il est à présent.",
  'event-view.close': 'Fermer',
  'event-view.when': 'Quand',
  'event-view.own-zone': 'Saisi dans le fuseau horaire {$zone}',
  'event-view.repeats': 'Répétition',
  'event-view.calendar': 'Calendrier',
  'event-view.status': 'État',
  'event-view.location': 'Lieu',
  'event-view.conference': 'Visioconférence',
  'event-view.url': 'Web',
  'event-view.organizer': 'Organisateur',
  'event-view.attendees': 'Participants',
  'event-view.attendee': '{$name}\u00A0: {$answer}',
  'event-view.attendee.optional': '{$name} (facultatif)\u00A0: {$answer}',
  'event-view.add-contact': 'Ajouter {$name} aux contacts',
  'event-view.attendee.unreached': "Le serveur n'a pas pu remettre l'invitation.",
  'event-view.unsent': "Votre serveur n'écrit à personne\u00A0: les personnes invitées apprennent cet événement, et ses changements, par vous. Joignez l'invitation à un message\u00A0: qui la reçoit ouvre le fichier joint pour ajouter l'événement à son agenda.",
  'event-view.unsent.save': "Enregistrer l'invitation",
  'event-view.unsent.write': 'Écrire à tous',
  'event-view.answer.accepted': 'accepté',
  'event-view.answer.declined': 'décliné',
  'event-view.answer.tentative': 'peut-être',
  'event-view.answer.delegated': "délégué à quelqu'un d'autre",
  'event-view.answer.none': 'pas encore de réponse',
  'event-view.alarms': 'Rappels',
  'event-view.description': 'Description',
  'event-view.attachments': 'Pièces jointes',
  'event-view.attachment.inside': "{$name}, contenu dans l'événement",
  'event-view.attachment.unnamed': "Un fichier contenu dans l'événement",
  'event-view.categories': 'Catégories',
  'event-view.private': 'Marqué comme privé',
  'event-view.confidential': 'Marqué comme confidentiel',

  'event.new': 'Nouvel événement',
  'event.edit': 'Modifier',
  'event.duplicate': 'Dupliquer',
  'event.move': 'Déplacer vers…',
  'event.move.hint': 'Déplacer cet événement vers un autre calendrier',
  'event.delete': 'Supprimer',
  'event.export': 'Exporter',
  'event.export.hint': 'Enregistrer cet événement dans un fichier',
  'event.actions': 'Que faire de cet événement',
  'event.card.back': "Revenir à l'événement",
  'event.card.open': 'Ouvrir dans Contacts',
  'event.back': 'Retour',
  'event.scope.this': 'Seulement cette occurrence',
  'event.scope.following': 'Cette occurrence et les suivantes',
  'event.scope.all': 'Toutes les occurrences',
  'event.edit.question': '{$name} se répète. Que voulez-vous modifier\u202F?',
  'event.duplicate.question': '{$name} se répète. Que voulez-vous dupliquer\u202F?',
  'event.duplicate.this': 'Seulement cette occurrence',
  'event.duplicate.all': 'Toute la série',
  'event.delete.question':
    'Supprimer {$name} de {$calendar}\u202F? Il est supprimé sur le serveur, pour tous les appareils et programmes qui utilisent ce calendrier.',
  'event.delete.which': 'Que supprimer',
  'event.delete.confirm': 'Supprimer',
  'event.delete.cancel': 'Le garder',
  'event.delete.reply': "Prévenir l'organisateur, {$people}, que vous déclinez",
  'event.delete.changed':
    "Cet événement a été modifié ailleurs entre-temps\u202F; rien n'a été supprimé. Vérifiez-le, puis supprimez-le à nouveau si vous le voulez toujours.",
  'event.deleted': '{$name} a été supprimé.',
  'event.deleted.this': 'Une occurrence de {$name} a été supprimée.',
  'event.deleted.following': '{$name} a été supprimé à partir de cette occurrence.',
  'event.move.question':
    'Déplacer {$name} de {$calendar} vers un autre calendrier. Il est déplacé sur le serveur, pour tous les appareils et programmes qui utilisent ces calendriers.',
  'event.move.all': 'Il se répète\u00A0: toutes ses occurrences sont déplacées.',
  'event.move.target': 'Calendrier',
  'event.move.confirm': 'Déplacer',
  'event.move.cancel': 'Le laisser ici',
  'event.move.changed':
    "Cet événement a été modifié ailleurs entre-temps\u202F; rien n'a été déplacé. Vérifiez-le, puis déplacez-le à nouveau si vous le voulez toujours.",
  'event.move.gone': "Cet événement a été supprimé ailleurs entre-temps\u00A0: il n'y avait rien à déplacer.",
  'event.move.copied': "{$name} a été copié dans {$target}, mais n'a pas pu être retiré de {$calendar}\u00A0: il est maintenant dans les deux calendriers.",
  'event.move.refused': "{$target} a refusé cet événement, peut-être parce qu'il le contient déjà. Rien n'a été déplacé.",
  'event.moved': '{$name} a été déplacé dans {$calendar}.',
  'event.moved.hidden': "{$name} a été déplacé dans {$calendar}, qui n'est pas affiché.",
  'event.place.question': 'Nouvel horaire pour {$name}\u00A0: {$when}. Confirmer\u202F?',
  'event.place.repeats': "Il se répète. Les autres occurrences que vous choisissez changent d'autant que celle-ci.",
  'event.place.drops': `.input {$count :number}
.match $count
one {{Supprime {$count} occurrence modifiée séparément\u00A0: elle n'a pas sa place dans la nouvelle répétition.}}
* {{Supprime {$count} occurrences modifiées séparément\u00A0: elles n'ont pas leur place dans la nouvelle répétition.}}`,
  'event.place.partial':
    "Les occurrences à partir de celle-ci ont été modifiées, mais le serveur n'a pas dit s'il avait arrêté l'ancienne série avant elles\u00A0: certaines sont peut-être en double. Modifiez-les à nouveau pour terminer l'opération.",
  'event.place.confirm': 'Modifier',
  'event.place.cancel': 'Laisser comme avant',
  'event.place.busy': "La dernière modification est en cours d'enregistrement. Réessayez dans un moment.",
  'event.place.organizer': "Seul son organisateur peut changer l'horaire de {$name}.",
  'event.place.changed':
    "Cet événement a été modifié ailleurs entre-temps\u202F; il a été laissé tel qu'il est à présent. Vérifiez-le, puis modifiez-le à nouveau si vous le voulez toujours.",
  'event.placed': 'Nouvel horaire de {$name}\u00A0: {$when}.',
  'event.placed.this': 'Nouvel horaire de cette occurrence de {$name}\u00A0: {$when}.',
  'event.placed.following': '{$name} a été modifié à partir de cette occurrence, dont voici le nouvel horaire\u00A0: {$when}.',
  'event.placed.all': 'Toutes les occurrences de {$name} ont été modifiées. Nouvel horaire de celle-ci\u00A0: {$when}.',
  'event.created': "L'événement a été créé dans {$calendar}.",
  'event.created.hidden': "L'événement a été créé dans {$calendar}, qui n'est pas affiché.",
  'event.saved': "L'événement a été enregistré.",
  'event.saved.merged': "L'événement a été enregistré, avec les modifications faites ailleurs entre-temps.",
  'event.saved.stale':
    "L'événement a été enregistré, mais n'a pas encore pu être relu depuis le serveur\u00A0: la prochaine actualisation le montrera tel qu'il y est.",
  'event.refused.missing': "Cet événement a changé ou a été supprimé. Le calendrier le montre tel qu'il est à présent.",
  'event.refused.read-only': 'Ce calendrier est en lecture seule.',
  'event.refused.stale': 'Cet événement est en cours de relecture depuis le serveur. Réessayez dans un moment.',
  'event.refused.unreadable': 'Cet événement est illisible\u00A0: il ne peut pas être modifié.',
  'event.refused.foreign':
    'Cet événement est enregistré avec autre chose, une tâche par exemple, que cette application ne doit pas écrire. Il ne peut pas être modifié ici.',

  'scheduling.asking': "Vérification auprès du serveur\u00A0: prévient-il d'autres personnes de cette modification\u202F?",
  'scheduling.organizer.yes': 'Le serveur prévient de lui-même les personnes invitées\u00A0: {$people}.',
  'scheduling.organizer.maybe': 'Il se peut que le serveur prévienne de lui-même les personnes invitées\u00A0: {$people}.',
  'scheduling.organizer.no':
    'Le serveur ne prévient personne. Ces personnes ne sauront rien de cette modification si vous ne les prévenez pas\u00A0: {$people}.',
  'scheduling.attendee.yes': "Le serveur envoie votre réponse à l'organisateur, {$people}.",
  'scheduling.attendee.maybe': "Il se peut que le serveur envoie votre réponse à l'organisateur, {$people}.",
  'scheduling.attendee.no': "Le serveur ne prévient personne\u00A0: l'organisateur, {$people}, ne connaîtra votre réponse que si vous la lui donnez.",

  'event-editor.heading.new': 'Nouvel événement',
  'event-editor.heading.edit': 'Modifier {$name}',
  'event-editor.heading.copy': 'Copie de {$name}',
  'event-editor.scope.this': "Seulement l'occurrence du {$date}",
  'event-editor.scope.following': "L'occurrence du {$date} et les suivantes",
  'event-editor.scope.all': 'Toutes les occurrences',
  'event-editor.copy.invites-nobody': "La copie n'invite personne.",
  'event-editor.calendar': 'Calendrier',
  'event-editor.title': 'Titre',
  'event-editor.answer': 'Votre réponse',
  'event-editor.answer.hint': "C'est une invitation\u00A0: les autres champs relèvent de l'organisateur.",
  'event-editor.start-date': 'Date de début',
  'event-editor.start-time': 'Heure de début',
  'event-editor.end-date': 'Date de fin',
  'event-editor.end-time': 'Heure de fin',
  'event-editor.first-day': 'Premier jour',
  'event-editor.last-day': 'Dernier jour',
  'event-editor.zone': 'Fuseau horaire',
  'event-editor.zone.end': 'Fuseau horaire de la fin',
  'event-editor.zone.floating': 'Aucun\u00A0: la même heure partout',
  'event-editor.zone.apart': 'Il se termine dans un autre fuseau horaire',
  'event-editor.zone.here': "À l'heure de {$zone}\u00A0: {$when}",
  'event-editor.clashes': `.input {$others :number}
.match $others
0 {{En même temps\u00A0: {$events}}}
one {{En même temps\u00A0: {$events} et un autre événement}}
* {{En même temps\u00A0: {$events} et {$others} autres événements}}`,
  'event-view.busy-only': 'Ce calendrier ne communique que les heures occupées, pas les événements.',
  'availability.open': 'Disponibilités…',
  'availability.open.hint': 'Énumérer les moments où vous êtes libre, en un texte à coller dans un message',
  'availability.heading': 'Mes disponibilités',
  'availability.hint': 'Ce que ces calendriers laissent libre\u00A0: {$calendars}. Le texte ne cite aucun événement.',
  'availability.no-calendar': "Aucun de vos calendriers n'est affiché\u00A0: rien ne permet de savoir ce qui est libre.",
  'availability.days': 'Nombre de jours',
  'availability.weekends': 'Week-ends compris',
  'availability.least': "D'une durée d'au moins",
  'availability.text': 'Texte à copier',
  'availability.line': '{$day}\u00A0: {$times}',
  'availability.line.none': '{$day}\u00A0: aucune disponibilité',
  'availability.zone': '(fuseau horaire\u00A0: {$zone})',
  'availability.copy': 'Copier',
  'availability.copied': 'Le texte est copié.',
  'availability.selected': "Le navigateur n'a pas permis de copier le texte. Il est sélectionné\u00A0: copiez-le au clavier.",
  'event-editor.repeat': 'Répétition',
  'event-editor.repeat.frequency': 'Se répète',
  'event-editor.repeat.none': 'Ne se répète pas',
  'event-editor.repeat.DAILY': 'Par jour',
  'event-editor.repeat.WEEKLY': 'Par semaine',
  'event-editor.repeat.MONTHLY': 'Par mois',
  'event-editor.repeat.YEARLY': 'Par an',
  'event-editor.repeat.custom': 'Selon une règle particulière',
  'event-editor.repeat.custom.kept':
    'Ce formulaire ne propose pas la règle selon laquelle cet événement se répète. Elle est conservée tant que vous ne choisissez pas une autre répétition.',
  'event-editor.repeat.interval.DAILY': 'Tous les combien de jours',
  'event-editor.repeat.interval.WEEKLY': 'Toutes les combien de semaines',
  'event-editor.repeat.interval.MONTHLY': 'Tous les combien de mois',
  'event-editor.repeat.interval.YEARLY': "Tous les combien d'ans",
  'event-editor.repeat.weekdays': 'Ces jours-là',
  'event-editor.repeat.on': 'Le',
  'event-editor.repeat.on.day': 'Jour {$day :number} du mois',
  'event-editor.repeat.on.date': 'À la même date',
  'event-editor.repeat.on.weekday': `.input {$ordinal :number}
.match $ordinal
1 {{Premier {$weekday} du mois}}
2 {{Deuxième {$weekday} du mois}}
3 {{Troisième {$weekday} du mois}}
* {{Quatrième {$weekday} du mois}}`,
  'event-editor.repeat.on.last-weekday': 'Dernier {$weekday} du mois',
  'event-editor.repeat.on.last-day': 'Dernier jour du mois',
  'event-editor.repeat.end': 'Se termine',
  'event-editor.repeat.end.never': 'Jamais',
  'event-editor.repeat.end.until': 'À une date',
  'event-editor.repeat.end.count': 'Après un certain nombre de fois',
  'event-editor.repeat.until': "Jusqu'au",
  'event-editor.repeat.count': 'Nombre de fois',
  'event-editor.alarm': 'Rappel {$position :number}',
  'event-editor.alarm.amount': 'Combien de temps',
  'event-editor.alarm.unit': 'Unité',
  'event-editor.alarm.relation': 'Quand',
  'event-editor.alarm.unit.minutes': 'minutes',
  'event-editor.alarm.unit.hours': 'heures',
  'event-editor.alarm.unit.days': 'jours',
  'event-editor.alarm.unit.weeks': 'semaines',
  'event-editor.alarm.relation.before-start': 'avant le début',
  'event-editor.alarm.relation.after-start': 'après le début',
  'event-editor.alarm.relation.before-end': 'avant la fin',
  'event-editor.alarm.relation.after-end': 'après la fin',
  'event-editor.alarm.add': 'Ajouter un rappel',
  'event-editor.alarm.remove': 'Supprimer le rappel {$position :number}',
  'event-editor.conference': 'Lien vers une réunion en ligne',
  'event-editor.url': 'Adresse web',
  'event-editor.more': 'Autres champs',
  'event-editor.category': 'Nouvelle catégorie',
  'event-editor.category.add': 'Ajouter',
  'event-editor.category.remove': 'Supprimer la catégorie {$name}',
  'event-editor.person': 'Inviter',
  'event-editor.person.hint': 'Un nom ou un groupe de vos contacts, ou une adresse électronique.',
  'event-editor.person.add': 'Ajouter',
  'event-editor.person.remove': 'Retirer {$name}',
  'event-editor.person.role': 'Présence',
  'event-editor.person.answer': 'Réponse',
  'event-editor.person.group': `.input {$count :number}
.match $count
one {{groupe, {$count} personne}}
* {{groupe, {$count} personnes}}`,
  'event-editor.person.found': `.input {$count :number}
.match $count
0 {{Personne à ce nom. Quelqu'un qui n'est pas dans vos contacts peut être invité par son adresse électronique complète.}}
one {{{$count} résultat.}}
* {{{$count} résultats.}}`,
  'event-editor.person.found.first': '{$count} résultats\u202F; voici les {$shown} premiers. Davantage de lettres fait trouver les autres.',
  'event-editor.person.unknown': "Personne à ce nom dans vos contacts, et ce n'est pas une adresse électronique.",
  'event-editor.person.as': 'Vous invitez en tant que {$address}.',
  'event-editor.person.again': "L'événement change d'horaire\u00A0: les réponses valaient pour l'ancien, et la question est posée à nouveau.",
  'event-editor.person.busy': 'Pas disponibles à ce moment\u00A0: {$people}.',
  'event-editor.person.free': 'Disponibles à ce moment\u00A0: {$people}.',
  'event-editor.person.not-yours': "{$name} organise cet événement, et personne d'autre n'y invite. Si c'est vous, indiquez votre adresse électronique dans les préférences.",
  'event-editor.own-address.missing': 'Les invitations demandent une adresse électronique à vous, à laquelle on vous répond.',
  'event-editor.role.required': 'nécessaire',
  'event-editor.role.optional': 'facultative',
  'event-editor.role.chair': 'préside',
  'event-editor.role.informed': 'pour information',
  'event-editor.busy': 'Me montrer comme',
  'event-editor.busy.busy': 'Occupé',
  'event-editor.busy.free': 'Disponible',
  'event-editor.status.none': 'Non précisé',
  'event-editor.status.CONFIRMED': 'Confirmé',
  'event-editor.status.TENTATIVE': 'À confirmer',
  'event-editor.status.CANCELLED': 'Annulé',
  'event-editor.privacy': 'Confidentialité',
  'event-editor.privacy.PUBLIC': 'Public',
  'event-editor.privacy.PRIVATE': 'Privé',
  'event-editor.privacy.CONFIDENTIAL': 'Confidentiel',
  'event-editor.color': 'Couleur',
  'event-editor.color.none': 'Celle du calendrier',
  'event-editor.color.crimson': 'Cramoisi',
  'event-editor.color.orange': 'Orange',
  'event-editor.color.gold': 'Or',
  'event-editor.color.green': 'Vert',
  'event-editor.color.teal': 'Bleu canard',
  'event-editor.color.skyblue': 'Bleu ciel',
  'event-editor.color.royalblue': 'Bleu roi',
  'event-editor.color.navy': 'Bleu marine',
  'event-editor.color.purple': 'Violet',
  'event-editor.color.hotpink': 'Rose',
  'event-editor.color.sienna': 'Marron',
  'event-editor.color.gray': 'Gris',
  'event-editor.problem.date': 'Saisissez une date complète.',
  'event-editor.problem.time': 'Saisissez une heure complète.',
  'event-editor.problem.number': 'Saisissez un nombre entier, 9999 au plus.',
  'event-editor.problem.end': "L'événement se termine avant de commencer.",
  'event-editor.problem.until': "La répétition se termine avant le début de l'événement.",
  'event-editor.error': "L'événement n'a pas été enregistré.",
  'event-editor.error.too-large': "L'événement n'a pas été enregistré\u00A0: il est plus gros que ce que ce calendrier accepte.",
  'event-editor.error.changing': "L'événement n'a pas été enregistré\u00A0: il ne cesse de changer sur le serveur. Réessayez dans un moment.",
  'event-editor.error.forbidden': "L'événement n'a pas été enregistré\u00A0: ce compte ne peut pas modifier ce calendrier, ou cet événement.",
  'event-editor.error.unauthorized': "L'événement n'a pas été enregistré. Reconnectez-vous, puis enregistrez\u00A0: vos modifications sont conservées.",
  'event-editor.error.partial':
    "Les occurrences à partir de celle-ci ont été enregistrées, mais le serveur n'a pas dit s'il avait arrêté l'ancienne série avant elles\u00A0: certaines sont peut-être en double. Enregistrez à nouveau pour terminer l'opération.",
  'event-editor.discard.question': 'Abandonner vos modifications de cet événement\u202F?',
  'event-editor.conflict.heading': 'Cet événement a été modifié ailleurs',
  'event-editor.conflict.nothing': 'rien',
  'event-editor.deleted.heading': 'Cet événement a été supprimé ailleurs',
  'event-editor.gone.heading': "Cette occurrence n'existe plus",
  'event-editor.gone.explanation':
    "Pendant que vous la modifiiez, elle a été supprimée ailleurs, ou la répétition de l'événement a été changée. Gardez votre version comme un événement à part, ou abandonnez-la.",
  'event-editor.gone.keep': 'Garder comme nouvel événement',
  'event-editor.drops.heading': 'Des occurrences seraient perdues',
  'event-editor.drops.explanation': `.input {$count :number}
.match $count
one {{{$count} occurrence a été modifiée séparément et n'entre pas dans la nouvelle répétition. L'enregistrement la supprime.}}
* {{{$count} occurrences ont été modifiées séparément et n'entrent pas dans la nouvelle répétition. L'enregistrement les supprime.}}`,
  'event-editor.drops.confirm': 'Enregistrer quand même',

  'alarm.at-start': 'Au début',
  'alarm.before-start': '{$duration} avant le début',
  'alarm.after-start': '{$duration} après le début',
  'alarm.at-end': 'À la fin',
  'alarm.before-end': '{$duration} avant la fin',
  'alarm.after-end': '{$duration} après la fin',

  'recurrence.daily': `.input {$interval :number}
.match $interval
1 {{Tous les jours}}
* {{Tous les {$interval} jours}}`,
  'recurrence.weekly': `.input {$interval :number}
.match $interval
1 {{Toutes les semaines}}
* {{Toutes les {$interval} semaines}}`,
  'recurrence.weekly-on': `.input {$interval :number}
.match $interval
1 {{Toutes les semaines\u00A0: {$days}}}
* {{Toutes les {$interval} semaines\u00A0: {$days}}}`,
  'recurrence.monthly': `.input {$interval :number}
.match $interval
1 {{Tous les mois}}
* {{Tous les {$interval} mois}}`,
  'recurrence.monthly-day': `.input {$interval :number}
.match $interval
1 {{Tous les mois, le jour {$day :number}}}
* {{Tous les {$interval} mois, le jour {$day :number}}}`,
  'recurrence.monthly-last-day': `.input {$interval :number}
.match $interval
1 {{Tous les mois, le dernier jour}}
* {{Tous les {$interval} mois, le dernier jour}}`,
  'recurrence.monthly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.match $interval $ordinal
1 1 {{Tous les mois, le premier {$weekday}}}
1 2 {{Tous les mois, le deuxième {$weekday}}}
1 3 {{Tous les mois, le troisième {$weekday}}}
1 4 {{Tous les mois, le quatrième {$weekday}}}
1 5 {{Tous les mois, le cinquième {$weekday}, quand il y en a un}}
1 -1 {{Tous les mois, le dernier {$weekday}}}
* 1 {{Tous les {$interval} mois, le premier {$weekday}}}
* 2 {{Tous les {$interval} mois, le deuxième {$weekday}}}
* 3 {{Tous les {$interval} mois, le troisième {$weekday}}}
* 4 {{Tous les {$interval} mois, le quatrième {$weekday}}}
* 5 {{Tous les {$interval} mois, le cinquième {$weekday}, quand il y en a un}}
* -1 {{Tous les {$interval} mois, le dernier {$weekday}}}
* * {{Tous les {$interval} mois, un {$weekday}}}`,
  'recurrence.yearly': `.input {$interval :number}
.match $interval
1 {{Tous les ans}}
* {{Tous les {$interval} ans}}`,
  'recurrence.yearly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.match $interval $ordinal
1 1 {{Tous les ans en {$month}, le premier {$weekday}}}
1 2 {{Tous les ans en {$month}, le deuxième {$weekday}}}
1 3 {{Tous les ans en {$month}, le troisième {$weekday}}}
1 4 {{Tous les ans en {$month}, le quatrième {$weekday}}}
1 5 {{Tous les ans en {$month}, le cinquième {$weekday}, quand il y en a un}}
1 -1 {{Tous les ans en {$month}, le dernier {$weekday}}}
* 1 {{Tous les {$interval} ans en {$month}, le premier {$weekday}}}
* 2 {{Tous les {$interval} ans en {$month}, le deuxième {$weekday}}}
* 3 {{Tous les {$interval} ans en {$month}, le troisième {$weekday}}}
* 4 {{Tous les {$interval} ans en {$month}, le quatrième {$weekday}}}
* 5 {{Tous les {$interval} ans en {$month}, le cinquième {$weekday}, quand il y en a un}}
* -1 {{Tous les {$interval} ans en {$month}, le dernier {$weekday}}}
* * {{Tous les {$interval} ans en {$month}, un {$weekday}}}`,
  'recurrence.other': 'Règle particulière\u00A0: ses dates sont dans le calendrier',
  'recurrence.until': "Jusqu'au {$date}",
  'recurrence.times': `.input {$count :number}
.match $count
one {{{$count} fois}}
* {{{$count} fois}}`,

  'contacts.search': 'Chercher des contacts',
  'contacts.group': 'Groupe',
  'contacts.group.all': 'Tous les contacts',
  'contacts.group.hint': "N'afficher que les membres d'un groupe",
  'contacts.group.option': '{$name} ({$size :number})',
  'contacts.options': "Options d'affichage",
  'contacts.name-order': 'Afficher les noms',
  'contacts.name-order.formatted': 'Comme ils sont écrits dans le contact',
  'contacts.name-order.given-first': "Prénom d'abord",
  'contacts.name-order.family-first': "Nom de famille d'abord",
  'contacts.sort-by': 'Trier par',
  'contacts.sort-by.family': 'Nom de famille',
  'contacts.sort-by.given': 'Prénom',
  'contacts.sort-by.display': "Nom tel qu'affiché",
  'contacts.group-by-company': 'Regrouper par société',
  'contacts.back': 'Revenir à la liste',
  'contacts.new': 'Nouveau contact',
  'contacts.new.address-book': "Carnet d'adresses du nouveau contact",
  'contacts.edit': 'Modifier',
  'contacts.delete': 'Supprimer',
  'contacts.export': 'Exporter',
  'contacts.export.hint': 'Enregistrer ce contact dans un fichier',
  'contacts.export-list': 'Exporter ces contacts',
  'contacts.export-list.hint': 'Enregistrer les contacts de cette liste dans un fichier',
  'contacts.duplicates': 'Doublons…',
  'contacts.duplicates.hint': 'Chercher les contacts présents deux fois, pour les fusionner',
  'contacts.delete.question':
    "Supprimer {$name} de {$book}\u202F? Ce contact est supprimé sur le serveur, pour tous les appareils et programmes qui utilisent ce carnet d'adresses.",
  'contacts.delete.confirm': 'Supprimer',
  'contacts.delete.cancel': 'Le garder',
  'contacts.delete.changed':
    "Ce contact a été modifié ailleurs entre-temps\u202F; rien n'a été supprimé. Vérifiez-le, puis supprimez-le à nouveau si vous le voulez toujours.",
  'contacts.deleted': 'Le contact {$name} a été supprimé.',
  'contacts.move': 'Déplacer vers…',
  'contacts.move.hint': "Déplacer ce contact vers un autre carnet d'adresses",
  'contacts.move.question':
    "Déplacer {$name} de {$book} vers un autre carnet d'adresses. Ce contact est déplacé sur le serveur, pour tous les appareils et programmes qui utilisent ces carnets d'adresses.",
  'contacts.move.target': "Carnet d'adresses",
  'contacts.move.groups': `.input {$count :number}
.match $count
one {{Il quitte le groupe {$groups}, qui appartient à {$book}.}}
* {{Il quitte les groupes {$groups}, qui appartiennent à {$book}.}}`,
  'contacts.move.confirm': 'Déplacer',
  'contacts.move.cancel': 'Le laisser ici',
  'contacts.move.changed':
    "Ce contact a été modifié ailleurs entre-temps\u202F; rien n'a été déplacé. Vérifiez-le, puis déplacez-le à nouveau si vous le voulez toujours.",
  'contacts.move.gone': "Ce contact a été supprimé ailleurs entre-temps\u00A0: il n'y avait rien à déplacer.",
  'contacts.move.copied':
    "Le contact {$name} a été copié dans {$target}, mais n'a pas pu être retiré de {$book}\u00A0: il est maintenant dans les deux carnets d'adresses.",
  'contacts.move.refused': "{$target} a refusé ce contact, peut-être parce qu'il le contient déjà. Rien n'a été déplacé.",
  'contacts.groups': 'Groupes…',
  'contacts.groups.hint': 'Groupes auxquels appartient ce contact',
  'contacts.new-event.hint': 'Inviter ce contact à un nouvel événement',
  'contacts.groups.heading': 'Groupes de {$name}',
  'contacts.groups.none': "Il n'y a pas encore de groupe.",
  'contacts.groups.new': 'Nouveau groupe',
  'contacts.groups.save': 'Enregistrer',
  'contacts.groups.cancel': 'Annuler',
  'contacts.groups.saved': 'Les groupes de {$name} ont été enregistrés.',
  'contacts.groups.remove': 'Retirer de {$group}',
  'contacts.groups.removed': 'Le contact {$name} a été retiré de {$group}.',
  'contacts.gone': 'Ce contact a été supprimé ailleurs entre-temps.',
  'contacts.moved': 'Le contact {$name} a été déplacé dans {$book}.',
  'contacts.moved.hidden': "Le contact {$name} a été déplacé dans {$book}, qui n'est pas affiché dans la liste.",
  'contacts.several': 'Sélectionner plusieurs contacts',
  'contacts.several.count': 'Sélectionnés\u00A0: {$count :number}',
  'contacts.several.all': 'Tout sélectionner',
  'contacts.several.end': 'Terminer la sélection',
  'contacts.several.none': "Cochez des contacts dans la liste\u00A0: ce que l'on peut en faire apparaît alors ici.",
  'contacts.several.read-only': "Dans un carnet d'adresses en lecture seule, d'où ils peuvent seulement être exportés\u00A0: {$count :number}",
  'contacts.several.delete': "Supprimer les contacts sélectionnés ({$count :number})\u202F? Ils seront supprimés sur le serveur, pour tous les appareils et programmes qui utilisent leur carnet d'adresses.",
  'contacts.several.move': "Déplacer les contacts sélectionnés ({$count :number}) vers un autre carnet d'adresses. Ils seront déplacés sur le serveur, pour tous les appareils et programmes qui utilisent ces carnets d'adresses.",
  'contacts.several.move.groups': "Ils quittent ces groupes, qui appartiennent à leur carnet d'adresses actuel\u00A0: {$groups}",
  'contacts.several.groups': 'Groupes des contacts sélectionnés ({$count :number})',
  'contacts.several.deleted': 'Contacts supprimés\u00A0: {$count :number}',
  'contacts.several.moved': 'Contacts déplacés vers {$book}\u00A0: {$count :number}',
  'contacts.several.saved': 'Contacts dont les groupes ont été enregistrés\u00A0: {$count :number}',
  'contacts.several.left': 'Non traités, et toujours sélectionnés\u00A0:',
  'contacts.several.left.changed': 'Modifiés ailleurs entre-temps\u00A0: {$names}',
  'contacts.several.left.missing': 'Absents désormais\u00A0: {$names}',
  'contacts.several.left.read-only': "Dans un carnet d'adresses en lecture seule\u00A0: {$names}",
  'contacts.several.left.stale': 'En cours de relecture sur le serveur, à réessayer dans un instant\u00A0: {$names}',
  'contacts.several.left.copied': "Copiés, mais pas retirés de leur ancien carnet d'adresses\u00A0: {$names}",
  'contacts.several.left.refused': 'Refusés par le serveur\u00A0: {$names}',
  'contacts.several.untried': 'Non essayés\u00A0: {$count :number}',
  'contacts.saved': 'Enregistré.',
  'contacts.saved.merged': 'Enregistré. Les modifications faites ailleurs entre-temps ont été fusionnées avec les vôtres.',
  'contacts.saved.stale': 'Enregistré. Le contact sera relu depuis le serveur.',
  'duplicates.question': 'Est-ce la même personne\u202F?',
  'duplicates.position': 'Paire {$at :number} sur {$count :number}',
  'duplicates.reason.card': "Copies d'un même contact",
  'duplicates.reason.name': 'Même nom\u00A0: {$text}',
  'duplicates.reason.email': 'Même adresse e-mail\u00A0: {$text}',
  'duplicates.reason.phone': 'Même numéro de téléphone\u00A0: {$text}',
  'duplicates.merge': 'Fusionner…',
  'duplicates.distinct': 'Pas la même personne',
  'duplicates.distinct.done': 'Cette paire ne sera plus proposée.',
  'duplicates.previous': 'Paire précédente',
  'duplicates.next': 'Paire suivante',
  'duplicates.none': 'Aucun contact ne semble en double.',
  'duplicates.none.scope': "Seuls sont examinés les carnets d'adresses affichés que vous pouvez modifier.",
  'duplicates.set-aside': `.input {$count :number}
.match $count
one {{Une paire a été écartée, comme deux personnes différentes.}}
* {{{$count} paires ont été écartées, comme des personnes différentes.}}`,
  'duplicates.propose-again': 'Proposer de nouveau',
  'duplicates.merge.heading': 'Fusionner deux contacts en un seul',
  'duplicates.merge.explanation': "Un contact est gardé, avec ce que contiennent les deux. L'autre est supprimé sur le serveur, pour tous les appareils et programmes qui utilisent son carnet d'adresses.",
  'duplicates.merge.book': "Carnet d'adresses du contact gardé",
  'duplicates.merge.lost': "Perdu avec le contact supprimé, car l'autre ne peut pas le contenir aussi\u00A0: {$properties}.",
  'duplicates.merge.preview': "Le contact tel qu'il sera",
  'duplicates.merge.confirm': 'Fusionner',
  'duplicates.merge.cancel': 'Annuler',
  'duplicates.merged': "Les deux contacts n'en font plus qu'un\u00A0: {$name}.",
  'duplicates.changed': "L'un des deux a été modifié ou supprimé ailleurs entre-temps\u202F; rien n'a été fusionné. Vérifiez-les, puis fusionnez-les de nouveau si vous le voulez toujours.",
  'duplicates.both': "Le contact fusionné a été enregistré, mais l'autre n'a pas pu être supprimé\u00A0: les deux sont là. Fusionnez-les de nouveau pour terminer.",
  'duplicates.both.changed': "Le contact fusionné a été enregistré, mais l'autre a été modifié ailleurs entre-temps, et n'a donc pas été supprimé. Vérifiez les deux, puis fusionnez-les de nouveau.",

  'editor.heading.new': 'Nouveau contact',
  'editor.heading.edit': 'Modifier {$name}',
  'editor.loading': 'Chargement du contact…',
  'editor.refused.missing': "Ce contact n'est plus dans le carnet d'adresses.",
  'editor.refused.read-only': "Ce carnet d'adresses est en lecture seule.",
  'editor.refused.stale': 'Ce contact est en cours de relecture depuis le serveur. Réessayez dans un moment.',
  'editor.refused.unreadable': 'Ce contact est illisible\u00A0: il ne peut pas être modifié.',
  'editor.refused.version': 'Ce contact est dans une version de vCard que cette application ne modifie pas.',
  'editor.section.name': 'Nom',
  'editor.section.work': 'Travail',
  'editor.section.photo': 'Photo',
  'editor.photo.choose': 'Choisir une photo…',
  'editor.photo.replace': 'Remplacer la photo…',
  'editor.photo.remove': 'Supprimer la photo',
  'editor.photo.unreadable': "Ce fichier n'a pas pu être lu comme une image.",
  'editor.photo.heading': 'Cadrer la photo',
  'editor.photo.frame': "La photo telle qu'elle sera enregistrée",
  'editor.photo.help': "Faites glisser l'image, ou déplacez-la avec les flèches, pour la cadrer. Zoomez avec le curseur, ou avec les touches + et -.",
  'editor.photo.zoom': 'Zoom',
  'editor.photo.use': 'Utiliser cette photo',
  'editor.given': 'Prénom',
  'editor.additional': 'Autres prénoms',
  'editor.family': 'Nom de famille',
  'editor.prefix': 'Préfixe',
  'editor.suffix': 'Suffixe',
  'editor.formatted': 'Nom affiché',
  'editor.formatted.hint':
    "Suit le nom ci-dessus tant que vous ne le changez pas\u202F; laissé vide, il est tiré du nom, de l'organisation ou de l'adresse électronique.",
  'editor.more-names': 'Autres champs du nom',
  'editor.nickname': 'Surnoms, séparés par des virgules',
  'editor.phonetic-given': "Prénom, tel qu'il se prononce",
  'editor.phonetic-family': "Nom de famille, tel qu'il se prononce",
  'editor.organisation': 'Organisation',
  'editor.department': 'Service',
  'editor.job-title': 'Intitulé du poste',
  'editor.role': 'Fonction',
  'editor.label': 'Libellé',
  'editor.label.none': 'Sans libellé',
  'editor.label.custom': 'Libellé personnalisé…',
  'editor.label.custom-text': 'Libellé personnalisé',
  'editor.preferred': 'Préféré',
  'editor.remove': 'Supprimer',
  'editor.remove.label': 'Supprimer\u00A0: {$what} {$position :number}',
  'editor.value.phone': 'Numéro',
  'editor.value.email': 'Adresse électronique',
  'editor.value.url': 'Adresse web',
  'editor.value.messaging': 'Adresse de messagerie instantanée',
  'editor.value.related': 'Nom',
  'editor.date.day': 'Jour',
  'editor.date.month': 'Mois',
  'editor.date.year': 'Année, si connue',
  'editor.date.as-written': 'Écrit ainsi\u00A0: "{$value}".',
  'editor.date.incomplete': "Indiquez un jour et un mois. L'année a quatre chiffres, ou reste vide.",
  'editor.date.impossible': "Ce mois n'a pas ce jour.",
  'editor.value.note': 'Note',
  'editor.street': 'Rue',
  'editor.locality': 'Ville',
  'editor.region': 'Région',
  'editor.postal-code': 'Code postal',
  'editor.country': 'Pays',
  'editor.categories': 'Catégories, séparées par des virgules',
  'editor.add.phone': 'Ajouter un numéro de téléphone',
  'editor.add.email': 'Ajouter une adresse électronique',
  'editor.add.address': 'Ajouter une adresse',
  'editor.add.url': 'Ajouter une adresse web',
  'editor.add.messaging': 'Ajouter une adresse de messagerie instantanée',
  'editor.add.related': 'Ajouter une personne liée',
  'editor.add.date': 'Ajouter une date',
  'editor.save': 'Enregistrer',
  'editor.cancel': 'Annuler',
  'editor.saving': 'Enregistrement…',
  'editor.error': "Le contact n'a pas été enregistré.",
  'editor.error.too-large': "Le contact est plus gros que ce que ce carnet d'adresses accepte.",
  'editor.error.changing': 'Le contact ne cesse de changer sur le serveur. Réessayez dans un moment.',
  'editor.error.forbidden': "Ce compte ne peut pas modifier ce carnet d'adresses.",
  'editor.error.unauthorized': 'Reconnectez-vous, puis enregistrez\u00A0: vos modifications sont conservées.',
  'editor.discard.question': 'Abandonner vos modifications de ce contact\u202F?',
  'editor.discard.confirm': 'Abandonner les modifications',
  'editor.discard.keep': 'Continuer à modifier',

  'conflict.heading': 'Ce contact a été modifié ailleurs',
  'conflict.explanation': "Ces champs ont été modifiés ici et ailleurs depuis que vous avez commencé. Choisissez ce qu'il faut garder pour chacun.",
  'conflict.again': "Ces champs ont encore été modifiés ailleurs pendant que vous choisissiez. Rien n'a été enregistré pour l'instant\u00A0: choisissez à nouveau.",
  'conflict.kept': `.input {$count :number}
.match $count
0 {{Les modifications faites ailleurs aux autres champs sont conservées.}}
one {{Votre autre modification, et celles faites ailleurs aux autres champs, sont conservées.}}
* {{Vos {$count} autres modifications, et celles faites ailleurs aux autres champs, sont conservées.}}`,
  'conflict.field': '{$field}',
  'conflict.mine': 'Ici\u00A0: {$value}',
  'conflict.theirs': 'Ailleurs\u00A0: {$value}',
  'conflict.both': 'Garder les deux',
  'conflict.removed': 'supprimé',
  'conflict.photo': 'une photo',
  'conflict.save': 'Enregistrer avec ces choix',
  'conflict.cancel': 'Revenir à la modification',
  'conflict.recreate.heading': 'Ce contact a été supprimé ailleurs',
  'conflict.recreate.explanation': 'Il a été supprimé pendant que vous le modifiiez. Recréez-le avec vos modifications, ou abandonnez-les.',
  'conflict.recreate': 'Recréer',
  'conflict.discard': 'Abandonner mes modifications',

  'contact-list.label': 'Contacts',
  'contact-list.loading': 'Chargement des contacts…',
  'contact-list.count': `.input {$count :number}
.match $count
one {{{$count} contact}}
* {{{$count} contacts}}`,
  'contact-list.filtered': `.input {$total :number}
.match $total
one {{{$count :number} sur {$total} contact}}
* {{{$count :number} sur {$total} contacts}}`,
  'contact-list.none': "Aucun contact dans les carnets d'adresses affichés.",
  'contact-list.no-match': 'Aucun contact ne correspond.',
  'contact-list.no-name': 'Sans nom',
  'contact-list.unreadable': 'Contact illisible',
  'contact-list.no-company': 'Sans société',
  'contact-list.address-book': 'Dans {$name}',

  'contact-view.empty': 'Choisissez un contact pour le voir ici.',
  'contact-view.loading': 'Chargement…',
  'contact-view.missing': "Ce contact n'est plus dans les carnets d'adresses affichés.",
  'contact-view.unreadable': 'Ce contact est illisible\u00A0: ses données ne sont pas une vCard valide.',
  'contact-view.photo': 'Photo de {$name}',
  'contact-view.photo.external': 'Photo conservée ailleurs, non chargée\u00A0: {$url}',
  'contact-view.photo.unsupported': "Photo dans un format que cette application n'affiche pas.",
  'contact-view.address-book': "Carnet d'adresses\u00A0: {$name}",
  'contact-view.company': 'Société',
  'contact-view.phonetic': 'Se prononce {$name}',
  'contact-view.nicknames': 'Surnoms\u00A0: {$names}',
  'contact-view.preferred': 'préféré',
  'contact-view.binary': 'Données non affichées',
  'contact-view.map': 'Carte',
  'contact-view.map.label': 'Carte de {$place}',
  'contact-view.gender': 'Genre',
  'contact-view.gender.M': 'Masculin',
  'contact-view.gender.F': 'Féminin',
  'contact-view.gender.O': 'Autre',
  'contact-view.gender.N': 'Aucun ou sans objet',
  'contact-view.gender.U': 'Inconnu',
  'contact-view.section.phone': 'Téléphone',
  'contact-view.section.email': 'Adresse électronique',
  'contact-view.section.address': 'Adresses',
  'contact-view.section.url': 'Web',
  'contact-view.section.messaging': 'Messagerie instantanée',
  'contact-view.section.related': 'Personnes liées',
  'contact-view.section.date': 'Dates',
  'contact-view.section.geo': 'Emplacement',
  'contact-view.section.note': 'Notes',
  'contact-view.section.other': 'Autres',
  'contact-view.section.categories': 'Catégories',
  'contact-view.section.groups': 'Groupes',
  'contact-view.section.events': 'Événements',
  'contact-view.events.limit': 'Dans les calendriers affichés',
  'contact-view.events.none': 'Aucun événement avec cette personne dans les calendriers affichés.',
  'contact-view.events.all': 'Tous les événements',

  'label.home': 'domicile',
  'label.work': 'travail',
  'label.mobile': 'mobile',
  'label.iphone': 'iPhone',
  'label.main': 'principal',
  'label.fax': 'fax',
  'label.home-fax': 'fax du domicile',
  'label.work-fax': 'fax du travail',
  'label.other-fax': 'autre fax',
  'label.pager': 'bipeur',
  'label.voice': 'voix',
  'label.text': 'messages texte',
  'label.textphone': 'téléphone à texte',
  'label.video': 'vidéo',
  'label.car': 'voiture',
  'label.other': 'autre',
  'label.homepage': 'page personnelle',
  'label.blog': 'blog',
  'label.social': 'profil social',
  'label.key': 'clé publique',
  'label.source': 'source de cette fiche',
  'label.free-busy': 'disponibilités',
  'label.calendar': 'calendrier',
  'label.calendar-request': 'demandes de réunion',
  'label.directory': 'annuaire',
  'label.contact': 'page de contact',
  'label.school': 'école',
  'label.spouse': 'conjoint(e)',
  'label.partner': 'partenaire',
  'label.child': 'enfant',
  'label.parent': 'parent',
  'label.father': 'père',
  'label.mother': 'mère',
  'label.sibling': 'frère ou sœur',
  'label.brother': 'frère',
  'label.sister': 'sœur',
  'label.kin': 'famille',
  'label.friend': 'ami(e)',
  'label.acquaintance': 'connaissance',
  'label.colleague': 'collègue',
  'label.neighbour': 'voisin(e)',
  'label.assistant': 'assistant(e)',
  'label.manager': 'responsable',
  'label.emergency': "contact d'urgence",
  'label.agent': 'mandataire',
  'label.birthday': 'date de naissance',
  'label.anniversary': 'anniversaire de mariage',
  'label.death': 'date de décès',

  'property.tel': 'téléphone',
  'property.email': 'adresse électronique',
  'property.adr': 'adresse',
  'property.url': 'page web',
  'property.impp': 'messagerie instantanée',
  'property.note': 'note',
  'property.fn': 'nom',
  'property.n': 'nom',
  'property.org': 'organisation',
  'property.label': "étiquette d'adresse",
  'property.lang': 'langue',
  'property.tz': 'fuseau horaire',
  'property.geo': 'position',
  'property.kind': 'nature',
  'property.birthplace': 'lieu de naissance',
  'property.deathplace': 'lieu de décès',
  'property.expertise': 'compétence',
  'property.hobby': 'loisir',
  'property.interest': "centre d'intérêt",
  'property.mailer': 'logiciel de messagerie',
  'property.sound': 'son',
  'property.key': 'clé publique',
  'property.maiden-name': 'nom de naissance',
  'property.date': 'date',
  'property.related': 'personne liée',

  'browser.outdated': "Ce navigateur est trop ancien\u00A0: l'application ne peut pas démarrer.",
  'browser.outdated.advice': "Mettez-le à jour. L'application demande Firefox {$firefox}, Chrome ou Edge {$chromium}, Safari {$safari}, ou une version plus récente.",
  'browser.missing': 'Il manque à ce navigateur\u00A0:',
  'config.failed': "Ce site n'est pas configuré correctement\u00A0: l'application ne peut pas démarrer.",
  'config.failed.advice': "Prévenez l'administrateur de ce site\u202F; les détails ci-dessous l'aideront.",
  'config.unreachable': "Le fichier de configuration {$url} n'a pas pu être chargé\u00A0: la requête a échoué.",
  'config.status': "Le fichier de configuration {$url} n'a pas pu être chargé\u00A0: le serveur a répondu par le statut HTTP {$status}.",
  'config.not-json': "Le fichier de configuration {$url} n'est pas du JSON valide.",
  'config.invalid': 'Le fichier de configuration {$url} contient des erreurs\u00A0:',
  'config.problem.missing': '{$path}\u00A0: ce réglage est obligatoire.',
  'config.problem.unknown': '{$path}\u00A0: réglage inconnu\u202F; vérifiez son orthographe.',
  'config.problem.not-object': '{$path}\u00A0: un objet est attendu.',
  'config.problem.not-string': '{$path}\u00A0: une chaîne de caractères est attendue.',
  'config.problem.empty': '{$path}\u00A0: ne doit pas être vide.',
  'config.problem.not-url': '{$path}\u00A0: URL non valide.',
  'config.problem.not-http-url': '{$path}\u00A0: une URL http ou https est attendue.',
  'config.problem.insecure': "{$path}\u00A0: https est obligatoire\u202F; http n'est permis que pour localhost.",
  'config.problem.credentials': "{$path}\u00A0: ne doit contenir ni nom d'utilisateur, ni mot de passe.",
  'config.problem.mode': '{$path}\u00A0: "pinned" ou "open" est attendu.',
  'config.problem.servers': '{$path}\u00A0: "any", ou une liste des serveurs autorisés, est attendu.',
  'config.problem.not-origin': "{$path}\u00A0: l'adresse d'un serveur sans chemin est attendue, telle que https://dav.example.org.",
  'config.problem.locale': '{$path}\u00A0: balise de langue non valide.',
  'config.problem.time-zone': '{$path}\u00A0: fuseau horaire inconnu de ce navigateur.',
  'config.problem.map-address': "{$path}\u00A0: une URL http ou https absolue qui contient l'emplacement query est attendue.",
  'config.problem.map-coordinates': '{$path}\u00A0: une URL http ou https absolue qui contient les emplacements latitude et longitude est attendue.',
  'config.problem.not-count': '{$path}\u00A0: un nombre entier, 1 ou plus, est attendu.',
};
