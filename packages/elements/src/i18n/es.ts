// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Translation } from './languages.js';

/**
 * The Spanish catalogue, addressed formally ("usted"), in words that are
 * understood on both sides of the Atlantic. Those who organise or administer
 * are named by what they do ("quien organiza"), without a gender. A question
 * opens with its mark, and no space precedes a mark (R-UX-24).
 */
export const es: Translation = {
  'common.details': 'Detalles',
  'common.working': 'Operación en curso…',
  'common.undo': 'Deshacer',
  'common.undone': 'Se ha deshecho el cambio.',
  'common.undo.changed': 'Entretanto alguien ha hecho otro cambio: no se ha deshecho nada.',
  'common.undo.partly': 'No se ha deshecho todo: entretanto alguien ha cambiado una parte, que se ha dejado como está.',
  'source-link.label': 'Código fuente',

  'shell.signed-in-as': 'Cuenta: {$user}',
  'shell.signed-in-as-on': 'Cuenta: {$user}, en {$server}',
  'shell.sign-out': 'Cerrar sesión',
  'shell.sections': 'Secciones',
  'shell.section.calendar': 'Calendario',
  'shell.section.contacts': 'Contactos',
  'shell.preferences': 'Preferencias…',
  'shell.forget': 'Borrar los datos de este navegador',
  'shell.forget.hint':
    'Borra los calendarios y los contactos guardados en este navegador, y cierra la sesión en todas las pestañas de esta aplicación. Aconsejable en un equipo compartido.',
  'shell.forget.done': 'Se han borrado los datos guardados en este navegador.',
  'shell.forget.failed': 'No se han podido borrar los datos guardados en este navegador.',

  'sign-in.heading': 'Iniciar sesión',
  'sign-in.username': 'Nombre de usuario',
  'sign-in.password': 'Contraseña',
  'sign-in.advanced': 'Opciones avanzadas',
  'sign-in.start-url': 'Dirección de su cuenta o de una colección',
  'sign-in.start-url.hint': 'Solo hace falta si no se encuentra ningún servicio: la dirección que le dio quien administra el servidor, por ejemplo /dav/alice/.',
  'sign-in.submit': 'Iniciar sesión',
  'sign-in.progress': 'Iniciando sesión…',
  'sign-in.colon': 'Un nombre de usuario no puede contener dos puntos (:).',
  'sign-in.start-url.invalid': 'Esta dirección no está en el servidor de esta aplicación, {$origin}.',
  'sign-in.server': 'Servidor o dirección de correo electrónico',
  'sign-in.server.hint': 'Por ejemplo, dav.example.org. Su nombre de usuario y su contraseña solo se envían a este servidor.',
  'sign-in.server.hint.listed': 'Uno de estos: {$servers}. Su nombre de usuario y su contraseña solo se envían a este servidor.',
  'sign-in.server.invalid': 'No es la dirección de un servidor, ni una dirección de correo electrónico.',
  'sign-in.server.insecure': 'La dirección debe empezar por https: una contraseña nunca se envía sin cifrar.',
  'sign-in.server.not-allowed': 'Esta aplicación no se puede usar con este servidor.',
  'sign-in.server.moved':
    'Este servidor indica que sus calendarios y contactos están en otro, {$server}. Su nombre de usuario y su contraseña no se han enviado allí.',
  'sign-in.server.moved.advice': 'Continúe solo si conoce ese servidor.',
  'sign-in.server.moved.continue': 'Continuar con {$server}',

  'reauth.heading': 'Iniciar sesión de nuevo',
  'reauth.explanation': 'El servidor ya no acepta su contraseña. Escríbala de nuevo para continuar; no se pierde nada de lo que hay en pantalla.',
  'reauth.submit': 'Continuar',
  'reauth.progress': 'Comprobando…',

  'diagnosis.unauthorized': 'Nombre de usuario o contraseña incorrectos.',
  'diagnosis.unauthorized.advice': 'Compruébelos e inténtelo de nuevo.',
  'diagnosis.forbidden': 'Esta cuenta no está autorizada a usar este servidor.',
  'diagnosis.forbidden.advice': 'Pida la autorización a quien administra el servidor.',
  'diagnosis.forbidden.explanation': 'El servidor respondió 403 Forbidden: compruebe los permisos de la cuenta en el servidor.',
  'diagnosis.cors': 'El servidor está accesible, pero rechaza las peticiones de esta aplicación.',
  'diagnosis.cors.advice': 'Avise a quien administra este sitio.',
  'diagnosis.cors.advice.open': 'Debe permitirlo quien administra ese servidor.',
  'diagnosis.cors.explanation':
    'El navegador bloqueó la respuesta: el servidor DAV debe enviar cabeceras CORS que admitan el origen de esta aplicación (especificación, sección 8.3).',
  'diagnosis.network': 'No se puede acceder al servidor.',
  'diagnosis.network.advice': 'Compruebe su conexión de red e inténtelo de nuevo.',
  'diagnosis.network.advice.open': 'Compruebe la dirección y su conexión de red, e inténtelo de nuevo.',
  'diagnosis.network.explanation': 'Un problema de red, de DNS o de certificado: los navegadores no los distinguen.',
  'diagnosis.timeout': 'El servidor no respondió a tiempo.',
  'diagnosis.timeout.advice': 'Inténtelo de nuevo dentro de un momento.',
  'diagnosis.timeout.explanation': 'La petición se abandonó al agotarse su plazo.',
  'diagnosis.no-service': 'No se ha encontrado ningún servicio de calendarios o contactos en esta dirección.',
  'diagnosis.no-service.advice': 'Avise a quien administra este sitio, o indique la dirección de su cuenta en «Opciones avanzadas».',
  'diagnosis.no-service.advice.open': 'Compruebe la dirección, o escriba la dirección completa de su cuenta, tal como la da quien administra ese servidor.',
  'diagnosis.no-service.explanation': 'No se encontró ningún principal: el servidor respondió 404 o 405, o un multistatus sin current-user-principal.',
  'diagnosis.unexpected': 'El servidor respondió de forma inesperada.',
  'diagnosis.unexpected.advice': 'Avise a quien administra este sitio.',
  'diagnosis.unexpected.explanation': 'La respuesta no es XML, o no es el multistatus que exige WebDAV.',
  'diagnosis.server-error': 'El servidor falló al responder.',
  'diagnosis.server-error.advice': 'Inténtelo más tarde; si el problema persiste, avise a quien administra este sitio.',
  'diagnosis.server-error.explanation': 'El servidor respondió con un estado 5xx.',
  'diagnosis.refused': 'Esta dirección no está permitida.',
  'diagnosis.refused.advice': 'Las peticiones solo pueden ir al servidor de esta aplicación, por HTTPS.',
  'diagnosis.refused.explanation': 'La petición se rechazó antes de enviarla.',
  'diagnosis.moved': 'El servidor remite esta aplicación a otra dirección.',
  'diagnosis.moved.advice': 'Avise a quien administra este sitio.',
  'diagnosis.moved.explanation': 'La petición se redirigió a otro origen, adonde las credenciales no la siguen: la base DAV debe ser la dirección que responde.',
  'diagnosis.policy': 'Esta aplicación no está configurada para acceder a este servidor.',
  'diagnosis.policy.advice': 'Avise a quien administra este sitio.',
  'diagnosis.policy.explanation':
    'El navegador bloqueó la petición: la directiva connect-src de la cabecera Content-Security-Policy de este sitio debe incluir el origen del servidor DAV (especificación, sección 8.3).',
  'diagnosis.other': 'Se ha producido un error inesperado.',
  'diagnosis.other.advice': 'Inténtelo de nuevo; si el problema persiste, avise a quien administra este sitio.',
  'diagnosis.other.explanation': 'Un error que la aplicación no clasifica; las líneas siguientes ayudan a informar del fallo.',
  'detail.request': 'Petición: {$method} {$url}',
  'detail.status': 'Estado HTTP: {$status}',
  'detail.content-type': 'Tipo de contenido: {$type}',
  'detail.error': 'Error: {$kind}, {$message}',

  'collections.heading': 'Sus calendarios y libretas de direcciones',
  'collections.address-books': 'Libretas de direcciones',
  'collections.calendars': 'Calendarios',
  'collections.other-calendars': 'Calendarios sin eventos',
  'collections.other-calendars.hint': 'Estos calendarios solo contienen tareas o entradas de diario, que esta aplicación no muestra.',
  'collections.read-only': '(solo lectura)',
  'collections.busy-only': '(solo horas ocupadas)',
  'collections.busy-times.refused': 'El servidor ya no indica cuándo está ocupada esta persona. Quizá haya dejado de compartirlo.',
  'collections.busy-times.failed': 'El servidor no pudo indicar cuándo está ocupada esta persona.',
  'collections.choose': 'Elija los calendarios y las libretas de direcciones que desea mostrar. Puede cambiarlo en cualquier momento.',
  'collections.none': 'Esta cuenta no tiene todavía calendarios ni libretas de direcciones.',
  'collections.none.advice': 'Créelos con otra aplicación, o consulte a quien gestiona el servidor.',
  'collections.none.create': 'Cree uno a continuación.',
  'collections.empty.addressbook': 'Todavía no hay ninguna libreta de direcciones.',
  'collections.empty.calendar': 'Todavía no hay ningún calendario.',
  'collections.new.addressbook': 'Nueva libreta de direcciones…',
  'collections.new.calendar': 'Nuevo calendario…',
  'collections.edit.label.addressbook': 'Editar la libreta de direcciones {$name}',
  'collections.edit.label.calendar': 'Editar el calendario {$name}',
  'collections.dialog.new.addressbook': 'Nueva libreta de direcciones',
  'collections.dialog.new.calendar': 'Nuevo calendario',
  'collections.dialog.edit.addressbook': 'Editar la libreta de direcciones {$name}',
  'collections.dialog.edit.calendar': 'Editar el calendario {$name}',
  'collections.name': 'Nombre',
  'collections.name.taken.addressbook': 'Otra libreta de direcciones ya tiene este nombre.',
  'collections.name.taken.calendar': 'Otro calendario ya tiene este nombre.',
  'collections.color': 'Color',
  'collections.no-color': 'Sin color',
  'collections.create': 'Crear',
  'collections.save': 'Guardar',
  'collections.cancel': 'Cancelar',
  'collections.delete.addressbook': 'Eliminar esta libreta de direcciones…',
  'collections.delete.calendar': 'Eliminar este calendario…',
  'collections.delete.question.addressbook': `.input {$count :number}
.match $count
0 {{¿Eliminar la libreta de direcciones {$name}? No contiene contactos.}}
one {{¿Eliminar la libreta de direcciones {$name} y su contacto?}}
* {{¿Eliminar la libreta de direcciones {$name} y sus {$count} contactos?}}`,
  'collections.delete.question.calendar': `.input {$count :number}
.match $count
0 {{¿Eliminar el calendario {$name}? No contiene eventos.}}
one {{¿Eliminar el calendario {$name} y su evento?}}
* {{¿Eliminar el calendario {$name} y sus {$count} eventos?}}`,
  'collections.delete.unseen': 'También contiene elementos que esta aplicación no muestra:',
  'collections.delete.unseen.none': 'No contiene tareas ni entradas de diario.',
  'collections.delete.unseen.tasks': `.input {$count :number}
.match $count
one {{{$count} tarea}}
* {{{$count} tareas}}`,
  'collections.delete.unseen.journals': `.input {$count :number}
.match $count
one {{{$count} entrada de diario}}
* {{{$count} entradas de diario}}`,
  'collections.delete.unseen.confirm': 'Eliminarlos también',
  'collections.delete.scheduling.yes':
    'Si sus eventos tienen otros participantes, el servidor los avisa por sí mismo: a quienes fueron invitados, de que el evento se cancela; a quienes invitaron, de que la invitación se rechaza.',
  'collections.delete.scheduling.maybe':
    'Si sus eventos tienen otros participantes, es posible que el servidor los avise por sí mismo: a quienes fueron invitados, de que el evento se cancela; a quienes invitaron, de que la invitación se rechaza.',
  'collections.delete.warning': 'Se elimina en el servidor, para todos los dispositivos y programas que lo usan. No se puede deshacer.',
  'collections.delete.changed.addressbook': 'Entretanto la libreta de direcciones ha cambiado: no se ha eliminado nada.',
  'collections.delete.changed.calendar': 'Entretanto el calendario ha cambiado: no se ha eliminado nada.',
  'collections.delete.confirm.addressbook': 'Eliminar la libreta de direcciones',
  'collections.delete.confirm.calendar': 'Eliminar el calendario',
  'collections.delete.keep': 'Conservar',
  'collections.working': 'Operación en curso…',
  'collections.error': 'No se ha cambiado nada.',
  'collections.created.addressbook': 'Se ha creado la libreta de direcciones {$name}.',
  'collections.created.calendar': 'Se ha creado el calendario {$name}.',
  'collections.updated.addressbook': 'Se ha guardado la libreta de direcciones {$name}.',
  'collections.updated.calendar': 'Se ha guardado el calendario {$name}.',
  'collections.color-refused.addressbook': 'El servidor no guarda colores para las libretas de direcciones: esta no tiene ninguno.',
  'collections.color-refused.calendar': 'El servidor no guarda colores para los calendarios: este no tiene ninguno.',
  'collections.deleted.addressbook': 'Se ha eliminado la libreta de direcciones {$name}.',
  'collections.deleted.calendar': 'Se ha eliminado el calendario {$name}.',
  'collections.delete.conflict': 'El servidor se niega a eliminar {$name}, quizá porque otras personas tienen acceso. Retire primero ese acceso.',
  'collections.import': 'Importar…',
  'collections.export': 'Exportar…',

  'import.heading': 'Importar de un archivo',
  'import.heading.named': 'Importar de {$name}',
  'import.drop': 'Suelte el archivo para importarlo',
  'import.drop.several': 'Un solo archivo a la vez',
  'import.intro': 'Eventos de un archivo .ics, o contactos de un archivo .vcf. Verá lo que contiene antes de que se escriba nada.',
  'import.file': 'Archivo',
  'import.cancel': 'Cancelar',
  'import.close': 'Cerrar',
  'import.other-file': 'Elegir otro archivo',
  'import.reading': 'Leyendo {$name}…',
  'import.error.nothing': 'Este archivo no contiene eventos ni contactos: {$name}.',
  'import.error.too-large': 'Aquí se pueden importar archivos de {$megabytes :number} MB como máximo, y {$name} es mayor.',
  'import.error.too-many': 'Se pueden importar {$items :number} eventos o contactos a la vez como máximo, y {$name} contiene más.',
  'import.error.failed': 'No se ha podido leer este archivo: {$name}.',
  'import.error.encoding': 'Guarde {$name} de nuevo en UTF-8, con el programa del que procede o con un editor de texto, e impórtelo después.',
  'import.encoding':
    'El archivo no indica cómo están codificadas sus letras, y no lo están en UTF-8 como deberían. Leído como la mayoría de los archivos de Europa occidental (Windows-1252), dice:',
  'import.encoding.question': '¿Se lee bien?',
  'import.encoding.yes': 'Sí, continuar',
  'import.encoding.no': 'No',
  'import.count.calendar': `.input {$count :number}
.match $count
one {{El archivo contiene {$count} evento.}}
* {{El archivo contiene {$count} eventos.}}`,
  'import.count.addressbook': `.input {$count :number}
.match $count
one {{El archivo contiene {$count} contacto.}}
* {{El archivo contiene {$count} contactos.}}`,
  'import.target': 'Importar en',
  'import.no-target.calendar': 'No se puede escribir en ninguno de los calendarios mostrados. Muestre o cree uno, e importe el archivo después.',
  'import.no-target.addressbook': 'No se puede escribir en ninguna de las libretas de direcciones mostradas. Muestre o cree una, e importe el archivo después.',
  'import.comparing': 'Comparando con {$name}…',
  'import.compare.failed': 'No se ha podido comparar el archivo con {$name}: no se puede importar nada allí.',
  'import.new': `.input {$count :number}
.match $count
one {{{$count} es nuevo.}}
* {{{$count} son nuevos.}}`,
  'import.same': `.input {$count :number}
.match $count
one {{{$count} ya está allí, y es igual.}}
* {{{$count} ya están allí, y son iguales.}}`,
  'import.differing': `.input {$count :number}
.match $count
one {{{$count} ya está allí, y es distinto.}}
* {{{$count} ya están allí, y son distintos.}}`,
  'import.policy': 'Los que son distintos',
  'import.policy.skip': 'Dejarlos como están en el servidor',
  'import.policy.update': 'Sustituirlos por los del archivo',
  'import.policy.copy': 'Importar los del archivo junto a ellos, como copias',
  'import.older': `.input {$count :number}
.match $count
one {{{$count} de ellos es más antiguo en el archivo que en el servidor.}}
* {{{$count} de ellos son más antiguos en el archivo que en el servidor.}}`,
  'import.kept': `.input {$count :number}
.match $count
one {{{$count} de ellos contiene también una tarea o una entrada de diario, o no se puede leer, y nunca se sustituye.}}
* {{{$count} de ellos contienen también una tarea o una entrada de diario, o no se pueden leer, y nunca se sustituyen.}}`,
  'import.notify': 'Otras personas',
  'import.notify.attendees': `.input {$count :number}
.match $count
one {{{$count} evento es una reunión que organiza usted.}}
* {{{$count} eventos son reuniones que organiza usted.}}`,
  'import.notify.organizer': `.input {$count :number}
.match $count
one {{{$count} evento es una invitación que usted ya respondió.}}
* {{{$count} eventos son invitaciones que usted ya respondió.}}`,
  'import.notify.yes': 'El servidor escribe a las personas por sí mismo: volvería a enviar sus invitaciones y sus respuestas.',
  'import.notify.maybe': 'Es posible que el servidor escriba a las personas por sí mismo: volvería a enviar sus invitaciones y sus respuestas.',
  'import.notify.option': 'Permitir que el servidor les escriba',
  'import.notify.hint': 'De lo contrario no avisa a nadie, ni ahora ni cuando usted cambie estos eventos más adelante.',
  'import.list': 'Lo que contiene el archivo',
  'import.list.title.calendar': 'Evento',
  'import.list.title.addressbook': 'Contacto',
  'import.list.when': 'Cuándo',
  'import.list.outcome': 'Importación',
  'import.outcome.new': 'Nuevo',
  'import.outcome.same': 'Ya está allí',
  'import.outcome.skip': 'Se deja como en el servidor',
  'import.outcome.update': 'Sustituido',
  'import.outcome.older': 'Sustituido por una versión más antigua',
  'import.outcome.copy': 'Copiado',
  'import.outcome.kept': 'Nunca se sustituye',
  'import.more': 'Mostrar más (quedan {$count :number})',
  'import.skipped': `.input {$count :number}
.match $count
one {{{$count} elemento del archivo queda excluido}}
* {{{$count} elementos del archivo quedan excluidos}}`,
  'import.skipped.line': 'Línea',
  'import.skipped.title': 'Elemento',
  'import.skipped.reason': 'Motivo',
  'import.skip.task': 'Una tarea: solo se importan eventos',
  'import.skip.journal': 'Una entrada de diario: solo se importan eventos',
  'import.skip.other': 'Ni un evento ni un contacto',
  'import.skip.unreadable': 'No se puede leer',
  'import.skip.incomplete.calendar': 'No dice cuándo empieza',
  'import.skip.incomplete.addressbook': 'No nombra a nadie',
  'import.skip.message': 'Una respuesta o una cancelación, no un evento',
  'import.skip.old-format': 'Está en vCalendar 1.0, un formato obsoleto',
  'import.skip.repeated': 'El archivo contiene una versión posterior',
  'import.submit.calendar': `.input {$count :number}
.match $count
0 {{Nada que importar}}
one {{Importar {$count} evento}}
* {{Importar {$count} eventos}}`,
  'import.submit.addressbook': `.input {$count :number}
.match $count
0 {{Nada que importar}}
one {{Importar {$count} contacto}}
* {{Importar {$count} contactos}}`,
  'import.writing': 'Importando en {$name}…',
  'import.progress': '{$done :number} de {$total :number}',
  'import.stop': 'Detener',
  'import.stopping': 'Deteniendo…',
  'import.report.created.calendar': `.input {$count :number}
.match $count
0 {{No se ha importado ningún evento nuevo en {$name}.}}
one {{Se ha importado {$count} evento nuevo en {$name}.}}
* {{Se han importado {$count} eventos nuevos en {$name}.}}`,
  'import.report.created.addressbook': `.input {$count :number}
.match $count
0 {{No se ha importado ningún contacto nuevo en {$name}.}}
one {{Se ha importado {$count} contacto nuevo en {$name}.}}
* {{Se han importado {$count} contactos nuevos en {$name}.}}`,
  'import.report.updated': `.input {$count :number}
.match $count
one {{Se ha sustituido {$count}.}}
* {{Se han sustituido {$count}.}}`,
  'import.report.failed': `.input {$count :number}
.match $count
one {{No se ha podido importar {$count}.}}
* {{No se han podido importar {$count}.}}`,
  'import.report.left': `.input {$count :number}
.match $count
one {{{$count} no se ha intentado. Importe de nuevo el mismo archivo para continuar: lo que ya está allí se reconoce.}}
* {{{$count} no se han intentado. Importe de nuevo el mismo archivo para continuar: lo que ya está allí se reconoce.}}`,
  'import.ended.aborted': 'Usted detuvo la importación.',
  'import.ended.busy': 'El servidor no acepta nada más por ahora.',
  'import.ended.full': 'Al servidor no le queda espacio para esta cuenta.',
  'import.failure.answer': 'Respuesta',
  'import.failure.changed': 'Entretanto ha cambiado en el servidor, y allí se queda como está',
  'import.failure.too-large': 'Es mayor de lo que acepta el servidor',
  'import.failure.refused': 'El servidor lo ha rechazado',
  'import.failure.failed': 'El servidor ha fallado',

  'export.heading': 'Exportar a un archivo',
  'export.intro': 'Un calendario se convierte en un archivo .ics y una libreta de direcciones en un archivo .vcf, con todo lo que contienen.',
  'export.which': 'Calendario o libreta de direcciones',
  'export.save': 'Guardar el archivo',
  'export.cancel': 'Cancelar',
  'export.empty': 'No hay nada que exportar en {$name}.',
  'export.unreadable': 'No se ha exportado nada: lo que contiene el servidor no se puede leer.',
  'export.done': 'Exportado a {$file}.',
  'export.left': `.input {$count :number}
.match $count
one {{Exportado a {$file}, sin {$count} elemento que no se puede leer.}}
* {{Exportado a {$file}, sin {$count} elementos que no se pueden leer.}}`,

  'preferences.heading': 'Preferencias',
  'preferences.language': 'Idioma',
  'preferences.language.default': 'Predeterminado ({$language})',
  'preferences.refresh': 'Actualizar los calendarios y los contactos',
  'preferences.refresh.every': `.input {$minutes :number}
.match $minutes
1 {{Cada minuto}}
60 {{Cada hora}}
* {{Cada {$minutes} minutos}}`,
  'preferences.refresh.never': 'Solo cuando lo pida',
  'preferences.reminders': 'Recordatorios de eventos',
  'preferences.reminders.page': 'En esta página',
  'preferences.reminders.system': 'En esta página, y como notificaciones del sistema',
  'preferences.reminders.none': 'Ninguno',
  'preferences.reminders.hint': 'Los recordatorios se muestran mientras esta aplicación está abierta.',
  'preferences.reminders.ask': 'Este navegador le pide permiso antes de mostrar notificaciones.',
  'preferences.reminders.allow': 'Permitir las notificaciones…',
  'preferences.reminders.denied':
    'Este navegador no permite que este sitio muestre notificaciones: los recordatorios solo se muestran en esta página. Quizá pueda cambiarlo en su configuración.',
  'preferences.reminders.unsupported': 'Este navegador no puede mostrar notificaciones de este sitio: los recordatorios solo se muestran en esta página.',
  'preferences.address': 'Su dirección de correo electrónico',
  'preferences.address.hint': 'Es la que figura como suya en las invitaciones a sus eventos. Su servidor no la indica; se guarda con sus preferencias.',
  'preferences.address.invalid': 'Esto no es una dirección de correo electrónico: no se guarda.',
  'preferences.kept.server':
    'Su servidor guarda estas preferencias, las opciones de presentación del calendario y de los contactos, y la elección de las colecciones mostradas: las encontrará en cualquier navegador en el que inicie sesión.',
  'preferences.kept.pending': 'Los últimos cambios no se han podido escribir todavía en su servidor. Este navegador los guarda, y los escribirá allí más tarde.',
  'preferences.kept.browser': 'Su servidor no guarda preferencias. Se quedan en este navegador, y se pierden con sus datos.',
  'preferences.close': 'Cerrar',

  'reminders.heading': 'Recordatorios',
  'reminders.news': 'Recordatorio: {$title}, {$when}',
  'reminders.now': 'ahora',
  'reminders.show': 'Mostrar',
  'reminders.show.label': 'Mostrar {$title}',
  'reminders.dismiss': 'Descartar',
  'reminders.dismiss.label': 'Descartar el recordatorio de {$title}',
  'reminders.dismiss.all': 'Descartar todos',

  'sync.refresh': 'Actualizar',
  'sync.progress': 'Actualizando…',
  'sync.failed': 'La última actualización ha fallado.',
  'sync.failed.some': 'Sin actualizar: {$names}. Lo demás está al día.',
  'sync.offline': 'Este navegador no tiene conexión.',
  'sync.offline.advice': 'Puede leer lo que guarda. Los cambios no se pueden guardar hasta que vuelva la conexión.',
  'sync.as-of': 'Última actualización correcta: {$time}.',

  'calendar.label': 'Eventos',
  'calendar.side': 'Fecha y calendarios',
  'calendar.picker': 'Elegir una fecha',
  'calendar.untitled': 'Sin título',
  'calendar.all-day': 'Todo el día',
  'calendar.timed': 'Por hora',
  'calendar.time': 'Hora',
  'calendar.empty': 'No hay eventos en estos días.',
  'calendar.previous-month': 'Mes anterior',
  'calendar.next-month': 'Mes siguiente',
  'calendar.more': '{$count :number} más',
  'calendar.count': `.input {$count :number}
.match $count
one {{{$count} evento}}
* {{{$count} eventos}}`,
  'calendar.place.keys': 'Alt y las teclas de flecha lo mueven; Alt, Mayús y las teclas de flecha cambian su final',
  'calendar.place.confirm': 'Intro para confirmar, Esc para cancelar',
  'calendar.place.cancelled': 'No se ha movido',
  'calendar.place.fixed': 'Este evento no se puede mover',
  'calendar.earlier': 'Anterior',
  'calendar.later': 'Siguiente',
  'calendar.today': 'Hoy',
  'calendar.move': 'Fechas',
  'calendar.view': 'Vista',
  'calendar.view.month': 'Mes',
  'calendar.view.weeks': 'Semanas',
  'calendar.view.week': 'Semana',
  'calendar.view.day': 'Día',
  'calendar.view.agenda': 'Agenda',
  'calendar.loading': 'Cargando los eventos…',
  'calendar.search': 'Buscar eventos',
  'calendar.search.found': `.input {$count :number}
.match $count
0 {{No se ha encontrado ningún evento}}
one {{{$count} evento encontrado}}
* {{{$count} eventos encontrados}}`,
  'calendar.search.none': 'Ningún evento de los calendarios mostrados contiene todas estas palabras.',
  'calendar.search.coming': 'Próximos',
  'calendar.search.past': 'Pasados',
  'calendar.search.more': 'Mostrar más (quedan {$count :number})',
  'calendar.search.back': 'Volver al calendario',
  'calendar.search.export': 'Exportar estos eventos',
  'calendar.search.show': 'Mostrar en el calendario',
  'calendar.unreadable': `.input {$count :number}
.match $count
one {{{$count} evento de {$name} no se puede leer, y no se muestra.}}
* {{{$count} eventos de {$name} no se pueden leer, y no se muestran.}}`,
  'calendar.zone': 'Horas en la zona {$zone}',
  'calendar.options': 'Opciones de presentación',
  'calendar.option.zone': 'Zona horaria',
  'calendar.option.zone.default': 'Predeterminada ({$zone})',
  'calendar.option.weeks': 'Semanas mostradas en la vista de varias semanas',
  'calendar.option.first-day': 'Primer día de la semana',
  'calendar.option.as-region': 'Según su región ({$value})',
  'calendar.option.weekend': 'Fin de semana',
  'calendar.option.hours': 'Horario de trabajo',
  'calendar.option.hours.from': 'Desde',
  'calendar.option.hours.to': 'Hasta',
  'calendar.option.clock': 'Reloj',
  'calendar.option.background': 'Calendarios de fondo',
  'calendar.option.background.hint': 'Sus eventos son más pálidos, ceden el sitio cuando un día está lleno, y no tienen recordatorios.',
  'calendar.option.clock.h12': '12 horas',
  'calendar.option.clock.h23': '24 horas',
  'calendar.note.repeats': 'se repite',
  'calendar.note.tentative': 'provisional',
  'calendar.note.cancelled': 'cancelado',
  'calendar.note.declined': 'usted ha dicho que no',
  'calendar.note.perhaps': 'quizá asista usted',
  'calendar.note.unanswered': 'espera su respuesta',
  'calendar.note.free': 'deja el intervalo libre',
  'calendar.birthdays': 'Cumpleaños',
  'calendar.birthday': '{$name} ({$age :number})',
  'calendar.issue.unknown-zone': 'Su zona horaria es desconocida: la hora mostrada puede ser errónea.',
  'calendar.issue.rule': 'No se ha podido leer su repetición: solo se muestra su primera fecha.',
  'calendar.issue.incomplete': 'Se repite demasiado a menudo: algunas de sus fechas no se muestran.',

  'event-view.loading': 'Cargando…',
  'event-view.missing': 'Este evento ha cambiado o se ha eliminado. Cierre esta ventana para ver el calendario tal como está ahora.',
  'event-view.close': 'Cerrar',
  'event-view.when': 'Cuándo',
  'event-view.own-zone': 'Introducido en la zona horaria {$zone}',
  'event-view.repeats': 'Se repite',
  'event-view.calendar': 'Calendario',
  'event-view.status': 'Estado',
  'event-view.location': 'Lugar',
  'event-view.conference': 'Conferencia',
  'event-view.url': 'Web',
  'event-view.organizer': 'Organiza',
  'event-view.attendees': 'Participantes',
  'event-view.attendee': '{$name}: {$answer}',
  'event-view.attendee.optional': '{$name} (opcional): {$answer}',
  'event-view.attendee.unreached': 'El servidor no pudo entregar la invitación.',
  'event-view.unsent': 'Su servidor no escribe a nadie: las personas invitadas se enteran de este evento, y de sus cambios, por usted. La mayoría de los calendarios entienden una invitación adjunta a un mensaje.',
  'event-view.unsent.save': 'Guardar la invitación',
  'event-view.unsent.write': 'Escribir a todos',
  'event-view.answer.accepted': 'ha aceptado',
  'event-view.answer.declined': 'ha rechazado',
  'event-view.answer.tentative': 'quizá',
  'event-view.answer.delegated': 'ha delegado en otra persona',
  'event-view.answer.none': 'sin respuesta todavía',
  'event-view.alarms': 'Recordatorios',
  'event-view.description': 'Descripción',
  'event-view.attachments': 'Archivos adjuntos',
  'event-view.attachment.inside': '{$name}, contenido en el evento',
  'event-view.attachment.unnamed': 'Un archivo contenido en el evento',
  'event-view.categories': 'Categorías',
  'event-view.private': 'Marcado como privado',
  'event-view.confidential': 'Marcado como confidencial',

  'event.new': 'Nuevo evento',
  'event.edit': 'Editar',
  'event.duplicate': 'Duplicar',
  'event.move': 'Mover a…',
  'event.delete': 'Eliminar',
  'event.export': 'Exportar',
  'event.actions': 'Qué hacer con este evento',
  'event.back': 'Atrás',
  'event.scope.this': 'Solo esta ocurrencia',
  'event.scope.following': 'Esta ocurrencia y las siguientes',
  'event.scope.all': 'Todas las ocurrencias',
  'event.edit.question': '{$name} se repite. ¿Qué desea editar?',
  'event.duplicate.question': '{$name} se repite. ¿Qué desea duplicar?',
  'event.duplicate.this': 'Solo esta ocurrencia',
  'event.duplicate.all': 'Toda la serie',
  'event.delete.question': '¿Eliminar {$name} de {$calendar}? Se elimina en el servidor, para todos los dispositivos y programas que usan este calendario.',
  'event.delete.which': 'Qué eliminar',
  'event.delete.confirm': 'Eliminar',
  'event.delete.cancel': 'Conservar',
  'event.delete.reply': 'Comunicar a quien organiza, {$people}, que rechaza la invitación',
  'event.delete.changed': 'Entretanto alguien ha cambiado este evento: no se ha eliminado nada. Revíselo, y elimínelo de nuevo si todavía lo desea.',
  'event.deleted': 'Se ha eliminado el evento {$name}.',
  'event.deleted.this': 'Se ha eliminado una ocurrencia de {$name}.',
  'event.deleted.following': 'Se ha eliminado el evento {$name} a partir de esa ocurrencia.',
  'event.move.question':
    'Mover {$name} de {$calendar} a otro calendario. Se mueve en el servidor, para todos los dispositivos y programas que usan estos calendarios.',
  'event.move.all': 'Se repite: se mueven todas sus ocurrencias.',
  'event.move.target': 'Calendario',
  'event.move.confirm': 'Mover',
  'event.move.cancel': 'Dejarlo aquí',
  'event.move.changed': 'Entretanto alguien ha cambiado este evento: no se ha movido nada. Revíselo, y muévalo de nuevo si todavía lo desea.',
  'event.move.gone': 'Entretanto alguien ha eliminado este evento: no había nada que mover.',
  'event.move.copied': 'El evento {$name} se ha copiado en {$target}, pero no se ha podido quitar de {$calendar}: ahora está en los dos calendarios.',
  'event.move.refused': '{$target} ha rechazado este evento, quizá porque ya lo contiene. No se ha movido nada.',
  'event.moved': 'El evento {$name} se ha movido a {$calendar}.',
  'event.moved.hidden': 'El evento {$name} se ha movido a {$calendar}, que no se muestra.',
  'event.place.question': 'Nuevo horario de {$name}: {$when}. ¿Confirmar?',
  'event.place.repeats': 'Se repite. Las demás ocurrencias que elija cambian en la misma medida que esta.',
  'event.place.drops': `.input {$count :number}
.match $count
one {{Elimina {$count} ocurrencia modificada por separado: no tiene lugar en la nueva repetición.}}
* {{Elimina {$count} ocurrencias modificadas por separado: no tienen lugar en la nueva repetición.}}`,
  'event.place.partial':
    'Las ocurrencias a partir de esta se han cambiado, pero el servidor no ha confirmado que la serie anterior termine antes de ellas: algunas pueden aparecer dos veces. Cámbielas de nuevo para completarlo.',
  'event.place.confirm': 'Cambiarlo',
  'event.place.cancel': 'Dejarlo como estaba',
  'event.place.busy': 'El último cambio todavía se está guardando. Inténtelo de nuevo dentro de un momento.',
  'event.place.organizer': 'Solo quien organiza {$name} puede cambiar su horario.',
  'event.place.changed': 'Entretanto alguien ha cambiado este evento: se ha dejado como está ahora. Revíselo, y cámbielo de nuevo si todavía lo desea.',
  'event.placed': 'Nuevo horario de {$name}: {$when}.',
  'event.placed.this': 'Nuevo horario de esta ocurrencia de {$name}: {$when}.',
  'event.placed.following': 'El evento {$name} se ha cambiado a partir de esta ocurrencia. Su nuevo horario: {$when}.',
  'event.placed.all': 'Se han cambiado todas las ocurrencias de {$name}. Nuevo horario de esta: {$when}.',
  'event.created': 'Se ha creado el evento en {$calendar}.',
  'event.created.hidden': 'Se ha creado el evento en {$calendar}, que no se muestra.',
  'event.saved': 'Se ha guardado el evento.',
  'event.saved.merged': 'Se ha guardado el evento, con los cambios que otra persona hizo entretanto.',
  'event.saved.stale': 'Se ha guardado el evento, pero todavía no se ha podido volver a leer del servidor: la próxima actualización lo mostrará tal como está allí.',
  'event.refused.missing': 'Este evento ha cambiado o se ha eliminado. El calendario lo muestra tal como está ahora.',
  'event.refused.read-only': 'Este calendario es de solo lectura.',
  'event.refused.stale': 'Este evento se está volviendo a leer del servidor. Inténtelo de nuevo dentro de un momento.',
  'event.refused.unreadable': 'Este evento no se puede leer, así que no se puede cambiar.',
  'event.refused.foreign': 'Este evento está guardado junto con otra cosa, por ejemplo una tarea, que esta aplicación no debe escribir. No se puede cambiar aquí.',

  'scheduling.asking': 'Preguntando al servidor si avisa a otras personas de este cambio…',
  'scheduling.organizer.yes': 'El servidor avisa por sí mismo a las personas invitadas: {$people}.',
  'scheduling.organizer.maybe': 'Es posible que el servidor avise por sí mismo a las personas invitadas: {$people}.',
  'scheduling.organizer.no': 'El servidor no avisa a nadie: {$people} no sabrán de este cambio si usted no se lo dice.',
  'scheduling.attendee.yes': 'El servidor envía su respuesta a quien organiza: {$people}.',
  'scheduling.attendee.maybe': 'Es posible que el servidor envíe su respuesta a quien organiza: {$people}.',
  'scheduling.attendee.no': 'El servidor no avisa a nadie: quien organiza, {$people}, no sabrá de su respuesta si usted no se la comunica.',

  'event-editor.heading.new': 'Nuevo evento',
  'event-editor.heading.edit': 'Editar {$name}',
  'event-editor.heading.copy': 'Copia de {$name}',
  'event-editor.scope.this': 'Solo la ocurrencia del {$date}',
  'event-editor.scope.following': 'La ocurrencia del {$date} y las siguientes',
  'event-editor.scope.all': 'Todas las ocurrencias',
  'event-editor.copy.invites-nobody': 'La copia no invita a nadie.',
  'event-editor.calendar': 'Calendario',
  'event-editor.title': 'Título',
  'event-editor.answer': 'Su respuesta',
  'event-editor.answer.hint': 'Es una invitación: los demás campos corresponden a quien organiza.',
  'event-editor.start-date': 'Fecha de inicio',
  'event-editor.start-time': 'Hora de inicio',
  'event-editor.end-date': 'Fecha de fin',
  'event-editor.end-time': 'Hora de fin',
  'event-editor.first-day': 'Primer día',
  'event-editor.last-day': 'Último día',
  'event-editor.zone': 'Zona horaria',
  'event-editor.zone.end': 'Zona horaria del final',
  'event-editor.zone.floating': 'Ninguna: la misma hora en todas partes',
  'event-editor.zone.apart': 'Termina en otra zona horaria',
  'event-editor.zone.here': 'En la zona {$zone}: {$when}',
  'event-editor.clashes': `.input {$others :number}
.match $others
0 {{A la misma hora: {$events}}}
one {{A la misma hora: {$events} y otro evento}}
* {{A la misma hora: {$events} y otros {$others} eventos}}`,
  'event-view.busy-only': 'Este calendario solo comunica las horas ocupadas, no los eventos.',
  'availability.open': 'Horas libres…',
  'availability.heading': 'Mis horas libres',
  'availability.hint': 'Lo que dejan libre estos calendarios: {$calendars}. El texto no menciona ningún evento.',
  'availability.no-calendar': 'No se muestra ninguno de sus calendarios: no se puede saber qué está libre.',
  'availability.days': 'Número de días',
  'availability.weekends': 'También los fines de semana',
  'availability.least': 'Con una duración mínima de',
  'availability.text': 'Texto para copiar',
  'availability.line': '{$day}: {$times}',
  'availability.line.none': '{$day}: sin disponibilidad',
  'availability.zone': '(zona horaria: {$zone})',
  'availability.copy': 'Copiar',
  'availability.copied': 'El texto se ha copiado.',
  'availability.selected': 'El navegador no ha permitido copiar el texto. Está seleccionado: cópielo con el teclado.',
  'event-editor.repeat': 'Repetición',
  'event-editor.repeat.frequency': 'Se repite',
  'event-editor.repeat.none': 'No se repite',
  'event-editor.repeat.DAILY': 'Por días',
  'event-editor.repeat.WEEKLY': 'Por semanas',
  'event-editor.repeat.MONTHLY': 'Por meses',
  'event-editor.repeat.YEARLY': 'Por años',
  'event-editor.repeat.custom': 'Según una regla particular',
  'event-editor.repeat.custom.kept': 'Este formulario no ofrece la regla según la cual se repite este evento. Se conserva mientras no elija otra repetición.',
  'event-editor.repeat.interval.DAILY': 'Cada cuántos días',
  'event-editor.repeat.interval.WEEKLY': 'Cada cuántas semanas',
  'event-editor.repeat.interval.MONTHLY': 'Cada cuántos meses',
  'event-editor.repeat.interval.YEARLY': 'Cada cuántos años',
  'event-editor.repeat.weekdays': 'En estos días',
  'event-editor.repeat.on': 'El',
  'event-editor.repeat.on.day': 'Día {$day :number} del mes',
  'event-editor.repeat.on.date': 'La misma fecha',
  'event-editor.repeat.on.weekday': `.input {$ordinal :number}
.match $ordinal
1 {{El primer {$weekday} del mes}}
2 {{El segundo {$weekday} del mes}}
3 {{El tercer {$weekday} del mes}}
* {{El cuarto {$weekday} del mes}}`,
  'event-editor.repeat.on.last-weekday': 'El último {$weekday} del mes',
  'event-editor.repeat.on.last-day': 'El último día del mes',
  'event-editor.repeat.end': 'Termina',
  'event-editor.repeat.end.never': 'Nunca',
  'event-editor.repeat.end.until': 'En una fecha',
  'event-editor.repeat.end.count': 'Tras un número de veces',
  'event-editor.repeat.until': 'Hasta el',
  'event-editor.repeat.count': 'Número de veces',
  'event-editor.alarm': 'Recordatorio {$position :number}',
  'event-editor.alarm.amount': 'Cuánto tiempo',
  'event-editor.alarm.unit': 'Unidad',
  'event-editor.alarm.relation': 'Cuándo',
  'event-editor.alarm.unit.minutes': 'minutos',
  'event-editor.alarm.unit.hours': 'horas',
  'event-editor.alarm.unit.days': 'días',
  'event-editor.alarm.unit.weeks': 'semanas',
  'event-editor.alarm.relation.before-start': 'antes del inicio',
  'event-editor.alarm.relation.after-start': 'después del inicio',
  'event-editor.alarm.relation.before-end': 'antes del final',
  'event-editor.alarm.relation.after-end': 'después del final',
  'event-editor.alarm.add': 'Añadir un recordatorio',
  'event-editor.alarm.remove': 'Quitar el recordatorio {$position :number}',
  'event-editor.conference': 'Enlace a una reunión en línea',
  'event-editor.url': 'Dirección web',
  'event-editor.more': 'Más campos',
  'event-editor.category': 'Nueva categoría',
  'event-editor.category.add': 'Añadir',
  'event-editor.category.remove': 'Quitar la categoría {$name}',
  'event-editor.person': 'Invitar',
  'event-editor.person.hint': 'Un nombre o un grupo de sus contactos, o una dirección de correo electrónico.',
  'event-editor.person.add': 'Añadir',
  'event-editor.person.remove': 'Quitar a {$name}',
  'event-editor.person.role': 'Asistencia',
  'event-editor.person.answer': 'Respuesta',
  'event-editor.person.group': `.input {$count :number}
.match $count
one {{grupo, {$count} persona}}
* {{grupo, {$count} personas}}`,
  'event-editor.person.found': `.input {$count :number}
.match $count
0 {{No hay nadie con ese nombre. A quien no está en sus contactos se le puede invitar con su dirección de correo electrónico completa.}}
one {{{$count} resultado.}}
* {{{$count} resultados.}}`,
  'event-editor.person.found.first': '{$count} resultados; aquí están los primeros {$shown}. Con más letras aparecen los demás.',
  'event-editor.person.unknown': 'No hay nadie con ese nombre en sus contactos, y no es una dirección de correo electrónico.',
  'event-editor.person.as': 'Usted invita como {$address}.',
  'event-editor.person.again': 'El evento cambia de hora: las respuestas eran para la anterior, y se pregunta de nuevo a las personas.',
  'event-editor.person.busy': 'Sin disponibilidad a esa hora: {$people}.',
  'event-editor.person.free': 'Con disponibilidad a esa hora: {$people}.',
  'event-editor.person.not-yours': '{$name} organiza este evento y es quien invita. Si es usted, indique su dirección de correo electrónico en las preferencias.',
  'event-editor.own-address.missing': 'Las invitaciones necesitan una dirección de correo electrónico suya, a la que se responde.',
  'event-editor.role.required': 'necesaria',
  'event-editor.role.optional': 'opcional',
  'event-editor.role.chair': 'preside',
  'event-editor.role.informed': 'a título informativo',
  'event-editor.busy': 'Mostrar el intervalo como',
  'event-editor.busy.busy': 'Ocupado',
  'event-editor.busy.free': 'Libre',
  'event-editor.status.none': 'Sin indicar',
  'event-editor.status.CONFIRMED': 'Confirmado',
  'event-editor.status.TENTATIVE': 'Provisional',
  'event-editor.status.CANCELLED': 'Cancelado',
  'event-editor.privacy': 'Privacidad',
  'event-editor.privacy.PUBLIC': 'Público',
  'event-editor.privacy.PRIVATE': 'Privado',
  'event-editor.privacy.CONFIDENTIAL': 'Confidencial',
  'event-editor.color': 'Color',
  'event-editor.color.none': 'El del calendario',
  'event-editor.color.crimson': 'Carmesí',
  'event-editor.color.orange': 'Naranja',
  'event-editor.color.gold': 'Dorado',
  'event-editor.color.green': 'Verde',
  'event-editor.color.teal': 'Verde azulado',
  'event-editor.color.skyblue': 'Celeste',
  'event-editor.color.royalblue': 'Azul real',
  'event-editor.color.navy': 'Azul marino',
  'event-editor.color.purple': 'Morado',
  'event-editor.color.hotpink': 'Rosa',
  'event-editor.color.sienna': 'Marrón',
  'event-editor.color.gray': 'Gris',
  'event-editor.problem.date': 'Introduzca una fecha completa.',
  'event-editor.problem.time': 'Introduzca una hora completa.',
  'event-editor.problem.number': 'Introduzca un número entero, hasta 9999.',
  'event-editor.problem.end': 'El evento termina antes de empezar.',
  'event-editor.problem.until': 'La repetición termina antes de que empiece el evento.',
  'event-editor.error': 'No se ha guardado el evento.',
  'event-editor.error.too-large': 'No se ha guardado el evento: es mayor de lo que acepta este calendario.',
  'event-editor.error.changing': 'No se ha guardado el evento: no deja de cambiar en el servidor. Inténtelo de nuevo dentro de un momento.',
  'event-editor.error.forbidden': 'No se ha guardado el evento: esta cuenta no puede cambiar este calendario, o este evento.',
  'event-editor.error.unauthorized': 'No se ha guardado el evento. Inicie sesión de nuevo, y guárdelo después: sus cambios se conservan.',
  'event-editor.error.partial':
    'Las ocurrencias a partir de esta se han guardado, pero el servidor no ha confirmado que la serie anterior termine antes de ellas: algunas pueden aparecer dos veces. Guarde de nuevo para completar el cambio.',
  'event-editor.discard.question': '¿Descartar sus cambios en este evento?',
  'event-editor.conflict.heading': 'Otra persona ha cambiado este evento',
  'event-editor.conflict.nothing': 'nada',
  'event-editor.deleted.heading': 'Este evento se ha eliminado en otro lugar',
  'event-editor.gone.heading': 'Esta ocurrencia ya no existe',
  'event-editor.gone.explanation':
    'Mientras usted la editaba, alguien la ha eliminado o ha cambiado la repetición del evento. Conserve su versión como un evento aparte, o descártela.',
  'event-editor.gone.keep': 'Conservar como nuevo evento',
  'event-editor.drops.heading': 'Se perderían algunas ocurrencias',
  'event-editor.drops.explanation': `.input {$count :number}
.match $count
one {{{$count} ocurrencia se modificó por separado y no encaja en la nueva repetición. Al guardar, se elimina.}}
* {{{$count} ocurrencias se modificaron por separado y no encajan en la nueva repetición. Al guardar, se eliminan.}}`,
  'event-editor.drops.confirm': 'Guardar de todos modos',

  'alarm.at-start': 'Al inicio',
  'alarm.before-start': '{$duration} antes del inicio',
  'alarm.after-start': '{$duration} después del inicio',
  'alarm.at-end': 'Al final',
  'alarm.before-end': '{$duration} antes del final',
  'alarm.after-end': '{$duration} después del final',

  'recurrence.daily': `.input {$interval :number}
.match $interval
1 {{Cada día}}
* {{Cada {$interval} días}}`,
  'recurrence.weekly': `.input {$interval :number}
.match $interval
1 {{Cada semana}}
* {{Cada {$interval} semanas}}`,
  'recurrence.weekly-on': `.input {$interval :number}
.match $interval
1 {{Cada semana: {$days}}}
* {{Cada {$interval} semanas: {$days}}}`,
  'recurrence.monthly': `.input {$interval :number}
.match $interval
1 {{Cada mes}}
* {{Cada {$interval} meses}}`,
  'recurrence.monthly-day': `.input {$interval :number}
.match $interval
1 {{Cada mes, el día {$day :number}}}
* {{Cada {$interval} meses, el día {$day :number}}}`,
  'recurrence.monthly-last-day': `.input {$interval :number}
.match $interval
1 {{Cada mes, el último día}}
* {{Cada {$interval} meses, el último día}}`,
  'recurrence.monthly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.match $interval $ordinal
1 1 {{Cada mes, el primer {$weekday}}}
1 2 {{Cada mes, el segundo {$weekday}}}
1 3 {{Cada mes, el tercer {$weekday}}}
1 4 {{Cada mes, el cuarto {$weekday}}}
1 5 {{Cada mes, el quinto {$weekday}, cuando lo hay}}
1 -1 {{Cada mes, el último {$weekday}}}
* 1 {{Cada {$interval} meses, el primer {$weekday}}}
* 2 {{Cada {$interval} meses, el segundo {$weekday}}}
* 3 {{Cada {$interval} meses, el tercer {$weekday}}}
* 4 {{Cada {$interval} meses, el cuarto {$weekday}}}
* 5 {{Cada {$interval} meses, el quinto {$weekday}, cuando lo hay}}
* -1 {{Cada {$interval} meses, el último {$weekday}}}
* * {{Cada {$interval} meses, en {$weekday}}}`,
  'recurrence.yearly': `.input {$interval :number}
.match $interval
1 {{Cada año}}
* {{Cada {$interval} años}}`,
  'recurrence.yearly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.match $interval $ordinal
1 1 {{Cada año, el primer {$weekday} de {$month}}}
1 2 {{Cada año, el segundo {$weekday} de {$month}}}
1 3 {{Cada año, el tercer {$weekday} de {$month}}}
1 4 {{Cada año, el cuarto {$weekday} de {$month}}}
1 5 {{Cada año, el quinto {$weekday} de {$month}, cuando lo hay}}
1 -1 {{Cada año, el último {$weekday} de {$month}}}
* 1 {{Cada {$interval} años, el primer {$weekday} de {$month}}}
* 2 {{Cada {$interval} años, el segundo {$weekday} de {$month}}}
* 3 {{Cada {$interval} años, el tercer {$weekday} de {$month}}}
* 4 {{Cada {$interval} años, el cuarto {$weekday} de {$month}}}
* 5 {{Cada {$interval} años, el quinto {$weekday} de {$month}, cuando lo hay}}
* -1 {{Cada {$interval} años, el último {$weekday} de {$month}}}
* * {{Cada {$interval} años, un {$weekday} de {$month}}}`,
  'recurrence.other': 'Regla particular: sus fechas están en el calendario',
  'recurrence.until': 'Hasta el {$date}',
  'recurrence.times': `.input {$count :number}
.match $count
one {{{$count} vez}}
* {{{$count} veces}}`,

  'contacts.search': 'Buscar contactos',
  'contacts.group': 'Grupo',
  'contacts.group.all': 'Todos los contactos',
  'contacts.group.option': '{$name} ({$size :number})',
  'contacts.options': 'Opciones de presentación',
  'contacts.name-order': 'Mostrar los nombres',
  'contacts.name-order.formatted': 'Como están escritos en el contacto',
  'contacts.name-order.given-first': 'Primero el nombre',
  'contacts.name-order.family-first': 'Primero los apellidos',
  'contacts.sort-by': 'Ordenar por',
  'contacts.sort-by.family': 'Apellidos',
  'contacts.sort-by.given': 'Nombre',
  'contacts.sort-by.display': 'Nombre mostrado',
  'contacts.group-by-company': 'Agrupar por empresa',
  'contacts.back': 'Volver a la lista',
  'contacts.new': 'Nuevo contacto',
  'contacts.new.address-book': 'Libreta de direcciones del nuevo contacto',
  'contacts.edit': 'Editar',
  'contacts.delete': 'Eliminar',
  'contacts.export': 'Exportar',
  'contacts.export-list': 'Exportar estos contactos',
  'contacts.duplicates': 'Duplicados…',
  'contacts.delete.question':
    '¿Eliminar a {$name} de {$book}? El contacto se elimina en el servidor, para todos los dispositivos y programas que usan esta libreta de direcciones.',
  'contacts.delete.confirm': 'Eliminar',
  'contacts.delete.cancel': 'Conservar',
  'contacts.delete.changed': 'Entretanto alguien ha cambiado este contacto: no se ha eliminado nada. Revíselo, y elimínelo de nuevo si todavía lo desea.',
  'contacts.deleted': 'Se ha eliminado el contacto {$name}.',
  'contacts.move': 'Mover a…',
  'contacts.move.question':
    'Mover a {$name} de {$book} a otra libreta de direcciones. El contacto se mueve en el servidor, para todos los dispositivos y programas que usan estas libretas.',
  'contacts.move.target': 'Libreta de direcciones',
  'contacts.move.groups': `.input {$count :number}
.match $count
one {{Sale del grupo {$groups}, que pertenece a {$book}.}}
* {{Sale de los grupos {$groups}, que pertenecen a {$book}.}}`,
  'contacts.move.confirm': 'Mover',
  'contacts.move.cancel': 'Dejarlo aquí',
  'contacts.move.changed': 'Entretanto alguien ha cambiado este contacto: no se ha movido nada. Revíselo, y muévalo de nuevo si todavía lo desea.',
  'contacts.move.gone': 'Entretanto alguien ha eliminado este contacto: no había nada que mover.',
  'contacts.move.copied': 'El contacto {$name} se ha copiado en {$target}, pero no se ha podido quitar de {$book}: ahora está en las dos libretas de direcciones.',
  'contacts.move.refused': '{$target} ha rechazado este contacto, quizá porque ya lo contiene. No se ha movido nada.',
  'contacts.groups': 'Grupos…',
  'contacts.groups.heading': 'Grupos de {$name}',
  'contacts.groups.none': 'Todavía no hay grupos.',
  'contacts.groups.new': 'Nuevo grupo',
  'contacts.groups.save': 'Guardar',
  'contacts.groups.cancel': 'Cancelar',
  'contacts.groups.saved': 'Se han guardado los grupos de {$name}.',
  'contacts.groups.remove': 'Quitar de {$group}',
  'contacts.groups.removed': 'Se ha quitado el contacto {$name} de {$group}.',
  'contacts.gone': 'Entretanto alguien ha eliminado este contacto.',
  'contacts.moved': 'El contacto {$name} se ha movido a {$book}.',
  'contacts.moved.hidden': 'El contacto {$name} se ha movido a {$book}, que no se muestra en la lista.',
  'contacts.saved': 'Guardado.',
  'contacts.saved.merged': 'Guardado. Los cambios hechos entretanto en otro lugar se han unido a los suyos.',
  'contacts.saved.stale': 'Guardado. El contacto se volverá a leer del servidor.',
  'duplicates.question': '¿Son la misma persona?',
  'duplicates.position': 'Pareja {$at :number} de {$count :number}',
  'duplicates.reason.card': 'Copias de un mismo contacto',
  'duplicates.reason.name': 'Mismo nombre: {$text}',
  'duplicates.reason.email': 'Misma dirección de correo: {$text}',
  'duplicates.reason.phone': 'Mismo número de teléfono: {$text}',
  'duplicates.merge': 'Combinar…',
  'duplicates.distinct': 'No son la misma persona',
  'duplicates.distinct.done': 'Esta pareja no se volverá a proponer.',
  'duplicates.previous': 'Pareja anterior',
  'duplicates.next': 'Pareja siguiente',
  'duplicates.none': 'No hay dos contactos que parezcan la misma persona.',
  'duplicates.none.scope': 'Solo se examinan las libretas de direcciones que se muestran y que usted puede modificar.',
  'duplicates.set-aside': `.input {$count :number}
.match $count
one {{Se ha apartado una pareja, por ser dos personas distintas.}}
* {{Se han apartado {$count} parejas, por ser personas distintas.}}`,
  'duplicates.propose-again': 'Volver a proponer',
  'duplicates.merge.heading': 'Combinar dos contactos en uno',
  'duplicates.merge.explanation': 'Se conserva un contacto, con lo que contienen los dos. El otro se elimina en el servidor, para todos los dispositivos y programas que usan su libreta de direcciones.',
  'duplicates.merge.book': 'Libreta de direcciones del contacto que se conserva',
  'duplicates.merge.lost': 'Se pierde con el contacto eliminado, porque el otro no puede contenerlo también: {$properties}.',
  'duplicates.merge.preview': 'El contacto tal como quedará',
  'duplicates.merge.confirm': 'Combinar',
  'duplicates.merge.cancel': 'Cancelar',
  'duplicates.merged': 'Los dos contactos son ahora uno: {$name}.',
  'duplicates.changed': 'Entretanto alguien ha cambiado o eliminado uno de los dos: no se ha combinado nada. Revíselos, y vuelva a combinarlos si todavía lo desea.',
  'duplicates.both': 'El contacto combinado se ha guardado, pero el otro no se ha podido eliminar: están los dos. Vuelva a combinarlos para terminar.',
  'duplicates.both.changed': 'El contacto combinado se ha guardado, pero entretanto alguien ha cambiado el otro, que no se ha eliminado. Revise los dos, y vuelva a combinarlos.',

  'editor.heading.new': 'Nuevo contacto',
  'editor.heading.edit': 'Editar: {$name}',
  'editor.loading': 'Cargando el contacto…',
  'editor.refused.missing': 'Este contacto ya no está en la libreta de direcciones.',
  'editor.refused.read-only': 'Esta libreta de direcciones es de solo lectura.',
  'editor.refused.stale': 'Este contacto se está volviendo a leer del servidor. Inténtelo de nuevo dentro de un momento.',
  'editor.refused.unreadable': 'Este contacto no se puede leer, así que no se puede editar.',
  'editor.refused.version': 'Este contacto está en una versión de vCard que esta aplicación no edita.',
  'editor.section.name': 'Nombre',
  'editor.section.work': 'Trabajo',
  'editor.section.photo': 'Foto',
  'editor.photo.choose': 'Elegir una foto…',
  'editor.photo.replace': 'Sustituir la foto…',
  'editor.photo.remove': 'Quitar la foto',
  'editor.photo.unreadable': 'No se ha podido leer este archivo como una imagen.',
  'editor.photo.heading': 'Encuadrar la foto',
  'editor.photo.frame': 'La foto tal como se guardará',
  'editor.photo.help': 'Arrastre la imagen, o muévala con las teclas de flecha, para encuadrarla. Amplíela con el control deslizante, o con las teclas + y -.',
  'editor.photo.zoom': 'Ampliación',
  'editor.photo.use': 'Usar esta foto',
  'editor.given': 'Nombre',
  'editor.additional': 'Otros nombres',
  'editor.family': 'Apellidos',
  'editor.prefix': 'Prefijo',
  'editor.suffix': 'Sufijo',
  'editor.formatted': 'Nombre mostrado',
  'editor.formatted.hint': 'Sigue al nombre de arriba mientras no lo cambie; si queda vacío, se toma del nombre, de la organización o de la dirección de correo electrónico.',
  'editor.more-names': 'Más campos del nombre',
  'editor.nickname': 'Apodos, separados por comas',
  'editor.phonetic-given': 'Nombre, tal como se pronuncia',
  'editor.phonetic-family': 'Apellidos, tal como se pronuncian',
  'editor.organisation': 'Organización',
  'editor.department': 'Departamento',
  'editor.job-title': 'Cargo',
  'editor.role': 'Función',
  'editor.label': 'Etiqueta',
  'editor.label.none': 'Sin etiqueta',
  'editor.label.custom': 'Etiqueta personalizada…',
  'editor.label.custom-text': 'Etiqueta personalizada',
  'editor.preferred': 'Preferido',
  'editor.remove': 'Quitar',
  'editor.remove.label': 'Quitar: {$what} {$position :number}',
  'editor.value.phone': 'Número',
  'editor.value.email': 'Dirección de correo electrónico',
  'editor.value.url': 'Dirección web',
  'editor.value.messaging': 'Dirección de mensajería',
  'editor.value.related': 'Nombre',
  'editor.date.day': 'Día',
  'editor.date.month': 'Mes',
  'editor.date.year': 'Año, si se sabe',
  'editor.date.as-written': 'Escrito así: "{$value}".',
  'editor.date.incomplete': 'Indique un día y un mes. El año tiene cuatro cifras o queda vacío.',
  'editor.date.impossible': 'Ese mes no tiene ese día.',
  'editor.value.note': 'Nota',
  'editor.street': 'Calle',
  'editor.locality': 'Localidad',
  'editor.region': 'Provincia o región',
  'editor.postal-code': 'Código postal',
  'editor.country': 'País',
  'editor.categories': 'Categorías, separadas por comas',
  'editor.add.phone': 'Añadir un número de teléfono',
  'editor.add.email': 'Añadir una dirección de correo electrónico',
  'editor.add.address': 'Añadir una dirección',
  'editor.add.url': 'Añadir una dirección web',
  'editor.add.messaging': 'Añadir una dirección de mensajería',
  'editor.add.related': 'Añadir una persona relacionada',
  'editor.add.date': 'Añadir una fecha',
  'editor.save': 'Guardar',
  'editor.cancel': 'Cancelar',
  'editor.saving': 'Guardando…',
  'editor.not-fetched': 'No se ha podido cargar esta parte de la aplicación. Vuelva a cargar la página e inténtelo de nuevo.',
  'editor.error': 'No se ha guardado el contacto.',
  'editor.error.too-large': 'El contacto es mayor de lo que acepta esta libreta de direcciones.',
  'editor.error.changing': 'El contacto no deja de cambiar en el servidor. Inténtelo de nuevo dentro de un momento.',
  'editor.error.forbidden': 'Esta cuenta no puede cambiar esta libreta de direcciones.',
  'editor.error.unauthorized': 'Inicie sesión de nuevo, y guarde después: sus cambios se conservan.',
  'editor.discard.question': '¿Descartar sus cambios en este contacto?',
  'editor.discard.confirm': 'Descartar los cambios',
  'editor.discard.keep': 'Seguir editando',

  'conflict.heading': 'Otra persona ha cambiado este contacto',
  'conflict.explanation': 'Desde que empezó, estos campos se han cambiado tanto aquí como en otro lugar. Elija qué conservar en cada uno.',
  'conflict.again': 'Mientras elegía, alguien ha vuelto a cambiar estos campos. Todavía no se ha guardado nada: elija de nuevo.',
  'conflict.kept': `.input {$count :number}
.match $count
0 {{Los cambios hechos en otro lugar en los demás campos se conservan.}}
one {{Su otro cambio, y los hechos en otro lugar en los demás campos, se conservan.}}
* {{Sus otros {$count} cambios, y los hechos en otro lugar en los demás campos, se conservan.}}`,
  'conflict.field': '{$field}',
  'conflict.mine': 'Aquí: {$value}',
  'conflict.theirs': 'En otro lugar: {$value}',
  'conflict.both': 'Conservar ambos',
  'conflict.removed': 'quitado',
  'conflict.photo': 'una foto',
  'conflict.save': 'Guardar con estas elecciones',
  'conflict.cancel': 'Volver a la edición',
  'conflict.recreate.heading': 'Este contacto se ha eliminado en otro lugar',
  'conflict.recreate.explanation': 'Alguien lo ha eliminado mientras usted lo editaba. Vuelva a crearlo con sus cambios, o descártelos.',
  'conflict.recreate': 'Volver a crear',
  'conflict.discard': 'Descartar mis cambios',

  'contact-list.label': 'Contactos',
  'contact-list.loading': 'Cargando los contactos…',
  'contact-list.count': `.input {$count :number}
.match $count
one {{{$count} contacto}}
* {{{$count} contactos}}`,
  'contact-list.filtered': `.input {$total :number}
.match $total
one {{{$count :number} de {$total} contacto}}
* {{{$count :number} de {$total} contactos}}`,
  'contact-list.none': 'No hay contactos en las libretas de direcciones mostradas.',
  'contact-list.no-match': 'Ningún contacto coincide.',
  'contact-list.no-name': 'Sin nombre',
  'contact-list.unreadable': 'Contacto ilegible',
  'contact-list.no-company': 'Sin empresa',
  'contact-list.address-book': 'En {$name}',

  'contact-view.empty': 'Elija un contacto para verlo aquí.',
  'contact-view.loading': 'Cargando…',
  'contact-view.missing': 'Este contacto ya no está en las libretas de direcciones mostradas.',
  'contact-view.unreadable': 'Este contacto no se puede leer: sus datos no son una vCard válida.',
  'contact-view.photo': 'Foto de {$name}',
  'contact-view.photo.external': 'Foto guardada en otro lugar, no cargada: {$url}',
  'contact-view.photo.unsupported': 'Foto en un formato que esta aplicación no muestra.',
  'contact-view.address-book': 'Libreta de direcciones: {$name}',
  'contact-view.company': 'Empresa',
  'contact-view.phonetic': 'Se pronuncia {$name}',
  'contact-view.nicknames': 'Apodos: {$names}',
  'contact-view.preferred': 'preferido',
  'contact-view.binary': 'Datos no mostrados',
  'contact-view.map': 'Mapa',
  'contact-view.map.label': 'Mapa de {$place}',
  'contact-view.gender': 'Género',
  'contact-view.gender.M': 'Masculino',
  'contact-view.gender.F': 'Femenino',
  'contact-view.gender.O': 'Otro',
  'contact-view.gender.N': 'Ninguno o no aplicable',
  'contact-view.gender.U': 'Desconocido',
  'contact-view.section.phone': 'Teléfono',
  'contact-view.section.email': 'Correo electrónico',
  'contact-view.section.address': 'Direcciones',
  'contact-view.section.url': 'Web',
  'contact-view.section.messaging': 'Mensajería',
  'contact-view.section.related': 'Personas relacionadas',
  'contact-view.section.date': 'Fechas',
  'contact-view.section.geo': 'Ubicación',
  'contact-view.section.note': 'Notas',
  'contact-view.section.other': 'Otros',
  'contact-view.section.categories': 'Categorías',
  'contact-view.section.groups': 'Grupos',

  'label.home': 'casa',
  'label.work': 'trabajo',
  'label.mobile': 'móvil',
  'label.iphone': 'iPhone',
  'label.main': 'principal',
  'label.fax': 'fax',
  'label.home-fax': 'fax de casa',
  'label.work-fax': 'fax del trabajo',
  'label.other-fax': 'otro fax',
  'label.pager': 'buscapersonas',
  'label.voice': 'voz',
  'label.text': 'mensajes de texto',
  'label.textphone': 'teléfono de texto',
  'label.video': 'vídeo',
  'label.car': 'coche',
  'label.other': 'otro',
  'label.homepage': 'página personal',
  'label.blog': 'blog',
  'label.social': 'perfil social',
  'label.key': 'clave pública',
  'label.source': 'origen de esta ficha',
  'label.free-busy': 'disponibilidad',
  'label.calendar': 'calendario',
  'label.calendar-request': 'convocatorias de reunión',
  'label.directory': 'directorio',
  'label.contact': 'página de contacto',
  'label.school': 'escuela',
  'label.spouse': 'cónyuge',
  'label.partner': 'pareja',
  'label.child': 'hijo/a',
  'label.parent': 'madre o padre',
  'label.father': 'padre',
  'label.mother': 'madre',
  'label.sibling': 'hermano/a',
  'label.brother': 'hermano',
  'label.sister': 'hermana',
  'label.kin': 'familiar',
  'label.friend': 'amigo/a',
  'label.acquaintance': 'persona conocida',
  'label.colleague': 'colega',
  'label.neighbour': 'vecino/a',
  'label.assistant': 'asistente',
  'label.manager': 'responsable',
  'label.emergency': 'contacto de emergencia',
  'label.agent': 'agente',
  'label.birthday': 'cumpleaños',
  'label.anniversary': 'aniversario',
  'label.death': 'fecha de fallecimiento',

  'property.tel': 'teléfono',
  'property.email': 'correo electrónico',
  'property.adr': 'dirección',
  'property.url': 'página web',
  'property.impp': 'mensajería',
  'property.note': 'nota',
  'property.fn': 'nombre',
  'property.n': 'nombre',
  'property.org': 'organización',
  'property.label': 'etiqueta de dirección',
  'property.lang': 'idioma',
  'property.tz': 'zona horaria',
  'property.geo': 'posición',
  'property.kind': 'tipo',
  'property.birthplace': 'lugar de nacimiento',
  'property.deathplace': 'lugar de fallecimiento',
  'property.expertise': 'especialidad',
  'property.hobby': 'afición',
  'property.interest': 'interés',
  'property.mailer': 'programa de correo',
  'property.sound': 'sonido',
  'property.key': 'clave pública',
  'property.maiden-name': 'apellido de nacimiento',
  'property.date': 'fecha',
  'property.related': 'persona relacionada',

  'config.failed': 'Este sitio no está bien configurado, así que la aplicación no puede iniciarse.',
  'config.failed.advice': 'Avise a quien administra este sitio; los detalles siguientes le serán útiles.',
  'config.unreachable': 'No se ha podido cargar el archivo de configuración {$url}: la petición ha fallado.',
  'config.status': 'No se ha podido cargar el archivo de configuración {$url}: el servidor respondió con el estado HTTP {$status}.',
  'config.not-json': 'El archivo de configuración {$url} no es JSON válido.',
  'config.invalid': 'El archivo de configuración {$url} tiene errores:',
  'config.problem.missing': '{$path}: este ajuste es obligatorio.',
  'config.problem.unknown': '{$path}: ajuste desconocido; compruebe su ortografía.',
  'config.problem.not-object': '{$path}: se esperaba un objeto.',
  'config.problem.not-string': '{$path}: se esperaba una cadena.',
  'config.problem.empty': '{$path}: no debe estar vacío.',
  'config.problem.not-url': '{$path}: no es una URL válida.',
  'config.problem.not-http-url': '{$path}: debe ser una URL http o https.',
  'config.problem.insecure': '{$path}: debe usar https; http sin cifrar solo se admite para localhost.',
  'config.problem.credentials': '{$path}: no debe contener un nombre de usuario ni una contraseña.',
  'config.problem.mode': '{$path}: se esperaba "pinned" u "open".',
  'config.problem.servers': '{$path}: se esperaba "any", o una lista de los servidores permitidos.',
  'config.problem.not-origin': '{$path}: se esperaba la dirección de un servidor sin ruta, por ejemplo https://dav.example.org.',
  'config.problem.locale': '{$path}: no es una etiqueta de idioma válida.',
  'config.problem.time-zone': '{$path}: no es una zona horaria que este navegador conozca.',
  'config.problem.map-address': '{$path}: debe ser una URL http o https absoluta que contenga el marcador query.',
  'config.problem.map-coordinates': '{$path}: debe ser una URL http o https absoluta que contenga los marcadores latitude y longitude.',
  'config.problem.not-count': '{$path}: debe ser un número entero, 1 o más.',
};
