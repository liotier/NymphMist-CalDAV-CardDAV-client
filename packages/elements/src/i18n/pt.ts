// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Translation } from './languages.js';

/**
 * The Portuguese catalogue, in Brazilian usage, which is what the bare tag
 * "pt" means to CLDR; where one word serves both varieties, it is the one
 * chosen. Those who organise or administer are named by what they do ("quem
 * organiza"), without a gender. No space precedes a mark (R-UX-24).
 *
 * The days of the week have a gender: "sábado" and "domingo" are masculine,
 * the others feminine.
 */
export const pt: Translation = {
  'common.details': 'Detalhes',
  'common.working': 'Operação em andamento…',
  'common.undo': 'Desfazer',
  'common.undone': 'A alteração foi desfeita.',
  'common.undo.changed': 'Enquanto isso outra alteração foi feita em outro lugar: nada foi desfeito.',
  'common.undo.partly': 'Nem tudo foi desfeito: enquanto isso uma parte foi alterada em outro lugar, e ficou como está.',
  'source-link.label': 'Código-fonte',
  'accessibility-link.label': 'Acessibilidade',

  'shell.signed-in-as': 'Conta: {$user}',
  'shell.signed-in-as-on': 'Conta: {$user}, em {$server}',
  'shell.sign-out': 'Sair',
  'shell.sections': 'Seções',
  'shell.section.calendar': 'Calendário',
  'shell.section.contacts': 'Contatos',
  'shell.preferences': 'Preferências…',
  'shell.shortcuts': 'Atalhos de teclado…',
  'shell.forget': 'Apagar os dados deste navegador',
  'shell.forget.hint':
    'Apaga os calendários e os contatos guardados neste navegador, e encerra a sessão em todas as abas desta aplicação. Recomendado em um computador compartilhado.',
  'shell.forget.done': 'Os dados guardados neste navegador foram apagados.',
  'shell.forget.failed': 'Não foi possível apagar os dados guardados neste navegador.',
  'shell.failed': 'A aplicação não pôde iniciar.',
  'shell.failed.advice': 'Recarregue a página; se o problema persistir, avise quem administra este site.',

  'sign-in.heading': 'Entrar',
  'sign-in.username': 'Nome de usuário',
  'sign-in.password': 'Senha',
  'sign-in.advanced': 'Opções avançadas',
  'sign-in.start-url': 'Endereço da sua conta ou de uma coleção',
  'sign-in.start-url.hint': 'Necessário apenas se nenhum serviço for encontrado: o endereço informado por quem administra o servidor, por exemplo /dav/alice/.',
  'sign-in.submit': 'Entrar',
  'sign-in.progress': 'Entrando…',
  'sign-in.colon': 'Um nome de usuário não pode conter dois-pontos (:).',
  'sign-in.start-url.invalid': 'Este endereço não está no servidor desta aplicação, {$origin}.',
  'sign-in.server': 'Servidor ou endereço de e-mail',
  'sign-in.server.hint': 'Por exemplo, dav.example.org. Seu nome de usuário e sua senha são enviados somente a este servidor.',
  'sign-in.server.hint.listed': 'Um destes: {$servers}. Seu nome de usuário e sua senha são enviados somente a este servidor.',
  'sign-in.server.invalid': 'Não é o endereço de um servidor, nem um endereço de e-mail.',
  'sign-in.server.insecure': 'O endereço deve começar com https: uma senha nunca é enviada sem criptografia.',
  'sign-in.server.not-allowed': 'Esta aplicação não pode ser usada com este servidor.',
  'sign-in.server.moved': 'Este servidor informa que seus calendários e contatos estão em outro, {$server}. Seu nome de usuário e sua senha não foram enviados para lá.',
  'sign-in.server.moved.advice': 'Continue somente se você conhece esse servidor.',
  'sign-in.server.moved.continue': 'Continuar com {$server}',

  'reauth.heading': 'Entrar novamente',
  'reauth.explanation': 'O servidor não aceita mais a sua senha. Digite-a novamente para continuar; nada do que está na tela se perde.',
  'reauth.submit': 'Continuar',
  'reauth.progress': 'Verificando…',

  'diagnosis.unauthorized': 'Nome de usuário ou senha incorretos.',
  'diagnosis.unauthorized.advice': 'Verifique os dois e tente novamente.',
  'diagnosis.forbidden': 'Esta conta não tem autorização para usar este servidor.',
  'diagnosis.forbidden.advice': 'Peça a autorização a quem administra o servidor.',
  'diagnosis.forbidden.explanation': 'O servidor respondeu 403 Forbidden: verifique os direitos da conta no servidor.',
  'diagnosis.cors': 'O servidor está acessível, mas recusa as requisições desta aplicação.',
  'diagnosis.cors.advice': 'Avise quem administra este site.',
  'diagnosis.cors.advice.open': 'É preciso que quem administra esse servidor o permita.',
  'diagnosis.cors.explanation':
    'O navegador bloqueou a resposta: o servidor DAV deve enviar cabeçalhos CORS que admitam a origem desta aplicação (especificação, seção 8.3).',
  'diagnosis.network': 'Não foi possível acessar o servidor.',
  'diagnosis.network.advice': 'Verifique a sua conexão de rede e tente novamente.',
  'diagnosis.network.advice.open': 'Verifique o endereço e a sua conexão de rede, e tente novamente.',
  'diagnosis.network.explanation': 'Um problema de rede, de DNS ou de certificado: os navegadores não os distinguem.',
  'diagnosis.timeout': 'O servidor não respondeu a tempo.',
  'diagnosis.timeout.advice': 'Tente novamente daqui a pouco.',
  'diagnosis.timeout.explanation': 'A requisição foi abandonada ao fim do seu prazo.',
  'diagnosis.no-service': 'Nenhum serviço de calendários ou de contatos foi encontrado neste endereço.',
  'diagnosis.no-service.advice': 'Avise quem administra este site, ou informe o endereço da sua conta em "Opções avançadas".',
  'diagnosis.no-service.advice.open': 'Verifique o endereço, ou digite o endereço completo da sua conta, tal como informado por quem administra esse servidor.',
  'diagnosis.no-service.explanation': 'Nenhum principal foi encontrado: o servidor respondeu 404 ou 405, ou um multistatus sem current-user-principal.',
  'diagnosis.unexpected': 'O servidor respondeu de forma inesperada.',
  'diagnosis.unexpected.advice': 'Avise quem administra este site.',
  'diagnosis.unexpected.explanation': 'A resposta não é XML, ou não é o multistatus exigido pelo WebDAV.',
  'diagnosis.server-error': 'O servidor falhou ao responder.',
  'diagnosis.server-error.advice': 'Tente novamente mais tarde; se o problema persistir, avise quem administra este site.',
  'diagnosis.server-error.explanation': 'O servidor respondeu com um status 5xx.',
  'diagnosis.refused': 'Este endereço não é permitido.',
  'diagnosis.refused.advice': 'As requisições só podem ir para o servidor desta aplicação, por HTTPS.',
  'diagnosis.refused.explanation': 'A requisição foi recusada antes de ser enviada.',
  'diagnosis.moved': 'O servidor encaminha esta aplicação para outro endereço.',
  'diagnosis.moved.advice': 'Avise quem administra este site.',
  'diagnosis.moved.explanation':
    'A requisição foi redirecionada para outra origem, aonde as credenciais não a seguem: a base DAV deve ser o endereço que responde.',
  'diagnosis.policy': 'Esta aplicação não está configurada para acessar este servidor.',
  'diagnosis.policy.advice': 'Avise quem administra este site.',
  'diagnosis.policy.explanation':
    'O navegador bloqueou a requisição: a diretiva connect-src do cabeçalho Content-Security-Policy deste site deve incluir a origem do servidor DAV (especificação, seção 8.3).',
  'diagnosis.storage': 'Este navegador não conseguiu usar os dados que guarda para esta aplicação.',
  'diagnosis.storage.advice': 'Recarregue a página; se o problema persistir, libere espaço neste dispositivo.',
  'diagnosis.storage.explanation': 'O banco de dados local (IndexedDB) não pode ser usado: está cheio, foi apagado ou não é permitido aqui.',
  'diagnosis.not-loaded': 'Não foi possível carregar esta parte da aplicação.',
  'diagnosis.not-loaded.advice': 'Recarregue a página e tente de novo.',
  'diagnosis.not-loaded.explanation': 'Um dos seus arquivos não chegou: a rede falhou, ou o site foi atualizado depois que esta página foi aberta.',
  'diagnosis.signed-out': 'A sua sessão está encerrada.',
  'diagnosis.signed-out.advice': 'Entre e tente de novo.',
  'diagnosis.other': 'Ocorreu um erro inesperado.',
  'diagnosis.other.advice': 'Tente novamente; se o problema persistir, avise quem administra este site.',
  'diagnosis.other.explanation': 'Um erro que a aplicação não classifica; as linhas a seguir ajudam a relatar a falha.',
  'detail.request': 'Requisição: {$method} {$url}',
  'detail.status': 'Status HTTP: {$status}',
  'detail.content-type': 'Tipo de conteúdo: {$type}',
  'detail.error': 'Erro: {$kind}, {$message}',
  'detail.address': 'O endereço acima pode conter o seu nome de usuário: retire-o antes de enviar estas linhas a alguém.',

  'collections.heading': 'Seus calendários e catálogos de endereços',
  'collections.address-books': 'Catálogos de endereços',
  'collections.calendars': 'Calendários',
  'collections.other-calendars': 'Calendários sem eventos',
  'collections.other-calendars.hint': 'Estes calendários contêm apenas tarefas ou entradas de diário, que esta aplicação não mostra.',
  'collections.read-only': '(somente leitura)',
  'collections.busy-only': '(apenas horários ocupados)',
  'collections.busy-times.refused': 'O servidor já não indica quando esta pessoa está ocupada. Talvez tenha deixado de o partilhar.',
  'collections.busy-times.failed': 'O servidor não conseguiu indicar quando esta pessoa está ocupada.',
  'collections.choose': 'Escolha os calendários e os catálogos de endereços a mostrar. Você pode mudar isso a qualquer momento.',
  'collections.none': 'Esta conta ainda não tem calendários nem catálogos de endereços.',
  'collections.none.advice': 'Crie-os com outra aplicação, ou consulte quem cuida do servidor.',
  'collections.none.create': 'Crie um abaixo.',
  'collections.empty.addressbook': 'Ainda não há catálogo de endereços.',
  'collections.empty.calendar': 'Ainda não há calendário.',
  'collections.new.addressbook': 'Novo catálogo de endereços…',
  'collections.new.calendar': 'Novo calendário…',
  'collections.edit.label.addressbook': 'Editar o catálogo de endereços {$name}',
  'collections.edit.label.calendar': 'Editar o calendário {$name}',
  'collections.dialog.new.addressbook': 'Novo catálogo de endereços',
  'collections.dialog.new.calendar': 'Novo calendário',
  'collections.dialog.edit.addressbook': 'Editar o catálogo de endereços {$name}',
  'collections.dialog.edit.calendar': 'Editar o calendário {$name}',
  'collections.name': 'Nome',
  'collections.name.taken.addressbook': 'Outro catálogo de endereços já tem este nome.',
  'collections.name.taken.calendar': 'Outro calendário já tem este nome.',
  'collections.color': 'Cor',
  'collections.no-color': 'Sem cor',
  'collections.create': 'Criar',
  'collections.save': 'Salvar',
  'collections.cancel': 'Cancelar',
  'collections.delete.addressbook': 'Excluir este catálogo de endereços…',
  'collections.delete.calendar': 'Excluir este calendário…',
  'collections.delete.question.addressbook': `.input {$count :number}
.match $count
0 {{Excluir o catálogo de endereços {$name}? Ele não contém contatos.}}
one {{Excluir o catálogo de endereços {$name} e o seu contato?}}
* {{Excluir o catálogo de endereços {$name} e os seus {$count} contatos?}}`,
  'collections.delete.question.calendar': `.input {$count :number}
.match $count
0 {{Excluir o calendário {$name}? Ele não contém eventos.}}
one {{Excluir o calendário {$name} e o seu evento?}}
* {{Excluir o calendário {$name} e os seus {$count} eventos?}}`,
  'collections.delete.unseen': 'Ele também contém itens que esta aplicação não mostra:',
  'collections.delete.unseen.none': 'Ele não contém tarefas nem entradas de diário.',
  'collections.delete.unseen.tasks': `.input {$count :number}
.match $count
one {{{$count} tarefa}}
* {{{$count} tarefas}}`,
  'collections.delete.unseen.journals': `.input {$count :number}
.match $count
one {{{$count} entrada de diário}}
* {{{$count} entradas de diário}}`,
  'collections.delete.unseen.confirm': 'Excluí-los também',
  'collections.delete.scheduling.yes':
    'Se os eventos dele têm outros participantes, o próprio servidor os avisa: quem foi convidado, de que o evento foi cancelado; quem convidou, de que o convite foi recusado.',
  'collections.delete.scheduling.maybe':
    'Se os eventos dele têm outros participantes, é possível que o próprio servidor os avise: quem foi convidado, de que o evento foi cancelado; quem convidou, de que o convite foi recusado.',
  'collections.delete.warning': 'A exclusão ocorre no servidor, para todos os dispositivos e programas que o usam. Não é possível desfazê-la.',
  'collections.delete.changed.addressbook': 'Enquanto isso o catálogo de endereços mudou: nada foi excluído.',
  'collections.delete.changed.calendar': 'Enquanto isso o calendário mudou: nada foi excluído.',
  'collections.delete.confirm.addressbook': 'Excluir o catálogo de endereços',
  'collections.delete.confirm.calendar': 'Excluir o calendário',
  'collections.delete.keep': 'Manter',
  'collections.working': 'Operação em andamento…',
  'collections.error': 'Nada foi alterado.',
  'collections.created.addressbook': 'O catálogo de endereços {$name} foi criado.',
  'collections.created.calendar': 'O calendário {$name} foi criado.',
  'collections.updated.addressbook': 'O catálogo de endereços {$name} foi salvo.',
  'collections.updated.calendar': 'O calendário {$name} foi salvo.',
  'collections.color-refused.addressbook': 'O servidor não guarda cores para os catálogos de endereços: este não tem nenhuma.',
  'collections.color-refused.calendar': 'O servidor não guarda cores para os calendários: este não tem nenhuma.',
  'collections.deleted.addressbook': 'O catálogo de endereços {$name} foi excluído.',
  'collections.deleted.calendar': 'O calendário {$name} foi excluído.',
  'collections.delete.conflict': 'O servidor se recusa a excluir {$name}, talvez porque outras pessoas tenham acesso. Remova primeiro esse acesso.',
  'collections.import': 'Importar…',
  'collections.import.hint': 'Adicionar os eventos ou os contatos de um arquivo a um calendário ou a um catálogo de endereços',
  'collections.export': 'Exportar…',
  'collections.export.hint': 'Salvar um calendário ou um catálogo de endereços inteiro em um arquivo',

  'import.heading': 'Importar de um arquivo',
  'import.heading.named': 'Importar de {$name}',
  'import.drop': 'Solte o arquivo para importá-lo',
  'import.drop.several': 'Um arquivo por vez',
  'import.intro': 'Eventos de um arquivo .ics, ou contatos de um arquivo .vcf. Você vê o que ele contém antes que qualquer coisa seja gravada.',
  'import.file': 'Arquivo',
  'import.cancel': 'Cancelar',
  'import.close': 'Fechar',
  'import.other-file': 'Escolher outro arquivo',
  'import.reading': 'Lendo {$name}…',
  'import.error.nothing': 'Este arquivo não contém eventos nem contatos: {$name}.',
  'import.error.too-large': 'Arquivos de no máximo {$megabytes :number} MB podem ser importados aqui, e {$name} é maior.',
  'import.error.too-many': 'No máximo {$items :number} eventos ou contatos podem ser importados de uma vez, e {$name} contém mais.',
  'import.error.failed': 'Não foi possível ler este arquivo: {$name}.',
  'import.error.encoding': 'Salve {$name} novamente em UTF-8, com o programa de onde ele vem ou com um editor de texto, e importe-o em seguida.',
  'import.encoding':
    'O arquivo não informa como as suas letras estão codificadas, e elas não estão em UTF-8 como deveriam. Lido como a maioria dos arquivos da Europa Ocidental (Windows-1252), ele diz:',
  'import.encoding.question': 'Está legível?',
  'import.encoding.yes': 'Sim, continuar',
  'import.encoding.no': 'Não',
  'import.count.calendar': `.input {$count :number}
.match $count
one {{O arquivo contém {$count} evento.}}
* {{O arquivo contém {$count} eventos.}}`,
  'import.count.addressbook': `.input {$count :number}
.match $count
one {{O arquivo contém {$count} contato.}}
* {{O arquivo contém {$count} contatos.}}`,
  'import.target': 'Importar em',
  'import.no-target.calendar': 'Não é possível gravar em nenhum dos calendários mostrados. Mostre ou crie um, e importe o arquivo em seguida.',
  'import.no-target.addressbook': 'Não é possível gravar em nenhum dos catálogos de endereços mostrados. Mostre ou crie um, e importe o arquivo em seguida.',
  'import.comparing': 'Comparando com {$name}…',
  'import.compare.failed': 'Não foi possível comparar o arquivo com {$name}: nada pode ser importado ali.',
  'import.new': `.input {$count :number}
.match $count
one {{{$count} é novo.}}
* {{{$count} são novos.}}`,
  'import.same': `.input {$count :number}
.match $count
one {{{$count} já está lá, e é igual.}}
* {{{$count} já estão lá, e são iguais.}}`,
  'import.differing': `.input {$count :number}
.match $count
one {{{$count} já está lá, e é diferente.}}
* {{{$count} já estão lá, e são diferentes.}}`,
  'import.policy': 'Os que são diferentes',
  'import.policy.skip': 'Deixá-los como estão no servidor',
  'import.policy.update': 'Substituí-los pelos do arquivo',
  'import.policy.copy': 'Importar os do arquivo ao lado deles, como cópias',
  'import.older': `.input {$count :number}
.match $count
one {{{$count} deles é mais antigo no arquivo do que no servidor.}}
* {{{$count} deles são mais antigos no arquivo do que no servidor.}}`,
  'import.kept': `.input {$count :number}
.match $count
one {{{$count} deles contém também uma tarefa ou uma entrada de diário, ou não pode ser lido, e nunca é substituído.}}
* {{{$count} deles contêm também uma tarefa ou uma entrada de diário, ou não podem ser lidos, e nunca são substituídos.}}`,
  'import.notify': 'Outras pessoas',
  'import.notify.attendees': `.input {$count :number}
.match $count
one {{{$count} evento é uma reunião que você organiza.}}
* {{{$count} eventos são reuniões que você organiza.}}`,
  'import.notify.organizer': `.input {$count :number}
.match $count
one {{{$count} evento é um convite que você já respondeu.}}
* {{{$count} eventos são convites que você já respondeu.}}`,
  'import.notify.yes': 'O próprio servidor escreve às pessoas: ele enviaria novamente os seus convites e as suas respostas.',
  'import.notify.maybe': 'É possível que o próprio servidor escreva às pessoas: ele enviaria novamente os seus convites e as suas respostas.',
  'import.notify.option': 'Permitir que o servidor escreva a elas',
  'import.notify.hint': 'Caso contrário ele não avisa ninguém, nem agora nem quando você alterar estes eventos mais tarde.',
  'import.list': 'O que o arquivo contém',
  'import.list.title.calendar': 'Evento',
  'import.list.title.addressbook': 'Contato',
  'import.list.when': 'Quando',
  'import.list.outcome': 'Importação',
  'import.outcome.new': 'Novo',
  'import.outcome.same': 'Já está lá',
  'import.outcome.skip': 'Deixado como no servidor',
  'import.outcome.update': 'Substituído',
  'import.outcome.older': 'Substituído por uma versão mais antiga',
  'import.outcome.copy': 'Copiado',
  'import.outcome.kept': 'Nunca substituído',
  'import.more': 'Mostrar mais (restam {$count :number})',
  'import.skipped': `.input {$count :number}
.match $count
one {{{$count} item do arquivo é deixado de fora}}
* {{{$count} itens do arquivo são deixados de fora}}`,
  'import.skipped.line': 'Linha',
  'import.skipped.title': 'Item',
  'import.skipped.reason': 'Motivo',
  'import.skip.task': 'Uma tarefa: somente eventos são importados',
  'import.skip.journal': 'Uma entrada de diário: somente eventos são importados',
  'import.skip.other': 'Nem um evento nem um contato',
  'import.skip.unreadable': 'Não pode ser lido',
  'import.skip.incomplete.calendar': 'Não diz quando começa',
  'import.skip.incomplete.addressbook': 'Não diz o nome de ninguém',
  'import.skip.message': 'Uma resposta ou um cancelamento, não um evento',
  'import.skip.old-format': 'Está em vCalendar 1.0, um formato obsoleto',
  'import.skip.repeated': 'O arquivo contém uma versão posterior',
  'import.submit.calendar': `.input {$count :number}
.match $count
0 {{Nada a importar}}
one {{Importar {$count} evento}}
* {{Importar {$count} eventos}}`,
  'import.submit.addressbook': `.input {$count :number}
.match $count
0 {{Nada a importar}}
one {{Importar {$count} contato}}
* {{Importar {$count} contatos}}`,
  'import.writing': 'Importando em {$name}…',
  'common.progress': '{$done :number} de {$total :number}',
  'common.stop': 'Parar',
  'common.stopping': 'Parando…',
  'import.report.created.calendar': `.input {$count :number}
.match $count
0 {{Nenhum evento novo foi importado em {$name}.}}
one {{{$count} evento novo foi importado em {$name}.}}
* {{{$count} eventos novos foram importados em {$name}.}}`,
  'import.report.created.addressbook': `.input {$count :number}
.match $count
0 {{Nenhum contato novo foi importado em {$name}.}}
one {{{$count} contato novo foi importado em {$name}.}}
* {{{$count} contatos novos foram importados em {$name}.}}`,
  'import.report.updated': `.input {$count :number}
.match $count
one {{{$count} foi substituído.}}
* {{{$count} foram substituídos.}}`,
  'import.report.failed': `.input {$count :number}
.match $count
one {{{$count} não pôde ser importado.}}
* {{{$count} não puderam ser importados.}}`,
  'import.report.left': `.input {$count :number}
.match $count
one {{{$count} não foi tentado. Importe o mesmo arquivo novamente para continuar: o que já está lá é reconhecido.}}
* {{{$count} não foram tentados. Importe o mesmo arquivo novamente para continuar: o que já está lá é reconhecido.}}`,
  'import.ended.aborted': 'Você parou a importação.',
  'import.ended.busy': 'O servidor não aceita mais nada por enquanto.',
  'import.ended.full': 'O servidor não tem mais espaço para esta conta.',
  'import.failure.answer': 'Resposta',
  'import.failure.changed': 'Enquanto isso mudou no servidor, e fica lá como está',
  'import.failure.too-large': 'É maior do que o servidor aceita',
  'import.failure.refused': 'O servidor o recusou',
  'import.failure.failed': 'O servidor falhou',

  'export.heading': 'Exportar para um arquivo',
  'export.intro': 'Um calendário vira um arquivo .ics e um catálogo de endereços um arquivo .vcf, com tudo o que contêm.',
  'export.which': 'Calendário ou catálogo de endereços',
  'export.save': 'Salvar o arquivo',
  'export.cancel': 'Cancelar',
  'export.empty': 'Não há nada a exportar em {$name}.',
  'export.unreadable': 'Nada foi exportado: o que o servidor contém não pode ser lido.',
  'export.done': 'Exportado para {$file}.',
  'export.left': `.input {$count :number}
.match $count
one {{Exportado para {$file}, sem {$count} item que não pode ser lido.}}
* {{Exportado para {$file}, sem {$count} itens que não podem ser lidos.}}`,

  'preferences.heading': 'Preferências',
  'preferences.language': 'Idioma',
  'preferences.language.default': 'Padrão ({$language})',
  'preferences.refresh': 'Atualizar os calendários e os contatos',
  'preferences.refresh.every': `.input {$minutes :number}
.match $minutes
1 {{A cada minuto}}
60 {{A cada hora}}
* {{A cada {$minutes} minutos}}`,
  'preferences.refresh.never': 'Somente quando eu pedir',
  'preferences.shortcuts': 'Teclas isoladas como atalhos',
  'preferences.shortcuts.hint': 'Desative-as se você dita ao computador, ou se costuma apertar uma tecla por engano. A lista está no menu da sua conta.',
  'preferences.reminders': 'Lembretes dos eventos',
  'preferences.reminders.page': 'Nesta página',
  'preferences.reminders.system': 'Nesta página, e como notificações do sistema',
  'preferences.reminders.none': 'Nenhum',
  'preferences.reminders.hint': 'Os lembretes são mostrados enquanto esta aplicação está aberta.',
  'preferences.reminders.ask': 'Este navegador pede a sua autorização antes de mostrar notificações.',
  'preferences.reminders.allow': 'Permitir as notificações…',
  'preferences.reminders.denied':
    'Este navegador não permite que este site mostre notificações: os lembretes são mostrados somente nesta página. Talvez você possa mudar isso nas configurações dele.',
  'preferences.reminders.unsupported': 'Este navegador não pode mostrar notificações deste site: os lembretes são mostrados somente nesta página.',
  'preferences.address': 'O seu endereço de e-mail',
  'preferences.address.hint': 'É por ele que os convites para os seus eventos identificam você. O seu servidor não o informa; ele é guardado com as suas preferências.',
  'preferences.address.invalid': 'Isto não é um endereço de e-mail: não é guardado.',
  'preferences.kept.server':
    'Seu servidor guarda estas preferências, as opções de exibição do calendário e dos contatos, e a escolha das coleções mostradas: você as encontra em qualquer navegador em que entrar.',
  'preferences.kept.pending':
    'As últimas alterações ainda não puderam ser gravadas no seu servidor. Este navegador as guarda, e as gravará lá mais tarde.',
  'preferences.kept.browser': 'Seu servidor não guarda preferências. Elas ficam neste navegador, e se perdem com os dados dele.',
  'preferences.close': 'Fechar',
  'shortcuts.heading': 'Atalhos de teclado',
  'shortcuts.key': 'Tecla',
  'shortcuts.key.delete': 'Delete',
  'shortcuts.key.ctrl': 'Ctrl',
  'shortcuts.key.enter': 'Enter',
  'shortcuts.key.escape': 'Esc',
  'shortcuts.next': 'Próximo contato',
  'shortcuts.previous': 'Contato anterior',
  'shortcuts.on': 'Uma única tecla faz o que faz o botão com esse nome, enquanto você não estiver escrevendo em um campo ou formulário. As preferências desativam esses atalhos.',
  'shortcuts.off': 'Esses atalhos estão desativados. As preferências os ativam.',
  'shortcuts.tip': '{$label} ({$key})',
  'shortcuts.tip.key': 'Atalho: {$key}',

  'reminders.heading': 'Lembretes',
  'reminders.news': 'Lembrete: {$title}, {$when}',
  'reminders.now': 'agora',
  'reminders.show': 'Mostrar',
  'reminders.show.label': 'Mostrar {$title}',
  'reminders.dismiss': 'Dispensar',
  'reminders.dismiss.label': 'Dispensar o lembrete de {$title}',
  'reminders.dismiss.all': 'Dispensar todos',

  'sync.refresh': 'Atualizar',
  'sync.refresh.hint': 'Perguntar ao servidor o que mudou',
  'sync.progress': 'Atualizando…',
  'sync.failed': 'A última atualização falhou.',
  'sync.failed.some': 'Não atualizado: {$names}. O resto está atualizado.',
  'sync.offline': 'Este navegador está sem conexão.',
  'sync.offline.advice': 'Você pode ler o que ele guarda. As alterações não podem ser salvas até que a conexão volte.',
  'sync.as-of': 'Última atualização bem-sucedida: {$time}.',

  'calendar.label': 'Eventos',
  'calendar.side': 'Data e calendários',
  'calendar.picker': 'Escolher uma data',
  'calendar.untitled': 'Sem título',
  'calendar.all-day': 'Dia inteiro',
  'calendar.timed': 'Por hora',
  'calendar.time': 'Hora',
  'calendar.empty': 'Nenhum evento nestes dias.',
  'calendar.previous-month': 'Mês anterior',
  'calendar.next-month': 'Próximo mês',
  'calendar.more': 'mais {$count :number}',
  'calendar.count': `.input {$count :number}
.match $count
one {{{$count} evento}}
* {{{$count} eventos}}`,
  'calendar.place.keys': 'Alt e as teclas de seta o movem; Alt, Shift e as teclas de seta mudam o seu fim',
  'calendar.place.confirm': 'Enter para confirmar, Esc para cancelar',
  'calendar.place.cancelled': 'Não foi movido',
  'calendar.place.fixed': 'Este evento não pode ser movido',
  'calendar.earlier': 'Anterior',
  'calendar.later': 'Próximo',
  'calendar.today': 'Hoje',
  'calendar.move': 'Datas',
  'calendar.view': 'Visualização',
  'calendar.view.month': 'Mês',
  'calendar.view.weeks': 'Semanas',
  'calendar.view.week': 'Semana',
  'calendar.view.day': 'Dia',
  'calendar.view.agenda': 'Agenda',
  'calendar.loading': 'Carregando os eventos…',
  'calendar.search': 'Buscar eventos',
  'calendar.search.found': `.input {$count :number}
.match $count
0 {{Nenhum evento encontrado}}
one {{{$count} evento encontrado}}
* {{{$count} eventos encontrados}}`,
  'calendar.search.none': 'Nenhum evento dos calendários mostrados contém todas estas palavras.',
  'calendar.search.coming': 'Futuros',
  'calendar.search.past': 'Passados',
  'calendar.search.more': 'Mostrar mais (restam {$count :number})',
  'calendar.search.back': 'Voltar ao calendário',
  'calendar.search.export': 'Exportar estes eventos',
  'calendar.search.export.hint': 'Salvar os eventos encontrados em um arquivo',
  'calendar.search.show': 'Mostrar no calendário',
  'calendar.unreadable': `.input {$count :number}
.match $count
one {{{$count} evento de {$name} não pode ser lido, e não é mostrado.}}
* {{{$count} eventos de {$name} não podem ser lidos, e não são mostrados.}}`,
  'calendar.zone': 'Horários no fuso {$zone}',
  'calendar.options': 'Opções de exibição',
  'calendar.option.zone': 'Fuso horário',
  'calendar.option.zone.default': 'Padrão ({$zone})',
  'calendar.option.weeks': 'Semanas mostradas na visualização de várias semanas',
  'calendar.option.first-day': 'Primeiro dia da semana',
  'calendar.option.as-region': 'Conforme a sua região ({$value})',
  'calendar.option.weekend': 'Fim de semana',
  'calendar.option.hours': 'Horário de trabalho',
  'calendar.option.hours.from': 'Das',
  'calendar.option.hours.to': 'Às',
  'calendar.option.clock': 'Relógio',
  'calendar.option.background': 'Calendários em segundo plano',
  'calendar.option.background.hint': 'Os eventos deles são mais claros, cedem o lugar quando um dia está cheio, e não têm lembretes.',
  'calendar.option.clock.h12': '12 horas',
  'calendar.option.clock.h23': '24 horas',
  'calendar.note.repeats': 'se repete',
  'calendar.note.tentative': 'provisório',
  'calendar.note.cancelled': 'cancelado',
  'calendar.note.declined': 'você recusou',
  'calendar.note.perhaps': 'talvez você vá',
  'calendar.note.unanswered': 'espera a sua resposta',
  'calendar.note.free': 'deixa o horário livre',
  'calendar.birthdays': 'Aniversários',
  'calendar.birthday': '{$name} ({$age :number})',
  'calendar.issue.unknown-zone': 'O fuso horário dele é desconhecido: a hora mostrada pode estar errada.',
  'calendar.issue.rule': 'Não foi possível ler a repetição dele: somente a primeira data é mostrada.',
  'calendar.issue.incomplete': 'Ele se repete vezes demais: algumas das suas datas não são mostradas.',
  'calendar.issue.end': 'Não foi possível ler o fim dele: somente o início é mostrado.',
  'calendar.issue.same-uid': 'Outros eventos com o mesmo identificador não são mostrados.',

  'event-view.loading': 'Carregando…',
  'event-view.missing': 'Este evento mudou ou foi excluído. Feche esta janela para ver o calendário como está agora.',
  'event-view.close': 'Fechar',
  'event-view.when': 'Quando',
  'event-view.own-zone': 'Informado no fuso horário {$zone}',
  'event-view.repeats': 'Repete-se',
  'event-view.calendar': 'Calendário',
  'event-view.status': 'Situação',
  'event-view.location': 'Local',
  'event-view.conference': 'Conferência',
  'event-view.url': 'Web',
  'event-view.organizer': 'Quem organiza',
  'event-view.attendees': 'Participantes',
  'event-view.attendee': '{$name}: {$answer}',
  'event-view.attendee.optional': '{$name} (opcional): {$answer}',
  'event-view.add-contact': 'Adicionar {$name} aos contatos',
  'event-view.attendee.unreached': 'O servidor não conseguiu entregar o convite.',
  'event-view.unsent': 'O seu servidor não escreve a ninguém: as pessoas convidadas ficam sabendo deste evento, e das suas alterações, por você. Anexe o convite a uma mensagem: quem a receber abrirá o arquivo anexado para adicionar o evento a um calendário.',
  'event-view.unsent.save': 'Salvar o convite',
  'event-view.unsent.write': 'Escrever a todos',
  'event-view.answer.accepted': 'aceitou',
  'event-view.answer.declined': 'recusou',
  'event-view.answer.tentative': 'talvez',
  'event-view.answer.delegated': 'delegou a outra pessoa',
  'event-view.answer.none': 'ainda sem resposta',
  'event-view.alarms': 'Lembretes',
  'event-view.description': 'Descrição',
  'event-view.attachments': 'Anexos',
  'event-view.attachment.inside': '{$name}, contido no evento',
  'event-view.attachment.unnamed': 'Um arquivo contido no evento',
  'event-view.categories': 'Categorias',
  'event-view.private': 'Marcado como particular',
  'event-view.confidential': 'Marcado como confidencial',

  'event.new': 'Novo evento',
  'event.edit': 'Editar',
  'event.duplicate': 'Duplicar',
  'event.move': 'Mover para…',
  'event.move.hint': 'Mover este evento para outro calendário',
  'event.delete': 'Excluir',
  'event.export': 'Exportar',
  'event.export.hint': 'Salvar este evento em um arquivo',
  'event.actions': 'O que fazer com este evento',
  'event.card.back': 'Voltar ao evento',
  'event.card.open': 'Abrir em Contatos',
  'event.back': 'Voltar',
  'event.scope.this': 'Somente esta ocorrência',
  'event.scope.following': 'Esta ocorrência e as seguintes',
  'event.scope.all': 'Todas as ocorrências',
  'event.edit.question': '{$name} se repete. O que você quer editar?',
  'event.duplicate.question': '{$name} se repete. O que você quer duplicar?',
  'event.duplicate.this': 'Somente esta ocorrência',
  'event.duplicate.all': 'A série inteira',
  'event.delete.question': 'Excluir {$name} de {$calendar}? A exclusão ocorre no servidor, para todos os dispositivos e programas que usam este calendário.',
  'event.delete.which': 'O que excluir',
  'event.delete.confirm': 'Excluir',
  'event.delete.cancel': 'Manter',
  'event.delete.reply': 'Informar a quem organiza, {$people}, que você recusa o convite',
  'event.delete.changed': 'Enquanto isso este evento foi alterado em outro lugar: nada foi excluído. Veja-o, e exclua-o novamente se ainda quiser.',
  'event.deleted': 'O evento {$name} foi excluído.',
  'event.deleted.this': 'Uma ocorrência de {$name} foi excluída.',
  'event.deleted.following': 'O evento {$name} foi excluído a partir daquela ocorrência.',
  'event.move.question':
    'Mover {$name} de {$calendar} para outro calendário. A mudança ocorre no servidor, para todos os dispositivos e programas que usam estes calendários.',
  'event.move.all': 'Ele se repete: todas as suas ocorrências são movidas.',
  'event.move.target': 'Calendário',
  'event.move.confirm': 'Mover',
  'event.move.cancel': 'Deixar aqui',
  'event.move.changed': 'Enquanto isso este evento foi alterado em outro lugar: nada foi movido. Veja-o, e mova-o novamente se ainda quiser.',
  'event.move.gone': 'Enquanto isso este evento foi excluído em outro lugar: não havia nada a mover.',
  'event.move.copied': 'O evento {$name} foi copiado para {$target}, mas não pôde ser retirado de {$calendar}: ele está agora nos dois calendários.',
  'event.move.refused': '{$target} recusou este evento, talvez porque já o contém. Nada foi movido.',
  'event.moved': 'O evento {$name} foi movido para {$calendar}.',
  'event.moved.hidden': 'O evento {$name} foi movido para {$calendar}, que não está sendo mostrado.',
  'event.place.question': 'Novo horário de {$name}: {$when}. Confirmar?',
  'event.place.repeats': 'Ele se repete. As outras ocorrências que você escolher mudam na mesma medida que esta.',
  'event.place.drops': `.input {$count :number}
.match $count
one {{Isso exclui {$count} ocorrência alterada separadamente: ela não tem lugar na nova repetição.}}
* {{Isso exclui {$count} ocorrências alteradas separadamente: elas não têm lugar na nova repetição.}}`,
  'event.place.partial':
    'As ocorrências a partir desta foram alteradas, mas o servidor não confirmou que a série anterior termina antes delas: algumas podem aparecer duas vezes. Altere-as novamente para concluir.',
  'event.place.confirm': 'Mudar',
  'event.place.cancel': 'Deixar como estava',
  'event.place.busy': 'A última alteração ainda está sendo salva. Tente novamente daqui a pouco.',
  'event.place.organizer': 'Somente quem organiza {$name} pode mudar o seu horário.',
  'event.place.changed': 'Enquanto isso este evento foi alterado em outro lugar: ele foi deixado como está agora. Veja-o, e mude-o novamente se ainda quiser.',
  'event.placed': 'Novo horário de {$name}: {$when}.',
  'event.placed.this': 'Novo horário desta ocorrência de {$name}: {$when}.',
  'event.placed.following': 'O evento {$name} foi alterado a partir desta ocorrência. O novo horário dela: {$when}.',
  'event.placed.all': 'Todas as ocorrências de {$name} foram alteradas. Novo horário desta: {$when}.',
  'event.created': 'O evento foi criado em {$calendar}.',
  'event.created.hidden': 'O evento foi criado em {$calendar}, que não está sendo mostrado.',
  'event.saved': 'O evento foi salvo.',
  'event.saved.merged': 'O evento foi salvo, com as alterações feitas em outro lugar enquanto isso.',
  'event.saved.stale': 'O evento foi salvo, mas ainda não pôde ser lido de volta do servidor: a próxima atualização o mostra como está lá.',
  'event.refused.missing': 'Este evento mudou ou foi excluído. O calendário o mostra como está agora.',
  'event.refused.read-only': 'Este calendário é somente leitura.',
  'event.refused.stale': 'Este evento está sendo lido de volta do servidor. Tente novamente daqui a pouco.',
  'event.refused.unreadable': 'Este evento não pode ser lido, e portanto não pode ser alterado.',
  'event.refused.foreign': 'Este evento está guardado junto com outra coisa, por exemplo uma tarefa, que esta aplicação não deve gravar. Ele não pode ser alterado aqui.',

  'scheduling.asking': 'Perguntando ao servidor se ele avisa outras pessoas desta alteração…',
  'scheduling.organizer.yes': 'O próprio servidor avisa as pessoas convidadas: {$people}.',
  'scheduling.organizer.maybe': 'É possível que o próprio servidor avise as pessoas convidadas: {$people}.',
  'scheduling.organizer.no': 'O servidor não avisa ninguém: {$people} só saberão desta alteração por você.',
  'scheduling.attendee.yes': 'O servidor envia a sua resposta a quem organiza: {$people}.',
  'scheduling.attendee.maybe': 'É possível que o servidor envie a sua resposta a quem organiza: {$people}.',
  'scheduling.attendee.no': 'O servidor não avisa ninguém: quem organiza, {$people}, só saberá da sua resposta por você.',

  'event-editor.heading.new': 'Novo evento',
  'event-editor.heading.edit': 'Editar {$name}',
  'event-editor.heading.copy': 'Cópia de {$name}',
  'event-editor.scope.this': 'Somente a ocorrência de {$date}',
  'event-editor.scope.following': 'A ocorrência de {$date} e as seguintes',
  'event-editor.scope.all': 'Todas as ocorrências',
  'event-editor.copy.invites-nobody': 'A cópia não convida ninguém.',
  'event-editor.calendar': 'Calendário',
  'event-editor.title': 'Título',
  'event-editor.answer': 'A sua resposta',
  'event-editor.answer.hint': 'É um convite: os outros campos cabem a quem organiza.',
  'event-editor.start-date': 'Data de início',
  'event-editor.start-time': 'Hora de início',
  'event-editor.end-date': 'Data de fim',
  'event-editor.end-time': 'Hora de fim',
  'event-editor.first-day': 'Primeiro dia',
  'event-editor.last-day': 'Último dia',
  'event-editor.zone': 'Fuso horário',
  'event-editor.zone.end': 'Fuso horário do fim',
  'event-editor.zone.floating': 'Nenhum: a mesma hora em toda parte',
  'event-editor.zone.apart': 'Termina em outro fuso horário',
  'event-editor.zone.here': 'No fuso {$zone}: {$when}',
  'event-editor.clashes': `.input {$others :number}
.match $others
0 {{No mesmo horário: {$events}}}
one {{No mesmo horário: {$events} e mais um evento}}
* {{No mesmo horário: {$events} e mais {$others} eventos}}`,
  'event-view.busy-only': 'Este calendário informa apenas os horários ocupados, não os eventos.',
  'availability.open': 'Horários livres…',
  'availability.open.hint': 'Listar os momentos em que você está livre, em um texto para colar em uma mensagem',
  'availability.heading': 'Meus horários livres',
  'availability.hint': 'O que estes calendários deixam livre: {$calendars}. O texto não cita nenhum evento.',
  'availability.no-calendar': 'Nenhum dos seus calendários está sendo exibido: não há como saber o que está livre.',
  'availability.days': 'Número de dias',
  'availability.weekends': 'Também nos fins de semana',
  'availability.least': 'Com duração de pelo menos',
  'availability.text': 'Texto para copiar',
  'availability.line': '{$day}: {$times}',
  'availability.line.none': '{$day}: sem disponibilidade',
  'availability.zone': '(fuso horário: {$zone})',
  'availability.copy': 'Copiar',
  'availability.copied': 'O texto foi copiado.',
  'availability.selected': 'O navegador não permitiu copiar o texto. Ele está selecionado: copie-o com o teclado.',
  'event-editor.repeat': 'Repetição',
  'event-editor.repeat.frequency': 'Repete-se',
  'event-editor.repeat.none': 'Não se repete',
  'event-editor.repeat.DAILY': 'Por dia',
  'event-editor.repeat.WEEKLY': 'Por semana',
  'event-editor.repeat.MONTHLY': 'Por mês',
  'event-editor.repeat.YEARLY': 'Por ano',
  'event-editor.repeat.custom': 'Segundo uma regra particular',
  'event-editor.repeat.custom.kept': 'A regra pela qual este evento se repete não é oferecida por este formulário. Ela é mantida enquanto você não escolher outra repetição.',
  'event-editor.repeat.interval.DAILY': 'A cada quantos dias',
  'event-editor.repeat.interval.WEEKLY': 'A cada quantas semanas',
  'event-editor.repeat.interval.MONTHLY': 'A cada quantos meses',
  'event-editor.repeat.interval.YEARLY': 'A cada quantos anos',
  'event-editor.repeat.weekdays': 'Nestes dias',
  'event-editor.repeat.on': 'Em',
  'event-editor.repeat.on.day': 'Dia {$day :number} do mês',
  'event-editor.repeat.on.date': 'A mesma data',
  'event-editor.repeat.on.weekday': `.input {$ordinal :number}
.input {$weekday :string}
.match $ordinal $weekday
1 sábado {{O primeiro sábado do mês}}
1 domingo {{O primeiro domingo do mês}}
1 * {{A primeira {$weekday} do mês}}
2 sábado {{O segundo sábado do mês}}
2 domingo {{O segundo domingo do mês}}
2 * {{A segunda {$weekday} do mês}}
3 sábado {{O terceiro sábado do mês}}
3 domingo {{O terceiro domingo do mês}}
3 * {{A terceira {$weekday} do mês}}
* sábado {{O quarto sábado do mês}}
* domingo {{O quarto domingo do mês}}
* * {{A quarta {$weekday} do mês}}`,
  'event-editor.repeat.on.last-weekday': `.input {$weekday :string}
.match $weekday
sábado {{O último sábado do mês}}
domingo {{O último domingo do mês}}
* {{A última {$weekday} do mês}}`,
  'event-editor.repeat.on.last-day': 'O último dia do mês',
  'event-editor.repeat.end': 'Termina',
  'event-editor.repeat.end.never': 'Nunca',
  'event-editor.repeat.end.until': 'Em uma data',
  'event-editor.repeat.end.count': 'Depois de um número de vezes',
  'event-editor.repeat.until': 'Até',
  'event-editor.repeat.count': 'Número de vezes',
  'event-editor.alarm': 'Lembrete {$position :number}',
  'event-editor.alarm.amount': 'Quanto tempo',
  'event-editor.alarm.unit': 'Unidade',
  'event-editor.alarm.relation': 'Quando',
  'event-editor.alarm.unit.minutes': 'minutos',
  'event-editor.alarm.unit.hours': 'horas',
  'event-editor.alarm.unit.days': 'dias',
  'event-editor.alarm.unit.weeks': 'semanas',
  'event-editor.alarm.relation.before-start': 'antes do início',
  'event-editor.alarm.relation.after-start': 'depois do início',
  'event-editor.alarm.relation.before-end': 'antes do fim',
  'event-editor.alarm.relation.after-end': 'depois do fim',
  'event-editor.alarm.add': 'Adicionar um lembrete',
  'event-editor.alarm.remove': 'Remover o lembrete {$position :number}',
  'event-editor.conference': 'Link para uma reunião on-line',
  'event-editor.url': 'Endereço web',
  'event-editor.more': 'Mais campos',
  'event-editor.category': 'Nova categoria',
  'event-editor.category.add': 'Adicionar',
  'event-editor.category.remove': 'Remover a categoria {$name}',
  'event-editor.person': 'Convidar',
  'event-editor.person.hint': 'Um nome ou um grupo dos seus contatos, ou um endereço de e-mail.',
  'event-editor.person.add': 'Adicionar',
  'event-editor.person.remove': 'Remover {$name}',
  'event-editor.person.role': 'Presença',
  'event-editor.person.answer': 'Resposta',
  'event-editor.person.group': `.input {$count :number}
.match $count
one {{grupo, {$count} pessoa}}
* {{grupo, {$count} pessoas}}`,
  'event-editor.person.found': `.input {$count :number}
.match $count
0 {{Ninguém encontrado. Quem não está nos seus contatos pode ser convidado pelo endereço de e-mail completo.}}
one {{{$count} resultado.}}
* {{{$count} resultados.}}`,
  'event-editor.person.found.first': '{$count} resultados; aqui estão os primeiros {$shown}. Com mais letras aparecem os outros.',
  'event-editor.person.unknown': 'Não há ninguém com esse nome nos seus contatos, e não é um endereço de e-mail.',
  'event-editor.person.as': 'Você convida como {$address}.',
  'event-editor.person.again': 'O evento muda de horário: as respostas eram para o anterior, e as pessoas são consultadas de novo.',
  'event-editor.person.busy': 'Sem disponibilidade nesse horário: {$people}.',
  'event-editor.person.free': 'Com disponibilidade nesse horário: {$people}.',
  'event-editor.person.not-yours': '{$name} organiza este evento, e só de lá partem os convites. Se for você, informe o seu endereço de e-mail nas preferências.',
  'event-editor.own-address.missing': 'Os convites precisam de um endereço de e-mail seu, para as respostas.',
  'event-editor.role.required': 'necessária',
  'event-editor.role.optional': 'opcional',
  'event-editor.role.chair': 'preside',
  'event-editor.role.informed': 'para informação',
  'event-editor.busy': 'Mostrar o horário como',
  'event-editor.busy.busy': 'Ocupado',
  'event-editor.busy.free': 'Livre',
  'event-editor.status.none': 'Não informada',
  'event-editor.status.CONFIRMED': 'Confirmado',
  'event-editor.status.TENTATIVE': 'Provisório',
  'event-editor.status.CANCELLED': 'Cancelado',
  'event-editor.privacy': 'Privacidade',
  'event-editor.privacy.PUBLIC': 'Público',
  'event-editor.privacy.PRIVATE': 'Particular',
  'event-editor.privacy.CONFIDENTIAL': 'Confidencial',
  'event-editor.color': 'Cor',
  'event-editor.color.none': 'A do calendário',
  'event-editor.color.crimson': 'Carmesim',
  'event-editor.color.orange': 'Laranja',
  'event-editor.color.gold': 'Dourado',
  'event-editor.color.green': 'Verde',
  'event-editor.color.teal': 'Verde-azulado',
  'event-editor.color.skyblue': 'Azul-celeste',
  'event-editor.color.royalblue': 'Azul-real',
  'event-editor.color.navy': 'Azul-marinho',
  'event-editor.color.purple': 'Roxo',
  'event-editor.color.hotpink': 'Rosa',
  'event-editor.color.sienna': 'Marrom',
  'event-editor.color.gray': 'Cinza',
  'event-editor.problem.date': 'Digite uma data completa.',
  'event-editor.problem.time': 'Digite uma hora completa.',
  'event-editor.problem.number': 'Digite um número inteiro, até 9999.',
  'event-editor.problem.end': 'O evento termina antes de começar.',
  'event-editor.problem.until': 'A repetição termina antes que o evento comece.',
  'event-editor.error': 'O evento não foi salvo.',
  'event-editor.error.too-large': 'O evento não foi salvo: ele é maior do que este calendário aceita.',
  'event-editor.error.changing': 'O evento não foi salvo: ele não para de mudar no servidor. Tente novamente daqui a pouco.',
  'event-editor.error.forbidden': 'O evento não foi salvo: esta conta não pode alterar este calendário, ou este evento.',
  'event-editor.error.unauthorized': 'O evento não foi salvo. Entre novamente, e salve em seguida: as suas alterações são mantidas.',
  'event-editor.error.partial':
    'As ocorrências a partir desta foram salvas, mas o servidor não confirmou que a série anterior termina antes delas: algumas podem aparecer duas vezes. Salve novamente para concluir a alteração.',
  'event-editor.discard.question': 'Descartar as suas alterações neste evento?',
  'event-editor.conflict.heading': 'Este evento foi alterado em outro lugar',
  'event-editor.conflict.nothing': 'nada',
  'event-editor.deleted.heading': 'Este evento foi excluído em outro lugar',
  'event-editor.gone.heading': 'Esta ocorrência não existe mais',
  'event-editor.gone.explanation':
    'Enquanto você a editava, ela foi excluída em outro lugar, ou a repetição do evento foi alterada. Mantenha a sua versão como um evento separado, ou descarte-a.',
  'event-editor.gone.keep': 'Manter como novo evento',
  'event-editor.drops.heading': 'Algumas ocorrências seriam perdidas',
  'event-editor.drops.explanation': `.input {$count :number}
.match $count
one {{{$count} ocorrência foi alterada separadamente e não cabe na nova repetição. Ao salvar, ela é excluída.}}
* {{{$count} ocorrências foram alteradas separadamente e não cabem na nova repetição. Ao salvar, elas são excluídas.}}`,
  'event-editor.drops.confirm': 'Salvar mesmo assim',

  'alarm.at-start': 'No início',
  'alarm.before-start': '{$duration} antes do início',
  'alarm.after-start': '{$duration} depois do início',
  'alarm.at-end': 'No fim',
  'alarm.before-end': '{$duration} antes do fim',
  'alarm.after-end': '{$duration} depois do fim',

  'recurrence.daily': `.input {$interval :number}
.match $interval
1 {{Todos os dias}}
* {{A cada {$interval} dias}}`,
  'recurrence.weekly': `.input {$interval :number}
.match $interval
1 {{Todas as semanas}}
* {{A cada {$interval} semanas}}`,
  'recurrence.weekly-on': `.input {$interval :number}
.match $interval
1 {{Todas as semanas: {$days}}}
* {{A cada {$interval} semanas: {$days}}}`,
  'recurrence.monthly': `.input {$interval :number}
.match $interval
1 {{Todos os meses}}
* {{A cada {$interval} meses}}`,
  'recurrence.monthly-day': `.input {$interval :number}
.match $interval
1 {{Todos os meses, no dia {$day :number}}}
* {{A cada {$interval} meses, no dia {$day :number}}}`,
  'recurrence.monthly-last-day': `.input {$interval :number}
.match $interval
1 {{Todos os meses, no último dia}}
* {{A cada {$interval} meses, no último dia}}`,
  'recurrence.monthly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.input {$weekday :string}
.match $interval $ordinal $weekday
1 1 sábado {{Todos os meses, no primeiro sábado}}
1 1 domingo {{Todos os meses, no primeiro domingo}}
1 1 * {{Todos os meses, na primeira {$weekday}}}
1 2 sábado {{Todos os meses, no segundo sábado}}
1 2 domingo {{Todos os meses, no segundo domingo}}
1 2 * {{Todos os meses, na segunda {$weekday}}}
1 3 sábado {{Todos os meses, no terceiro sábado}}
1 3 domingo {{Todos os meses, no terceiro domingo}}
1 3 * {{Todos os meses, na terceira {$weekday}}}
1 4 sábado {{Todos os meses, no quarto sábado}}
1 4 domingo {{Todos os meses, no quarto domingo}}
1 4 * {{Todos os meses, na quarta {$weekday}}}
1 5 sábado {{Todos os meses, no quinto sábado, quando houver}}
1 5 domingo {{Todos os meses, no quinto domingo, quando houver}}
1 5 * {{Todos os meses, na quinta {$weekday}, quando houver}}
1 -1 sábado {{Todos os meses, no último sábado}}
1 -1 domingo {{Todos os meses, no último domingo}}
1 -1 * {{Todos os meses, na última {$weekday}}}
* 1 sábado {{A cada {$interval} meses, no primeiro sábado}}
* 1 domingo {{A cada {$interval} meses, no primeiro domingo}}
* 1 * {{A cada {$interval} meses, na primeira {$weekday}}}
* 2 sábado {{A cada {$interval} meses, no segundo sábado}}
* 2 domingo {{A cada {$interval} meses, no segundo domingo}}
* 2 * {{A cada {$interval} meses, na segunda {$weekday}}}
* 3 sábado {{A cada {$interval} meses, no terceiro sábado}}
* 3 domingo {{A cada {$interval} meses, no terceiro domingo}}
* 3 * {{A cada {$interval} meses, na terceira {$weekday}}}
* 4 sábado {{A cada {$interval} meses, no quarto sábado}}
* 4 domingo {{A cada {$interval} meses, no quarto domingo}}
* 4 * {{A cada {$interval} meses, na quarta {$weekday}}}
* 5 sábado {{A cada {$interval} meses, no quinto sábado, quando houver}}
* 5 domingo {{A cada {$interval} meses, no quinto domingo, quando houver}}
* 5 * {{A cada {$interval} meses, na quinta {$weekday}, quando houver}}
* -1 sábado {{A cada {$interval} meses, no último sábado}}
* -1 domingo {{A cada {$interval} meses, no último domingo}}
* -1 * {{A cada {$interval} meses, na última {$weekday}}}
* * * {{A cada {$interval} meses, em {$weekday}}}`,
  'recurrence.yearly': `.input {$interval :number}
.match $interval
1 {{Todos os anos}}
* {{A cada {$interval} anos}}`,
  'recurrence.yearly-weekday': `.input {$interval :number}
.input {$ordinal :number}
.input {$weekday :string}
.match $interval $ordinal $weekday
1 1 sábado {{Todos os anos, no primeiro sábado de {$month}}}
1 1 domingo {{Todos os anos, no primeiro domingo de {$month}}}
1 1 * {{Todos os anos, na primeira {$weekday} de {$month}}}
1 2 sábado {{Todos os anos, no segundo sábado de {$month}}}
1 2 domingo {{Todos os anos, no segundo domingo de {$month}}}
1 2 * {{Todos os anos, na segunda {$weekday} de {$month}}}
1 3 sábado {{Todos os anos, no terceiro sábado de {$month}}}
1 3 domingo {{Todos os anos, no terceiro domingo de {$month}}}
1 3 * {{Todos os anos, na terceira {$weekday} de {$month}}}
1 4 sábado {{Todos os anos, no quarto sábado de {$month}}}
1 4 domingo {{Todos os anos, no quarto domingo de {$month}}}
1 4 * {{Todos os anos, na quarta {$weekday} de {$month}}}
1 5 sábado {{Todos os anos, no quinto sábado de {$month}, quando houver}}
1 5 domingo {{Todos os anos, no quinto domingo de {$month}, quando houver}}
1 5 * {{Todos os anos, na quinta {$weekday} de {$month}, quando houver}}
1 -1 sábado {{Todos os anos, no último sábado de {$month}}}
1 -1 domingo {{Todos os anos, no último domingo de {$month}}}
1 -1 * {{Todos os anos, na última {$weekday} de {$month}}}
* 1 sábado {{A cada {$interval} anos, no primeiro sábado de {$month}}}
* 1 domingo {{A cada {$interval} anos, no primeiro domingo de {$month}}}
* 1 * {{A cada {$interval} anos, na primeira {$weekday} de {$month}}}
* 2 sábado {{A cada {$interval} anos, no segundo sábado de {$month}}}
* 2 domingo {{A cada {$interval} anos, no segundo domingo de {$month}}}
* 2 * {{A cada {$interval} anos, na segunda {$weekday} de {$month}}}
* 3 sábado {{A cada {$interval} anos, no terceiro sábado de {$month}}}
* 3 domingo {{A cada {$interval} anos, no terceiro domingo de {$month}}}
* 3 * {{A cada {$interval} anos, na terceira {$weekday} de {$month}}}
* 4 sábado {{A cada {$interval} anos, no quarto sábado de {$month}}}
* 4 domingo {{A cada {$interval} anos, no quarto domingo de {$month}}}
* 4 * {{A cada {$interval} anos, na quarta {$weekday} de {$month}}}
* 5 sábado {{A cada {$interval} anos, no quinto sábado de {$month}, quando houver}}
* 5 domingo {{A cada {$interval} anos, no quinto domingo de {$month}, quando houver}}
* 5 * {{A cada {$interval} anos, na quinta {$weekday} de {$month}, quando houver}}
* -1 sábado {{A cada {$interval} anos, no último sábado de {$month}}}
* -1 domingo {{A cada {$interval} anos, no último domingo de {$month}}}
* -1 * {{A cada {$interval} anos, na última {$weekday} de {$month}}}
* * sábado {{A cada {$interval} anos, em um sábado de {$month}}}
* * domingo {{A cada {$interval} anos, em um domingo de {$month}}}
* * * {{A cada {$interval} anos, em uma {$weekday} de {$month}}}`,
  'recurrence.other': 'Regra particular: as suas datas estão no calendário',
  'recurrence.until': 'Até {$date}',
  'recurrence.times': `.input {$count :number}
.match $count
one {{{$count} vez}}
* {{{$count} vezes}}`,

  'contacts.search': 'Buscar contatos',
  'contacts.group': 'Grupo',
  'contacts.group.all': 'Todos os contatos',
  'contacts.group.hint': 'Mostrar apenas os membros de um grupo',
  'contacts.group.option': '{$name} ({$size :number})',
  'contacts.options': 'Opções de exibição',
  'contacts.name-order': 'Mostrar os nomes',
  'contacts.name-order.formatted': 'Como estão escritos no contato',
  'contacts.name-order.given-first': 'Primeiro o nome',
  'contacts.name-order.family-first': 'Primeiro o sobrenome',
  'contacts.sort-by': 'Ordenar por',
  'contacts.sort-by.family': 'Sobrenome',
  'contacts.sort-by.given': 'Nome',
  'contacts.sort-by.display': 'Nome mostrado',
  'contacts.group-by-company': 'Agrupar por empresa',
  'contacts.back': 'Voltar à lista',
  'contacts.new': 'Novo contato',
  'contacts.new.address-book': 'Catálogo de endereços do novo contato',
  'contacts.edit': 'Editar',
  'contacts.delete': 'Excluir',
  'contacts.export': 'Exportar',
  'contacts.export.hint': 'Salvar este contato em um arquivo',
  'contacts.export-list': 'Exportar estes contatos',
  'contacts.export-list.hint': 'Salvar os contatos desta lista em um arquivo',
  'contacts.duplicates': 'Duplicados…',
  'contacts.duplicates.hint': 'Procurar os contatos que estão duas vezes, para mesclá-los',
  'contacts.delete.question':
    'Excluir {$name} de {$book}? A exclusão ocorre no servidor, para todos os dispositivos e programas que usam este catálogo de endereços.',
  'contacts.delete.confirm': 'Excluir',
  'contacts.delete.cancel': 'Manter',
  'contacts.delete.changed': 'Enquanto isso este contato foi alterado em outro lugar: nada foi excluído. Veja-o, e exclua-o novamente se ainda quiser.',
  'contacts.deleted': 'O contato {$name} foi excluído.',
  'contacts.move': 'Mover para…',
  'contacts.move.hint': 'Mover este contato para outro catálogo de endereços',
  'contacts.move.question':
    'Mover {$name} de {$book} para outro catálogo de endereços. A mudança ocorre no servidor, para todos os dispositivos e programas que usam estes catálogos.',
  'contacts.move.target': 'Catálogo de endereços',
  'contacts.move.groups': `.input {$count :number}
.match $count
one {{O contato sai do grupo {$groups}, que pertence a {$book}.}}
* {{O contato sai dos grupos {$groups}, que pertencem a {$book}.}}`,
  'contacts.move.confirm': 'Mover',
  'contacts.move.cancel': 'Deixar aqui',
  'contacts.move.changed': 'Enquanto isso este contato foi alterado em outro lugar: nada foi movido. Veja-o, e mova-o novamente se ainda quiser.',
  'contacts.move.gone': 'Enquanto isso este contato foi excluído em outro lugar: não havia nada a mover.',
  'contacts.move.copied':
    'O contato {$name} foi copiado para {$target}, mas não pôde ser retirado de {$book}: ele está agora nos dois catálogos de endereços.',
  'contacts.move.refused': '{$target} recusou este contato, talvez porque já o contém. Nada foi movido.',
  'contacts.groups': 'Grupos…',
  'contacts.groups.hint': 'Grupos aos quais este contato pertence',
  'contacts.new-event.hint': 'Convidar este contato para um novo evento',
  'contacts.groups.heading': 'Grupos de {$name}',
  'contacts.groups.none': 'Ainda não há grupos.',
  'contacts.groups.new': 'Novo grupo',
  'contacts.groups.save': 'Salvar',
  'contacts.groups.cancel': 'Cancelar',
  'contacts.groups.saved': 'Os grupos de {$name} foram salvos.',
  'contacts.groups.remove': 'Remover de {$group}',
  'contacts.groups.removed': 'O contato {$name} foi removido de {$group}.',
  'contacts.gone': 'Enquanto isso este contato foi excluído em outro lugar.',
  'contacts.moved': 'O contato {$name} foi movido para {$book}.',
  'contacts.moved.hidden': 'O contato {$name} foi movido para {$book}, que não está sendo mostrado na lista.',
  'contacts.several': 'Selecionar vários contatos',
  'contacts.several.count': 'Selecionados: {$count :number}',
  'contacts.several.all': 'Selecionar tudo',
  'contacts.several.end': 'Terminar a seleção',
  'contacts.several.none': 'Marque contatos na lista: o que se pode fazer com eles aparece então aqui.',
  'contacts.several.read-only': 'Em um catálogo de endereços somente para leitura, do qual só podem ser exportados: {$count :number}',
  'contacts.several.delete': 'Excluir os contatos selecionados ({$count :number})? Eles são excluídos no servidor, para todos os dispositivos e programas que usam o seu catálogo de endereços.',
  'contacts.several.move': 'Mover os contatos selecionados ({$count :number}) para outro catálogo de endereços. Eles são movidos no servidor, para todos os dispositivos e programas que usam esses catálogos de endereços.',
  'contacts.several.move.groups': 'Eles deixam estes grupos, que pertencem ao seu catálogo de endereços atual: {$groups}',
  'contacts.several.groups': 'Grupos dos contatos selecionados ({$count :number})',
  'contacts.several.deleted': 'Contatos excluídos: {$count :number}',
  'contacts.several.moved': 'Contatos movidos para {$book}: {$count :number}',
  'contacts.several.saved': 'Contatos cujos grupos foram salvos: {$count :number}',
  'contacts.several.left': 'Não feito, e ainda selecionados:',
  'contacts.several.left.changed': 'Alterados entretanto em outro lugar: {$names}',
  'contacts.several.left.missing': 'Já não existem: {$names}',
  'contacts.several.left.read-only': 'Em um catálogo de endereços somente para leitura: {$names}',
  'contacts.several.left.stale': 'Sendo lidos novamente do servidor, tente de novo em um momento: {$names}',
  'contacts.several.left.copied': 'Copiados, mas não removidos do catálogo de endereços anterior: {$names}',
  'contacts.several.left.refused': 'Recusados pelo servidor: {$names}',
  'contacts.several.untried': 'Não tentados: {$count :number}',
  'contacts.saved': 'Salvo.',
  'contacts.saved.merged': 'Salvo. As alterações feitas em outro lugar enquanto isso foram juntadas às suas.',
  'contacts.saved.stale': 'Salvo. O contato será lido de volta do servidor.',
  'duplicates.question': 'São a mesma pessoa?',
  'duplicates.position': 'Par {$at :number} de {$count :number}',
  'duplicates.reason.card': 'Cópias de um mesmo contato',
  'duplicates.reason.name': 'Mesmo nome: {$text}',
  'duplicates.reason.email': 'Mesmo endereço de e-mail: {$text}',
  'duplicates.reason.phone': 'Mesmo número de telefone: {$text}',
  'duplicates.merge': 'Mesclar…',
  'duplicates.distinct': 'Não são a mesma pessoa',
  'duplicates.distinct.done': 'Este par não será proposto de novo.',
  'duplicates.previous': 'Par anterior',
  'duplicates.next': 'Próximo par',
  'duplicates.none': 'Não há dois contatos que pareçam a mesma pessoa.',
  'duplicates.none.scope': 'Só são examinados os catálogos de endereços mostrados que você pode alterar.',
  'duplicates.set-aside': `.input {$count :number}
.match $count
one {{Um par foi posto de lado, por serem duas pessoas diferentes.}}
* {{{$count} pares foram postos de lado, por serem pessoas diferentes.}}`,
  'duplicates.propose-again': 'Propor de novo',
  'duplicates.merge.heading': 'Mesclar dois contatos em um',
  'duplicates.merge.explanation': 'Um contato é mantido, com o que ambos contêm. O outro é excluído no servidor, para todos os dispositivos e programas que usam o seu catálogo de endereços.',
  'duplicates.merge.book': 'Catálogo de endereços do contato mantido',
  'duplicates.merge.lost': 'Perde-se com o contato excluído, porque o outro não pode contê-lo também: {$properties}.',
  'duplicates.merge.preview': 'O contato como ficará',
  'duplicates.merge.confirm': 'Mesclar',
  'duplicates.merge.cancel': 'Cancelar',
  'duplicates.merged': 'Os dois contatos agora são um só: {$name}.',
  'duplicates.changed': 'Enquanto isso um dos dois foi alterado ou excluído em outro lugar: nada foi mesclado. Veja-os, e mescle-os novamente se ainda quiser.',
  'duplicates.both': 'O contato mesclado foi salvo, mas o outro não pôde ser excluído: ambos continuam lá. Mescle-os novamente para terminar.',
  'duplicates.both.changed': 'O contato mesclado foi salvo, mas enquanto isso o outro foi alterado em outro lugar, e não foi excluído. Veja os dois, e mescle-os novamente.',

  'editor.heading.new': 'Novo contato',
  'editor.heading.edit': 'Editar: {$name}',
  'editor.loading': 'Carregando o contato…',
  'editor.refused.missing': 'Este contato não está mais no catálogo de endereços.',
  'editor.refused.read-only': 'Este catálogo de endereços é somente leitura.',
  'editor.refused.stale': 'Este contato está sendo lido de volta do servidor. Tente novamente daqui a pouco.',
  'editor.refused.unreadable': 'Este contato não pode ser lido, e portanto não pode ser editado.',
  'editor.refused.version': 'Este contato está em uma versão de vCard que esta aplicação não edita.',
  'editor.section.name': 'Nome',
  'editor.section.work': 'Trabalho',
  'editor.section.photo': 'Foto',
  'editor.photo.choose': 'Escolher uma foto…',
  'editor.photo.replace': 'Substituir a foto…',
  'editor.photo.remove': 'Remover a foto',
  'editor.photo.unreadable': 'Não foi possível ler este arquivo como uma imagem.',
  'editor.photo.heading': 'Enquadrar a foto',
  'editor.photo.frame': 'A foto como será guardada',
  'editor.photo.help': 'Arraste a imagem, ou mova-a com as teclas de seta, para enquadrá-la. Amplie-a com o controle deslizante, ou com as teclas + e -.',
  'editor.photo.zoom': 'Ampliação',
  'editor.photo.use': 'Usar esta foto',
  'editor.given': 'Nome',
  'editor.additional': 'Outros nomes',
  'editor.family': 'Sobrenome',
  'editor.prefix': 'Prefixo',
  'editor.suffix': 'Sufixo',
  'editor.formatted': 'Nome mostrado',
  'editor.formatted.hint': 'Acompanha o nome acima enquanto você não o alterar; se ficar vazio, é formado pelo nome, pela organização ou pelo endereço de e-mail.',
  'editor.more-names': 'Mais campos do nome',
  'editor.nickname': 'Apelidos, separados por vírgulas',
  'editor.phonetic-given': 'Nome, como se pronuncia',
  'editor.phonetic-family': 'Sobrenome, como se pronuncia',
  'editor.organisation': 'Organização',
  'editor.department': 'Departamento',
  'editor.job-title': 'Cargo',
  'editor.role': 'Função',
  'editor.label': 'Etiqueta',
  'editor.label.none': 'Sem etiqueta',
  'editor.label.custom': 'Etiqueta personalizada…',
  'editor.label.custom-text': 'Etiqueta personalizada',
  'editor.preferred': 'Preferido',
  'editor.remove': 'Remover',
  'editor.remove.label': 'Remover: {$what} {$position :number}',
  'editor.value.phone': 'Número',
  'editor.value.email': 'Endereço de e-mail',
  'editor.value.url': 'Endereço web',
  'editor.value.messaging': 'Endereço de mensagens',
  'editor.value.related': 'Nome',
  'editor.date.day': 'Dia',
  'editor.date.month': 'Mês',
  'editor.date.year': 'Ano, se conhecido',
  'editor.date.as-written': 'Escrito assim: "{$value}".',
  'editor.date.incomplete': 'Informe um dia e um mês. O ano tem quatro algarismos, ou fica vazio.',
  'editor.date.impossible': 'Esse mês não tem esse dia.',
  'editor.value.note': 'Nota',
  'editor.street': 'Rua e número',
  'editor.locality': 'Cidade',
  'editor.region': 'Estado ou região',
  'editor.postal-code': 'Código postal',
  'editor.country': 'País',
  'editor.categories': 'Categorias, separadas por vírgulas',
  'editor.add.phone': 'Adicionar um número de telefone',
  'editor.add.email': 'Adicionar um endereço de e-mail',
  'editor.add.address': 'Adicionar um endereço',
  'editor.add.url': 'Adicionar um endereço web',
  'editor.add.messaging': 'Adicionar um endereço de mensagens',
  'editor.add.related': 'Adicionar uma pessoa relacionada',
  'editor.add.date': 'Adicionar uma data',
  'editor.save': 'Salvar',
  'editor.cancel': 'Cancelar',
  'editor.saving': 'Salvando…',
  'editor.error': 'O contato não foi salvo.',
  'editor.error.too-large': 'O contato é maior do que este catálogo de endereços aceita.',
  'editor.error.changing': 'O contato não para de mudar no servidor. Tente novamente daqui a pouco.',
  'editor.error.forbidden': 'Esta conta não pode alterar este catálogo de endereços.',
  'editor.error.unauthorized': 'Entre novamente, e salve em seguida: as suas alterações são mantidas.',
  'editor.discard.question': 'Descartar as suas alterações neste contato?',
  'editor.discard.confirm': 'Descartar as alterações',
  'editor.discard.keep': 'Continuar editando',

  'conflict.heading': 'Este contato foi alterado em outro lugar',
  'conflict.explanation': 'Desde que você começou, estes campos foram alterados tanto aqui como em outro lugar. Escolha o que manter em cada um.',
  'conflict.again': 'Enquanto você escolhia, estes campos foram alterados mais uma vez em outro lugar. Nada foi salvo ainda: escolha novamente.',
  'conflict.kept': `.input {$count :number}
.match $count
0 {{As alterações feitas em outro lugar nos outros campos são mantidas.}}
one {{A sua outra alteração, e as feitas em outro lugar nos outros campos, são mantidas.}}
* {{As suas outras {$count} alterações, e as feitas em outro lugar nos outros campos, são mantidas.}}`,
  'conflict.field': '{$field}',
  'conflict.mine': 'Aqui: {$value}',
  'conflict.theirs': 'Em outro lugar: {$value}',
  'conflict.both': 'Manter os dois',
  'conflict.removed': 'removido',
  'conflict.photo': 'uma foto',
  'conflict.save': 'Salvar com estas escolhas',
  'conflict.cancel': 'Voltar à edição',
  'conflict.recreate.heading': 'Este contato foi excluído em outro lugar',
  'conflict.recreate.explanation': 'Ele foi excluído enquanto você o editava. Crie-o novamente com as suas alterações, ou descarte-as.',
  'conflict.recreate': 'Criar novamente',
  'conflict.discard': 'Descartar as minhas alterações',

  'contact-list.label': 'Contatos',
  'contact-list.loading': 'Carregando os contatos…',
  'contact-list.count': `.input {$count :number}
.match $count
one {{{$count} contato}}
* {{{$count} contatos}}`,
  'contact-list.filtered': `.input {$total :number}
.match $total
one {{{$count :number} de {$total} contato}}
* {{{$count :number} de {$total} contatos}}`,
  'contact-list.none': 'Nenhum contato nos catálogos de endereços mostrados.',
  'contact-list.no-match': 'Nenhum contato corresponde.',
  'contact-list.no-name': 'Sem nome',
  'contact-list.unreadable': 'Contato ilegível',
  'contact-list.no-company': 'Sem empresa',
  'contact-list.address-book': 'Em {$name}',

  'contact-view.empty': 'Escolha um contato para vê-lo aqui.',
  'contact-view.loading': 'Carregando…',
  'contact-view.missing': 'Este contato não está mais nos catálogos de endereços mostrados.',
  'contact-view.unreadable': 'Este contato não pode ser lido: os seus dados não são um vCard válido.',
  'contact-view.photo': 'Foto de {$name}',
  'contact-view.photo.external': 'Foto guardada em outro lugar, não carregada: {$url}',
  'contact-view.photo.unsupported': 'Foto em um formato que esta aplicação não mostra.',
  'contact-view.address-book': 'Catálogo de endereços: {$name}',
  'contact-view.company': 'Empresa',
  'contact-view.phonetic': 'Pronuncia-se {$name}',
  'contact-view.nicknames': 'Apelidos: {$names}',
  'contact-view.preferred': 'preferido',
  'contact-view.binary': 'Dados não mostrados',
  'contact-view.map': 'Mapa',
  'contact-view.map.label': 'Mapa de {$place}',
  'contact-view.gender': 'Gênero',
  'contact-view.gender.M': 'Masculino',
  'contact-view.gender.F': 'Feminino',
  'contact-view.gender.O': 'Outro',
  'contact-view.gender.N': 'Nenhum ou não aplicável',
  'contact-view.gender.U': 'Desconhecido',
  'contact-view.section.phone': 'Telefone',
  'contact-view.section.email': 'E-mail',
  'contact-view.section.address': 'Endereços',
  'contact-view.section.url': 'Web',
  'contact-view.section.messaging': 'Mensagens',
  'contact-view.section.related': 'Pessoas relacionadas',
  'contact-view.section.date': 'Datas',
  'contact-view.section.geo': 'Localização',
  'contact-view.section.note': 'Notas',
  'contact-view.section.other': 'Outros',
  'contact-view.section.categories': 'Categorias',
  'contact-view.section.groups': 'Grupos',
  'contact-view.section.events': 'Eventos',
  'contact-view.events.limit': 'Nos calendários mostrados',
  'contact-view.events.none': 'Nenhum evento com esta pessoa nos calendários mostrados.',
  'contact-view.events.all': 'Todos os eventos',

  'label.home': 'casa',
  'label.work': 'trabalho',
  'label.mobile': 'celular',
  'label.iphone': 'iPhone',
  'label.main': 'principal',
  'label.fax': 'fax',
  'label.home-fax': 'fax de casa',
  'label.work-fax': 'fax do trabalho',
  'label.other-fax': 'outro fax',
  'label.pager': 'pager',
  'label.voice': 'voz',
  'label.text': 'mensagens de texto',
  'label.textphone': 'telefone de texto',
  'label.video': 'vídeo',
  'label.car': 'carro',
  'label.other': 'outro',
  'label.homepage': 'página pessoal',
  'label.blog': 'blog',
  'label.social': 'perfil social',
  'label.key': 'chave pública',
  'label.source': 'origem desta ficha',
  'label.free-busy': 'disponibilidade',
  'label.calendar': 'calendário',
  'label.calendar-request': 'pedidos de reunião',
  'label.directory': 'diretório',
  'label.contact': 'página de contato',
  'label.school': 'escola',
  'label.spouse': 'cônjuge',
  'label.partner': 'companheiro/a',
  'label.child': 'filho/a',
  'label.parent': 'mãe ou pai',
  'label.father': 'pai',
  'label.mother': 'mãe',
  'label.sibling': 'irmão/irmã',
  'label.brother': 'irmão',
  'label.sister': 'irmã',
  'label.kin': 'parente',
  'label.friend': 'amigo/a',
  'label.acquaintance': 'pessoa conhecida',
  'label.colleague': 'colega',
  'label.neighbour': 'vizinho/a',
  'label.assistant': 'assistente',
  'label.manager': 'responsável',
  'label.emergency': 'contato de emergência',
  'label.agent': 'agente',
  'label.birthday': 'aniversário',
  'label.anniversary': 'data comemorativa',
  'label.death': 'data de falecimento',

  'property.tel': 'telefone',
  'property.email': 'e-mail',
  'property.adr': 'endereço',
  'property.url': 'página web',
  'property.impp': 'mensagens',
  'property.note': 'nota',
  'property.fn': 'nome',
  'property.n': 'nome',
  'property.org': 'organização',
  'property.label': 'etiqueta de endereço',
  'property.lang': 'idioma',
  'property.tz': 'fuso horário',
  'property.geo': 'posição',
  'property.kind': 'tipo',
  'property.birthplace': 'local de nascimento',
  'property.deathplace': 'local de falecimento',
  'property.expertise': 'especialidade',
  'property.hobby': 'passatempo',
  'property.interest': 'interesse',
  'property.mailer': 'programa de e-mail',
  'property.sound': 'som',
  'property.key': 'chave pública',
  'property.maiden-name': 'sobrenome de nascimento',
  'property.date': 'data',
  'property.related': 'pessoa relacionada',

  'browser.outdated': 'Este navegador é antigo demais, e por isso a aplicação não pode iniciar.',
  'browser.outdated.advice': 'Atualize-o. A aplicação precisa do Firefox {$firefox}, do Chrome ou Edge {$chromium}, do Safari {$safari}, ou de uma versão mais recente.',
  'browser.missing': 'Falta a este navegador:',
  'config.failed': 'Este site não está configurado corretamente, e por isso a aplicação não pode iniciar.',
  'config.failed.advice': 'Avise quem administra este site; os detalhes abaixo serão úteis.',
  'config.unreachable': 'Não foi possível carregar o arquivo de configuração {$url}: a requisição falhou.',
  'config.status': 'Não foi possível carregar o arquivo de configuração {$url}: o servidor respondeu com o status HTTP {$status}.',
  'config.not-json': 'O arquivo de configuração {$url} não é JSON válido.',
  'config.invalid': 'O arquivo de configuração {$url} contém erros:',
  'config.problem.missing': '{$path}: este parâmetro é obrigatório.',
  'config.problem.unknown': '{$path}: parâmetro desconhecido; verifique a grafia.',
  'config.problem.not-object': '{$path}: esperava-se um objeto.',
  'config.problem.not-string': '{$path}: esperava-se uma cadeia de caracteres.',
  'config.problem.empty': '{$path}: não deve estar vazio.',
  'config.problem.not-url': '{$path}: não é um URL válido.',
  'config.problem.not-http-url': '{$path}: deve ser um URL http ou https.',
  'config.problem.insecure': '{$path}: deve usar https; http sem criptografia só é admitido para localhost.',
  'config.problem.credentials': '{$path}: não deve conter um nome de usuário nem uma senha.',
  'config.problem.mode': '{$path}: esperava-se "pinned" ou "open".',
  'config.problem.servers': '{$path}: esperava-se "any", ou uma lista dos servidores permitidos.',
  'config.problem.not-origin': '{$path}: esperava-se o endereço de um servidor sem caminho, por exemplo https://dav.example.org.',
  'config.problem.locale': '{$path}: não é uma etiqueta de idioma válida.',
  'config.problem.time-zone': '{$path}: não é um fuso horário que este navegador conheça.',
  'config.problem.map-address': '{$path}: deve ser um URL http ou https absoluto que contenha o marcador query.',
  'config.problem.map-coordinates': '{$path}: deve ser um URL http ou https absoluto que contenha os marcadores latitude e longitude.',
  'config.problem.not-count': '{$path}: deve ser um número inteiro, 1 ou mais.',
};
