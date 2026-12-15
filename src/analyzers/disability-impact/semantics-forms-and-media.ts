import { RuleUserImpactProfile } from '../../types/audit';
import { makeImpact } from '../disability-impact-metadata';

/**
 * Mapeamento de impacto por deficiência (EN 301 549 Cláusula 4.2) para semântica HTML, WAI-ARIA,
 * formulários, tabelas, mídia/legendas, regiões vivas, sessão e consistência de navegação.
 */
export const SEMANTICS_FORMS_MEDIA_IMPACT_MAP: Readonly<Record<string, RuleUserImpactProfile>> = {
  'document-title-missing': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'Ao abrir ou alternar abas do navegador, o leitor de tela anuncia apenas a URL em vez de identificar a página.',
  ),
  'html-lang-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display', 'reading-assistant'],
    'Sem <html lang>, o sintetizador de voz lê português com sotaque em inglês ou outro idioma, tornando a fala incompreensível.',
  ),
  'duplicate-accessibility-id': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'hinders'],
    ],
    ['screen-reader', 'voice-control'],
    'IDs repetidos quebram vínculos de <label> e aria-labelledby, fazendo o leitor de tela anunciar o rótulo errado.',
  ),
  'focusable-aria-hidden': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-reader', 'braille-display', 'keyboard-only'],
    'O Tab para em um botão invisível para o leitor de tela, criando um "elemento fantasma" silencioso na navegação.',
  ),
  'img-alt-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Quem usa NVDA, JAWS ou VoiceOver ouve o nome do arquivo ou nada, perdendo totalmente o conteúdo da imagem.',
  ),
  'img-alt-quality-suspect': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Textos alternativos como "IMG_001.jpg" ou "imagem" não comunicam a informação visual ao usuário de leitor de tela.',
  ),
  'role-img-name-missing': makeImpact(
    [['blind-screen-reader', 'blocks']],
    ['screen-reader', 'braille-display'],
    'Gráficos ou SVGs marcados como imagem sem aria-label são anunciados como "gráfico" vazio sem descrição.',
  ),
  'link-name-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display', 'voice-control'],
    'Links só com ícone sem texto acessível são lidos apenas como "link", sem indicar para onde levam nem permitir comando de voz.',
  ),
  'link-generic-text': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
      ['speech-voice-control', 'hinders'],
    ],
    ['screen-reader', 'voice-control'],
    'Ao listar os links da página no leitor de tela ou ditar um link por voz, vários "Clique aqui" não distinguem os destinos.',
  ),
  'link-same-text-different-href': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
      ['speech-voice-control', 'hinders'],
    ],
    ['screen-reader', 'voice-control'],
    'Links com texto idêntico para destinos diferentes confundem quem navega pela lista de links ou escolhe comandos de voz.',
  ),
  'link-new-window-without-warning': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['screen-reader', 'screen-magnifier'],
    'Abrir nova aba sem aviso quebra o botão Voltar do navegador e desorienta usuários de leitor de tela, lupa e cognitivo.',
  ),
  'heading-empty': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Cabeçalhos vazios poluem a lista de títulos no leitor de tela com paradas mudas que não levam a nenhuma seção.',
  ),
  'heading-order-skip': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Pular de h1 para h3 quebra a árvore hierárquica usada por leitores de tela para entender a estrutura e navegar por seções.',
  ),
  'heading-or-label-not-descriptive': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'hinders'],
      ['speech-voice-control', 'inconveniences'],
    ],
    ['screen-reader', 'reading-assistant', 'voice-control'],
    'Títulos ou rótulos genéricos/repetidos dificultam entender qual seção ou campo deve ser preenchido.',
  ),
  'form-control-label-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display', 'voice-control'],
    'Quem usa leitor de tela ouve apenas "caixa de edição" sem saber que dado digitar, e quem usa voz não consegue focar o campo pelo nome.',
  ),
  'button-name-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display', 'voice-control'],
    'Quem usa leitor de tela ouve apenas "botão" sem saber o que ele faz, e quem usa controle por voz não consegue acioná-lo pelo nome.',
  ),
  'table-missing-headers': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'Sem células <th>, o leitor de tela lê valores soltos na tabela sem anunciar a qual coluna ou linha cada dado pertence.',
  ),
  'table-complex-missing-scope': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Em tabelas com múltiplos cabeçalhos, a falta de scope/headers impede associar corretamente cada célula ao seu cabeçalho.',
  ),
  'layout-table-semantic-conflict': makeImpact(
    [['blind-screen-reader', 'hinders']],
    ['screen-reader', 'braille-display'],
    'Tabelas usadas só para layout são anunciadas com contagem de linhas e colunas, poluindo a leitura linear.',
  ),
  'list-invalid-children': makeImpact(
    [['blind-screen-reader', 'hinders']],
    ['screen-reader', 'braille-display'],
    'Elementos fora de <li> quebram a contagem de itens anunciada por leitores de tela em listas.',
  ),
  'fake-list-detected': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Listas feitas com traços ou bolinhas em parágrafos não permitem atalhos de navegação por lista nem anunciam quantos itens existem.',
  ),
  'fake-heading-detected': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Textos grandes e em negrito sem <h2>–<h6> impedem que usuários de leitor de tela saltem rapidamente entre seções pela tecla H.',
  ),
  'broken-aria-reference': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'Atributos aria-labelledby/aria-describedby apontam para um ID inexistente, deixando o controle ou erro sem descrição.',
  ),
  'invalid-aria-role': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'hinders'],
    ],
    ['screen-reader', 'voice-control'],
    'Papel ARIA inválido impede o leitor de tela e ferramentas de comando de voz de reconhecerem o tipo do componente.',
  ),
  'invalid-aria-attribute': makeImpact(
    [['blind-screen-reader', 'hinders']],
    ['screen-reader', 'braille-display'],
    'Atributos aria-* desconhecidos são ignorados pelos leitores de tela, omitindo estados importantes.',
  ),
  'invalid-aria-attribute-value': makeImpact(
    [['blind-screen-reader', 'hinders']],
    ['screen-reader', 'braille-display'],
    'Valores inválidos (como "sim" em vez de "true") fazem tecnologias assistivas descartarem o estado do controle.',
  ),
  'aria-required-attr-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'Sem atributos obrigatórios como aria-checked ou aria-valuenow, o leitor não anuncia se o componente está marcado ou seu valor.',
  ),
  'aria-required-parent-missing': makeImpact(
    [['blind-screen-reader', 'hinders']],
    ['screen-reader', 'braille-display'],
    'Papéis filhos soltos fora do container pai (ex.: tab fora de tablist) quebram a navegação estruturada do leitor de tela.',
  ),
  'nested-interactive-control': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader', 'voice-control'],
    'Colocar um botão dentro de outro ou dentro de um link causa duplo disparo de ações e confusão no anúncio do leitor de tela.',
  ),
  'label-in-name-mismatch': makeImpact(
    [
      ['speech-voice-control', 'blocks'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['voice-control', 'screen-reader'],
    'Quem usa controle por voz diz o texto visível na tela (ex.: "Salvar"), mas o comando falha porque o aria-label diz outra palavra.',
  ),
  'decorative-svg-missing-aria-hidden': makeImpact(
    [['blind-screen-reader', 'inconveniences']],
    ['screen-reader'],
    'Leitores de tela param em SVGs decorativos ou leem códigos internos sem significado útil.',
  ),
  'icon-font-missing-aria-hidden': makeImpact(
    [['blind-screen-reader', 'inconveniences']],
    ['screen-reader'],
    'Ícones de fonte decorativos podem ser lidos como caracteres privados estranhos ou glifos sem sentido.',
  ),
  'decorative-separator-missing-aria-hidden': makeImpact(
    [['blind-screen-reader', 'inconveniences']],
    ['screen-reader'],
    'Separadores visuais como "/", "|" ou "•" interrompem a leitura contínua de breadcrumbs e menus com pausas repetitivas.',
  ),
  'redundant-title-attribute': makeImpact(
    [
      ['blind-screen-reader', 'inconveniences'],
      ['low-vision', 'inconveniences'],
    ],
    ['screen-reader', 'screen-magnifier'],
    'O leitor de tela lê o mesmo rótulo duas vezes seguidas e tooltips nativos podem obstruir texto ampliado na lupa.',
  ),
  'iframe-title-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Ao navegar por quadros/frames, o leitor de tela anuncia apenas "frame" ou a URL técnica sem explicar o conteúdo embutido.',
  ),
  'media-captions-missing': makeImpact(
    [
      ['deaf-hard-of-hearing', 'blocks'],
      ['limited-hearing', 'blocks'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['captions-transcript'],
    'Pessoas surdas ou com deficiência auditiva ficam totalmente impedidas de compreender falas e sons importantes do vídeo ou áudio.',
  ),
  'media-autoplay-without-control': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
      ['limited-hearing', 'hinders'],
      ['privacy-assistive', 'inconveniences'],
    ],
    ['screen-reader', 'captions-transcript'],
    'Áudio que toca sozinho fala por cima do leitor de tela (impedindo ouvir a navegação), distrai o foco cognitivo e expõe som em público.',
  ),
  'meta-refresh-or-obsolete-motion': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['blind-screen-reader', 'blocks'],
      ['photosensitive-vestibular', 'hinders'],
      ['low-vision', 'hinders'],
    ],
    ['screen-reader', 'screen-magnifier', 'reduced-motion-os'],
    'Recarregar a página sozinha ou usar texto piscante tira o usuário do ponto de leitura sem aviso.',
  ),
  'radio-checkbox-group-missing-fieldset': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'Ao navegar entre opções de rádio ou checkbox, o leitor de tela lê "Sim" ou "Não" sem repetir a pergunta principal do grupo.',
  ),
  'aria-invalid-missing-error-message': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'O leitor anuncia que o campo está inválido, mas não lê o motivo do erro nem como corrigi-lo.',
  ),
  'form-error-suggestion-missing': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['reading-assistant', 'screen-reader'],
    'Mensagens vagas como "Campo inválido" não explicam o formato aceito, aumentando erros repetidos e frustração.',
  ),
  'destructive-action-missing-confirmation': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['limited-reach', 'blocks'],
      ['keyboard-motor', 'hinders'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['keyboard-only', 'switch-control', 'screen-reader'],
    'Um clique ou Enter acidental por tremor motor ou leitura apressada pode excluir dados ou finalizar pagamentos irreversivelmente.',
  ),
  'input-autocomplete-missing': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['reading-assistant', 'keyboard-only'],
    'Impede preenchimento automático do navegador e ícones cognitivos de propósito, exigindo digitar tudo manualmente.',
  ),
  'auth-paste-blocked-or-no-autocomplete': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['blind-screen-reader', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['privacy-assistive', 'inconveniences'],
    ],
    ['reading-assistant', 'keyboard-only', 'screen-reader'],
    'Bloquear colagem ou autocomplete impede uso de gerenciadores de senhas e CAPTCHAs visuais bloqueiam quem não enxerga ou tem dislexia.',
  ),
  'redundant-entry-duplicate-field': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['limited-reach', 'inconveniences'],
    ],
    ['keyboard-only', 'reading-assistant'],
    'Pedir o mesmo dado duas vezes na mesma jornada multiplica a fadiga motora, de memória e o risco de erro.',
  ),
  'consistent-help-missing-contact': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-reader'],
    'Sem link consistente de ajuda ou suporte, pessoas com dificuldades cognitivas não sabem onde buscar auxílio quando travam.',
  ),
  'status-message-missing-live-region': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['low-vision', 'hinders'],
    ],
    ['screen-reader', 'braille-display', 'screen-magnifier'],
    'Avisos dinâmicos ("Salvo com sucesso", "Erro") aparecem na tela sem que o leitor de tela os anuncie automaticamente.',
  ),
  'inline-lang-invalid': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Idioma inválido em um trecho impede a troca de pronúncia ou tabela Braille do leitor de tela.',
  ),
  'multiple-main-landmarks': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['keyboard-motor', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Múltiplas regiões <main> confundem o atalho de ir direto ao conteúdo principal em leitores de tela.',
  ),
  'duplicate-landmark-missing-label': makeImpact(
    [['blind-screen-reader', 'hinders']],
    ['screen-reader', 'braille-display'],
    'Menus <nav> ou <aside> repetidos sem aria-label distinto aparecem idênticos na lista de regiões do leitor de tela.',
  ),
  'page-missing-h1': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Sem <h1>, quem navega por cabeçalhos não identifica de imediato o assunto principal ao abrir a página.',
  ),
  'linked-document-missing-format-notice': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
      ['low-vision', 'inconveniences'],
    ],
    ['screen-reader', 'reading-assistant'],
    'O usuário abre um PDF ou documento externo de surpresa sem saber o formato nem ter alternativa acessível avisada.',
  ),
  'media-audio-description-missing': makeImpact(
    [['blind-screen-reader', 'blocks']],
    ['screen-reader', 'braille-display'],
    'Pessoas cegas perdem informações visuais cruciais do vídeo (ações silenciosas, textos na tela, gráficos) sem audiodescrição.',
  ),
  'media-track-invalid-or-empty': makeImpact(
    [
      ['deaf-hard-of-hearing', 'blocks'],
      ['limited-hearing', 'blocks'],
    ],
    ['captions-transcript'],
    'Faixas <track> quebradas impedem o carregamento das legendas, deixando pessoas surdas sem acesso ao áudio.',
  ),
  'media-autoplay-extended-or-embed': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
      ['limited-hearing', 'hinders'],
      ['privacy-assistive', 'inconveniences'],
    ],
    ['screen-reader', 'captions-transcript'],
    'Players incorporados tocando som automaticamente abafam a voz do leitor de tela e quebram a concentração.',
  ),
  'form-required-indicator-missing': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Divergência entre o asterisco visual e o atributo required faz o usuário descobrir só após enviar que o campo era obrigatório.',
  ),
  'form-error-not-announced-live': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Erros exibidos dinamicamente sem aria-live/role="alert" passam despercebidos por quem não enxerga a mudança visual.',
  ),
  'inconsistent-navigation-order': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'hinders'],
      ['low-vision', 'hinders'],
    ],
    ['screen-reader', 'screen-magnifier', 'reading-assistant'],
    'Menus que mudam a ordem dos links entre páginas forçam o usuário a reaprender a navegação a cada tela, quebrando a memória espacial.',
  ),
  'inconsistent-component-identification': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'hinders'],
      ['speech-voice-control', 'hinders'],
    ],
    ['screen-reader', 'voice-control', 'reading-assistant'],
    'A mesma ação receber nomes diferentes entre páginas ("Buscar" vs "Pesquisar") confunde o leitor de tela, a memória cognitiva e comandos de voz.',
  ),
  'session-timeout-without-extension': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'blocks'],
      ['low-vision', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader', 'switch-control', 'screen-magnifier'],
    'Sessão expirar sem botão para estender o tempo faz quem lê ou digita mais devagar com tecnologias assistivas perder o trabalho feito.',
  ),
  'timeout-data-loss-warning-missing-aaa': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['reading-assistant', 'keyboard-only', 'screen-reader'],
    'Formulários extensos sem aviso de tempo de inatividade ou salvamento automático colocam o usuário em risco de perder tudo sem saber o prazo.',
  ),
  'auth-cognitive-test-no-exception-aaa': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['blind-screen-reader', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['privacy-assistive', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-reader', 'keyboard-only'],
    'Testes de memória, quebra-cabeças ou reconhecimento de objetos sem passkey/link mágico bloqueiam pessoas com deficiência cognitiva ou de memória.',
  ),
  'caption-file-invalid-or-empty': makeImpact(
    [
      ['deaf-hard-of-hearing', 'blocks'],
      ['limited-hearing', 'blocks'],
    ],
    ['captions-transcript'],
    'Legendas vazias ou com timestamps quebrados deixam pessoas surdas ou com perda auditiva sem qualquer acesso ao áudio do vídeo.',
  ),
  'caption-reading-speed-excessive': makeImpact(
    [
      ['deaf-hard-of-hearing', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['captions-transcript', 'reading-assistant'],
    'Legendas acima de 21 caracteres por segundo somem rápido demais antes que o espectador consiga ler o conteúdo.',
  ),
  'caption-cue-too-many-lines': makeImpact(
    [
      ['deaf-hard-of-hearing', 'inconveniences'],
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['captions-transcript', 'screen-magnifier'],
    'Blocos de legenda com 3+ linhas ou linhas longas cobrem parte da cena e cansam a leitura contínua.',
  ),
  'caption-missing-non-speech-or-speaker': makeImpact(
    [
      ['deaf-hard-of-hearing', 'hinders'],
      ['limited-hearing', 'hinders'],
    ],
    ['captions-transcript'],
    'Sem identificar quem fala ou sons relevantes ([aplausos], [alerta]), pessoas surdas perdem o contexto da cena e trocas de interlocutor.',
  ),
  'live-region-injected-with-content': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Regiões aria-live inseridas já preenchidas frequentemente não disparam anúncio inicial em leitores de tela como NVDA e JAWS.',
  ),
  'live-region-assertive-overuse': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Disparos assertivos repetidos cortam a leitura atual do usuário e causam sobrecarga auditiva e cognitiva.',
  ),
  'mobile-input-missing-inputmode': makeImpact(
    [
      ['limited-reach', 'hinders'],
      ['keyboard-motor', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['switch-control', 'reading-assistant'],
    'Campos numéricos (CPF, CEP, telefone) sem inputmode abrem teclado completo no celular, exigindo mais toques e aumentando erros de digitação.',
  ),
};
